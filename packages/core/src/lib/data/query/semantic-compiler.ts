/**
 * Semantic SQL Compiler
 *
 * Detects SEMANTIC_MATCH(...) predicates in SQL and compiles them
 * to markers that the executor can replace with KB-derived predicates.
 *
 * This is the MindsDB-style approach: LLM outputs SQL with semantic
 * predicates, compiler extracts them, executor handles KB + SQL.
 */

import { Parser, AST } from "node-sql-parser";
import { logger } from "../../utils/logger";
import { ValidationError } from "../core/errors";
import type { KbIndexConfig, SemanticIndexKind } from "../snapshot";

// ============================================
// Types
// ============================================

/**
 * A compiled semantic predicate extracted from SQL (SEMANTIC_MATCH)
 */
export interface CompiledSemanticPredicate {
  /** Unique identifier for this predicate */
  id: string;

  /** Marker string placed in SQL (e.g., "__SEMANTIC_1__") */
  marker: string;

  /** How KB results should be used */
  kind: SemanticIndexKind;

  /** Table name (entity) */
  entity: string;

  /** Table alias in SQL (if any) */
  entityAlias: string;

  /** Column name for semantic match */
  column: string;

  /** Semantic concept to match */
  concept: string;

  /** ID field for row_filter kind */
  idField: string;

  /** Value column for value_set kind */
  valueColumn?: string;

  /** KB metadata key for joins */
  kbMetadataKey: string;
}

/**
 * A compiled SEMANTIC_RESOLVE predicate
 * Used for resolving categorical/enum values via KB semantic search
 */
export interface CompiledResolvePredicate {
  /** Unique identifier for this predicate */
  id: string;

  /** Marker string placed in SQL (e.g., "__RESOLVE_1__") */
  marker: string;

  /** The concept to resolve (e.g., "open", "urgent") */
  concept: string;

  /** The entity (table) containing the column */
  entity: string;

  /** Table alias in SQL */
  entityAlias: string;

  /** The column to resolve the value for */
  column: string;

  /** Full column reference for KB lookup (e.g., "job_requisitions.status") */
  columnRef: string;
}

/**
 * Result of compiling semantic SQL
 */
export interface CompiledQuery {
  /** Original SQL string */
  originalSql: string;

  /** SQL with markers in place (before KB execution) */
  markersSql: string;

  /** Extracted semantic predicates (SEMANTIC_MATCH) */
  semanticPredicates: CompiledSemanticPredicate[];

  /** Extracted resolve predicates (SEMANTIC_RESOLVE) */
  resolvePredicates: CompiledResolvePredicate[];

  /** Execution strategy */
  strategy: "sql_only" | "semantic" | "resolve";
}

// ============================================
// Parser Instance
// ============================================

const parser = new Parser();

// ============================================
// Compiler
// ============================================

/**
 * Compile SQL with SEMANTIC_MATCH predicates
 *
 * @param sql - SQL string potentially containing SEMANTIC_MATCH(column, concept, threshold?)
 * @param kbIndexes - KB index configs for validation and semantics lookup
 * @returns CompiledQuery with markers and extracted predicates
 *
 * @example
 * ```ts
 * const compiled = compileSemanticSQL(
 *   "SELECT * FROM candidates WHERE SEMANTIC_MATCH(resume_text, 'machine learning', 0.4)",
 *   kbIndexes
 * );
 * // compiled.markersSql = "SELECT * FROM candidates WHERE __SEMANTIC_1__"
 * // compiled.semanticPredicates[0] = { kind: "row_filter", concept: "machine learning", ... }
 * ```
 */
