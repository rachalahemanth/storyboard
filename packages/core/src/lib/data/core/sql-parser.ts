/**
 * SQL Parser and AST Validator
 * Parses SQL strings into AST and validates for security
 */

import { Parser, AST } from "node-sql-parser";
import { logger } from "../../utils/logger";
import { QueryExecutionError, ValidationError } from "./errors";
import type { ConnectorCapabilities } from "../ingestion/connectors/types";

// PostgreSQL parser instance
const parser = new Parser();

/**
 * Parse SQL string into AST
 */
export function parseSQL(sql: string): AST {
  try {
    const result = parser.astify(sql, { database: "PostgresQL" });
    // astify can return AST | AST[], take first if array
    const ast = Array.isArray(result) ? result[0] : result;
    return ast;
  } catch (error: any) {
    throw new ValidationError(`Invalid SQL syntax: ${error?.message}`, { sql });
  }
}

/**
 * Convert AST back to SQL string
 */
export function astToSQL(ast: AST): string {
  try {
    const sql = parser.sqlify(ast, { database: "PostgresQL" });
    return sql;
  } catch (error: any) {
    throw new QueryExecutionError(`Failed to serialize AST: ${error?.message}`);
  }
}

/**
 * Security validation rules
 */
export interface SQLValidationOptions {
  /**
   * Allow DELETE statements (default: false)
   */
  allowDelete?: boolean;

  /**
   * Allow UPDATE statements (default: false)
   */
  allowUpdate?: boolean;

  /**
   * Allow DROP statements (default: false)
   */
  allowDrop?: boolean;

  /**
   * Allow TRUNCATE statements (default: false)
   */
  allowTruncate?: boolean;

  /**
   * Require WHERE clause for DELETE/UPDATE (default: true)
   */
  requireWhereForMutations?: boolean;

  /**
   * Allow INSERT statements (default: false)
   */
  allowInsert?: boolean;

  /**
   * Allow schema modifications (ALTER, CREATE) (default: false)
   */
  allowSchemaChanges?: boolean;

  /**
   * Maximum number of tables in FROM clause (default: 10)
   */
  maxTables?: number;

  /**
   * Allowed tables (whitelist). If provided, only these tables can be queried
   */
  allowedTables?: string[];

  /**
   * Connector capabilities (if provided, override individual flags)
   * This allows validation to respect what the connector can actually do
   */
  connectorCapabilities?: ConnectorCapabilities;
}

// Internal type with all required fields except optional connectorCapabilities
type ResolvedSQLValidationOptions = Required<Omit<SQLValidationOptions, 'connectorCapabilities'>> & {
  connectorCapabilities?: ConnectorCapabilities;
};

/**
 * Validate SQL AST for security concerns
 */
export function validateSQL(ast: AST | AST[], options: SQLValidationOptions = {}): void {
  // If connector capabilities are provided, use them as defaults
  // Individual options can still override
  const caps = options.connectorCapabilities;

  const opts: ResolvedSQLValidationOptions = {
    allowDelete: options.allowDelete ?? (caps?.canDelete ?? false),
    allowUpdate: options.allowUpdate ?? (caps?.canUpdate ?? false),
    allowDrop: options.allowDrop ?? (caps?.canModifySchema ?? false),
    allowTruncate: options.allowTruncate ?? (caps?.canDelete ?? false),
    requireWhereForMutations: true, // Always enforce WHERE for safety
    allowInsert: options.allowInsert ?? (caps?.canInsert ?? false),
    allowSchemaChanges: options.allowSchemaChanges ?? (caps?.canModifySchema ?? false),
    maxTables: options.maxTables ?? 10,
    allowedTables: options.allowedTables || [],
    connectorCapabilities: caps,
  };

  // Handle array of statements
  const statements = Array.isArray(ast) ? ast : [ast];

  for (const statement of statements) {
    validateStatement(statement, opts);
  }
}

/**
 * Validate a single SQL statement
 */
function validateStatement(stmt: any, opts: ResolvedSQLValidationOptions): void {
  const type = stmt.type?.toLowerCase();

  // Check statement type
  switch (type) {
    case "select":
      validateSelect(stmt, opts);
      break;

    case "delete":
      if (!opts.allowDelete) {
        throw new ValidationError("DELETE statements are not allowed");
      }
      if (opts.requireWhereForMutations && !stmt.where) {
        throw new ValidationError("DELETE without WHERE clause is not allowed");
      }
      validateTableAccess(stmt.from, opts);
      break;

    case "update":
      if (!opts.allowUpdate) {
        throw new ValidationError("UPDATE statements are not allowed");
      }
      if (opts.requireWhereForMutations && !stmt.where) {
        throw new ValidationError("UPDATE without WHERE clause is not allowed");
      }
      validateTableAccess(stmt.table, opts);
      break;

    case "insert":
      if (!opts.allowInsert) {
        throw new ValidationError("INSERT statements are not allowed");
      }
      validateTableAccess(stmt.table, opts);
      break;

    case "drop":
      if (!opts.allowDrop) {
        throw new ValidationError("DROP statements are not allowed");
      }
      break;

    case "truncate":
      if (!opts.allowTruncate) {
        throw new ValidationError("TRUNCATE statements are not allowed");
      }
      break;

    case "create":
    case "alter":
      if (!opts.allowSchemaChanges) {
        throw new ValidationError(`${type.toUpperCase()} statements are not allowed`);
      }
      break;

    default:
      logger.warn("SQLValidator", "Unknown statement type", { type });
      throw new ValidationError(`Unsupported statement type: ${type}`);
  }
}

