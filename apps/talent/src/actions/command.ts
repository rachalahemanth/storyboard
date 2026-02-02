"use server";

import { searchCandidates, searchJobs } from "./search";

export type SearchResult = {
  type: "candidate" | "job";
  id: number;
  title: string;
  subtitle: string;
  score: number;
};

/**
 * Search candidates and jobs using vector search on data.documents
 */
export async function searchAll(query: string): Promise<SearchResult[]> {
  if (!query.trim()) return [];

  try {
    // Search both candidates and jobs in parallel
    const [candidates, jobs] = await Promise.all([
      searchCandidates(query, 5),
      searchJobs(query, 5),
    ]);

    const results: SearchResult[] = [
      ...candidates.map((c) => ({
        type: "candidate" as const,
        id: c.candidateId,
        title: c.name || "Unknown",
        subtitle: c.email || "",
        score: c._score ?? 0,
      })),
      ...jobs.map((j) => ({
        type: "job" as const,
        id: j.jobReqId,
        title: j.title || "Untitled",
        subtitle: j.department || "",
        score: j._score ?? 0,
      })),
    ];

    // Sort by score, return top results
    return results.sort((a, b) => b.score - a.score).slice(0, 10);
  } catch (error) {
    console.error("Search error:", error);
    return [];
  }
}
