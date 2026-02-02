/**
 * Result Reranking Support
 * Plug in Cohere, cross-encoders, or LLM-based reranking
 */

import type { KbResult } from "./types";

export interface Reranker {
  rerank: (query: string, results: KbResult[]) => Promise<KbResult[]>;
}

/**
 * Apply a reranker to existing results
 * Returns reranked results with updated scores
 */
export async function applyRerank(
  reranker: Reranker | undefined,
  queryText: string,
  results: KbResult[],
): Promise<KbResult[]> {
  if (!reranker || results.length === 0) return results;
  return reranker.rerank(queryText, results);
}

/**
 * Example Cohere reranker implementation
 *
 * Usage:
 * ```typescript
 * import { CohereClient } from 'cohere-ai';
 *
 * const cohere = new CohereClient({ token: process.env.COHERE_API_KEY });
 *
 * const cohereReranker: Reranker = {
 *   rerank: async (query, results) => {
 *     const response = await cohere.rerank({
 *       query,
 *       documents: results.map(r => r.content),
 *       topN: results.length,
 *       model: 'rerank-english-v3.0',
 *     });
 *
 *     return response.results.map(r => ({
 *       ...results[r.index],
 *       score: r.relevanceScore,
 *     }));
 *   }
 * };
 * ```
 */

/**
 * Simple score-based reranker (no external API)
 * Combines semantic score with metadata boosting
 */
export function createMetadataBoostReranker(
  boosts: Record<string, number>
): Reranker {
  return {
    rerank: async (_query, results) => {
      return results
        .map(result => {
          let boost = 1.0;

          // Apply metadata boosts
          for (const [key, value] of Object.entries(boosts)) {
            if (result.metadata[key]) {
              boost *= value;
            }
          }

          return {
            ...result,
            score: result.score * boost,
          };
        })
        .sort((a, b) => b.score - a.score);
    }
  };
}
