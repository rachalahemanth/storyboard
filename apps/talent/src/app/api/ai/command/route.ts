import { createAskHandler, createTools, z } from "@repo/core/ai";
import { searchSemantic, hydrateResults } from "@repo/core/search";
import { getJobCandidateMatches, getCandidateJobMatches } from "@/actions/search";
import {
  getCandidate,
  getApplications,
  getApplication,
  getJob,
} from "@/actions/entities";
import { resolveAgentForOrg } from "@/lib/agents/resolver";
import { withAuth, type AuthContext } from "@repo/core/platform/api";
import { db } from "@/db/client";
import { candidates, jobRequisitions } from "@/db/schema";
import { inArray, eq, and } from "drizzle-orm";

// Entity type configuration for global search
const ENTITY_TYPES = {
  candidate: {
    tableName: "ta.candidates",
    idField: "candidateId",
    displayFields: ["name", "email"],
  },
  job: {
    tableName: "ta.job_requisitions",
    idField: "jobReqId",
    displayFields: ["title", "department", "status"],
  },
} as const;

type EntityType = keyof typeof ENTITY_TYPES;

/**
 * Create tools with organization context
 */
function createToolsWithContext(organizationId: string) {
  return createTools({
    // ===========================================================================
    // GLOBAL SEARCH
    // ===========================================================================

    search: {
      description: `Search across candidates and jobs using semantic search. Returns matching results ranked by relevance with a preview of their content.

Entity types:
- "candidate": Search candidates by skills, experience, name, qualifications. Returns name, email, and resume preview.
- "job": Search job requisitions by title, department, requirements. Returns title, department, status, and job description preview.

The preview field contains enough context to answer most questions without needing to call getCandidate or getJob.`,
      inputSchema: z.object({
        query: z.string().describe("Search query - what you're looking for"),
        entityType: z.enum(["candidate", "job"]).optional().describe("Filter by entity type. Omit to search all."),
        limit: z.number().optional().default(10).describe("Maximum results to return"),
      }),
      execute: (async (params: unknown) => {
        const { query, entityType, limit } = params as {
          query: string;
          entityType?: EntityType;
          limit?: number;
        };

        const entityTypes: EntityType[] = entityType
          ? [entityType]
          : ["candidate", "job"];

        const results: Array<{
          entityType: string;
          id: number;
          title: string;
          subtitle: string;
          preview: string;
          score: number;
        }> = [];

        // Search each entity type
        for (const type of entityTypes) {
          const config = ENTITY_TYPES[type];

          const searchResults = await searchSemantic(
            query,
            config.tableName,
            organizationId,
            { limit: limit ?? 10 }
          );

          if (searchResults.length === 0) continue;

          // Hydrate based on entity type
          if (type === "candidate") {
            const hydrated = await hydrateResults(
              searchResults,
              async (ids) =>
                db
                  .select()
                  .from(candidates)
                  .where(and(
                    inArray(candidates.candidateId, ids),
                    eq(candidates.organizationId, organizationId)
                  )),
              (c) => c.candidateId
            );

            for (const r of hydrated) {
              results.push({
                entityType: "candidate",
                id: r.record.candidateId,
                title: r.record.name || "Unknown",
                subtitle: r.record.email || "",
                preview: r.record.resumeText?.slice(0, 300) || "",
                score: r.score,
              });
            }
          } else if (type === "job") {
            const hydrated = await hydrateResults(
              searchResults,
              async (ids) =>
                db
                  .select()
                  .from(jobRequisitions)
                  .where(and(
                    inArray(jobRequisitions.jobReqId, ids),
                    eq(jobRequisitions.organizationId, organizationId)
                  )),
              (j) => j.jobReqId
            );

            for (const r of hydrated) {
              results.push({
                entityType: "job",
                id: r.record.jobReqId,
                title: r.record.title || "Untitled",
                subtitle: `${r.record.department || ""} • ${r.record.status || ""}`.trim(),
                preview: r.record.jobText?.slice(0, 300) || "",
                score: r.score,
              });
            }
          }
        }

        // Sort by score and limit
        return results
          .sort((a, b) => b.score - a.score)
          .slice(0, limit ?? 10);
      }) as (params: unknown) => Promise<unknown>,
    },

    // ===========================================================================
    // CANDIDATES
    // ===========================================================================

    getCandidate: {
      description: "Get detailed information about a specific candidate by their ID. Returns full profile including resume.",
      inputSchema: z.object({
        candidateId: z.number().describe("The candidate's ID"),
      }),
      execute: (async (params: unknown) => {
        const { candidateId } = params as { candidateId: number };
        const candidate = await getCandidate(candidateId);
        if (!candidate) return { error: "Candidate not found" };
        return {
          candidateId: candidate.candidateId,
          name: candidate.name,
          email: candidate.email,
          phone: candidate.phone,
          resumeText: candidate.resumeText,
          createdAt: candidate.createdAt,
          updatedAt: candidate.updatedAt,
        };
      }) as (params: unknown) => Promise<unknown>,
    },

    getCandidateApplications: {
      description: "Get all job applications for a specific candidate. Shows which jobs they've applied to and their status.",
      inputSchema: z.object({
        candidateId: z.number().describe("The candidate's ID"),
      }),
      execute: (async (params: unknown) => {
        const { candidateId } = params as { candidateId: number };
        const applications = await getApplications();
        const candidateApps = applications.filter(a => a.candidateId === candidateId);
        return candidateApps.map((a) => ({
          applicationId: a.applicationId,
          jobReqId: a.jobReqId,
          jobTitle: a.jobRequisition?.title || a.jobTitle,
          status: a.status,
          appliedAt: a.appliedAt,
        }));
      }) as (params: unknown) => Promise<unknown>,
    },

    getMatchingJobsForCandidate: {
      description: "Find jobs that match a candidate's skills and experience. Uses AI to match candidate resume against job requirements.",
      inputSchema: z.object({
        candidateId: z.number().describe("The candidate's ID"),
        limit: z.number().optional().default(5).describe("Maximum matches to return"),
      }),
      execute: (async (params: unknown) => {
        const { candidateId, limit } = params as { candidateId: number; limit?: number };
        const matches = await getCandidateJobMatches(candidateId, limit);
        return matches.map((j) => ({
          jobReqId: j.jobReqId,
          title: j.title,
          department: j.department,
          status: j.status,
          matchScore: j._score,
        }));
      }) as (params: unknown) => Promise<unknown>,
    },

    // ===========================================================================
    // JOBS
    // ===========================================================================

    getJob: {
      description: "Get detailed information about a specific job requisition by its ID. Returns full job description and requirements.",
      inputSchema: z.object({
        jobReqId: z.number().describe("The job requisition ID"),
      }),
      execute: (async (params: unknown) => {
        const { jobReqId } = params as { jobReqId: number };
        const job = await getJob(jobReqId);
        if (!job) return { error: "Job not found" };
        return {
          jobReqId: job.jobReqId,
          title: job.title,
          department: job.department,
          status: job.status,
          jobText: job.jobText,
          createdAt: job.createdAt,
          updatedAt: job.updatedAt,
        };
      }) as (params: unknown) => Promise<unknown>,
    },

    getJobApplications: {
      description: "Get all applications for a specific job requisition. Shows all candidates who applied and their status.",
      inputSchema: z.object({
        jobReqId: z.number().describe("The job requisition ID"),
      }),
      execute: (async (params: unknown) => {
        const { jobReqId } = params as { jobReqId: number };
        const applications = await getApplications();
        const jobApps = applications.filter(a => a.jobReqId === jobReqId);
        return jobApps.map((a) => ({
          applicationId: a.applicationId,
          candidateId: a.candidateId,
          candidateName: a.candidate?.name || a.candidateName,
          candidateEmail: a.candidate?.email || a.candidateEmail,
          status: a.status,
          appliedAt: a.appliedAt,
        }));
      }) as (params: unknown) => Promise<unknown>,
    },

    getMatchingCandidatesForJob: {
      description: "Find candidates that match a job's requirements. Uses AI to match job description against candidate resumes.",
      inputSchema: z.object({
        jobReqId: z.number().describe("The job requisition ID"),
        limit: z.number().optional().default(5).describe("Maximum matches to return"),
      }),
      execute: (async (params: unknown) => {
        const { jobReqId, limit } = params as { jobReqId: number; limit?: number };
        const matches = await getJobCandidateMatches(jobReqId, limit);
        return matches.map((c) => ({
          candidateId: c.candidateId,
          name: c.name,
          email: c.email,
          matchScore: c._score,
          resumePreview: c.resumeText?.slice(0, 200),
        }));
      }) as (params: unknown) => Promise<unknown>,
    },

    // ===========================================================================
    // APPLICATIONS
    // ===========================================================================

    getApplication: {
      description: "Get detailed information about a specific application including candidate, job, interviews, and offers.",
      inputSchema: z.object({
        applicationId: z.number().describe("The application ID"),
      }),
      execute: (async (params: unknown) => {
        const { applicationId } = params as { applicationId: number };
        const app = await getApplication(applicationId);
        if (!app) return { error: "Application not found" };
        return {
          applicationId: app.applicationId,
          status: app.status,
          appliedAt: app.appliedAt,
          applicationText: app.applicationText,
          candidate: app.candidate ? {
            candidateId: app.candidate.candidateId,
            name: app.candidate.name,
            email: app.candidate.email,
          } : null,
          job: app.jobRequisition ? {
            jobReqId: app.jobRequisition.jobReqId,
            title: app.jobRequisition.title,
            department: app.jobRequisition.department,
          } : null,
          interviews: app.interviews?.map(i => ({
            interviewId: i.interviewId,
            scheduledAt: i.scheduledAt,
            interviewType: i.interviewType,
            status: i.status,
          })) || [],
          offers: app.offers?.map(o => ({
            offerId: o.offerId,
            status: o.status,
          })) || [],
        };
      }) as (params: unknown) => Promise<unknown>,
    },

    getPipelineStats: {
      description: "Get aggregate statistics about the hiring pipeline. Returns counts of applications by status/stage.",
      inputSchema: z.object({}),
      execute: (async () => {
        const applications = await getApplications();
        const stats: Record<string, number> = { total: applications.length };
        for (const app of applications) {
          const status = app.status || "unknown";
          stats[status] = (stats[status] || 0) + 1;
        }
        return stats;
      }) as (params: unknown) => Promise<unknown>,
    },
  });
}

