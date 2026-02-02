/**
 * Embedding Update Handler
 *
 * Processes embedding update jobs triggered by data mutations.
 * Handles INSERT, UPDATE, and DELETE operations on embeddings.
 */

import { db } from "../../../db/client";
import { dataSources, dataDocuments } from "../../../db/schema";
import { eq, and, sql } from "drizzle-orm";
import type { EmbeddingUpdateMessage } from "../../queue";
import { createConnector } from "../../data/ingestion/connectors";
import { serializeForEmbedding, buildLookupMetaMap, buildDocumentMetadata } from "./serialize";
import { instantiateKbContext } from "../../data/context";
import { logger } from "../../utils/logger";
import { kbQueryCache } from "../../utils/cache";

/**
 * Process an embedding update job
 */
export async function processEmbeddingUpdate(
  message: EmbeddingUpdateMessage
): Promise<void> {
  const { dataSourceId, tableName, rowIds, operation } = message;

  // Handle DELETE: remove documents
  if (operation === "delete") {
    // Get applicationId for cache invalidation
    const [source] = await db.select({ applicationId: dataSources.applicationId })
      .from(dataSources).where(eq(dataSources.id, dataSourceId)).limit(1);

    for (const rowId of rowIds) {
      await db.delete(dataDocuments)
        .where(and(
          eq(dataDocuments.dataSourceId, dataSourceId),
          sql`metadata->>'tableName' = ${tableName}`,
          sql`metadata->>'recordId' = ${rowId}`
        ));
    }

    // Clear KB cache after deleting embeddings
    if (source?.applicationId) {
      kbQueryCache.clearApp(source.applicationId);
    }
    return;
  }

  // INSERT or UPDATE: regenerate embeddings
  const [source] = await db
    .select()
    .from(dataSources)
    .where(eq(dataSources.id, dataSourceId))
    .limit(1);

  if (!source) {
    logger.error("EmbeddingSync", `Data source not found: ${dataSourceId}`);
    return;
  }

  const syncConfig = source.syncConfig as any;
  const tableConfig = syncConfig?.tables?.find((t: any) => t.tableName === tableName);

  if (!tableConfig) {
    logger.warn("EmbeddingSync", `Table "${tableName}" not configured for embedding sync`);
    return;
  }

  const lookupMetaMap = buildLookupMetaMap(syncConfig);

  const connector = createConnector({
    type: source.type as any,
    name: source.name,
    connection: source.connection as any,
  });

  await connector.connect();

  try {
    const idField = tableConfig.idField || "id";
    const escapedIds = rowIds.map(id => `'${id.replace(/'/g, "''")}'`).join(", ");
    const query = `SELECT * FROM ${tableName} WHERE ${idField} IN (${escapedIds})`;
    const records = await connector.query(query);

    const kbCtx = instantiateKbContext();

    let created = 0;
    let updated = 0;

    for (const record of records) {
      // Prefer actual ID from data over synthetic record.id
      const rowId = record.data?.[idField]?.toString() || record.id?.toString();
      if (!rowId) continue;

      const rowData = record.data || record;
      const content = serializeForEmbedding(rowData, tableConfig.contentFields);
      const textToEmbed = content.substring(0, 8000).toLowerCase();
      const embedding = await kbCtx.embedText(textToEmbed);

      const metadata = buildDocumentMetadata(tableName, rowId, lookupMetaMap);

      const existing = await db
        .select({ id: dataDocuments.id })
        .from(dataDocuments)
        .where(and(
          eq(dataDocuments.dataSourceId, dataSourceId),
          sql`metadata->>'tableName' = ${tableName}`,
          sql`metadata->>'recordId' = ${rowId}`
        ))
        .limit(1);

      if (existing.length > 0) {
        await db.update(dataDocuments)
          .set({
            content,
            metadata,
            embedding,
            updatedAt: new Date().toISOString(),
          })
          .where(eq(dataDocuments.id, existing[0].id));
        updated++;
      } else {
        await db.insert(dataDocuments).values({
          dataSourceId,
          collection: tableName,
          organizationId: source.organizationId,
          appId: source.appId,
          name: `${tableName}_${rowId}`,
          content,
          metadata,
          embedding,
          createdBy: message.userId,
        });
        created++;
      }
    }

  } finally {
    await connector.disconnect();
  }

  // Clear KB cache after updating embeddings
  if (source?.applicationId) {
    kbQueryCache.clearApp(source.applicationId);
  }
}
