/**
 * Knowledge Tool Abstractions
 * Natural language interfaces for read/write operations
 */

import { generateObject } from "ai";
import z from "zod/v4";
import { logger } from "../../utils/logger";
import { executeSQLQuery } from "./sql-executor";
import { executeSemanticSQLWithDerive } from "./executor";
import {
  sqlUnifiedPlanSchema,
  SQL_UNIFIED_PLANNER_PROMPT,
  formatSemanticIndexes,
  formatResolvableColumns,
} from "./planner";
import type { UnifiedQueryResult, DeriveStep } from "../core/types";
import type { ReadEnvironment, WriteEnvironment } from "../environment";
import { nlQueryPlanCache } from "../../utils/cache";
import { enqueueEmbeddingUpdate } from "../../queue";
import * as crypto from "crypto";

// ============================================
// Query Plan Cache (uses unified AppCacheManager)
// ============================================

/**
 * Cached query plan from LLM
 */
interface CachedQueryPlan {
  sql: string;
  derive?: DeriveStep[];
  schemaHash: string;  // To invalidate when schema changes
}

/**
 * Generate cache key for NL query (excludes appId since handled by AppCacheManager)
 */
function makeNlQueryCacheKey(question: string): string {
  const normalized = question.toLowerCase().trim();
  return crypto.createHash("sha256").update(normalized).digest("hex").slice(0, 16);
}

/**
 * Generate hash for schema context (to invalidate cache when schema changes)
 */
function makeSchemaHash(plannerContext: any): string {
  const schemaStr = JSON.stringify(plannerContext.tables || {});
  return crypto.createHash("md5").update(schemaStr).digest("hex").slice(0, 8);
}

// ============================================
// Natural Language Write (NL → SQL)
// ============================================

export interface NaturalLanguageWriteOptions {
  /** Natural language description of what to write/update */
  instruction: string;

  /** Application ID for context */
  applicationId: string;

  /** User ID for audit trail */
  userId?: string;

  /** Target data source ID (optional - if not provided, uses default routing) */
  dataSourceId?: string;

  /** Dry-run mode: validate but don't execute */
  dryRun?: boolean;

  /** LLM model to use for SQL generation */
  model?: any;
}

export interface NaturalLanguageWriteResult {
  /** Generated SQL query */
  sql: string;

  /** Execution result (empty if dryRun) */
  result: any[];

  /** Whether this was a dry-run */
  dryRun: boolean;

  /** Statement type (INSERT, UPDATE, DELETE) */
  statementType: string;

  /** Tables affected */
  tables: string[];
}

/**
 * Execute natural language write operation
 *
 * NL → SQL generation with schema context
 * AST validation via executeSQLQuery
 * Capability-aware (checks connector capabilities)
 * Audited (logs all write operations)
 */
