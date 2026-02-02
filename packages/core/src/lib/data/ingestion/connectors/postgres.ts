/**
 * PostgreSQL Data Source Connector
 *
 * Uses connection pooling for efficient resource usage.
 * Pools are shared across all PostgresConnector instances with the same connection string.
 */

import { Pool } from "pg";
import type { PoolClient } from "pg";
import { BaseConnector } from "./base";
import type { DataSourceConfig, DataRecord, DatabaseSchema, ConnectorCapabilities, LookupRelationship } from "./types";

// Connection pool cache - shared across all PostgresConnector instances
const poolCache = new Map<string, Pool>();

/**
 * Create unique key from connection parameters for pool lookup
 */
function getPoolKey(config: Record<string, any>): string {
  return `${config.host}:${config.port}:${config.database}:${config.user}`;
}

/**
 * Get or create a connection pool for the given config.
 * Pools are cached by connection parameters and reused across instances.
 */
function getOrCreatePool(config: Record<string, any>): Pool {
  const key = getPoolKey(config);

  if (!poolCache.has(key)) {
    // Handle SSL configuration - supports boolean, object, or manifest string values
    let ssl: any = undefined;
    if (config.ssl === 'false' || config.ssl === false || config.ssl === 'disable') {
      ssl = false;
    } else if (config.ssl === 'true' || config.ssl === true || config.ssl === 'require') {
      // require = SSL on, but don't verify certificate
      ssl = { rejectUnauthorized: false };
    } else if (config.ssl === 'verify-ca') {
      // verify-ca = SSL on, verify CA but not hostname
      ssl = { rejectUnauthorized: true, checkServerIdentity: () => undefined };
    } else if (config.ssl === 'verify-full') {
      // verify-full = SSL on, full verification
      ssl = { rejectUnauthorized: true };
    } else if (config.ssl && typeof config.ssl === 'object') {
      ssl = config.ssl;
    }

    const pool = new Pool({
      host: config.host,
      port: typeof config.port === 'string' ? parseInt(config.port, 10) : config.port,
      database: config.database,
      user: config.user,
      password: config.password,
      ssl,
      // Pool configuration
      max: 10,                        // Max connections per pool
      idleTimeoutMillis: 300000,      // Close idle connections after 5 minutes (was 30s)
      connectionTimeoutMillis: 10000, // Timeout for acquiring connection (was 5s)
      // Keep-alive to prevent firewall/LB connection drops
      keepAlive: true,
      keepAliveInitialDelayMillis: 30000, // Send keep-alive after 30s idle
    });

    // Handle pool errors silently - errors will surface when acquiring connections
    pool.on('error', () => {
      // Pool errors are handled when acquiring connections
    });

    poolCache.set(key, pool);
  }

  return poolCache.get(key)!;
}

/**
 * Close all connection pools.
 * Call this during graceful shutdown.
 */
export async function closeAllPools(): Promise<void> {
  const pools = Array.from(poolCache.values());
  await Promise.all(pools.map(pool => pool.end()));
  poolCache.clear();
}

export class PostgresConnector extends BaseConnector {
  private pool?: Pool;

  /**
   * PostgreSQL supports full SQL including writes
   * Schema changes are disabled by default for safety
   */
  public override readonly capabilities: ConnectorCapabilities = {
    canRead: true,
    canInsert: true,
    canUpdate: true,
    canDelete: true,
    canModifySchema: false, // Require explicit opt-in for schema changes
  };

  constructor(config: DataSourceConfig) {
    super(config);
  }

  protected override async doConnect(): Promise<void> {
    const conn = this.config.connection as Record<string, any>;
    this.pool = getOrCreatePool(conn);
    // Verify pool is working by acquiring and releasing a client
    const client = await this.pool.connect();
    client.release();
  }

  protected override async doDisconnect(): Promise<void> {
    // Pool is shared, nothing to release per-instance
    this.pool = undefined;
  }

