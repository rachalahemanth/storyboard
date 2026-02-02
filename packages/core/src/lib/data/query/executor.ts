/**
 * Query Executor
 *
 * Executes SQL with SEMANTIC_MATCH predicates using the semantic compiler.
 * This is the MindsDB-style approach: LLM outputs SQL, compiler handles KB.
 */

import { logger } from "../../utils/logger";
import { QueryExecutionError } from "../core/errors";
import { executeSQLQuery } from "./sql-executor";
import { executeKbQuery } from "./kb";
import {
  compileSemanticSQL,
  replaceMarker,
  type CompiledSemanticPredicate,
  type CompiledResolvePredicate,
} from "./semantic-compiler";
import type {
  KbCondition,
  DeriveStep,
  StructuredResult,
} from "../core/types";
import type { StructuredContext, KbContext } from "../context";
import type { KbIndexConfig } from "../snapshot";

// ============================================
// Types
// ============================================

/**
 * Context for semantic SQL execution
 */
export interface SemanticExecutorCtx {
  applicationId: string;
  structured: StructuredContext;
  kb: KbContext;
  kbIndexes: KbIndexConfig[];
  tables?: Record<string, import("../snapshot").TableSchema>;  // For FK resolution
}

/**
 * Result of semantic SQL execution
 */
export interface SemanticQueryResult {
  rows: StructuredResult[];
  debug?: {
    originalSql: string;
    compiledSql: string;
    strategy: "sql_only" | "semantic" | "resolve";
    predicates: CompiledSemanticPredicate[];
    resolvePredicates: CompiledResolvePredicate[];
    kbResultCounts: Record<string, number>;
  };
}

/**
 * Maximum KB result count to prevent runaway queries
 */
const MAX_KB_RESULTS = 500;

// ============================================
// Main Executor
// ============================================

/**
 * Execute SQL with SEMANTIC_MATCH predicates
 *
 * Flow:
 * 1. Compile SQL to detect SEMANTIC_MATCH predicates
 * 2. Execute KB queries for each predicate
 * 3. Replace markers with actual predicates
 * 4. Execute final SQL
 *
 * @example
 * ```ts
 * const result = await executeSemanticSQL(ctx, `
 *   SELECT * FROM candidates c
 *   WHERE SEMANTIC_MATCH(c.resume_text, 'machine learning', 0.4)
 *     AND c.status = 'active'
 * `);
 * ```
 */
