/**
 * Direct pgvector Search
 *
 * Direct vector search using raw SQL on the data.documents table.
 * Uses cosine distance (<=> operator) for similarity matching.
 */

import { sql } from "drizzle-orm";
import { embed } from "ai";
import { openai } from "@ai-sdk/openai";
import type { SearchResult, SearchOptions } from "./types";

// DrizzleDB type - accepts any drizzle db instance
type DrizzleDB = {
  execute: (query: ReturnType<typeof sql>) => Promise<{ rows: any[] }>;
};

/**
 * Generate embedding for query text
 */
async function generateEmbedding(text: string): Promise<number[]> {
  const { embedding } = await embed({
    model: openai.embedding("text-embedding-3-small"),
    value: text.toLowerCase().trim().slice(0, 8000),
  });
  return embedding;
}

/**
 * Direct pgvector search on documents table
 *
 * Performs raw vector similarity search filtered by tableName metadata.
 * Returns matching record IDs with similarity scores.
 *
 * @param db - Drizzle database instance
 * @param query - Search query text
 * @param tableName - Table name filter (e.g., 'ta.candidates', 'ta.job_requisitions')
 * @param options - Search options (limit, threshold)
 * @returns Array of { recordId, score } ordered by relevance
 */
export async function searchDirect<T extends { id: number } = { id: number }>(
  db: DrizzleDB,
  query: string,
  tableName: string,
  options?: SearchOptions
): Promise<SearchResult<{ id: number }>[]> {
  const limit = options?.limit ?? 20;
  const threshold = options?.threshold ?? 0;

  if (!query.trim()) return [];

  const queryEmbedding = await generateEmbedding(query);
  const embeddingStr = `[${queryEmbedding.join(",")}]`;

  const results = await db.execute(sql`
    SELECT
      d.id,
      d.metadata->>'recordId' as record_id,
      d.content,
      (d.embedding <=> ${embeddingStr}::vector) as distance
    FROM data.documents d
    INNER JOIN data.data_sources ds ON d.data_source_id = ds.id
    WHERE d.embedding IS NOT NULL
      AND d.metadata->>'tableName' = ${tableName}
    ORDER BY d.embedding <=> ${embeddingStr}::vector
    LIMIT ${limit}
  `);

  if (!results.rows || results.rows.length === 0) return [];

  // Convert distance to similarity score (0-1, higher is better)
  return results.rows
    .map((r: any) => ({
      record: { id: Number(r.record_id) } as { id: number },
      score: 1 - Number(r.distance),
    }))
    .filter((r) => !isNaN(r.record.id) && r.score >= threshold);
}

/**
 * Hydrate search results with full records
 *
 * Takes search results and fetches full records from the database.
 * Preserves the original score and ordering.
 *
 * @param results - Search results with record IDs and scores
 * @param fetchRecords - Function to fetch full records by IDs
 * @param getRecordId - Function to get ID from a record (default: r => r.id)
 * @returns Hydrated results with full records and scores
 */
export async function hydrateResults<T>(
  results: SearchResult<{ id: number }>[],
  fetchRecords: (ids: number[]) => Promise<T[]>,
  getRecordId: (record: T) => number = (r: any) => r.id
): Promise<SearchResult<T>[]> {
  if (results.length === 0) return [];

  const ids = results.map((r) => r.record.id);
  const records = await fetchRecords(ids);

  // Create score map
  const scoreMap = new Map<number, number>(
    results.map((r) => [r.record.id, r.score])
  );

  // Map records to results preserving scores
  return records
    .map((record) => ({
      record,
      score: scoreMap.get(getRecordId(record)) ?? 0,
    }))
    .sort((a, b) => b.score - a.score);
}
