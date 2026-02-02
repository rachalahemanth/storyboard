/**
 * Data Environment
 *
 * The public API for the data system.
 * This is the ONLY entry point that external code should use.
 */

import { resolveDataSourceSnapshot, type DataSourceSnapshot } from "./snapshot";
import {
  derivePlannerContext,
  instantiateStructuredContext,
  instantiateKbContext,
  type PlannerContext,
  type StructuredContext,
  type KbContext,
} from "./context";
import type { UnifiedQueryResult } from "./core/types";

// ============================================
// Environment Types
// ============================================

export interface ReadEnvironment {
  snapshot: DataSourceSnapshot;
  planner: PlannerContext;
  structured: StructuredContext;
  kb: KbContext;
}

export interface WriteEnvironment {
  snapshot: DataSourceSnapshot;
  planner: PlannerContext;
  structured: StructuredContext;
}

// ============================================
// Environment Creation
// ============================================

/**
 * Create environment for read operations (sys_data_read)
 * Includes KB context for semantic queries
 */
export async function createReadEnvironment(
  applicationId: string,
  options?: { userId?: string }
): Promise<ReadEnvironment> {
  const snapshot = await resolveDataSourceSnapshot(applicationId);

  return {
    snapshot,
    planner: derivePlannerContext(snapshot),
    structured: instantiateStructuredContext(snapshot, options),
    kb: instantiateKbContext(),
  };
}

/**
 * Create environment for write operations (sys_data_write)
 * No KB context needed
 */
export async function createWriteEnvironment(
  applicationId: string,
  options?: { userId?: string }
): Promise<WriteEnvironment> {
  const snapshot = await resolveDataSourceSnapshot(applicationId);

  return {
    snapshot,
    planner: derivePlannerContext(snapshot),
    structured: instantiateStructuredContext(snapshot, options),
  };
}

// ============================================
// Query Execution (Public API)
// ============================================

export interface NaturalLanguageReadInput {
  question: string;
  applicationId: string;
  dataSourceId?: string;
}

export interface NaturalLanguageWriteInput {
  instruction: string;
  applicationId: string;
  dataSourceId?: string;
  userId?: string;
  dryRun?: boolean;
}

export interface NaturalLanguageWriteResult {
  sql: string;
  result: any[];
  dryRun: boolean;
  statementType: string;
  tables: string[];
}

/**
 * Execute a natural language query
 *
 * Uses SQL-Unified approach:
 * - LLM outputs SQL with SEMANTIC_MATCH predicates
 * - Compiler handles KB algebra internally
 * - No mode selection, simpler prompts, fewer errors
 *
 * @example
 * ```ts
 * const env = await createReadEnvironment(applicationId);
 * const result = await executeNaturalLanguageQuery(env, {
 *   question: "Find candidates with machine learning experience",
 *   applicationId,
 * }, model);
 *
 * // result.rows contains the query results
 * // result.debug?.compiledSql shows the final SQL executed
 * ```
 */
export async function executeNaturalLanguageQuery(
  env: ReadEnvironment,
  input: NaturalLanguageReadInput,
  model: any
): Promise<UnifiedQueryResult> {
  const { executeNaturalLanguageQuery: executeQuery } = await import("./query/tool");
  return executeQuery(input, env, model);
}

/**
 * Execute a natural language write operation
 *
 * Converts natural language to validated SQL (INSERT, UPDATE, DELETE).
 *
 * @example
 * ```ts
 * const env = await createWriteEnvironment(applicationId, { userId });
 * const result = await executeNaturalLanguageWrite(env, {
 *   instruction: "Add a new customer named John Doe",
 *   applicationId,
 *   dryRun: true,
 * }, model);
 * ```
 */
export async function executeNaturalLanguageWrite(
  env: WriteEnvironment,
  input: NaturalLanguageWriteInput,
  model: any
): Promise<NaturalLanguageWriteResult> {
  const { executeNaturalLanguageWrite: executeWrite } = await import("./query/tool");
  return executeWrite(input, env, model);
}

// ============================================
// Cache Invalidation
// ============================================

export { invalidateSnapshot } from "./snapshot";

// ============================================
// Public Types (minimal surface)
// ============================================

export type { DataSourceSnapshot, SemanticIndexKind, KbIndexConfig } from "./snapshot";
export type { PlannerContext, StructuredContext, KbContext } from "./context";
export type { UnifiedQueryResult } from "./core/types";