export async function executeSemanticSQL(
  ctx: SemanticExecutorCtx,
  sql: string,
): Promise<SemanticQueryResult> {
  // 1. Compile SQL to extract semantic predicates
  const compiled = compileSemanticSQL(sql, ctx.kbIndexes);

  // 2. If no semantic predicates, just execute SQL directly
  if (compiled.strategy === "sql_only") {
    const rows = await executeSQLQuery(ctx.structured, compiled.originalSql);
    return {
      rows,
      debug: {
        originalSql: compiled.originalSql,
        compiledSql: compiled.originalSql,
        strategy: "sql_only",
        predicates: [],
        resolvePredicates: [],
        kbResultCounts: {},
      },
    };
  }

  // 3. Execute KB queries for semantic predicates IN PARALLEL
  let finalSql = compiled.markersSql;
  const kbResultCounts: Record<string, number> = {};

  // Build all KB conditions first
  const predicateQueries = compiled.semanticPredicates.map(pred => {
    // Build KB condition for this predicate
    // Note: KB documents store table name in "tableName" metadata field (from data-sources sync)
    const kbCondition: KbCondition = {
      kind: "AND",
      items: [
        {
          kind: "LEAF",
          leaf: {
            field: { type: "CONTENT" },
            operator: "SEMANTIC_MATCH",
            value: pred.concept,
          },
        },
        {
          kind: "LEAF",
          leaf: {
            field: { type: "METADATA", path: "tableName" },
            operator: "EQUALS",
            value: pred.entity,
          },
        },
      ],
    };
    return { pred, kbCondition };
  });

  // Execute ALL KB queries in parallel
  const kbResultsArray = await Promise.all(
    predicateQueries.map(({ kbCondition }) =>
      executeKbQuery(ctx.kb, {
        applicationId: ctx.applicationId,
        condition: kbCondition,
        limit: MAX_KB_RESULTS,
      })
    )
  );

  // Process results sequentially (builds SQL predicates and replaces markers)
  for (let i = 0; i < compiled.semanticPredicates.length; i++) {
    const pred = compiled.semanticPredicates[i];
    const kbResults = kbResultsArray[i];

    kbResultCounts[pred.id] = kbResults.length;

    // Cap results to prevent runaway queries
    if (kbResults.length >= MAX_KB_RESULTS) {
      throw new QueryExecutionError(
        `Semantic match "${pred.concept}" is too broad (${kbResults.length}+ matches). ` +
        `Try a more specific concept or add filters.`,
        { predicate: pred.id, resultCount: kbResults.length }
      );
    }

    // Build SQL predicate based on KB results
    let sqlPredicate: string;

    if (kbResults.length === 0) {
      // No KB matches - replace with FALSE
      sqlPredicate = "FALSE";
    } else {
      // Extract values based on predicate kind
      let values: (string | number)[];
      if (pred.kind === "row_filter") {
        // For row_filter, get entity IDs from metadata
        values = kbResults
          .map(r => r.metadata?.[pred.kbMetadataKey] ?? r.metadata?.id ?? r.id)
          .filter((v): v is string | number => v != null && (typeof v === "string" || typeof v === "number"));
      } else {
        // For value_set, get column values
        const valueKey = pred.valueColumn || pred.column;
        values = kbResults
          .map(r => r.metadata?.[valueKey] ?? r.metadata?.value)
          .filter((v): v is string | number => v != null && (typeof v === "string" || typeof v === "number"));
      }

      // Deduplicate
      values = [...new Set(values)];

      if (values.length === 0) {
        sqlPredicate = "FALSE";
      } else {
        // Build SQL predicate using IN (...) - standard SQL, portable across databases
        const escapedValues = values.map(v =>
          typeof v === "string" ? `'${v.replace(/'/g, "''")}'` : String(v)
        );
        const inList = escapedValues.join(", ");

        if (pred.kind === "row_filter") {
          sqlPredicate = `${pred.entityAlias}.${pred.idField} IN (${inList})`;
        } else {
          const valueCol = pred.valueColumn || pred.column;
          sqlPredicate = `${pred.entityAlias}.${valueCol} IN (${inList})`;
        }
      }
    }

    // Replace marker with predicate
    finalSql = replaceMarker(finalSql, pred.marker, sqlPredicate);
  }

  // 4. Process SEMANTIC_RESOLVE predicates IN PARALLEL
  if (compiled.resolvePredicates.length > 0) {
    // Build all resolve KB conditions
    const resolveQueries = compiled.resolvePredicates.map(pred => {
      const kbCondition: KbCondition = {
        kind: "AND",
        items: [
          {
            kind: "LEAF",
            leaf: {
              field: { type: "CONTENT" },
              operator: "SEMANTIC_MATCH",
              value: pred.concept,
            },
          },
          {
            kind: "LEAF",
            leaf: {
              field: { type: "METADATA", path: "columnRefs" },
              operator: "CONTAINS",
              value: pred.columnRef,
            },
          },
        ],
      };
      return { pred, kbCondition };
    });

    // Execute ALL resolve KB queries in parallel
    const resolveResultsArray = await Promise.all(
      resolveQueries.map(({ kbCondition }) =>
        executeKbQuery(ctx.kb, {
          applicationId: ctx.applicationId,
          condition: kbCondition,
          limit: 10, // Only need top matches for value resolution
        })
      )
    );

    // Process results sequentially
    for (let i = 0; i < compiled.resolvePredicates.length; i++) {
      const pred = compiled.resolvePredicates[i];
      const kbResults = resolveResultsArray[i];

      kbResultCounts[`resolve_${pred.id}`] = kbResults.length;

      let resolvedValue: string;

      if (kbResults.length === 0) {
        // No matches - use the concept as-is (fallback)
        resolvedValue = pred.concept;
      } else {
        // Get the best match - extract the actual value from the document
        // The document content is the JSON of the lookup table row
        const topResult = kbResults[0];

        // Try to parse the content as JSON and extract the value
        try {
          const data = JSON.parse(topResult.content);

          // Use valueField from metadata if available (connector-provided)
          // Fall back to common patterns: code, value, id, name
          const valueField = topResult.metadata?.valueField as string | undefined;
          if (valueField && data[valueField] !== undefined) {
            resolvedValue = String(data[valueField]);
          } else {
            // Fallback heuristic for when valueField is not available
            resolvedValue = String(data.code ?? data.value ?? data.id ?? data.name ?? pred.concept);
          }
        } catch {
          // If not JSON, use the content directly or fall back to concept
          resolvedValue = topResult.content?.trim() || pred.concept;
        }
      }

      // Replace the marker with the resolved value (escaped)
      const escapedValue = `'${resolvedValue.replace(/'/g, "''")}'`;
      finalSql = finalSql.replace(`'${pred.marker}'`, escapedValue);
    }
  }

  // 5. Execute final SQL
  const rows = await executeSQLQuery(ctx.structured, finalSql);

  return {
    rows,
    debug: {
      originalSql: compiled.originalSql,
      compiledSql: finalSql,
      strategy: compiled.strategy,
      predicates: compiled.semanticPredicates,
      resolvePredicates: compiled.resolvePredicates,
      kbResultCounts,
    },
  };
}

