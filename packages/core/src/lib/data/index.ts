/**
 * Data System - Public API
 *
 * This is the ONLY entry point for external code.
 * Internal modules should use direct imports (e.g., "./query/executor").
 *
 * PUBLIC SURFACE:
 * - createReadEnvironment / createWriteEnvironment
 * - executeNaturalLanguageQuery / executeNaturalLanguageWrite
 * - invalidateSnapshot (for cache busting)
 * - Types: ReadEnvironment, WriteEnvironment, UnifiedQueryResult
 */

// ============================================
// Environment Creation
// ============================================

export {
  createReadEnvironment,
  createWriteEnvironment,
} from "./environment";

// ============================================
// Query Execution
// ============================================

export {
  executeNaturalLanguageQuery,
  executeNaturalLanguageWrite,
} from "./environment";

// ============================================
// Cache Management
// ============================================

export { invalidateSnapshot } from "./environment";

// ============================================
// Public Types
// ============================================

export type {
  ReadEnvironment,
  WriteEnvironment,
  NaturalLanguageReadInput,
  NaturalLanguageWriteInput,
  NaturalLanguageWriteResult,
  DataSourceSnapshot,
  SemanticIndexKind,
  KbIndexConfig,
  PlannerContext,
  StructuredContext,
  KbContext,
  UnifiedQueryResult,
} from "./environment";
