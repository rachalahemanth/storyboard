/**
 * CDC Event Handler
 *
 * Processes individual change events and applies them to the document store.
 * This is fundamentally different from Sync which does batch reconciliation.
 *
 * Key behaviors:
 * - Idempotent: Same event processed twice = same result
 * - Ordered: Events processed in sequence within a source
 * - Incremental: Only affected documents are touched
 * - Immediate: No batching or scheduling
 */

import { db } from "../../../db/client";
import { dataDocuments } from "../../../db/schema/data";
import { eq, and, sql } from "drizzle-orm";
import { logger } from "../../utils/logger";
import { createHash } from "crypto";
import type {
  CdcEvent,
  CdcProcessResult,
  CdcHandler,
  CdcSourceConfig,
} from "./types";

/**
 * Generate a deterministic UUID v5-style ID from a string.
 * Uses a namespace UUID and SHA-1 hash to create consistent UUIDs.
 */
function generateDeterministicUuid(input: string): string {
  // Namespace UUID for CDC documents (randomly generated, fixed)
  const namespace = "6ba7b810-9dad-11d1-80b4-00c04fd430c8";
  const hash = createHash("sha1")
    .update(namespace + input)
    .digest("hex");

  // Format as UUID v5: xxxxxxxx-xxxx-5xxx-yxxx-xxxxxxxxxxxx
  return [
    hash.substring(0, 8),
    hash.substring(8, 12),
    "5" + hash.substring(13, 16), // version 5
    ((parseInt(hash.substring(16, 18), 16) & 0x3f) | 0x80).toString(16).padStart(2, "0") + hash.substring(18, 20),
    hash.substring(20, 32),
  ].join("-");
}

// ============================================
// Cursor Storage (in-memory for now, should be DB)
// ============================================

const cursorStore = new Map<string, string>();

// ============================================
// Default CDC Handler
// ============================================

/**
 * Default CDC handler implementation.
 * Processes events and writes to dataDocuments table.
 */
export class DefaultCdcHandler implements CdcHandler {
  constructor(private config: CdcSourceConfig) {}

  async processEvent(event: CdcEvent): Promise<CdcProcessResult> {
    const { eventId, operation, record, source, organizationId } = event;

    try {
      // Derive document ID from record
      const recordId = this.extractRecordId(record || event.previousRecord);
      if (!recordId) {
        return {
          success: false,
          eventId,
          error: "Could not extract record ID from event",
        };
      }

      // Generate deterministic UUID from collection + recordId for idempotency
      const documentId = generateDeterministicUuid(`${this.config.mapping.collection}_${recordId}`);

      switch (operation) {
        case "insert":
          await this.handleInsert(event, documentId);
          break;

        case "update":
          await this.handleUpdate(event, documentId);
          break;

        case "delete":
          await this.handleDelete(event, documentId);
          break;
      }

      // Update cursor after successful processing
      if (event.cursor) {
        await this.updateCursor(this.config.id, event.cursor);
      }

      logger.info("CDC", "Processed event", {
        eventId,
        operation,
        documentId,
        source,
      });

      return {
        success: true,
        eventId,
        documentId,
      };
    } catch (error) {
      logger.error("CDC", "Failed to process event", {
        eventId,
        operation,
        error,
      });

      return {
        success: false,
        eventId,
        error: String(error),
      };
    }
  }

  async processBatch(events: CdcEvent[]): Promise<CdcProcessResult[]> {
    // Process events sequentially to maintain order
    const results: CdcProcessResult[] = [];

    for (const event of events) {
      const result = await this.processEvent(event);
      results.push(result);

      // Stop on first failure to maintain consistency
      if (!result.success) {
        logger.warn("CDC", "Batch processing stopped on failure", {
          failedEventId: event.eventId,
          processedCount: results.length,
          totalCount: events.length,
        });
        break;
      }
    }

    return results;
  }

  async getLastCursor(sourceId: string): Promise<string | null> {
    // TODO: Read from database
    return cursorStore.get(sourceId) || null;
  }

  async updateCursor(sourceId: string, cursor: string): Promise<void> {
    // TODO: Persist to database
    cursorStore.set(sourceId, cursor);
  }

  // ============================================
  // Private Methods
  // ============================================

  private extractRecordId(record: Record<string, unknown> | null | undefined): string | null {
    if (!record) return null;

    const idField = this.config.mapping.idField;
    const id = record[idField];

    if (id === null || id === undefined) return null;
    return String(id);
  }

