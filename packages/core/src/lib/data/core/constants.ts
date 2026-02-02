/**
 * Data Module Constants
 * Centralized configuration values and magic numbers
 */

// ============================================
// Cache Configuration
// ============================================

/** Schema discovery cache TTL in milliseconds (5 minutes) */
export const SCHEMA_CACHE_TTL_MS = 5 * 60 * 1000;

/** Query result cache TTL in milliseconds (1 minute) */
export const QUERY_CACHE_TTL_MS = 60 * 1000;

// ============================================
// Semantic Search Configuration
// ============================================

/** Adaptive thresholds for semantic search: start strict, relax if no results */
export const SEMANTIC_THRESHOLDS = [0.6, 0.4, 0.2];

// ============================================
// Query Limits
// ============================================

/** Default limit for KB queries */
export const DEFAULT_KB_QUERY_LIMIT = 50;

/** Default limit for structured queries */
export const DEFAULT_STRUCTURED_QUERY_LIMIT = 100;

/** Maximum allowed query limit */
export const MAX_QUERY_LIMIT = 1000;

// ============================================
// Batch Processing
// ============================================

/** Default batch size for ingestion */
export const DEFAULT_BATCH_SIZE = 100;

/** Maximum batch size for bulk operations */
export const MAX_BATCH_SIZE = 1000;

// ============================================
// Data Source Defaults
// ============================================

/** Default data source name for local DB */
export const LOCAL_DATA_SOURCE = "local";

/** Default timeout for connector operations (30 seconds) */
export const DEFAULT_CONNECTOR_TIMEOUT_MS = 30 * 1000;

/** Default rate limit for API connectors (requests per second) */
export const DEFAULT_RATE_LIMIT_RPS = 10;

// ============================================
// Embedding Configuration
// ============================================

/** Default embedding model */
export const DEFAULT_EMBEDDING_MODEL = "text-embedding-3-small";

/** Expected embedding dimensions for pgvector */
export const EMBEDDING_DIMENSIONS = 1536;

// ============================================
// LLM Configuration
// ============================================

/** Default LLM model for query planning */
export const DEFAULT_LLM_MODEL = "gpt-oss-120b";

/** Default LLM temperature for query planning */
export const DEFAULT_LLM_TEMPERATURE = 0.1;
