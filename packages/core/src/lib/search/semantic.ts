/**
 * Semantic KB Search
 *
 * Knowledge base search using the KB query engine with caching,
 * adaptive thresholds, and structured condition building.
 */

import { executeKbQuery } from "../data/query/kb";
import { instantiateKbContext } from "../data/context";
import type { KbQuery, KbCondition } from "../data/core/types";
import type { SearchResult, SearchOptions } from "./types";

/**
 * Semantic search using KB query engine
 *
 * Uses the full KB query infrastructure including:
 * - Query caching (scoped by applicationId)
 * - Embedding caching
 * - Adaptive thresholds
 *
 * @param query - Search query text
 * @param tableName - Table name filter (e.g., 'ta.candidates', 'ta.job_requisitions')
 * @param applicationId - Application ID for caching and scoping
 * @param options - Search options (limit, threshold)
 * @returns Array of { recordId, score } ordered by relevance
 */
export async function searchSemantic<T extends { id: number } = { id: number }>(
  query: string,
  tableName: string,
  applicationId: string,
  options?: SearchOptions
): Promise<SearchResult<{ id: number }>[]> {
  const limit = options?.limit ?? 20;
  const threshold = options?.threshold ?? 0;

  if (!query.trim()) return [];

  // Create KB context
  const kbContext = instantiateKbContext();

  // Build KB query with semantic match on content and tableName filter
  const condition: KbCondition = {
    kind: "AND",
    items: [
      {
        kind: "LEAF",
        leaf: {
          field: { type: "CONTENT" },
          operator: "SEMANTIC_MATCH",
          value: query,
        },
      },
      {
        kind: "LEAF",
        leaf: {
          field: { type: "METADATA", path: "tableName" },
          operator: "EQUALS",
          value: tableName,
        },
      },
    ],
  };

  const kbQuery: KbQuery = {
    applicationId,
    condition,
    limit,
  };

  // Execute KB query
  const results = await executeKbQuery(kbContext, kbQuery);

  // Convert to SearchResult format
  return results
    .map((r) => ({
      record: { id: Number(r.metadata.recordId) } as { id: number },
      score: r.score,
    }))
    .filter((r) => !isNaN(r.record.id) && r.score >= threshold);
}

/**
 * Hydrate semantic search results with full records
 *
 * Same as direct search hydration - takes search results and fetches full records.
 * Re-exported for convenience when using semantic search.
 */
export { hydrateResults } from "./direct";
