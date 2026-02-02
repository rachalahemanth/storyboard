/**
 * Search Module
 *
 * Provides two search implementations for A/B testing:
 * - searchDirect: Raw pgvector search using SQL
 * - searchSemantic: KB-based semantic search with caching
 *
 * Both return the same SearchResult format for easy comparison.
 */

export { searchDirect, hydrateResults } from "./direct";
export { searchSemantic } from "./semantic";
export type { SearchResult, SearchOptions } from "./types";
