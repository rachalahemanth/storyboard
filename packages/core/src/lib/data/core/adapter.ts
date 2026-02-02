/**
 * pgvector Adapter for documents
 */

import { eq, and, sql, inArray } from "drizzle-orm";
import { db } from "../../../db/client";
import { documents, dataSources } from "../../../db/schema";
import type {
  VectorStore,
  MetadataFilterAdapter,
  VectorSearchArgs,
  KbResult,
  KbConditionLeaf,
} from "./types";
import { evaluateOperator } from "./operator-mapper";

/**
 * Normalize metadata to object
 * Handles both JSONB (object) and legacy TEXT (string) formats
 */
function normalizeMetadata(metadata: unknown): Record<string, unknown> {
  if (!metadata) return {};
  if (typeof metadata === "object") return metadata as Record<string, unknown>;
  if (typeof metadata === "string") {
    try {
      return JSON.parse(metadata);
    } catch {
      return {};
    }
  }
  return {};
}

export class PgvectorDocumentStore implements VectorStore {
  async search(args: VectorSearchArgs): Promise<KbResult[]> {
    const { applicationId, dataSourceId, embedding, limit, metadataFilters } = args;

    // Format embedding as pgvector array string
    const embeddingStr = `'[${embedding.join(',')}]'::vector`;

    // Build WHERE conditions
    const conditions = [sql`${documents.embedding} IS NOT NULL`];

    if (dataSourceId) {
      // Search specific data source
      conditions.push(eq(documents.dataSourceId, dataSourceId));
    } else {
      // Search all data sources in the application
      const appSources = await db
        .select({ id: dataSources.id })
        .from(dataSources)
        .where(eq(dataSources.organizationId, applicationId));

      const sourceIds = appSources.map(s => s.id);
      if (sourceIds.length === 0) {
        return []; // No sources in this application
      }
      conditions.push(inArray(documents.dataSourceId, sourceIds));
    }

    // Apply metadata filters directly in the query (e.g., tableName filter)
    if (metadataFilters && metadataFilters.length > 0) {
      for (const leaf of metadataFilters) {
        if (leaf.field.type !== "METADATA") continue;
        const path = leaf.field.path;
        assertSafeMetadataPath(path);
        const condition = buildMetadataCondition(path, leaf.operator, leaf.value);
        if (condition) {
          conditions.push(condition);
        }
      }
    }

    const results = await db
      .select({
        id: documents.id,
        dataSourceId: documents.dataSourceId,
        name: documents.name,
        content: documents.content,
        fileUrl: documents.fileUrl,
        fileType: documents.fileType,
        metadata: documents.metadata,
        distance: sql<number>`(${documents.embedding} <=> ${sql.raw(embeddingStr)})`,
      })
      .from(documents)
      .where(and(...conditions))
      .orderBy(sql`(${documents.embedding} <=> ${sql.raw(embeddingStr)})`)
      .limit(limit);

    return results.map((doc) => ({
      id: doc.id,
      dataSourceId: doc.dataSourceId,
      applicationId, // Pass through from args
      content: doc.content || "",
      metadata: normalizeMetadata(doc.metadata),
      score: 1 - (doc.distance || 0),
      name: doc.name,
      fileUrl: doc.fileUrl || undefined,
      fileType: doc.fileType || undefined,
    }));
  }
}

/**
 * Build SQL condition for metadata filter
 */
function buildMetadataCondition(path: string, operator: string, value: unknown) {
  switch (operator) {
    case "EQUALS":
      return sql`${documents.metadata}->>${sql.raw(`'${path}'`)} = ${String(value)}`;
    case "NOT_EQUALS":
      return sql`${documents.metadata}->>${sql.raw(`'${path}'`)} != ${String(value)}`;
    case "IN":
      if (Array.isArray(value)) {
        return sql`${documents.metadata}->>${sql.raw(`'${path}'`)} IN (${sql.join(value.map((v) => sql`${String(v)}`), sql`, `)})`;
      }
      return null;
    case "NOT_IN":
      if (Array.isArray(value)) {
        return sql`${documents.metadata}->>${sql.raw(`'${path}'`)} NOT IN (${sql.join(value.map((v) => sql`${String(v)}`), sql`, `)})`;
      }
      return null;
    case "LIKE":
      return sql`${documents.metadata}->>${sql.raw(`'${path}'`)} ILIKE ${String(value)}`;
    case "NOT_LIKE":
      return sql`${documents.metadata}->>${sql.raw(`'${path}'`)} NOT ILIKE ${String(value)}`;
    case "CONTAINS":
      // Check if JSONB array contains a value
      return sql`${documents.metadata}->${sql.raw(`'${path}'`)} @> ${JSON.stringify([value])}::jsonb`;
    default:
      return null;
  }
}

