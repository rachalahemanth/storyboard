/**
 * Memory Extraction Handler
 *
 * Processes memory extraction jobs from the queue.
 * Sources: audit triggers (table changes) and notes.
 * Extracts facts, generates embeddings, and stores memories with deduplication.
 */

import { db } from "../../db/client";
import { eq, and, sql } from "drizzle-orm";
import { embedMany } from "ai";
import { openai } from "@ai-sdk/openai";
import { memories, type NewMemory } from "../../db/schema/memory";
import {
  extractMemories,
  type ExtractedMemory,
  type ExtractedProcess,
} from "./extractor";
import type { MemoryExtractionMessage } from "../../lib/queue";
import { logger } from "../../lib/utils/logger";

// ============================================================
// CONFIGURATION
// ============================================================

/** Similarity threshold for deduplication (0-1, higher = stricter) */
const DEDUP_SIMILARITY_THRESHOLD = 0.92;

/** Maximum existing memories to check for deduplication */
const DEDUP_CHECK_LIMIT = 100;

// ============================================================
// TYPES
// ============================================================

interface ProcessResult {
  success: boolean;
  memoriesCreated: number;
  memoriesSkipped: number;
  processesCreated: number;
  error?: string;
}

// ============================================================
// MAIN HANDLER
// ============================================================

/**
 * Process a memory extraction job
 */