export function compileSemanticSQL(
  sql: string,
  kbIndexes: KbIndexConfig[]
): CompiledQuery {
  // Build lookup map for KB indexes
  const indexByTable = new Map<string, KbIndexConfig>();
  for (const idx of kbIndexes) {
    indexByTable.set(idx.tableName.toLowerCase(), idx);
  }

  // Parse SQL to AST
  let ast: AST;
  try {
    const result = parser.astify(sql, { database: "PostgresQL" });
    ast = Array.isArray(result) ? result[0] : result;
  } catch (error: any) {
    throw new ValidationError(`Invalid SQL syntax: ${error?.message}`, { sql });
  }

  // Only support SELECT for v1
  if ((ast as any).type !== "select") {
    throw new ValidationError(
      "Semantic SQL only supports SELECT statements",
      { statementType: (ast as any).type }
    );
  }

  // Build table alias map from FROM clause
  const aliasMap = buildAliasMap(ast);

  // Find and replace SEMANTIC_MATCH and SEMANTIC_RESOLVE calls
  const semanticPredicates: CompiledSemanticPredicate[] = [];
  const resolvePredicates: CompiledResolvePredicate[] = [];
  let semanticCounter = 0;
  let resolveCounter = 0;

  function processNode(node: any): any {
    if (!node || typeof node !== "object") {
      return node;
    }

    // Detect SEMANTIC_MATCH function call
    if (isSemanticMatchCall(node)) {
      semanticCounter++;
      const markerId = String(semanticCounter);
      const marker = `__SEMANTIC_${markerId}__`;

      const predicate = extractSemanticPredicate(
        node,
        markerId,
        marker,
        aliasMap,
        indexByTable
      );

      semanticPredicates.push(predicate);

      // Replace with marker - using a column ref that will serialize as the marker
      // We use a special trick: create a "raw" expression that serializes as-is
      return {
        type: "column_ref",
        table: null,
        column: marker,
      };
    }

    // Detect SEMANTIC_RESOLVE function call
    if (isSemanticResolveCall(node)) {
      resolveCounter++;
      const markerId = String(resolveCounter);
      const marker = `__RESOLVE_${markerId}__`;

      const predicate = extractResolvePredicate(
        node,
        markerId,
        marker,
        aliasMap
      );

      resolvePredicates.push(predicate);

      // Replace with a string placeholder that will be substituted with the resolved value
      return {
        type: "single_quote_string",
        value: marker,
      };
    }

    // Recurse into arrays
    if (Array.isArray(node)) {
      return node.map(processNode);
    }

    // Recurse into object properties
    const result: any = {};
    for (const [key, value] of Object.entries(node)) {
      result[key] = processNode(value);
    }
    return result;
  }

  // Process WHERE clause
  const processedAst = processNode(ast);

  // Convert back to SQL
  let markersSql: string;
  try {
    markersSql = parser.sqlify(processedAst, { database: "PostgresQL" });
  } catch (error: any) {
    logger.error("SemanticCompiler", "Failed to serialize AST", { error: error?.message });
    throw new ValidationError(`Failed to compile semantic SQL: ${error?.message}`);
  }

  // Fix marker serialization - PostgreSQL parser adds double quotes around identifiers
  for (const pred of semanticPredicates) {
    markersSql = markersSql.replace(`"${pred.marker}"`, pred.marker);
  }

  // Determine strategy based on what predicates we found
  let strategy: "sql_only" | "semantic" | "resolve" = "sql_only";
  if (semanticPredicates.length > 0 && resolvePredicates.length > 0) {
    strategy = "semantic"; // Both types - use semantic as primary
  } else if (semanticPredicates.length > 0) {
    strategy = "semantic";
  } else if (resolvePredicates.length > 0) {
    strategy = "resolve";
  }

  const result: CompiledQuery = {
    originalSql: sql,
    markersSql,
    semanticPredicates,
    resolvePredicates,
    strategy,
  };

  return result;
}

/**
 * Check if a node is a SEMANTIC_MATCH function call
 */
function isSemanticMatchCall(node: any): boolean {
  return (
    node.type === "function" &&
    node.name?.name?.[0]?.value?.toUpperCase() === "SEMANTIC_MATCH"
  );
}

/**
 * Check if a node is a SEMANTIC_RESOLVE function call
 */
function isSemanticResolveCall(node: any): boolean {
  return (
    node.type === "function" &&
    node.name?.name?.[0]?.value?.toUpperCase() === "SEMANTIC_RESOLVE"
  );
}

/**
 * Extract resolve predicate from SEMANTIC_RESOLVE call
 *
 * SEMANTIC_RESOLVE(column, 'concept') - resolves a concept to an actual column value
 * by querying KB documents tagged with columnRef matching the column
 */
