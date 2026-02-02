/**
 * Audit Logging for Write Operations
 * Tracks all mutations (INSERT/UPDATE/DELETE) with context
 */

import { logger } from "../../utils/logger";
import type { AST } from "node-sql-parser";

export interface WriteOperationAudit {
  /** Statement type (INSERT, UPDATE, DELETE, etc.) */
  statementType: string;

  /** Tables affected by the operation */
  tables: string[];

  /** Data source name */
  source: string;

  /** Full SQL query (truncated for logging) */
  sql: string;

  /** User ID who initiated the operation (optional) */
  userId?: string;

  /** Whether this was a dry-run (preview mode) */
  dryRun: boolean;

  /** Timestamp */
  timestamp?: Date;
}

/**
 * Log a write operation for audit trail
 */
export async function auditWriteOperation(params: WriteOperationAudit): Promise<void> {
  const logLevel = params.dryRun ? "info" : "warn";
  const prefix = params.dryRun ? "[DRY-RUN]" : "";

  logger[logLevel]("SQLAudit", `${prefix} Write operation`, {
    type: params.statementType,
    tables: params.tables,
    source: params.source,
    user: params.userId || "system",
    dryRun: params.dryRun,
    sql: params.sql.substring(0, 200), // Log first 200 chars to avoid huge logs
    timestamp: params.timestamp || new Date(),
  });

  // TODO: Optional - persist to audit table in database
  // This could be implemented as:
  //
  // if (ctx.db && config.persistAuditLogs) {
  //   await ctx.db.insert(auditLog).values({
  //     timestamp: params.timestamp || new Date(),
  //     operation: params.statementType,
  //     tables: params.tables.join(','),
  //     source: params.source,
  //     userId: params.userId,
  //     sqlQuery: params.sql,
  //     dryRun: params.dryRun,
  //   });
  // }
}

/**
 * Get statement type from AST
 */
export function getStatementType(ast: AST | AST[]): string {
  const statements = Array.isArray(ast) ? ast : [ast];
  return statements[0]?.type?.toUpperCase() || "UNKNOWN";
}

/**
 * Check if a statement type is a write operation
 */
export function isWriteOperation(statementType: string): boolean {
  const writeOps = ["INSERT", "UPDATE", "DELETE", "CREATE", "ALTER", "DROP", "TRUNCATE"];
  return writeOps.includes(statementType.toUpperCase());
}