export async function executeNaturalLanguageWrite(
  options: NaturalLanguageWriteOptions,
  env: WriteEnvironment,
  model: any,
): Promise<NaturalLanguageWriteResult> {
  const plannerContext = env.planner;

  const systemPrompt = `You are a SQL query generator.

Convert the user's instruction into a PARAMETERIZED SQL query (INSERT, UPDATE, or DELETE).

RULES:
1. Generate ONLY INSERT, UPDATE, or DELETE queries
2. Use standard SQL syntax (PostgreSQL-compatible)
3. Use table and column names EXACTLY as provided in the schema
4. For UPDATE/DELETE: ALWAYS include a WHERE clause (safety requirement)
5. DO NOT use ON CONFLICT clauses - if you need to update, use a separate UPDATE statement with WHERE clause
6. For "create or update" requests: if an ID is provided, use UPDATE with WHERE id = ...; otherwise use INSERT
7. Always include RETURNING * at the end of INSERT/UPDATE statements

PARAMETERIZATION (CRITICAL):
- Use $1, $2, $3... placeholders for ALL values (strings, numbers, etc.)
- NEVER embed raw values in the SQL string
- Return the params array with values in order matching the placeholders
- The number of placeholders MUST exactly match the length of params array
- This prevents SQL injection and special character issues

EXAMPLES:

Example 1 - INSERT:
Instruction: "Create a person with name John O'Brien and salary $100K"
SQL: INSERT INTO person (name, salary_note) VALUES ($1, $2) RETURNING *
Params: ["John O'Brien", "$100K"]

Example 2 - DELETE with multiple IDs:
Instruction: "Delete records with ids: 52, 53, 54"
SQL: DELETE FROM table WHERE id IN ($1, $2, $3) RETURNING *
Params: [52, 53, 54]

Example 3 - UPDATE:
Instruction: "Update person 123 to have status active"
SQL: UPDATE person SET status = $1 WHERE id = $2 RETURNING *
Params: ["active", 123]

DATABASE SCHEMA:
${formatSchemaForPrompt(plannerContext)}`;

  const userPrompt = `Instruction: ${options.instruction}\n\nGenerate the SQL query:`;

  const writeResponseSchema = z.object({
    sql: z.string().describe("Parameterized SQL query with $1, $2... placeholders"),
    params: z.array(z.unknown()).describe("Parameter values in order matching placeholders"),
    explanation: z.string().optional().describe("Brief explanation of what the query does"),
  });

  const { object: response } = await generateObject({
    model,
    schema: writeResponseSchema,
    prompt: `${systemPrompt}\n\n${userPrompt}`,
    experimental_telemetry: {
      isEnabled: true,
      functionId: "nl-write",
      recordInputs: true,
      recordOutputs: true,
      metadata: {
        applicationId: options.applicationId,
        operation: "write",
      },
    },
  });

  const sql = response.sql;
  const params = response.params ?? [];

  const result = await executeSQLQuery(env.structured, sql, {
    source: options.dataSourceId,
    dryRun: options.dryRun,
    params,
    validation: {
      allowInsert: true,
      allowUpdate: true,
      allowDelete: true,
      requireWhereForMutations: true,
    },
  });

  const { getStatementType } = await import("../core/audit");
  const { parseSQL, extractTableNames } = await import("../core/sql-parser");
  const ast = parseSQL(sql);
  const statementType = getStatementType(ast);
  const tables = extractTableNames(ast);

  // Queue embedding update if mutation succeeded and not dry-run
  if (!options.dryRun && result.length > 0 && tables.length > 0 && options.userId) {
    const tableName = tables[0];
    const dataSourceId = env.snapshot.sourceMap[tableName];

    if (dataSourceId) {
      const kbIndex = env.snapshot.kbIndexes?.find(idx => idx.tableName === tableName);
      const idField = kbIndex?.idField || 'id';
      const rowIds = extractRowIds(result, idField);

      if (rowIds.length > 0) {
        try {
          await enqueueEmbeddingUpdate({
            dataSourceId,
            tableName,
            rowIds,
            operation: statementType.toLowerCase() as "insert" | "update" | "delete",
            userId: options.userId,
          });
        } catch (err) {
          logger.error("NLWrite", "Failed to queue embedding update", { error: err });
        }
      }
    }
  }

  return {
    sql,
    result,
    dryRun: options.dryRun ?? false,
    statementType,
    tables,
  };
}

// ============================================
// Natural Language Query (NL → SQL with SEMANTIC_MATCH)
// ============================================

export interface NaturalLanguageQueryOptions {
  /** Natural language question */
  question: string;

  /** Application ID for context */
  applicationId: string;

  /** Optional data source ID to query */
  dataSourceId?: string;

  /** User ID for context */
  userId?: string;

  /** LLM model to use for SQL generation */
  model?: any;
}

/**
 * Execute natural language query
 *
 * Uses SQL-Unified approach:
 * - LLM outputs SQL with SEMANTIC_MATCH predicates
 * - Compiler detects semantic predicates and extracts KB queries
 * - Executor handles KB + SQL orchestration
 *
 * Caching:
 * - Query plans (LLM-generated SQL) are cached by question + schema hash
 * - KB query results are cached separately in kb.ts
 */