  private serializeContent(record: Record<string, unknown>): string {
    const { contentFields } = this.config.mapping;

    // If contentFields is empty, use all record keys (excluding internal fields)
    const fieldsToUse = contentFields.length > 0
      ? contentFields
      : Object.keys(record).filter(key => !key.startsWith("_") && key !== "id");

    const parts: string[] = [];
    for (const field of fieldsToUse) {
      const value = record[field];
      if (value !== null && value !== undefined) {
        // Handle nested objects/arrays
        const stringValue = typeof value === "object"
          ? JSON.stringify(value)
          : String(value);
        parts.push(`${field}: ${stringValue}`);
      }
    }

    return parts.join("\n");
  }

  private async handleInsert(event: CdcEvent, documentId: string): Promise<void> {
    const record = event.record!;
    const content = this.serializeContent(record);

    // Upsert to handle duplicate events idempotently
    await db
      .insert(dataDocuments)
      .values({
        id: documentId,
        dataSourceId: this.config.dataSourceId,
        collection: this.config.mapping.collection,
        organizationId: event.organizationId,
        name: documentId,
        content,
        metadata: {
          cdcEventId: event.eventId,
          cdcOperation: event.operation,
          cdcTimestamp: event.timestamp,
          cdcSource: event.source,
          recordData: record,
        },
        createdBy: "cdc",
      })
      .onConflictDoUpdate({
        target: [dataDocuments.id],
        set: {
          content,
          metadata: sql`jsonb_set(
            COALESCE(${dataDocuments.metadata}, '{}'::jsonb),
            '{cdcEventId}',
            ${JSON.stringify(event.eventId)}::jsonb
          )`,
          updatedAt: new Date().toISOString(),
        },
      });

    // Queue embedding generation
    await this.queueEmbeddingUpdate(documentId);
  }

  private async handleUpdate(event: CdcEvent, documentId: string): Promise<void> {
    const record = event.record!;
    const content = this.serializeContent(record);

    // Update existing document
    const result = await db
      .update(dataDocuments)
      .set({
        content,
        metadata: sql`jsonb_set(
          jsonb_set(
            COALESCE(${dataDocuments.metadata}, '{}'::jsonb),
            '{cdcEventId}',
            ${JSON.stringify(event.eventId)}::jsonb
          ),
          '{recordData}',
          ${JSON.stringify(record)}::jsonb
        )`,
        embedding: null, // Clear embedding to trigger regeneration
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(dataDocuments.id, documentId),
          eq(dataDocuments.organizationId, event.organizationId)
        )
      )
      .returning({ id: dataDocuments.id });

    // If document didn't exist, insert it
    if (result.length === 0) {
      await this.handleInsert(event, documentId);
      return;
    }

    // Queue embedding regeneration
    await this.queueEmbeddingUpdate(documentId);
  }

  private async handleDelete(event: CdcEvent, documentId: string): Promise<void> {
    // Soft delete or hard delete based on config
    // For now, hard delete
    await db
      .delete(dataDocuments)
      .where(
        and(
          eq(dataDocuments.id, documentId),
          eq(dataDocuments.organizationId, event.organizationId)
        )
      );
  }

  private async queueEmbeddingUpdate(documentId: string): Promise<void> {
    // Queue embedding update via pgmq
    const { send, QUEUES } = await import("@/lib/queue");
    await send(QUEUES.EMBEDDING_UPDATES, {
      tableName: "data_documents",
      operation: "UPDATE",
      documentIds: [documentId],
    });
  }
}

// ============================================
// Factory
// ============================================

/**
 * Create a CDC handler for a source configuration
 */
export function createCdcHandler(config: CdcSourceConfig): CdcHandler {
  return new DefaultCdcHandler(config);
}

// ============================================
// Event Processing Entry Point
// ============================================

/**
 * Process a CDC event for a data source.
 * This is the main entry point called by webhook handlers, triggers, etc.
 */
export async function processCdcEvent(
  dataSourceId: string,
  event: CdcEvent
): Promise<CdcProcessResult> {
  // Get source config from database
  const [source] = await db
    .select()
    .from((await import("@/db/schema")).dataSources)
    .where(eq((await import("@/db/schema")).dataSources.id, dataSourceId))
    .limit(1);

  if (!source) {
    return {
      success: false,
      eventId: event.eventId,
      error: `Data source not found: ${dataSourceId}`,
    };
  }

  // Extract mapping configuration from syncConfig if available
  const syncConfig = source.syncConfig as {
    idField?: string;
    contentFields?: string[];
    collection?: string;
  } | null;

  // Build config from source
  const config: CdcSourceConfig = {
    id: `cdc_${dataSourceId}`,
    dataSourceId,
    type: "webhook", // Default, could be derived from source config
    organizationId: source.organizationId,
    mapping: {
      idField: syncConfig?.idField || "id",
      contentFields: syncConfig?.contentFields || [], // Empty array = use all fields
      collection: syncConfig?.collection || event.source,
    },
  };

  const handler = createCdcHandler(config);
  return handler.processEvent(event);
}
