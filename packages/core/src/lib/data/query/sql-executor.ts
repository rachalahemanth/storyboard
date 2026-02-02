/**
 * SQL Executor
 * Executes raw SQL queries with AST validation
 */

import { sql } from "drizzle-orm";
import { pgPool } from "../../../db/client";
import { logger } from "../../utils/logger";
import { QueryExecutionError, ValidationError } from "../core/errors";
import { parseSQL, validateSQL, extractTableNames, type SQLValidationOptions } from "../core/sql-parser";
import type { StructuredResult } from "../core/types";
import type { StructuredContext } from "../context";
import { auditWriteOperation, getStatementType, isWriteOperation } from "../core/audit";

/**
 * Execute a raw SQL query with validation
 * This is the MindsDB-style approach: parse SQL, validate AST, execute
 *
 * Supports parameterized queries for safe handling of special characters.
 */
export async function executeSQLQuery(
  ctx: StructuredContext,
  sqlQuery: string,
  options?: {
    validation?: SQLValidationOptions;
    source?: string; // Optional data source override
    dryRun?: boolean; // Preview mode - validate but don't execute
    params?: unknown[]; // Parameter values for $1, $2... placeholders
  }
): Promise<StructuredResult[]> {
  // Parse SQL into AST
  const ast = parseSQL(sqlQuery);

  // Extract table names to determine routing
  const tables = extractTableNames(ast);
  const targetSource = options?.source || resolveSourceFromTables(ctx, tables);

  // Get connector capabilities (if routing to connector)
  const connector = targetSource !== "local" && ctx.connectors ? ctx.connectors[targetSource] : null;
  const capabilities = connector?.capabilities;

  // Validate AST with connector capabilities
  const validationOpts: SQLValidationOptions = {
    connectorCapabilities: capabilities ?? undefined,
    requireWhereForMutations: true, // Always enforce
    maxTables: 10,
    ...options?.validation,
  };

  validateSQL(ast, validationOpts);

  // Audit write operations
  const statementType = getStatementType(ast);
  if (isWriteOperation(statementType)) {
    await auditWriteOperation({
      statementType,
      tables,
      source: targetSource,
      sql: sqlQuery,
      userId: ctx.userId,
      dryRun: options?.dryRun ?? false,
      timestamp: new Date(),
    });
  }

  // Dry-run mode: return empty result without executing
  if (options?.dryRun) {
    return [];
  }

  // Route to connector or local DB
  if (connector) {
    return await executeViaConnector(ctx, sqlQuery, targetSource, options?.params);
  }

  // Execute via local Drizzle DB
  if (!ctx.db) {
    throw new ValidationError("No local database configured and no matching connector found", {
      targetSource,
      tables,
    });
  }

  return await executeViaLocalDb(ctx, sqlQuery, options?.params);
}

/**
 * Determine which data source should handle this query based on tables
 */
function resolveSourceFromTables(ctx: StructuredContext, tables: string[]): string {
  if (!ctx.sourceMap || tables.length === 0) {
    return "local";
  }

  // If all tables map to the same source, use that source
  const sources = new Set<string>();
  for (const table of tables) {
    const source = ctx.sourceMap[table];
    if (source) {
      sources.add(source);
    }
  }

  if (sources.size === 1) {
    return Array.from(sources)[0];
  }

  // Multiple sources or no mapping - default to local
  if (sources.size > 1) {
    logger.warn("SQLExecutor", "Query spans multiple data sources", { tables, sources: Array.from(sources) });
  }

  return "local";
}

/**
 * Execute via external connector
 *
 * Supports parameterized queries via { text, values } object format.
 * Connectors that implement this format (e.g., PostgresConnector) will
 * safely bind parameters to $1, $2... placeholders.
 */
async function executeViaConnector(
  ctx: StructuredContext,
  sqlQuery: string,
  sourceName: string,
  params?: unknown[]
): Promise<StructuredResult[]> {
  const connector = ctx.connectors![sourceName];

  // Validate parameter count if params provided
  if (params && params.length > 0) {
    const placeholderCount = (sqlQuery.match(/\$\d+/g) || []).length;
    if (placeholderCount !== params.length) {
      logger.error("SQLExecutor", "Parameter count mismatch (connector)", {
        sql: sqlQuery.slice(0, 200),
        placeholders: placeholderCount,
        paramsProvided: params.length,
        source: sourceName,
      });
      throw new QueryExecutionError(
        `Parameter count mismatch: SQL has ${placeholderCount} placeholders but ${params.length} params provided`,
        { sql: sqlQuery.slice(0, 200), placeholders: placeholderCount, params: params.length }
      );
    }
  }

  // Use parameterized query format if params provided
  const query = params && params.length > 0
    ? { text: sqlQuery, values: params }
    : sqlQuery;

  const records = await connector.query(query);

  // If connector returns DataRecord[], extract data
  if (records.length > 0 && "data" in records[0]) {
    return records.map((r: any) => r.data) as StructuredResult[];
  }

  return records as unknown as StructuredResult[];
}

/**
 * Execute via local Drizzle database with parameterized query support
 */
async function executeViaLocalDb(
  ctx: StructuredContext,
  sqlQuery: string,
  params?: unknown[]
): Promise<StructuredResult[]> {
  if (params && params.length > 0) {
    // Validate parameter count matches placeholders
    const placeholderCount = (sqlQuery.match(/\$\d+/g) || []).length;
    if (placeholderCount !== params.length) {
      logger.error("SQLExecutor", "Parameter count mismatch", {
        sql: sqlQuery.slice(0, 200),
        placeholders: placeholderCount,
        paramsProvided: params.length,
      });
      throw new QueryExecutionError(
        `Parameter count mismatch: SQL has ${placeholderCount} placeholders but ${params.length} params provided`,
        { sql: sqlQuery.slice(0, 200), placeholders: placeholderCount, params: params.length }
      );
    }

    // Use pg pool directly for parameterized queries
    // This properly handles $1, $2... placeholders with values
    const result = await pgPool.query(sqlQuery, params);
    return result.rows as StructuredResult[];
  }

  // No params - use Drizzle's raw query
  const statement = sql.raw(sqlQuery);
  const result: any = await ctx.db!.execute(statement);
  return result.rows ?? result;
}

/**
 * Count results for a SQL query
 */
export async function countSQLQuery(
  ctx: StructuredContext,
  sqlQuery: string,
  options?: {
    validation?: SQLValidationOptions;
    source?: string;
  }
): Promise<number> {
  // Parse the original query
  const ast = parseSQL(sqlQuery);

  // Wrap in COUNT query
  const countSQL = `SELECT COUNT(*) as total FROM (${sqlQuery}) AS subquery`;
  const results = await executeSQLQuery(ctx, countSQL, options);

  return parseInt(String(results[0]?.total ?? "0"), 10);
}