/**
 * Execute semantic SQL with derive steps
 *
 * Convenience wrapper that combines executeSemanticSQL with derive step processing
 */
export async function executeSemanticSQLWithDerive(
  ctx: SemanticExecutorCtx,
  sql: string,
  derive?: DeriveStep[],
): Promise<SemanticQueryResult> {
  const result = await executeSemanticSQL(ctx, sql);

  // Execute derive steps if present
  if (derive && derive.length > 0 && result.rows.length > 0) {
    result.rows = await executeDeriveSteps(result.rows, derive);
  }

  return result;
}

// ============================================
// Derive Steps (post-processing extraction)
// ============================================

/**
 * Execute derive steps to extract attributes from text fields
 */
async function executeDeriveSteps(
  rows: StructuredResult[],
  steps: DeriveStep[],
): Promise<StructuredResult[]> {
  let results = rows;

  for (const step of steps) {
    switch (step.method) {
      case "llm_extract":
        // LLM extraction not yet implemented - would need model context
        logger.warn("Executor", "LLM extraction not implemented, skipping", {
          sourceTable: step.sourceTable,
          attributes: step.extractAttributes,
        });
        break;

      case "regex":
        results = executeRegexExtract(results, step);
        break;

      case "classifier":
        // Classifier not yet implemented
        logger.warn("Executor", "Classifier not implemented, skipping", {
          sourceTable: step.sourceTable,
          attributes: step.extractAttributes,
        });
        break;
    }
  }

  return results;
}

/**
 * Extract attributes from text using regex patterns
 */
function executeRegexExtract(
  rows: StructuredResult[],
  step: DeriveStep,
): StructuredResult[] {
  return rows.map(row => {
    const sourceText = row[step.sourceField];

    if (!sourceText || typeof sourceText !== "string") {
      return {
        ...row,
        ...Object.fromEntries(step.extractAttributes.map(attr => [attr, null])),
      };
    }

    const extracted: Record<string, boolean> = {};
    const lowerText = sourceText.toLowerCase();

    for (const attr of step.extractAttributes) {
      // Simple contains check
      extracted[attr] = lowerText.includes(attr.toLowerCase());
    }

    return { ...row, ...extracted };
  });
}