export class DrizzleMetadataAdapter implements MetadataFilterAdapter {
  async fetchAllWithMetadata(
    applicationId: string,
    dataSourceId: string | undefined,
    leaves: KbConditionLeaf[],
    limit: number
  ): Promise<KbResult[]> {
    leaves.forEach((leaf) => {
      if (leaf.field.type === "METADATA") {
        assertSafeMetadataPath(leaf.field.path);
      }
    });

    const conditions = [];

    // Filter by data source(s)
    if (dataSourceId) {
      conditions.push(eq(documents.dataSourceId, dataSourceId));
    } else {
      // Get all data sources for this application
      const appSources = await db
        .select({ id: dataSources.id })
        .from(dataSources)
        .where(eq(dataSources.organizationId, applicationId));

      const sourceIds = appSources.map(s => s.id);
      if (sourceIds.length === 0) {
        return []; // No sources in this application
      }
      conditions.push(inArray(documents.dataSourceId, sourceIds));
    }

    for (const leaf of leaves) {
      if (leaf.field.type !== "METADATA") continue;

      const path = leaf.field.path;
      const value = leaf.value;

      switch (leaf.operator) {
        case "EQUALS":
          conditions.push(sql`${jsonExtract(path)} = ${String(value)}`);
          break;
        case "NOT_EQUALS":
          conditions.push(sql`${jsonExtract(path)} != ${String(value)}`);
          break;
        case "IN":
          if (Array.isArray(value)) {
            conditions.push(
              sql`${jsonExtract(path)} IN (${sql.join(value.map((v) => sql`${String(v)}`), sql`, `)})`
            );
          }
          break;
        case "NOT_IN":
          if (Array.isArray(value)) {
            conditions.push(
              sql`${jsonExtract(path)} NOT IN (${sql.join(value.map((v) => sql`${String(v)}`), sql`, `)})`
            );
          }
          break;
        case "LIKE":
          conditions.push(sql`${jsonExtract(path)} ILIKE ${String(value)}`);
          break;
        case "NOT_LIKE":
          conditions.push(sql`${jsonExtract(path)} NOT ILIKE ${String(value)}`);
          break;
        case "GT":
          if (typeof value === "number") {
            conditions.push(sql`${jsonExtract(path)}::numeric > ${value}`);
          }
          break;
        case "GTE":
          if (typeof value === "number") {
            conditions.push(sql`${jsonExtract(path)}::numeric >= ${value}`);
          }
          break;
        case "LT":
          if (typeof value === "number") {
            conditions.push(sql`${jsonExtract(path)}::numeric < ${value}`);
          }
          break;
        case "LTE":
          if (typeof value === "number") {
            conditions.push(sql`${jsonExtract(path)}::numeric <= ${value}`);
          }
          break;
        case "CONTAINS":
          // Check if JSONB array contains a value
          // Uses PostgreSQL's @> operator for JSONB containment
          conditions.push(
            sql`${documents.metadata}->${sql.raw(`'${path}'`)} @> ${JSON.stringify([value])}::jsonb`
          );
          break;
      }
    }

    const results = await db
      .select({
        id: documents.id,
        dataSourceId: documents.dataSourceId,
        name: documents.name,
        content: documents.content,
        fileUrl: documents.fileUrl,
        fileType: documents.fileType,
        metadata: documents.metadata,
      })
      .from(documents)
      .where(and(...conditions))
      .limit(limit);

    return results.map((doc) => ({
      id: doc.id,
      dataSourceId: doc.dataSourceId,
      applicationId, // Pass through from args
      content: doc.content || "",
      metadata: normalizeMetadata(doc.metadata),
      score: 1.0,
      name: doc.name,
      fileUrl: doc.fileUrl || undefined,
      fileType: doc.fileType || undefined,
    }));
  }

  async filterByMetadata(
    applicationId: string,
    dataSourceId: string | undefined,
    candidates: KbResult[],
    leaves: KbConditionLeaf[]
  ): Promise<KbResult[]> {
    leaves.forEach((leaf) => {
      if (leaf.field.type === "METADATA") {
        assertSafeMetadataPath(leaf.field.path);
      }
    });
    // Note: applicationId and dataSourceId not used here since we're just filtering candidates in-memory
    return candidates.filter((doc) => this.matchesAllMetadataLeaves(doc, leaves));
  }

  private matchesAllMetadataLeaves(doc: KbResult, leaves: KbConditionLeaf[]): boolean {
    return leaves.every((leaf) => {
      if (leaf.field.type !== "METADATA") return true;

      const path = leaf.field.path;
      const actualValue = this.getNestedValue(doc.metadata, path);

      return this.evaluateOperator(leaf.operator, actualValue, leaf.value);
    });
  }

  private getNestedValue(obj: Record<string, unknown>, path: string): unknown {
    return path.split(".").reduce((acc, key) => {
      if (acc && typeof acc === "object" && key in acc) {
        return (acc as Record<string, unknown>)[key];
      }
      return undefined;
    }, obj as unknown);
  }

  // Uses centralized evaluateOperator from operator-mapper
  private evaluateOperator(operator: string, actualValue: unknown, expectedValue: unknown): boolean {
    return evaluateOperator(operator, actualValue, expectedValue);
  }

  private parseMetadata(metadata: string | null): Record<string, unknown> {
    if (!metadata) return {};
    try {
      return typeof metadata === "string" ? JSON.parse(metadata) : metadata;
    } catch {
      return {};
    }
  }
}

function jsonExtract(path: string) {
  // metadata is now JSONB, so we can use ->> directly
  return sql`${documents.metadata}->>${sql.raw(`'${path}'`)}`;
}

function assertSafeMetadataPath(path: string): void {
  const SAFE = /^[A-Za-z0-9_.]+$/;
  if (!SAFE.test(path)) {
    throw new Error(`Unsafe metadata path: ${path}`);
  }
}
