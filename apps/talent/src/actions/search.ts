"use server";

import { db } from "@/db/client";
import { jobRequisitions, candidates, applications } from "@/db/schema";
import { inArray, eq, and } from "drizzle-orm";
import {
  searchDirect,
  hydrateResults,
  type SearchResult,
} from "@repo/core/search";
import { requireOrgContext } from "./context";

/**
 * Search jobs using direct postgres vector search
 */
export async function searchJobs(query: string, limit = 20) {
  "use server";

  if (!query.trim()) return [];

  const { organizationId } = await requireOrgContext();

  try {
    // Use core search module for direct pgvector search
    const results = await searchDirect(
      db,
      query,
      "ta.job_requisitions",
      { limit: limit * 2 } // Fetch more to account for org filtering
    );

    if (results.length === 0) return [];

    // Hydrate with full job records, filtered by organization
    const hydrated = await hydrateResults(
      results,
      async (ids) =>
        db
          .select()
          .from(jobRequisitions)
          .where(and(
            inArray(jobRequisitions.jobReqId, ids),
            eq(jobRequisitions.organizationId, organizationId)
          )),
      (job) => job.jobReqId
    );

    // Return with _score for backwards compatibility, limited to requested count
    return hydrated.slice(0, limit).map((r) => ({
      ...r.record,
      _score: r.score,
    }));
  } catch (error) {
    console.error("Search error:", error);
    throw error;
  }
}

/**
 * Search candidates using direct postgres vector search
 */
export async function searchCandidates(query: string, limit = 20) {
  "use server";

  if (!query.trim()) return [];

  const { organizationId } = await requireOrgContext();

  try {
    // Use core search module for direct pgvector search
    const results = await searchDirect(
      db,
      query,
      "ta.candidates",
      { limit: limit * 2 } // Fetch more to account for org filtering
    );

    if (results.length === 0) return [];

    // Hydrate with full candidate records, filtered by organization
    const hydrated = await hydrateResults(
      results,
      async (ids) =>
        db
          .select()
          .from(candidates)
          .where(and(
            inArray(candidates.candidateId, ids),
            eq(candidates.organizationId, organizationId)
          )),
      (candidate) => candidate.candidateId
    );

    // Return with _score for backwards compatibility, limited to requested count
    return hydrated.slice(0, limit).map((r) => ({
      ...r.record,
      _score: r.score,
    }));
  } catch (error) {
    console.error("Search error:", error);
    throw error;
  }
}

/**
 * Get top candidate matches for a job requisition
 * Uses job title + description to find semantically similar candidates
 */
export async function getJobCandidateMatches(
  jobReqId: number,
  limit = 5,
  threshold = 0.15
) {
  "use server";

  const { organizationId } = await requireOrgContext();

  try {
    // Fetch the job by ID, scoped to organization
    const job = await db.query.jobRequisitions.findFirst({
      where: and(
        eq(jobRequisitions.jobReqId, jobReqId),
        eq(jobRequisitions.organizationId, organizationId)
      ),
    });

    if (!job) {
      return [];
    }

    // Get candidate IDs who have already applied to this job
    const existingApplications = await db
      .select({ candidateId: applications.candidateId })
      .from(applications)
      .where(and(
        eq(applications.jobReqId, jobReqId),
        eq(applications.organizationId, organizationId)
      ));

    const appliedCandidateIds = new Set(
      existingApplications
        .map((app) => app.candidateId)
        .filter((id): id is number => id !== null)
    );

    // Combine title and jobText for the search query
    const searchQuery = `${job.title || ""} ${job.jobText || ""}`.trim();

    if (!searchQuery) {
      return [];
    }

    // Search candidates using combined query, fetch more to account for filtering
    // searchCandidates already filters by organization
    const results = await searchCandidates(searchQuery, limit * 2);

    // Filter by threshold, exclude already applied candidates, and return top matches
    return results
      .filter((candidate) => (candidate._score ?? 0) >= threshold)
      .filter((candidate) => !appliedCandidateIds.has(candidate.candidateId))
      .slice(0, limit);
  } catch (error) {
    console.error("Job candidate matching error:", error);
    throw error;
  }
}

/**
 * Get top job matches for a candidate
 * Uses candidate resume text to find semantically similar job requisitions
 */
export async function getCandidateJobMatches(
  candidateId: number,
  limit = 5,
  threshold = 0.15
) {
  "use server";

  const { organizationId } = await requireOrgContext();

  try {
    // Fetch the candidate by ID, scoped to organization
    const candidate = await db.query.candidates.findFirst({
      where: and(
        eq(candidates.candidateId, candidateId),
        eq(candidates.organizationId, organizationId)
      ),
    });

    if (!candidate) {
      return [];
    }

    // Get job IDs that this candidate has already applied to
    const existingApplications = await db
      .select({ jobReqId: applications.jobReqId })
      .from(applications)
      .where(and(
        eq(applications.candidateId, candidateId),
        eq(applications.organizationId, organizationId)
      ));

    const appliedJobIds = new Set(
      existingApplications
        .map((app) => app.jobReqId)
        .filter((id): id is number => id !== null)
    );

    // Use resume text for the search query
    const searchQuery = candidate.resumeText?.trim() || "";

    if (!searchQuery) {
      return [];
    }

    // Search jobs using resume text, fetch more to account for filtering
    // searchJobs already filters by organization
    const results = await searchJobs(searchQuery, limit * 2);

    // Filter by threshold, exclude already applied jobs, and return top matches
    return results
      .filter((job) => (job._score ?? 0) >= threshold)
      .filter((job) => !appliedJobIds.has(job.jobReqId))
      .slice(0, limit);
  } catch (error) {
    console.error("Candidate job matching error:", error);
    throw error;
  }
}