/**
 * Validate SELECT statement
 */
function validateSelect(stmt: any, opts: ResolvedSQLValidationOptions): void {
  // Validate FROM clause
  if (stmt.from) {
    validateTableAccess(stmt.from, opts);

    // Check max tables
    const tableCount = Array.isArray(stmt.from) ? stmt.from.length : 1;
    if (tableCount > opts.maxTables) {
      throw new ValidationError(`Too many tables in query (max: ${opts.maxTables}, found: ${tableCount})`);
    }
  }

  // Validate subqueries in WHERE clause
  if (stmt.where) {
    validateExpression(stmt.where, opts);
  }

  // Validate subqueries in SELECT columns
  if (stmt.columns && Array.isArray(stmt.columns)) {
    for (const col of stmt.columns) {
      if (col.expr?.type === "select") {
        validateSelect(col.expr, opts);
      }
    }
  }
}

/**
 * Validate table access against whitelist
 */
function validateTableAccess(from: any, opts: ResolvedSQLValidationOptions): void {
  if (!from) return;

  const tables = Array.isArray(from) ? from : [from];

  for (const tableRef of tables) {
    // Extract table name
    let tableName: string | null = null;

    if (typeof tableRef === "string") {
      tableName = tableRef;
    } else if (tableRef.table) {
      tableName = tableRef.table;
    } else if (tableRef.expr?.type === "select") {
      // Subquery in FROM - validate recursively
      validateSelect(tableRef.expr, opts);
      continue;
    }

    // Check against whitelist if provided
    if (tableName && opts.allowedTables.length > 0) {
      const isAllowed = opts.allowedTables.some(
        (allowed) => allowed.toLowerCase() === tableName!.toLowerCase()
      );
      if (!isAllowed) {
        throw new ValidationError(`Access to table '${tableName}' is not allowed`, {
          table: tableName,
          allowedTables: opts.allowedTables,
        });
      }
    }
  }
}

/**
 * Validate expressions for nested subqueries
 */
function validateExpression(expr: any, opts: ResolvedSQLValidationOptions): void {
  if (!expr) return;

  if (expr.type === "select") {
    validateSelect(expr, opts);
  }

  // Recursively check nested expressions
  if (expr.left) validateExpression(expr.left, opts);
  if (expr.right) validateExpression(expr.right, opts);
  if (Array.isArray(expr.value)) {
    for (const val of expr.value) {
      validateExpression(val, opts);
    }
  }
}

/**
 * Extract table names from AST
 */
export function extractTableNames(ast: AST | AST[]): string[] {
  const tables = new Set<string>();
  const statements = Array.isArray(ast) ? ast : [ast];

  for (const stmt of statements) {
    extractTablesFromStatement(stmt, tables);
  }

  return Array.from(tables);
}

/**
 * Extract tables from a statement, handling CTEs properly
 */
function extractTablesFromStatement(stmt: any, tables: Set<string>, cteNames: Set<string> = new Set()): void {
  if (!stmt) return;

  // Process CTEs first - collect names and extract tables from their definitions
  if (stmt.with && Array.isArray(stmt.with)) {
    for (const cte of stmt.with) {
      const name = cte.name?.value ?? cte.name;
      if (name) cteNames.add(name);
      if (cte.stmt) extractTablesFromStatement(cte.stmt, tables, cteNames);
    }
  }

  // Helper to add table if not a CTE (includes schema prefix if present)
  const addTable = (name: string, schema?: string) => {
    if (!name || cteNames.has(name)) return;
    const fullName = schema ? `${schema}.${name}` : name;
    tables.add(fullName);
  };

  // FROM clause
  if (stmt.from) {
    for (const ref of Array.isArray(stmt.from) ? stmt.from : [stmt.from]) {
      if (typeof ref === "string") addTable(ref);
      else if (ref.table) addTable(ref.table, ref.db);
      else if (ref.expr?.type === "select") extractTablesFromStatement(ref.expr, tables, cteNames);
    }
  }

  // UPDATE/DELETE/INSERT table
  if (stmt.table) {
    if (typeof stmt.table === "string") addTable(stmt.table);
    else if (Array.isArray(stmt.table)) {
      for (const t of stmt.table) {
        if (typeof t === "string") addTable(t);
        else if (t.table) addTable(t.table, t.db);
      }
    } else if (stmt.table.table) addTable(stmt.table.table, stmt.table.db);
  }

  // Subqueries in WHERE and columns
  if (stmt.where) extractTablesFromExpression(stmt.where, tables, cteNames);
  if (stmt.columns && Array.isArray(stmt.columns)) {
    for (const col of stmt.columns) {
      if (col.expr?.type === "select") extractTablesFromStatement(col.expr, tables, cteNames);
    }
  }
}

/**
 * Extract tables from expressions (WHERE clauses, subqueries)
 */
function extractTablesFromExpression(expr: any, tables: Set<string>, cteNames: Set<string> = new Set()): void {
  if (!expr) return;

  if (expr.type === "select") extractTablesFromStatement(expr, tables, cteNames);
  if (expr.left) extractTablesFromExpression(expr.left, tables, cteNames);
  if (expr.right) extractTablesFromExpression(expr.right, tables, cteNames);
  if (Array.isArray(expr.value)) {
    for (const val of expr.value) extractTablesFromExpression(val, tables, cteNames);
  }
}