function extractResolvePredicate(
  node: any,
  id: string,
  marker: string,
  aliasMap: Map<string, { table: string; alias: string }>
): CompiledResolvePredicate {
  const args = node.args?.value || [];

  if (args.length !== 2) {
    throw new ValidationError(
      "SEMANTIC_RESOLVE requires exactly 2 arguments: (column, concept)",
      { argsCount: args.length }
    );
  }

  // Extract column reference
  const colArg = args[0];

  if (colArg.type !== "column_ref") {
    throw new ValidationError(
      "SEMANTIC_RESOLVE first argument must be a column reference",
      { argType: colArg.type }
    );
  }

  // Extract table alias and column name
  // node-sql-parser can return table/column in various formats
  let columnAlias: string | undefined;
  let column: string | undefined;

  // Handle table - can be string, object with value, or nested expr
  if (typeof colArg.table === "string") {
    columnAlias = colArg.table;
  } else if (colArg.table?.value) {
    columnAlias = colArg.table.value;
  } else if (colArg.table?.expr?.value) {
    columnAlias = colArg.table.expr.value;
  }

  // Handle column - can be string, object with value, or nested expr
  if (typeof colArg.column === "string") {
    column = colArg.column;
  } else if (colArg.column?.value) {
    column = colArg.column.value;
  } else if (colArg.column?.expr?.value) {
    column = colArg.column.expr.value;
  } else if (colArg.column?.expr) {
    column = String(colArg.column.expr);
  }

  if (!column || typeof column !== "string") {
    throw new ValidationError(
      "Could not extract column name from SEMANTIC_RESOLVE argument",
      { colArg: JSON.stringify(colArg), extractedColumn: column }
    );
  }

  // Resolve table from alias
  let tableName: string;
  let entityAlias: string;

  if (columnAlias) {
    const resolved = aliasMap.get(columnAlias.toLowerCase());
    if (resolved) {
      tableName = resolved.table;
      entityAlias = resolved.alias;
    } else {
      tableName = columnAlias;
      entityAlias = columnAlias;
    }
  } else {
    // No table qualifier - try to infer from alias map if there's only one table
    const tables = Array.from(new Set(
      Array.from(aliasMap.values()).map(v => v.table)
    ));

    if (tables.length === 1) {
      // Unambiguous - use the single table
      const entry = aliasMap.values().next().value!;
      tableName = entry.table;
      entityAlias = entry.alias;
    } else if (tables.length === 0) {
      throw new ValidationError(
        "SEMANTIC_RESOLVE column must be table-qualified (no tables found in query)",
        { column }
      );
    } else {
      throw new ValidationError(
        `SEMANTIC_RESOLVE column must be table-qualified when multiple tables are present (found: ${tables.join(", ")})`,
        { column, tables }
      );
    }
  }

  // Extract concept (string literal)
  const conceptArg = args[1];
  if (conceptArg.type !== "single_quote_string" && conceptArg.type !== "string") {
    throw new ValidationError(
      "SEMANTIC_RESOLVE second argument must be a string literal",
      { argType: conceptArg.type }
    );
  }
  const concept = conceptArg.value;

  // Build the full column reference for KB lookup
  const columnRef = `${tableName}.${column}`;

  return {
    id,
    marker,
    concept,
    entity: tableName,
    entityAlias,
    column,
    columnRef,
  };
}

/**
 * Extract semantic predicate from SEMANTIC_MATCH call
 */
function extractSemanticPredicate(
  node: any,
  id: string,
  marker: string,
  aliasMap: Map<string, { table: string; alias: string }>,
  indexByTable: Map<string, KbIndexConfig>
): CompiledSemanticPredicate {
  const args = node.args?.value || [];

  if (args.length < 2 || args.length > 3) {
    throw new ValidationError(
      "SEMANTIC_MATCH requires 2-3 arguments: (column, concept, threshold?)",
      { argsCount: args.length }
    );
  }

  // Extract column reference
  const colArg = args[0];

  if (colArg.type !== "column_ref") {
    throw new ValidationError(
      "SEMANTIC_MATCH first argument must be a column reference",
      { argType: colArg.type, colArg: JSON.stringify(colArg) }
    );
  }

  // node-sql-parser can return table/column in various formats
  let columnAlias: string | undefined;
  let column: string | undefined;

  // Handle table - can be string, object with value, or nested expr
  if (typeof colArg.table === "string") {
    columnAlias = colArg.table;
  } else if (colArg.table?.value) {
    columnAlias = colArg.table.value;
  } else if (colArg.table?.expr?.value) {
    columnAlias = colArg.table.expr.value;
  }

  // Handle column - can be string, object with value, or nested expr
  if (typeof colArg.column === "string") {
    column = colArg.column;
  } else if (colArg.column?.value) {
    column = colArg.column.value;
  } else if (colArg.column?.expr?.value) {
    column = colArg.column.expr.value;
  } else if (colArg.column?.expr) {
    column = String(colArg.column.expr);
  }

  if (!column || typeof column !== "string") {
    throw new ValidationError(
      "Could not extract column name from SEMANTIC_MATCH argument",
      {
        colArg: JSON.stringify(colArg),
        extractedColumn: column,
        columnType: typeof colArg.column,
      }
    );
  }

  // Resolve table from alias
  let tableName: string;
  let entityAlias: string;

  if (columnAlias) {
    const resolved = aliasMap.get(columnAlias.toLowerCase());
    if (resolved) {
      tableName = resolved.table;
      entityAlias = resolved.alias;
    } else {
      tableName = columnAlias;
      entityAlias = columnAlias;
    }
  } else {
    // No alias - need to find which table has this column
    // For now, require explicit table qualification
    throw new ValidationError(
      "SEMANTIC_MATCH column must be table-qualified (e.g., c.resume_text)",
      { column }
    );
  }

  // Extract concept (string literal)
  const conceptArg = args[1];
  if (conceptArg.type !== "single_quote_string" && conceptArg.type !== "string") {
    throw new ValidationError(
      "SEMANTIC_MATCH second argument must be a string literal",
      { argType: conceptArg.type }
    );
  }
  const concept = conceptArg.value;

  // Look up KB index for this table
  const kbIndex = indexByTable.get(tableName.toLowerCase());
  if (!kbIndex) {
    throw new ValidationError(
      `No semantic index configured for table "${tableName}". ` +
      `SEMANTIC_MATCH can only be used on tables with KB indexes.`,
      { tableName, availableTables: Array.from(indexByTable.keys()) }
    );
  }

  // Validate column is indexed
  if (!kbIndex.contentFields.includes(column)) {
    throw new ValidationError(
      `Column "${column}" is not indexed for semantic search in table "${tableName}". ` +
      `Available content fields: ${kbIndex.contentFields.join(", ")}`,
      { column, tableName, contentFields: kbIndex.contentFields }
    );
  }

  return {
    id,
    marker,
    kind: kbIndex.semantics,
    entity: tableName,
    entityAlias,
    column,
    concept,
    idField: kbIndex.idField,
    valueColumn: kbIndex.valueColumn,
    kbMetadataKey: kbIndex.joinKey?.kbMetadataKey || "recordId",
  };
}