  /**
   * Execute a function with a client from the pool.
   * Automatically acquires a client, executes the function, and releases the client.
   * This pattern is more resilient to connection issues than holding a persistent client.
   */
  private async withClient<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    if (!this.pool) {
      throw new Error("Pool not initialized. Call connect() first.");
    }

    const client = await this.pool.connect();
    try {
      return await fn(client);
    } finally {
      client.release();
    }
  }

  protected override async doQuery(query: string | object): Promise<DataRecord[]> {
    return this.withClient(async (client) => {
      // Support both string queries and parameterized queries
      let result;
      if (typeof query === 'string') {
        result = await client.query(query);
      } else if (query && typeof query === 'object' && 'text' in query) {
        // Parameterized query: { text: "SELECT * FROM table WHERE id = $1", values: [123] }
        result = await client.query(query as any);
      } else {
        throw new Error('Invalid query format. Expected string or { text, values }');
      }

      return result.rows.map((row: any, index: number) => ({
        id: row.id || `row-${index}`,
        data: row,
      }));
    });
  }

  /**
   * Get columns with DEFAULT values for a table
   * Used to intelligently skip auto-generated columns during INSERT
   */
  private async getColumnsWithDefaults(tableName: string, client: PoolClient): Promise<Set<string>> {
    const result = await client.query(`
      SELECT column_name, column_default
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = $1
        AND column_default IS NOT NULL
    `, [tableName]);

    const columnsWithDefaults = new Set<string>();
    for (const row of result.rows) {
      columnsWithDefaults.add(row.column_name);
    }

    return columnsWithDefaults;
  }

  /**
   * Execute INSERT with intelligent filtering of auto-generated columns
   *
   * @param tableName - Table to insert into
   * @param values - Values to insert
   * @returns Inserted record
   */
  async insert(tableName: string, values: Record<string, any>): Promise<any> {
    await this.connect(); // Ensure connection before operation

    return this.withClient(async (client) => {
      // Get columns that have defaults
      const columnsWithDefaults = await this.getColumnsWithDefaults(tableName, client);

      // Filter values: skip columns with defaults if the value is null/undefined/empty
      const filteredValues: Record<string, any> = {};
      for (const [key, value] of Object.entries(values)) {
        // If column has a default and value is null/undefined/empty, skip it
        if (columnsWithDefaults.has(key) && (value === null || value === undefined || value === '')) {
          continue;
        }

        // Skip completely empty values even if no default (let DB handle it)
        if (value === null || value === undefined || value === '') {
          continue;
        }

        filteredValues[key] = value;
      }

      // Build INSERT statement
      const columns = Object.keys(filteredValues);
      const placeholders = columns.map((_, i) => `$${i + 1}`);
      const params = Object.values(filteredValues);

      const sql = `
        INSERT INTO ${tableName} (${columns.join(', ')})
        VALUES (${placeholders.join(', ')})
        RETURNING *
      `;

      const result = await client.query({ text: sql, values: params });
      return result.rows[0];
    });
  }

  /**
   * Execute UPDATE operation
   *
   * @param tableName - Table to update
   * @param values - Values to update
   * @param whereClause - WHERE condition
   * @returns Updated record
   */
  async update(tableName: string, values: Record<string, any>, whereClause: Record<string, any>): Promise<any> {
    await this.connect(); // Ensure connection before operation

    if (!whereClause || Object.keys(whereClause).length === 0) {
      throw new Error('UPDATE operation requires a WHERE clause');
    }

    return this.withClient(async (client) => {
      const columns = Object.keys(values);
      const setClauses = columns.map((col, i) => `${col} = $${i + 1}`);
      const params = [...Object.values(values)];

      const whereColumns = Object.keys(whereClause);
      const whereClauses = whereColumns.map((col, i) => `${col} = $${columns.length + i + 1}`);
      params.push(...Object.values(whereClause));

      const sql = `
        UPDATE ${tableName}
        SET ${setClauses.join(', ')}
        WHERE ${whereClauses.join(' AND ')}
        RETURNING *
      `;

      const result = await client.query({ text: sql, values: params });
      return result.rows[0];
    });
  }

  /**
   * Execute DELETE operation
   *
   * @param tableName - Table to delete from
   * @param whereClause - WHERE condition
   * @returns Deleted record
   */
  async delete(tableName: string, whereClause: Record<string, any>): Promise<any> {
    await this.connect(); // Ensure connection before operation

    if (!whereClause || Object.keys(whereClause).length === 0) {
      throw new Error('DELETE operation requires a WHERE clause');
    }

    return this.withClient(async (client) => {
      const whereColumns = Object.keys(whereClause);
      const whereClauses = whereColumns.map((col, i) => `${col} = $${i + 1}`);
      const params = Object.values(whereClause);

      const sql = `
        DELETE FROM ${tableName}
        WHERE ${whereClauses.join(' AND ')}
        RETURNING *
      `;

      const result = await client.query({ text: sql, values: params });
      return result.rows[0];
    });
  }

  protected override async doIntrospect(): Promise<DatabaseSchema> {
    return this.withClient(async (client) => {
      // Get all tables and columns from all user schemas (not just public)
      const result = await client.query(`
        SELECT
          t.table_schema,
          t.table_name,
          c.column_name,
          c.data_type,
          c.is_nullable,
          c.column_default,
          (
            SELECT reltuples::bigint
            FROM pg_class
            WHERE oid = (quote_ident(t.table_schema)||'.'||quote_ident(t.table_name))::regclass
          ) as row_count
        FROM information_schema.tables t
        JOIN information_schema.columns c
          ON t.table_name = c.table_name
          AND t.table_schema = c.table_schema
        WHERE t.table_schema NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
          AND t.table_type = 'BASE TABLE'
          AND t.table_name NOT LIKE 'pg_%'
          AND t.table_name NOT LIKE 'sql_%'
        ORDER BY t.table_schema, t.table_name, c.ordinal_position
      `);

      // Get foreign key relationships from all user schemas
      const fkResult = await client.query(`
        SELECT
          tc.table_schema,
          tc.table_name,
          kcu.column_name,
          ccu.table_schema AS referenced_schema,
          ccu.table_name AS referenced_table,
          ccu.column_name AS referenced_column
        FROM information_schema.table_constraints AS tc
        JOIN information_schema.key_column_usage AS kcu
          ON tc.constraint_name = kcu.constraint_name
          AND tc.table_schema = kcu.table_schema
        JOIN information_schema.constraint_column_usage AS ccu
          ON ccu.constraint_name = tc.constraint_name
          AND ccu.table_schema = tc.table_schema
        WHERE tc.constraint_type = 'FOREIGN KEY'
          AND tc.table_schema NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
        ORDER BY tc.table_schema, tc.table_name, kcu.column_name
      `);

      // Get ENUM type values from all user schemas
      const enumResult = await client.query(`
        SELECT
          c.table_schema,
          c.table_name,
          c.column_name,
          array_agg(e.enumlabel ORDER BY e.enumsortorder) as enum_values
        FROM information_schema.columns c
        JOIN pg_type t ON c.udt_name = t.typname
        JOIN pg_enum e ON t.oid = e.enumtypid
        WHERE c.table_schema NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
          AND t.typtype = 'e'
        GROUP BY c.table_schema, c.table_name, c.column_name
      `);

      // Get primary key columns
      const pkResult = await client.query(`
        SELECT
          tc.table_schema,
          tc.table_name,
          kcu.column_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
          ON tc.constraint_name = kcu.constraint_name
          AND tc.table_schema = kcu.table_schema
        WHERE tc.constraint_type = 'PRIMARY KEY'
          AND tc.table_schema NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
      `);

      // Build lookup maps for FK, enum, and PK info (using schema.table.column as key)
      const fkMap = new Map<string, { referencedTable: string; referencedSchema?: string }>();
      for (const fkRow of fkResult.rows) {
        const key = `${fkRow.table_schema}.${fkRow.table_name}.${fkRow.column_name}`;
        fkMap.set(key, {
          referencedTable: fkRow.referenced_table,
          referencedSchema: fkRow.referenced_schema,
        });
      }

      const enumMap = new Map<string, string[]>();
      for (const enumRow of enumResult.rows) {
        const key = `${enumRow.table_schema}.${enumRow.table_name}.${enumRow.column_name}`;
        enumMap.set(key, enumRow.enum_values);
      }

      const pkSet = new Set<string>();
      for (const pkRow of pkResult.rows) {
        const key = `${pkRow.table_schema}.${pkRow.table_name}.${pkRow.column_name}`;
        pkSet.add(key);
      }

      // Group columns by schema.table (use schema.table as the display name for non-public schemas)
      const tablesMap = new Map<string, DatabaseSchema['tables'][0]>();

      for (const row of result.rows) {
        // Use schema.table_name for non-public schemas, just table_name for public
        const tableName = row.table_schema === 'public'
          ? row.table_name
          : `${row.table_schema}.${row.table_name}`;

        if (!tablesMap.has(tableName)) {
          tablesMap.set(tableName, {
            name: tableName,
            rowCount: parseInt(row.row_count) || 0,
            columns: [],
            foreignKeys: [],
          });
        }

        const colKey = `${row.table_schema}.${row.table_name}.${row.column_name}`;
        const fkInfo = fkMap.get(colKey);
        const enumValues = enumMap.get(colKey);
        const isPrimaryKey = pkSet.has(colKey);

        // Detect auto-generated columns
        const defaultVal = row.column_default?.toLowerCase() || '';
        const isGenerated = row.data_type.includes('serial') ||
          defaultVal.includes('nextval') ||
          defaultVal.includes('uuid_generate') ||
          defaultVal.includes('gen_random_uuid') ||
          defaultVal.includes('now()') ||
          defaultVal.includes('current_timestamp');

        // Format referenced table with schema if it's not public
        let referencedTable = fkInfo?.referencedTable;
        if (fkInfo && fkInfo.referencedSchema && fkInfo.referencedSchema !== 'public') {
          referencedTable = `${fkInfo.referencedSchema}.${fkInfo.referencedTable}`;
        }

        tablesMap.get(tableName)!.columns.push({
          name: row.column_name,
          type: row.data_type,
          nullable: row.is_nullable === 'YES',
          isGenerated,
          isPrimaryKey,
          isForeignKey: !!fkInfo,
          referencedTable,
          enumValues,
        });
      }

      // Add foreign key relationships (for backwards compatibility)
      // Also build lookupRelationships for SEMANTIC_RESOLVE
      const lookupRelationships: LookupRelationship[] = [];

      for (const fkRow of fkResult.rows) {
        // Use schema.table_name for non-public schemas
        const tableName = fkRow.table_schema === 'public'
          ? fkRow.table_name
          : `${fkRow.table_schema}.${fkRow.table_name}`;

        const table = tablesMap.get(tableName);
        if (table) {
          // Format referenced table with schema if not public
          let referencedTable = fkRow.referenced_table;
          if (fkRow.referenced_schema && fkRow.referenced_schema !== 'public') {
            referencedTable = `${fkRow.referenced_schema}.${fkRow.referenced_table}`;
          }

          table.foreignKeys!.push({
            column: fkRow.column_name,
            referencedTable,
            referencedColumn: fkRow.referenced_column,
          });

          // Add to lookupRelationships (standardized format)
          lookupRelationships.push({
            column: `${tableName}.${fkRow.column_name}`,
            lookupSource: referencedTable,
            valueField: fkRow.referenced_column,
          });
        }
      }

      return {
        tables: Array.from(tablesMap.values()),
        lookupRelationships,
      };
    });
  }

  /**
   * Count total rows across all tables in the database
   */
  protected override async doCount(): Promise<number> {
    return this.withClient(async (client) => {
      const result = await client.query(`
        SELECT SUM(reltuples::bigint) as total_rows
        FROM pg_class c
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE c.relkind = 'r'
          AND n.nspname NOT IN ('pg_catalog', 'information_schema', 'pg_toast')
      `);

      return parseInt(result.rows[0]?.total_rows) || 0;
    });
  }
}