export async function processMemoryExtraction(
  message: MemoryExtractionMessage
): Promise<ProcessResult> {
  const { applicationId, source } = message;

  logger.info("MemoryWorker", `Processing ${source.type} memory extraction`, {
    applicationId,
    source,
  });

  try {
    if (source.type === "audit") {
      return await processMemory(
        applicationId,
        message.entityType || source.tableName,
        message.entityId || source.rowId,
        message.content || "",
        { sourceType: "audit", auditId: `${source.tableSchema}.${source.tableName}:${source.rowId}` }
      );
    }

    if (source.type === "note") {
      return await processMemory(
        applicationId,
        message.entityType || source.entityTable,
        message.entityId || source.entityId,
        message.content || "",
        { sourceType: "note", noteId: source.noteId }
      );
    }

    logger.warn("MemoryWorker", "Unknown source type", { source });
    return {
      success: false,
      memoriesCreated: 0,
      memoriesSkipped: 0,
      processesCreated: 0,
      error: "Unknown source type",
    };
  } catch (error) {
    logger.error("MemoryWorker", "Memory extraction failed", { error, source });
    return {
      success: false,
      memoriesCreated: 0,
      memoriesSkipped: 0,
      processesCreated: 0,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

// ============================================================
// MEMORY PROCESSING
// ============================================================

/**
 * Extract memories from trigger-based sources (audit records or notes).
 * Content is pre-extracted by the PostgreSQL trigger.
 */
async function processMemory(
  applicationId: string,
  entityType: string,
  entityId: string,
  content: string,
  source:
    | { sourceType: "audit"; auditId: string }
    | { sourceType: "note"; noteId: number }
): Promise<ProcessResult> {
  if (!content || content.trim().length < 50) {
    logger.info("MemoryWorker", "Content too short, skipping", {
      entityType,
      entityId,
      contentLength: content?.length || 0,
    });
    return { success: true, memoriesCreated: 0, memoriesSkipped: 0, processesCreated: 0 };
  }

  // Extract memories from content
  const extraction = await extractMemories({
    content,
    contentType: source.sourceType === "note" ? "conversation" : "document",
    context: {
      documentName: `${entityType}:${entityId}`,
    },
  });

  // Build source info for storage
  const sourceInfo =
    source.sourceType === "audit"
      ? { sourceType: "audit" as const, auditId: source.auditId }
      : { sourceType: "note" as const, noteId: source.noteId };

  // Override entity info from extraction with the actual entity
  const memoriesWithEntity = extraction.memories.map((m) => ({
    ...m,
    entityType: m.entityType || entityType,
    entityId: m.entityId || entityId,
    entityName: m.entityName || entityId,
  }));

  // Store entity memories with deduplication
  const { created: memoriesCreated, skipped: memoriesSkipped } =
    await storeMemoriesWithDedup(memoriesWithEntity, applicationId, sourceInfo);

  // Store process memories
  const processesCreated = await storeProcessMemories(
    extraction.processes,
    applicationId,
    sourceInfo
  );

  logger.info("MemoryWorker", "Audit/note memories stored", {
    sourceType: source.sourceType,
    entityType,
    entityId,
    memoriesCreated,
    memoriesSkipped,
    processesCreated,
  });

  return { success: true, memoriesCreated, memoriesSkipped, processesCreated };
}

// ============================================================
// STORAGE WITH DEDUPLICATION
// ============================================================

/**
 * Store extracted memories with deduplication
 * Checks for similar existing memories before inserting
 */
async function storeMemoriesWithDedup(
  extractedMemories: ExtractedMemory[],
  applicationId: string,
  source:
    | { sourceType: "audit"; auditId: string }
    | { sourceType: "note"; noteId: number }
): Promise<{ created: number; skipped: number }> {
  if (extractedMemories.length === 0) return { created: 0, skipped: 0 };

  // Generate embeddings for all facts in batch
  const factsToEmbed = extractedMemories.map((m) => m.fact.substring(0, 8000).toLowerCase());

  let embeddings: number[][] = [];
  try {
    const result = await embedMany({
      model: openai.embedding("text-embedding-3-small"),
      values: factsToEmbed,
      experimental_telemetry: {
        isEnabled: true,
        functionId: "memory-embed-facts",
        recordInputs: false,
        recordOutputs: false,
        metadata: {
          applicationId,
          factCount: factsToEmbed.length,
        },
      },
    });
    embeddings = result.embeddings.map((e) => Array.from(e));
  } catch (error) {
    logger.error("MemoryWorker", "Embedding generation failed", { error });
    embeddings = extractedMemories.map(() => []);
  }

  // Check for duplicates and filter
  const uniqueMemories: Array<{ memory: ExtractedMemory; embedding: number[] }> = [];
  let skipped = 0;

  for (let i = 0; i < extractedMemories.length; i++) {
    const memory = extractedMemories[i]!;
    const embedding = embeddings[i] ?? [];

    if (embedding.length === 0) {
      // No embedding, can't dedupe - just add
      uniqueMemories.push({ memory, embedding });
      continue;
    }

    // Check for similar existing memory
    const isDuplicate = await checkForDuplicate(
      applicationId,
      memory.entityType,
      memory.entityId || memory.entityName,
      embedding
    );

    if (isDuplicate) {
      logger.info("MemoryWorker", "Skipping duplicate memory", {
        fact: memory.fact.substring(0, 50),
      });
      skipped++;
    } else {
      uniqueMemories.push({ memory, embedding });
    }
  }

  if (uniqueMemories.length === 0) {
    return { created: 0, skipped };
  }

  // Prepare memory records
  const memoryRecords: NewMemory[] = uniqueMemories.map(({ memory, embedding }) => ({
    appId: applicationId,
    entityType: memory.entityType,
    entityId: memory.entityId || memory.entityName,
    fact: memory.fact,
    embedding: embedding.length > 0 ? embedding : undefined,
    triple: memory.triple,
    sourceType: source.sourceType,
    confidence: memory.confidence,
    ...(source.sourceType === "audit" ? { auditId: source.auditId } : { noteId: source.noteId }),
  }));

  // Insert memories
  const inserted = await db.insert(memories).values(memoryRecords).returning({ id: memories.id });

  return { created: inserted.length, skipped };
}

/**
 * Check if a similar memory already exists
 */
async function checkForDuplicate(
  applicationId: string,
  entityType: string,
  entityId: string,
  embedding: number[]
): Promise<boolean> {
  if (embedding.length === 0) return false;

  const embeddingStr = `'[${embedding.join(",")}]'::vector`;

  // Find most similar existing memory for this entity
  const results = await db
    .select({
      id: memories.id,
      similarity: sql<number>`1 - (${memories.embedding} <=> ${sql.raw(embeddingStr)})`,
    })
    .from(memories)
    .where(
      and(
        eq(memories.appId, applicationId),
        eq(memories.entityType, entityType),
        eq(memories.entityId, entityId),
        sql`${memories.embedding} IS NOT NULL`
      )
    )
    .orderBy(sql`(${memories.embedding} <=> ${sql.raw(embeddingStr)})`)
    .limit(1);

  if (results.length === 0) return false;

  const similarity = results[0]!.similarity;
  return similarity >= DEDUP_SIMILARITY_THRESHOLD;
}

/**
 * Store process memories (workflows, procedures)
 */
async function storeProcessMemories(
  processes: ExtractedProcess[],
  applicationId: string,
  source:
    | { sourceType: "audit"; auditId: string }
    | { sourceType: "note"; noteId: number }
): Promise<number> {
  if (!processes || processes.length === 0) return 0;

  // Convert processes to memory format with entityType = "process"
  const processMemories: ExtractedMemory[] = processes.map((p) => ({
    entityType: "process",
    entityId: null,
    entityName: p.name,
    fact: `${p.description}. Steps: ${p.steps.join("; ")}${p.trigger ? `. Trigger: ${p.trigger}` : ""}`,
    confidence: p.confidence,
  }));

  const { created } = await storeMemoriesWithDedup(processMemories, applicationId, source);
  return created;
}

