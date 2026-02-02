/**
 * Search Types
 *
 * Shared types for both direct pgvector and semantic KB search implementations.
 */

export interface SearchResult<T> {
  record: T;
  score: number; // 0-1, higher is better
}

export interface SearchOptions {
  limit?: number;
  threshold?: number;
}
