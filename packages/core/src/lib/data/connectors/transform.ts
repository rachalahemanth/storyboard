/**
 * Record Transformation Utilities
 *
 * Transforms structured data records into text for embedding and search.
 */

import type { DataRecord, IngestionMapping } from "../../data/ingestion/connectors/types";

/**
 * Transform a structured data record into searchable text.
 * Used by sync handlers to prepare records for embedding.
 */
export function transformRecordToText(
  record: DataRecord,
  mapping: IngestionMapping
): string {
  const { data } = record;
  const { contentFields, template } = mapping;

  // If custom template provided, use it
  if (template) {
    let text = template;
    Object.entries(data).forEach(([key, value]) => {
      text = text.replace(new RegExp(`\\{${key}\\}`, "g"), String(value || ""));
    });
    return text;
  }

  // Otherwise, concatenate content fields
  const textParts: string[] = [];

  for (const field of contentFields) {
    const value = data[field];
    if (value !== null && value !== undefined) {
      textParts.push(`${field}: ${String(value)}`);
    }
  }

  return textParts.join("\n");
}

/**
 * Extract metadata from a record based on mapping configuration.
 */
export function extractRecordMetadata(
  record: DataRecord,
  mapping: IngestionMapping
): Record<string, unknown> {
  const { data, metadata: recordMetadata } = record;
  const { metadataFields = [] } = mapping;

  const extractedMetadata: Record<string, unknown> = {
    sourceRecordId: record.id,
    ...recordMetadata,
  };

  for (const field of metadataFields) {
    if (data[field] !== undefined) {
      extractedMetadata[field] = data[field];
    }
  }

  return extractedMetadata;
}

/**
 * Serialize record data to a simple key: value format for embedding.
 * Similar to transformRecordToText but without mapping - uses all fields.
 */
export function serializeRecord(data: Record<string, unknown>): string {
  const parts: string[] = [];

  for (const [key, value] of Object.entries(data)) {
    if (value !== null && value !== undefined) {
      parts.push(`${key}: ${String(value)}`);
    }
  }

  return parts.join("\n");
}
