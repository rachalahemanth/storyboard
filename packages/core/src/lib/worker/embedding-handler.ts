/**
 * Embedding Update Handler
 *
 * Processes embedding updates triggered by database mutations.
 * - Fetches changed rows from source table
 * - Generates embeddings via configured provider
 * - Upserts into documents table
 */

import { db } from "../../db/client";
import { dataSources, documents } from "../../db/schema/data";
import { eq, and, sql } from "drizzle-orm";
import type { EmbeddingUpdateMessage } from "../queue/pgmq";
import type { DatabaseDataSourceConfig } from "../../db/triggers";

/** Embedding provider interface */
export interface EmbeddingProvider {
  embed(text: string): Promise<number[]>;
  embedBatch(texts: string[]): Promise<number[][]>;
}

/** Default provider - must be set before processing */
let embeddingProvider: EmbeddingProvider | null = null;

/**
 * Set the embedding provider (call once at startup)
 */
export function setEmbeddingProvider(provider: EmbeddingProvider): void {
  embeddingProvider = provider;
}

/**
 * Process an embedding update job
 */
export async function processEmbeddingUpdate(
  message: EmbeddingUpdateMessage
): Promise<void> {
  const { dataSourceId, organizationId, tableName, rowIds, operation } = message;

  // Handle DELETE - remove documents
  if (operation === "delete") {
    for (const rowId of rowIds) {
      await db.delete(documents).where(
        and(
          eq(documents.dataSourceId, dataSourceId),
          sql`${documents.metadata}->>'recordId' = ${rowId}`
        )
      );
    }
    return;
  }

  // Get data source config
  const [source] = await db
    .select()
    .from(dataSources)
    .where(eq(dataSources.id, dataSourceId))
    .limit(1);

  if (!source) {
    console.error(`[EmbeddingHandler] Data source not found: ${dataSourceId}`);
    return;
  }

  const config = source.config as DatabaseDataSourceConfig | null;
  if (!config?.tableName || !config?.contentColumns) {
    console.error(`[EmbeddingHandler] Invalid config for data source: ${dataSourceId}`);
    return;
  }

  const idColumn = config.idColumn ?? "id";

  // Fetch rows from source table
  const rows = await fetchRows(tableName, idColumn, rowIds);
  if (rows.length === 0) {
    return;
  }

  // Generate embeddings
  const texts = rows.map((row) => serializeRow(row, config.contentColumns));
  const embeddings = await generateEmbeddings(texts);

  // Upsert documents
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!row) continue;
    const rowId = String(row[idColumn]);
    const content = texts[i];
    const embedding = embeddings[i];

    if (!embedding) continue;

    const metadata = {
      tableName,
      recordId: rowId,
      ...(config.metadataColumns
        ? Object.fromEntries(config.metadataColumns.map((col) => [col, row[col]]))
        : {}),
    };

    // Check if document exists
    const [existing] = await db
      .select({ id: documents.id })
      .from(documents)
      .where(
        and(
          eq(documents.dataSourceId, dataSourceId),
          sql`${documents.metadata}->>'recordId' = ${rowId}`
        )
      )
      .limit(1);

    if (existing) {
      await db
        .update(documents)
        .set({
          content,
          metadata,
          embedding,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(documents.id, existing.id));
    } else {
      await db.insert(documents).values({
        dataSourceId,
        organizationId,
        appId: source.appId,
        collection: tableName,
        name: `${tableName.split(".").pop()}_${rowId}`,
        content,
        metadata,
        embedding,
        createdBy: message.userId ?? source.createdBy,
      });
    }
  }

  console.log(`[EmbeddingHandler] ${operation} ${rows.length} docs for ${tableName}`);
}

/**
 * Fetch rows from a table by IDs
 */
async function fetchRows(
  tableName: string,
  idColumn: string,
  rowIds: string[]
): Promise<Record<string, unknown>[]> {
  if (rowIds.length === 0) return [];

  // Escape IDs to prevent SQL injection
  const escapedIds = rowIds.map((id) => `'${id.replace(/'/g, "''")}'`).join(", ");

  const result = await db.execute(
    sql.raw(`SELECT * FROM ${tableName} WHERE ${idColumn} IN (${escapedIds})`)
  );

  return result.rows as Record<string, unknown>[];
}

/**
 * Serialize a row to text for embedding
 */
function serializeRow(row: Record<string, unknown>, contentColumns: string[]): string {
  const parts: string[] = [];

  for (const col of contentColumns) {
    const value = row[col];
    if (value != null && value !== "") {
      parts.push(`${col}: ${String(value)}`);
    }
  }

  return parts.join("\n");
}

/**
 * Generate embeddings for texts
 */
async function generateEmbeddings(texts: string[]): Promise<(number[] | null)[]> {
  if (!embeddingProvider) {
    console.warn("[EmbeddingHandler] No embedding provider configured, skipping");
    return texts.map(() => null);
  }

  try {
    return await embeddingProvider.embedBatch(texts);
  } catch (error) {
    console.error("[EmbeddingHandler] Embedding generation failed:", error);
    return texts.map(() => null);
  }
}
