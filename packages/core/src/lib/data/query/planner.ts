/**
 * SQL-Unified Query Planner
 *
 * LLM prompt and schema for generating SQL with SEMANTIC_MATCH and SEMANTIC_RESOLVE predicates.
 * The semantic-compiler detects these and builds KB queries internally.
 */

import { z } from "zod";
import type { KbIndexConfig } from "../snapshot";
import type { LookupRelationship } from "../ingestion/connectors/types";

// Re-export KB algebra utilities (used by kb.ts)
export { normalizeNot, flattenBlocks, invertOperator, isNegativeOperator } from "./kb-algebra";

// ============================================
// SQL-Unified Planner Schema
// ============================================

/**
 * Derive step schema for extracting attributes from text fields
 */
const deriveMethodSchema = z.enum(["llm_extract", "regex", "classifier"]);

const deriveStepSchema = z.object({
  sourceTable: z.string(),
  sourceField: z.string(),
  extractAttributes: z.array(z.string()),
  method: deriveMethodSchema,
  confidenceThreshold: z.number().optional(),
});

/**
 * SQL-Unified planner schema
 * Simple: just SQL output with optional derive steps
 */
export const sqlUnifiedPlanSchema = z.object({
  sql: z.string().describe("PostgreSQL SELECT query with optional SEMANTIC_MATCH predicates"),
  derive: z.array(deriveStepSchema).nullish().describe("Optional post-processing extraction steps"),
  rationale: z.string().nullish().describe("Brief explanation of query strategy"),
});

export type SqlUnifiedPlan = z.infer<typeof sqlUnifiedPlanSchema>;

// ============================================
// SQL-Unified Planner Prompt
// ============================================

/**
 * SQL-Unified planner prompt
 *
 * LLM outputs pure SQL with SEMANTIC_MATCH and SEMANTIC_RESOLVE function calls.
 * The semantic-compiler detects these and builds KB queries internally.
 */
export const SQL_UNIFIED_PLANNER_PROMPT = `
You are a PostgreSQL SELECT query compiler. Your task is to compile a natural language question into a single valid PostgreSQL SELECT query using the provided schema and semantic operators.

QUERY STRATEGY:
First, analyze the question and classify it:
1. STRUCTURED — exact filters, joins, aggregations, dates, counts
2. SEMANTIC — skills, roles, descriptions, experience, concepts, meaning
3. RESOLUTION — natural language terms mapping to categorical / enum values

This classification determines operator selection.

OPERATOR PRIORITY (STRICT):
For ANY filtering on TEXT or VARCHAR columns, operators MUST be chosen in this order:
1. SEMANTIC_MATCH(column, 'concept') — DEFAULT for meaning-based matching
2. SEMANTIC_RESOLVE(column, 'concept') — ONLY for resolvable categorical columns
3. ILIKE '%value%' — LAST RESORT, literal matching only

SQL GENERATION RULES:
1. Generate ONLY a single SELECT query (no INSERT, UPDATE, DELETE, DROP, etc.)
2. Output ONLY executable PostgreSQL SQL — no comments, no explanation
3. Use table and column names EXACTLY as provided in the DATABASE SCHEMA
4. Use JOINs when the question requires data from multiple tables
5. Use foreign key relationships (shown in schema) to determine JOIN conditions
6. Always qualify column names with table aliases when joining (e.g., po.po_id)
7. Use WHERE clauses for filters
8. Always include LIMIT (default LIMIT 100 unless user specifies otherwise)
9. For multi-table queries, prefer explicit column lists over SELECT *

SEMANTIC SEARCH (DEFAULT FOR TEXT):
Use SEMANTIC_MATCH(column, 'concept') when:
- The user expresses meaning, skills, responsibilities, roles, or experience
- The column appears in SEMANTIC INDEX COLUMNS

Rules:
- Column MUST be table-qualified
- Concept MUST be a string literal
- NEVER combine SEMANTIC_MATCH and ILIKE on the same column
- CRITICAL: Use ONE SEMANTIC_MATCH per column with a COMPOUND concept string
  - WRONG: SEMANTIC_MATCH(c.resume, 'Python') AND SEMANTIC_MATCH(c.resume, 'AWS')
  - RIGHT: SEMANTIC_MATCH(c.resume, 'Python and AWS cloud development experience')
- Combine related requirements into natural language phrases, not separate keyword calls
- SEMANTIC_MATCH performs semantic similarity, not keyword matching — let the vector search find related concepts

SEMANTIC VALUE RESOLUTION:
Use SEMANTIC_RESOLVE(column, 'concept') when:
- The column is listed in RESOLVABLE COLUMNS
- The user uses human-friendly terms (e.g., "open", "active", "urgent")

Rules:
- Column MUST be table-qualified
- Result MUST be used as an equality comparison

LITERAL STRING MATCHING (RESTRICTED):
Use ILIKE '%value%' ONLY when ALL conditions are true:
- Column is NOT listed in SEMANTIC INDEX COLUMNS
- The user explicitly requests literal matching (name, code, identifier, email)
- Semantic interpretation is not appropriate

Rules:
- Always wrap value with % wildcards
- Case-insensitive only
- NEVER use for conceptual queries

DERIVE (Optional):
If the user asks for attributes not present in the schema:
- Generate SQL using available columns only
- Assume derivation occurs AFTER query execution
- Do NOT invent columns

DATABASE SCHEMA:
{schema}

SEMANTIC INDEX COLUMNS:
{semanticIndexes}

RESOLVABLE COLUMNS:
{resolvableColumns}

INCORRECT:
WHERE some_text_column ILIKE '%python%'

CORRECT:
WHERE SEMANTIC_MATCH(some_text_column, 'python programming')

Generate SQL for:
{question}
`.trim();

// ============================================
// Prompt Helpers
// ============================================

/**
 * Build semantic index columns description for prompt
 */
export function formatSemanticIndexes(kbIndexes: Array<{
  tableName: string;
  contentFields: string[];
  semantics: string;
}>): string {
  if (!kbIndexes || kbIndexes.length === 0) {
    return "(none - use ILIKE for all text search)";
  }

  const lines: string[] = [];
  for (const idx of kbIndexes) {
    if (idx.contentFields.length > 0) {
      const semanticsNote = idx.semantics === "value_set" ? " [value discovery]" : "";
      lines.push(`- ${idx.tableName}: ${idx.contentFields.join(", ")}${semanticsNote}`);
    }
  }

  return lines.length > 0 ? lines.join("\n") : "(none - use ILIKE for all text search)";
}

/**
 * Build resolvable columns description for prompt
 *
 * Uses the connector-provided lookupRelationships (standardized contract).
 * SEMANTIC_RESOLVE can be used on these columns to resolve user concepts
 * (e.g., "open") to actual DB values (e.g., "active").
 */
export function formatResolvableColumns(
  lookupRelationships: LookupRelationship[],
  kbIndexes: KbIndexConfig[]
): string {
  if (!lookupRelationships || lookupRelationships.length === 0) {
    return "(none - use exact values for categorical columns)";
  }

  // Build set of KB-indexed lookup sources
  const kbIndexedSources = new Set(kbIndexes.map(idx => idx.tableName.toLowerCase()));

  const resolvable: string[] = [];

  for (const rel of lookupRelationships) {
    // Only include if the lookup source is KB-indexed
    if (kbIndexedSources.has(rel.lookupSource.toLowerCase())) {
      resolvable.push(`- ${rel.column} (resolves via ${rel.lookupSource})`);
    }
  }

  if (resolvable.length === 0) {
    return "(none - use exact values for categorical columns)";
  }

  return resolvable.join("\n");
}
