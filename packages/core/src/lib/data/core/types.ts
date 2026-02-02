/**
 * Data Query Types
 *
 * Architecture:
 * - KB types (KbCondition, KbQuery, etc.) - INTERNAL, used by kb.ts executor
 * - UnifiedQueryResult - PUBLIC, returned by executeNaturalLanguageQuery
 */

// ============================================
// KB Query Types (INTERNAL - used by kb.ts)
// These are the internal algebra types. LLM never sees them.
// ============================================

export type KbOperator =
  | "EQUALS"
  | "NOT_EQUALS"
  | "LIKE"
  | "NOT_LIKE"
  | "SEMANTIC_MATCH"
  | "SEMANTIC_NOT"
  | "IN"
  | "NOT_IN"
  | "GT"
  | "GTE"
  | "LT"
  | "LTE"
  | "CONTAINS";  // Array contains value (for JSONB array fields like columnRefs)

export type KbFieldRef =
  | { type: "CONTENT" }
  | { type: "METADATA"; path: string };

export interface KbConditionLeaf {
  field: KbFieldRef;
  operator: KbOperator;
  value: unknown;
}

export type KbCondition =
  | { kind: "LEAF"; leaf: KbConditionLeaf }
  | { kind: "AND"; items: KbCondition[] }
  | { kind: "OR"; items: KbCondition[] }
  | { kind: "NOT"; condition: KbCondition };

export interface KbQuery {
  applicationId: string;
  dataSourceId?: string;
  condition: KbCondition;
  limit?: number;
  offset?: number;
}

export interface KbResult {
  id: string;
  dataSourceId: string;
  applicationId: string;
  content: string;
  metadata: Record<string, unknown>;
  score: number;
  name?: string;
  fileUrl?: string;
  fileType?: string;
}

// ============================================
// Structured Query Types (SQL)
// ============================================

export interface StructuredResult {
  [key: string]: unknown;
}

// ============================================
// Derive Step (post-processing extraction)
// ============================================

/**
 * Derive step - extract structured attributes from unstructured text fields
 *
 * Used when user requests attributes not in schema:
 * 1. Fetch rows via SQL (including text fields)
 * 2. Derive requested attributes from text via LLM/regex/classifier
 */
export type DeriveMethod = "llm_extract" | "regex" | "classifier";

export interface DeriveStep {
  /** Source table containing the text field */
  sourceTable: string;

  /** Text field to extract from (must be in SQL select) */
  sourceField: string;

  /** Attributes to extract from the text */
  extractAttributes: string[];

  /** Extraction method */
  method: DeriveMethod;

  /** Confidence threshold for extraction (0-1) */
  confidenceThreshold?: number;
}

// ============================================
// Result Types
// ============================================

/**
 * Result from SQL-Unified query execution
 *
 * This is the PUBLIC result type. It provides:
 * - Simple rows array for results
 * - Optional debug info for development/troubleshooting
 */
export interface UnifiedQueryResult {
  /** Query result rows */
  rows: StructuredResult[];

  /** Debug information (only in development) */
  debug?: {
    /** Original SQL with SEMANTIC_MATCH/SEMANTIC_RESOLVE predicates */
    originalSql: string;
    /** Final SQL after marker replacement */
    compiledSql: string;
    /** Execution strategy */
    strategy: "sql_only" | "semantic" | "resolve";
    /** KB result counts per predicate */
    kbResultCounts: Record<string, number>;
  };
}

// ============================================
// Vector Store & Metadata Adapter Interfaces
// (Used by PgvectorDocumentStore and DrizzleMetadataAdapter)
// ============================================

export interface VectorSearchArgs {
  applicationId: string;
  dataSourceId?: string;
  embedding: number[];
  limit: number;
  /** Optional metadata filters to apply during vector search (e.g., tableName) */
  metadataFilters?: KbConditionLeaf[];
}

export interface VectorStore {
  search(args: VectorSearchArgs): Promise<KbResult[]>;
}

export interface MetadataFilterAdapter {
  filterByMetadata(
    applicationId: string,
    dataSourceId: string | undefined,
    candidates: KbResult[],
    leaves: KbConditionLeaf[],
  ): Promise<KbResult[]>;

  fetchAllWithMetadata(
    applicationId: string,
    dataSourceId: string | undefined,
    leaves: KbConditionLeaf[],
    limit: number,
  ): Promise<KbResult[]>;
}

// ============================================
// Helper Functions
// ============================================

export const Fields = {
  content: (): KbFieldRef => ({ type: "CONTENT" }),
  metadata: (path: string): KbFieldRef => ({ type: "METADATA", path }),
};