/**
 * Build alias map from FROM clause
 * Maps alias -> { table, alias }
 */
function buildAliasMap(ast: any): Map<string, { table: string; alias: string }> {
  const map = new Map<string, { table: string; alias: string }>();

  if (!ast.from) return map;

  const fromItems = Array.isArray(ast.from) ? ast.from : [ast.from];

  for (const item of fromItems) {
    if (item.table) {
      // Include schema prefix (item.db) if present (e.g., ta.job_requisitions)
      const tableName = item.db ? `${item.db}.${item.table}` : item.table;
      const alias = item.as || tableName;

      // Add both table name and alias
      map.set(alias.toLowerCase(), { table: tableName, alias });
      map.set(tableName.toLowerCase(), { table: tableName, alias });
      // Also add without schema prefix for alias lookup (e.g., 'jr' -> 'ta.job_requisitions')
      if (item.db) {
        map.set(item.table.toLowerCase(), { table: tableName, alias });
      }
    }

    // Handle JOINs
    if (item.join) {
      for (const join of Array.isArray(item.join) ? item.join : [item.join]) {
        if (join.table) {
          // Include schema prefix for joined tables too
          const tableName = join.db ? `${join.db}.${join.table}` : join.table;
          const alias = join.as || tableName;
          map.set(alias.toLowerCase(), { table: tableName, alias });
          map.set(tableName.toLowerCase(), { table: tableName, alias });
          if (join.db) {
            map.set(join.table.toLowerCase(), { table: tableName, alias });
          }
        }
      }
    }
  }

  return map;
}

// ============================================
// Marker Replacement
// ============================================

/**
 * Replace a marker in SQL with the actual predicate
 *
 * @param sql - SQL with markers
 * @param marker - Marker to replace (e.g., "__SEMANTIC_1__")
 * @param predicate - The predicate string to insert
 * @returns SQL with marker replaced
 */
export function replaceMarker(sql: string, marker: string, predicate: string): string {
  return sql.replace(marker, predicate);
}

/**
 * Build the SQL predicate for a semantic match
 *
 * @param pred - The compiled semantic predicate
 * @param paramName - Parameter name for the values (e.g., "semantic_1")
 * @returns SQL predicate string (e.g., "c.id = ANY(:semantic_1)")
 */
export function buildSemanticPredicate(
  pred: CompiledSemanticPredicate,
  paramName: string
): string {
  if (pred.kind === "row_filter") {
    // Filter by entity ID
    return `${pred.entityAlias}.${pred.idField} = ANY(:${paramName})`;
  } else {
    // Filter by discovered values
    const valueCol = pred.valueColumn || pred.column;
    return `${pred.entityAlias}.${valueCol} = ANY(:${paramName})`;
  }
}