export async function executeNaturalLanguageQuery(
  options: NaturalLanguageQueryOptions,
  env: ReadEnvironment,
  model: any,
): Promise<UnifiedQueryResult> {
  const plannerContext = env.planner;
  const schemaHash = makeSchemaHash(plannerContext);

  // Check plan cache first (scoped by applicationId)
  const cacheKey = makeNlQueryCacheKey(options.question);
  const cachedPlan = nlQueryPlanCache.get(options.applicationId, cacheKey) as CachedQueryPlan | undefined;

  let plan: { sql: string; derive?: DeriveStep[] };

  if (cachedPlan && cachedPlan.schemaHash === schemaHash) {
    // Cache hit - use cached plan
    plan = { sql: cachedPlan.sql, derive: cachedPlan.derive };
  } else {
    // Cache miss - generate via LLM
    const schemaContext = formatSchemaForPrompt(plannerContext);
    const semanticIndexes = formatSemanticIndexes(plannerContext.kbIndexes || []);
    const resolvableColumns = formatResolvableColumns(
      plannerContext.lookupRelationships || [],
      plannerContext.kbIndexes || []
    );

    const prompt = SQL_UNIFIED_PLANNER_PROMPT
      .replace("{schema}", schemaContext)
      .replace("{semanticIndexes}", semanticIndexes)
      .replace("{resolvableColumns}", resolvableColumns)
      .replace("{question}", options.question);

    try {
      const { object: generatedPlan } = await generateObject({
        model,
        schema: sqlUnifiedPlanSchema,
        prompt,
        experimental_telemetry: {
          isEnabled: true,
          functionId: "nl-query",
          recordInputs: true,
          recordOutputs: true,
          metadata: {
            applicationId: options.applicationId,
            operation: "query",
          },
        },
      });

      plan = { sql: generatedPlan.sql, derive: generatedPlan.derive || undefined };

      // Cache the plan (scoped by applicationId)
      nlQueryPlanCache.set(options.applicationId, cacheKey, {
        sql: plan.sql,
        derive: plan.derive,
        schemaHash,
      });
    } catch (error: any) {
      logger.error("NLQuery", "SQL generation failed", { error: error.message });
      throw error;
    }
  }

  // Execute via semantic SQL executor (KB results are cached separately)
  const result = await executeSemanticSQLWithDerive(
    {
      applicationId: options.applicationId,
      structured: env.structured,
      kb: env.kb,
      kbIndexes: plannerContext.kbIndexes || [],
      tables: plannerContext.tables,  // For FK resolution in semantic matching
    },
    plan.sql,
    plan.derive,
  );

  return {
    rows: result.rows,
    debug: result.debug ? {
      originalSql: result.debug.originalSql,
      compiledSql: result.debug.compiledSql,
      strategy: result.debug.strategy,
      kbResultCounts: result.debug.kbResultCounts,
    } : undefined,
  };
}

// ============================================
// Helper Functions
// ============================================

/**
 * Format schema context for LLM prompt
 */
function formatSchemaForPrompt(context: any): string {
  const parts: string[] = [];

  if (context.tables) {
    for (const table of Object.values(context.tables) as any[]) {
      parts.push(`Table: ${table.name}`);
      if (table.description) {
        parts.push(`  Description: ${table.description}`);
      }
      parts.push("  Columns:");

      for (const col of table.columns) {
        const desc = col.description ? ` - ${col.description}` : "";
        parts.push(`    - ${col.name} (${col.type})${desc}`);
      }

      if (table.foreignKeys && table.foreignKeys.length > 0) {
        parts.push("  Foreign Keys:");
        for (const fk of table.foreignKeys) {
          parts.push(`    - ${fk.column} -> ${fk.referencedTable}.${fk.referencedColumn}`);
        }
      }

      parts.push("");
    }
  }

  return parts.join("\n");
}

/**
 * Extract row IDs from RETURNING * results
 */
function extractRowIds(rows: any[], idField: string = 'id'): string[] {
  return rows
    .map(r => r[idField]?.toString())
    .filter((id): id is string => id != null);
}

// ============================================
// Cache Management
// ============================================

/**
 * Clear NL query plan cache for a specific application
 * Call this when schema changes or capabilities are updated
 */
export function clearNlQueryPlanCache(applicationId?: string): void {
  if (applicationId) {
    nlQueryPlanCache.clearApp(applicationId);
  } else {
    nlQueryPlanCache.clearAll();
  }
}

/**
 * Get cache stats for debugging
 */
export function getNlQueryCacheStats() {
  return {
    appCount: nlQueryPlanCache.appCount(),
    apps: nlQueryPlanCache.statsAll(),
  };
}