// Default system prompt (used if agent not found)
const defaultSystemPrompt = `You are an AI assistant for a Talent Acquisition (TA) platform.
You have access to tools to search and get detailed information about candidates, jobs, and applications.

## AVAILABLE TOOLS

### Search
- search: Global semantic search across candidates and jobs. Use this to find candidates or jobs by any criteria.

### Candidates
- getCandidate: Get full details for a specific candidate by ID
- getCandidateApplications: See all jobs a candidate has applied to
- getMatchingJobsForCandidate: AI-powered job recommendations for a candidate

### Jobs
- getJob: Get full details for a specific job by ID
- getJobApplications: See all candidates who applied to a job
- getMatchingCandidatesForJob: AI-powered candidate recommendations for a job

### Applications
- getApplication: Get full application details including interviews and offers
- getPipelineStats: Get counts by pipeline stage

## GUIDELINES
- Use the search tool to find candidates and jobs - it supports semantic queries like "Python developers" or "engineering roles"
- Search results include a preview field with enough context to answer most questions - avoid calling getCandidate/getJob unless you need full details
- You can filter search by entityType ("candidate" or "job") or search all entities at once
- Use get* tools only when you need complete information (full resume, full job description)
- Use matching tools for AI-powered recommendations
- Use getPipelineStats for aggregate counts and pipeline overview
- Always use tools to get real data - never make up information
- Be concise and actionable in your responses`;

// Dynamic handler that resolves agent configuration
export const POST = withAuth(async (request: Request, authContext: AuthContext) => {
  const { organizationId } = authContext;

  // Create tools with organization context
  const tools = createToolsWithContext(organizationId);

  // Try to resolve the Ask AI agent for the organization
  const agent = await resolveAgentForOrg("ta-ask-ai");

  // Use agent config if available, otherwise use defaults
  const systemPrompt = agent?.systemPrompt || defaultSystemPrompt;
  const model = (agent?.model as "openai/gpt-oss-120b" | undefined) || "openai/gpt-oss-120b";
  const temperature = agent?.temperature ?? 0.3;
  const maxSteps = agent?.maxSteps ?? 10;
  const functionId = agent?.functionId || "ta-ask-ai";

  const handler = createAskHandler({
    tools,
    systemPrompt,
    model,
    temperature,
    maxSteps,
    functionId,
  });

  return handler(request);
});
