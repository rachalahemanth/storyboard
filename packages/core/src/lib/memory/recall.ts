/**
 * Memory Recall System
 *
 * Semantic search over memories using pgvector.
 * Returns relevant facts for injection into the orchestrator's system prompt.
 */

import { db } from "../../db/client";
import { sql, and, eq, inArray, desc } from "drizzle-orm";
import { embedMany } from "ai";
import { openai } from "@ai-sdk/openai";
import { memories, type Memory } from "../../db/schema/memory";
import { logger } from "../../lib/utils/logger";

// ============================================================
// TYPES
// ============================================================

export interface RecallOptions {
  /** Application to search within */
  applicationId: string;
  /** Optional: limit to specific entity types */
  entityTypes?: string[];
  /** Optional: limit to specific entity IDs */
  entityIds?: string[];
  /** Maximum memories to return (default: 10) */
  limit?: number;
  /** Minimum similarity score 0-1 (default: 0.5) */
  minScore?: number;
}

export interface RecalledMemory {
  id: string;
  entityType: string;
  entityId: string;
  fact: string;
  confidence: number;
  similarity: number;
  sourceType: "audit" | "note";
  createdAt: string;
}

// ============================================================
// MAIN RECALL FUNCTION
// ============================================================

/**
 * Recall relevant memories based on a query
 *
 * @param query - The search query (e.g., user message, context)
 * @param options - Search options (applicationId required)
 * @returns Array of relevant memories sorted by similarity
 */
export async function recallMemories(
  query: string,
  options: RecallOptions
): Promise<RecalledMemory[]> {
  const {
    applicationId,
    entityTypes,
    entityIds,
    limit = 10,
    minScore = 0.5,
  } = options;

  if (!query || query.trim().length < 3) {
    return [];
  }

  logger.info("MemoryRecall", "Searching memories", {
    applicationId,
    queryLength: query.length,
    entityTypes,
    limit,
  });

  try {
    // Generate embedding for query
    const queryEmbedding = await generateQueryEmbedding(query);
    if (!queryEmbedding) {
      logger.warn("MemoryRecall", "Failed to generate query embedding");
      return [];
    }

    // Build WHERE conditions
    const conditions = [
      eq(memories.applicationId, applicationId),
      sql`${memories.embedding} IS NOT NULL`,
    ];

    if (entityTypes && entityTypes.length > 0) {
      conditions.push(inArray(memories.entityType, entityTypes));
    }

    if (entityIds && entityIds.length > 0) {
      conditions.push(inArray(memories.entityId, entityIds));
    }

    // Format embedding for pgvector
    const embeddingStr = `'[${queryEmbedding.join(",")}]'::vector`;

    // Execute vector similarity search
    const results = await db
      .select({
        id: memories.id,
        entityType: memories.entityType,
        entityId: memories.entityId,
        fact: memories.fact,
        confidence: memories.confidence,
        sourceType: memories.sourceType,
        createdAt: memories.createdAt,
        distance: sql<number>`(${memories.embedding} <=> ${sql.raw(embeddingStr)})`,
      })
      .from(memories)
      .where(and(...conditions))
      .orderBy(sql`(${memories.embedding} <=> ${sql.raw(embeddingStr)})`)
      .limit(limit * 2); // Fetch extra to filter by score

    // Convert distance to similarity and filter
    const filtered = results
      .map((r) => ({
        id: r.id,
        entityType: r.entityType,
        entityId: r.entityId,
        fact: r.fact,
        confidence: r.confidence ?? 1.0,
        sourceType: r.sourceType,
        createdAt: r.createdAt,
        similarity: 1 - (r.distance || 0),
      }))
      .filter((r) => r.similarity >= minScore)
      .slice(0, limit);

    logger.info("MemoryRecall", "Recall complete", {
      found: filtered.length,
      topScore: filtered[0]?.similarity,
    });

    return filtered;
  } catch (error) {
    logger.error("MemoryRecall", "Recall failed", error);
    return [];
  }
}

/**
 * Recall memories for a specific entity
 *
 * @param entityType - Type of entity (e.g., "user", "contact")
 * @param entityId - ID of the entity
 * @param options - Additional options
 */
export async function recallEntityMemories(
  entityType: string,
  entityId: string,
  options: Omit<RecallOptions, "entityTypes" | "entityIds"> & { query?: string }
): Promise<RecalledMemory[]> {
  const { applicationId, query, limit = 20 } = options;

  // If no query, return most recent memories for entity
  if (!query) {
    const results = await db
      .select({
        id: memories.id,
        entityType: memories.entityType,
        entityId: memories.entityId,
        fact: memories.fact,
        confidence: memories.confidence,
        sourceType: memories.sourceType,
        createdAt: memories.createdAt,
      })
      .from(memories)
      .where(
        and(
          eq(memories.applicationId, applicationId),
          eq(memories.entityType, entityType),
          eq(memories.entityId, entityId)
        )
      )
      .orderBy(desc(memories.createdAt))
      .limit(limit);

    return results.map((r) => ({
      ...r,
      confidence: r.confidence ?? 1.0,
      similarity: 1.0, // No similarity search performed
    }));
  }

  // With query, use semantic search scoped to entity
  return recallMemories(query, {
    applicationId,
    entityTypes: [entityType],
    entityIds: [entityId],
    limit,
  });
}

/**
 * Format recalled memories for injection into system prompt
 */
export function formatMemoriesForPrompt(memories: RecalledMemory[]): string {
  if (memories.length === 0) {
    return "";
  }

  // Group by entity
  const byEntity = new Map<string, RecalledMemory[]>();
  for (const memory of memories) {
    const key = `${memory.entityType}:${memory.entityId}`;
    const existing = byEntity.get(key) || [];
    existing.push(memory);
    byEntity.set(key, existing);
  }

  const sections: string[] = [];

  for (const [key, entityMemories] of byEntity) {
    const [entityType, entityId] = key.split(":");
    const facts = entityMemories.map((m) => `- ${m.fact}`).join("\n");
    sections.push(`### ${entityType}: ${entityId}\n${facts}`);
  }

  return `## Relevant Memories\n\n${sections.join("\n\n")}`;
}

// ============================================================
// HELPERS
// ============================================================

/**
 * Generate embedding for a query string
 */
async function generateQueryEmbedding(query: string): Promise<number[] | null> {
  try {
    const normalizedQuery = query.substring(0, 8000).toLowerCase();
    const { embeddings } = await embedMany({
      model: openai.embedding("text-embedding-3-small"),
      values: [normalizedQuery],
      experimental_telemetry: {
        isEnabled: true,
        functionId: "memory-recall-embed",
        recordInputs: false,
        recordOutputs: false,
      },
    });
    return Array.from(embeddings[0]);
  } catch (error) {
    logger.error("MemoryRecall", "Embedding generation failed", error);
    return null;
  }
}
