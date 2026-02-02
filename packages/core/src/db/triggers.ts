/**
 * Embedding Sync Triggers
 *
 * Manage PostgreSQL triggers for automatic embedding updates on table mutations.
 * Trigger functions are installed by `pnpm db:setup`.
 *
 * Setup:
 * 1. Run `pnpm db:setup` to install trigger functions
 * 2. Create a data source with config.tableName and config.idColumn
 * 3. Call enableEmbeddingSync() to apply the trigger
 *
 * Example:
 * ```ts
 * // Create data source for candidates table
 * await createDataSource({
 *   organizationId: 'org_123',
 *   name: 'Candidates',
 *   type: 'database',
 *   config: {
 *     tableName: 'ta.candidates',
 *     idColumn: 'candidate_id',
 *     contentColumns: ['name', 'email', 'resume_text'],
 *   },
 * });
 *
 * // Enable trigger
 * await enableEmbeddingSync('public', 'candidates');
 * ```
 */

import { db } from "./client";
import { sql } from "drizzle-orm";

export interface EmbeddingSyncTable {
  schemaName: string;
  tableName: string;
  triggerName: string;
}

/**
 * Enable embedding sync trigger on a table.
 * A data source with config.tableName = 'schema.table' must exist for events to be queued.
 */
export async function enableEmbeddingSync(
  schemaName: string,
  tableName: string
): Promise<void> {
  await db.execute(sql`SELECT data.enable_embedding_sync(${schemaName}, ${tableName})`);
}

/**
 * Disable embedding sync trigger on a table.
 */
export async function disableEmbeddingSync(
  schemaName: string,
  tableName: string
): Promise<void> {
  await db.execute(sql`SELECT data.disable_embedding_sync(${schemaName}, ${tableName})`);
}

/**
 * List all tables with embedding sync enabled.
 */
export async function listEmbeddingSyncTables(): Promise<EmbeddingSyncTable[]> {
  const result = await db.execute(sql`SELECT * FROM data.list_embedding_sync_tables()`);
  return result.rows.map((row: any) => ({
    schemaName: row.schema_name,
    tableName: row.table_name,
    triggerName: row.trigger_name,
  }));
}

/**
 * Check if embedding sync is enabled on a table.
 */
export async function isEmbeddingSyncEnabled(
  schemaName: string,
  tableName: string
): Promise<boolean> {
  const tables = await listEmbeddingSyncTables();
  return tables.some(
    (t) => t.schemaName === schemaName && t.tableName === tableName
  );
}

/**
 * Batch enable embedding sync on multiple tables.
 */
export async function enableEmbeddingSyncBatch(
  tables: Array<{ schema: string; table: string }>
): Promise<void> {
  for (const { schema, table } of tables) {
    await enableEmbeddingSync(schema, table);
  }
}

/**
 * Data source config type for database-backed sources
 */
export interface DatabaseDataSourceConfig {
  /** Full table name: 'schema.table_name' */
  tableName: string;
  /** Columns to extract text content from for embeddings */
  contentColumns: string[];
  /** Column containing the record ID (default: 'id') */
  idColumn?: string;
  /** Additional columns to include in document metadata */
  metadataColumns?: string[];
}
