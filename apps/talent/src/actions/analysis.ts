"use server";

import { z } from "zod/v4";
import { generateWithAgent } from "@repo/core/ai";
import { resolveAgentForOrg } from "@/lib/agents/resolver";
import { getCandidateNotesForAI, getJobNotesForAI, getApplicationNotesForAI } from "@/actions/context";

// =============================================================================
// SINGLE MATCH ANALYSIS
// =============================================================================

const matchAnalysisSchema = z.object({
  criteria: z.array(
    z.object({
      category: z.string(),
      name: z.string(),
      description: z.string(),
      weight: z.enum(["critical", "important", "nice_to_have"]),
      rating: z.enum(["strong", "partial", "not_met", "unknown"]),
      evidence: z.string(),
    })
  ),
  score: z.number(),
  strengths: z.array(z.string()),
  gaps: z.array(z.string()),
  recommendation: z.string(),
  overall_summary: z.string(),
});

export type MatchAnalysis = z.infer<typeof matchAnalysisSchema>;

type MatchAnalysisInput = {
  job: {
    title: string;
    department: string | null;
    jobText: string | null;
  };
  candidate: {
    name: string | null;
    email: string | null;
    resumeText: string | null;
  };
  candidateNotes?: string | null;
  jobNotes?: string | null;
};

export async function analyzeMatch(
  input: MatchAnalysisInput
): Promise<MatchAnalysis> {
  "use server";

  // Try to resolve the agent for the current organization
  const agent = await resolveAgentForOrg("match-analyzer");

  const notesSection = (input.candidateNotes || input.jobNotes) ? `
## RECRUITER NOTES
${input.candidateNotes ? `### Notes on Candidate\n${input.candidateNotes}` : ""}
${input.jobNotes ? `### Notes on Job\n${input.jobNotes}` : ""}` : "";

  const prompt = `## JOB
Title: ${input.job.title || "Position"}
Department: ${input.job.department || "N/A"}
Description:
${input.job.jobText || "No description provided"}

## CANDIDATE
Name: ${input.candidate.name || "Unknown"}
Email: ${input.candidate.email || "N/A"}
Resume:
${input.candidate.resumeText || "No resume provided"}
${notesSection}`;

  if (!agent) {
    throw new Error("Match analyzer agent not configured");
  }

  try {
    const result = await generateWithAgent({
      agent,
      prompt,
      output: matchAnalysisSchema,
      metadata: {
        jobTitle: input.job.title,
        candidateName: input.candidate.name || "Unknown",
      },
    });
    return result.object;
  } catch (error) {
    console.error("Match analysis error:", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    throw new Error(`Failed to analyze match: ${message}`);
  }
}

// =============================================================================
// MULTI-CANDIDATE COMPARISON
// =============================================================================

const compareAnalysisSchema = z.object({
  evaluations: z.array(
    z.object({
      candidateId: z.number(),
      score: z.number(),
      ranking: z.number(),
      strengths: z.array(z.string()),
      gaps: z.array(z.string()),
      recommendation: z.string(),
      criteria: z.array(
        z.object({
          category: z.string(),
          name: z.string(),
          description: z.string(),
          weight: z.enum(["critical", "important", "nice_to_have"]),
          rating: z.enum(["strong", "partial", "not_met", "unknown"]),
          evidence: z.string(),
        })
      ),
    })
  ),
  overall_recommendation: z.string(),
});

export type CompareAnalysis = z.infer<typeof compareAnalysisSchema>;

type CompareInput = {
  job: {
    title: string;
    department: string | null;
    jobText: string | null;
  };
  candidates: {
    candidateId: number;
    name: string | null;
    email: string | null;
    resumeText: string | null;
    notes?: string | null;
  }[];
  jobNotes?: string | null;
};

export async function analyzeComparison(
  input: CompareInput
): Promise<CompareAnalysis> {
  "use server";

  // Try to resolve the agent for the current organization
  const agent = await resolveAgentForOrg("candidate-comparer");

  const candidatesText = input.candidates
    .map(
      (c, i) => `
### Candidate ${i + 1}: ${c.name || "Unknown"} (ID: ${c.candidateId})
Email: ${c.email || "N/A"}
Resume:
${c.resumeText || "No resume provided"}${c.notes ? `\nRecruiter Notes:\n${c.notes}` : ""}`
    )
    .join("\n---\n");

  const jobNotesSection = input.jobNotes ? `\n## RECRUITER NOTES ON JOB\n${input.jobNotes}` : "";

  const prompt = `## JOB
Title: ${input.job.title || "Position"}
Department: ${input.job.department || "N/A"}
Description:
${input.job.jobText || "No description provided"}
${jobNotesSection}
## CANDIDATES
${candidatesText}`;

  if (!agent) {
    throw new Error("Candidate comparer agent not configured");
  }

  try {
    const result = await generateWithAgent({
      agent,
      prompt,
      output: compareAnalysisSchema,
      metadata: {
        jobTitle: input.job.title,
        candidateCount: input.candidates.length.toString(),
      },
    });
    return result.object;
  } catch (error) {
    console.error("Compare analysis error:", error);
    throw new Error("Failed to analyze comparison");
  }
}

// =============================================================================
// JOB INSIGHTS - KEYWORDS & INTERVIEW QUESTIONS
// =============================================================================

const jobInsightsSchema = z.object({
  keywords: z.array(
    z.object({
      term: z.string(),
      category: z.enum(["skill", "experience", "qualification", "trait"]),
      importance: z.enum(["critical", "important", "nice_to_have"]),
    })
  ),
  interviewQuestions: z.array(
    z.object({
      id: z.string(),
      category: z.enum(["technical", "behavioral", "situational", "culture_fit"]),
      question: z.string(),
      purpose: z.string(),
      idealResponse: z.string(),
      followUpQuestions: z.array(z.string()),
    })
  ),
});

export type JobInsights = z.infer<typeof jobInsightsSchema>;

type JobInsightsInput = {
  title: string;
  department: string | null;
  jobText: string | null;
  jobNotes?: string | null;
};

export async function generateJobInsights(
  input: JobInsightsInput
): Promise<JobInsights> {
  "use server";

  const agent = await resolveAgentForOrg("job-insights-generator");

  if (!agent) {
    throw new Error("Job insights generator agent not configured");
  }

  const jobNotesSection = input.jobNotes ? `\n## RECRUITER NOTES\n${input.jobNotes}` : "";

  const prompt = `## JOB
Title: ${input.title || "Position"}
Department: ${input.department || "N/A"}
Description:
${input.jobText || "No description provided"}
${jobNotesSection}`;

  try {
    const result = await generateWithAgent({
      agent,
      prompt,
      output: jobInsightsSchema,
      metadata: {
        jobTitle: input.title,
        department: input.department || "",
      },
    });

    return result.object;
  } catch (error) {
    console.error("Job insights generation error:", error);
    throw new Error("Failed to generate job insights");
  }
}

// =============================================================================
// CANDIDATE-SPECIFIC INTERVIEW QUESTIONS
// =============================================================================

const candidateQuestionsSchema = z.object({
  questions: z.array(
    z.object({
      id: z.string(),
      category: z.enum(["clarification", "experience", "gap_probe", "strength_validation"]),
      question: z.string(),
      context: z.string(),
      idealResponse: z.string(),
      redFlags: z.array(z.string()),
    })
  ),
  nextBestAction: z.string(),
});

export type CandidateQuestions = z.infer<typeof candidateQuestionsSchema>;

type CandidateQuestionsInput = {
  job: {
    title: string;
    department: string | null;
    jobText: string | null;
  };
  candidate: {
    name: string | null;
    resumeText: string | null;
  };
  matchScore?: number;
  candidateNotes?: string | null;
  applicationNotes?: string | null;
};

export async function generateCandidateQuestions(
  input: CandidateQuestionsInput
): Promise<CandidateQuestions> {
  "use server";

  // Try to resolve the agent for the current organization
  const agent = await resolveAgentForOrg("interview-question-generator");

  const notesSection = (input.candidateNotes || input.applicationNotes) ? `
## RECRUITER NOTES
${input.candidateNotes ? `### Notes on Candidate\n${input.candidateNotes}` : ""}
${input.applicationNotes ? `### Notes on Application\n${input.applicationNotes}` : ""}` : "";

  const prompt = `## JOB
Title: ${input.job.title || "Position"}
Department: ${input.job.department || "N/A"}
Description:
${input.job.jobText || "No description provided"}

## CANDIDATE
Name: ${input.candidate.name || "Unknown"}
Match Score: ${input.matchScore ? Math.round(input.matchScore * 100) + "%" : "N/A"}
Resume:
${input.candidate.resumeText || "No resume provided"}
${notesSection}`;

  if (!agent) {
    throw new Error("Interview question generator agent not configured");
  }

  try {
    const result = await generateWithAgent({
      agent,
      prompt,
      output: candidateQuestionsSchema,
      metadata: {
        jobTitle: input.job.title,
        candidateName: input.candidate.name || "Unknown",
      },
    });
    return result.object;
  } catch (error) {
    console.error("Candidate questions generation error:", error);
    throw new Error("Failed to generate candidate questions");
  }
}

// =============================================================================
// SOCIAL SHARE - GENERATE POSTS FOR SOCIAL CHANNELS
// =============================================================================

const socialPostsSchema = z.object({
  posts: z.array(
    z.object({
      platform: z.enum(["linkedin", "twitter", "job_board"]),
      content: z.string(),
      hashtags: z.array(z.string()),
      characterCount: z.number(),
      tips: z.string(),
    })
  ),
});

export type SocialPosts = z.infer<typeof socialPostsSchema>;

type SocialPostsInput = {
  title: string;
  department: string | null;
  jobText: string | null;
  companyName?: string;
};

// =============================================================================
// JOB STATUS REPORT - COMPREHENSIVE JOB ANALYSIS
// =============================================================================

const jobStatusReportSchema = z.object({
  summary: z.object({
    totalCandidates: z.number(),
    byStage: z.array(
      z.object({
        stage: z.string(),
        count: z.number(),
        percentage: z.number(),
      })
    ),
    averageTimeInPipeline: z.string(),
    conversionRate: z.string(),
  }),
  pipelineHealth: z.object({
    status: z.enum(["healthy", "needs_attention", "critical"]),
    insights: z.array(z.string()),
    recommendations: z.array(z.string()),
  }),
  candidateAnalysis: z.array(
    z.object({
      candidateId: z.number(),
      name: z.string(),
      currentStage: z.string(),
      daysInPipeline: z.number(),
      strengths: z.array(z.string()),
      concerns: z.array(z.string()),
      recommendation: z.string(),
    })
  ),
  activitySummary: z.object({
    totalActivities: z.number(),
    recentHighlights: z.array(z.string()),
    staleCandidates: z.array(
      z.object({
        name: z.string(),
        daysSinceLastActivity: z.number(),
        suggestedAction: z.string(),
      })
    ),
  }),
  nextSteps: z.array(
    z.object({
      priority: z.enum(["high", "medium", "low"]),
      action: z.string(),
      rationale: z.string(),
    })
  ),
  generatedAt: z.string(),
});

export type JobStatusReport = z.infer<typeof jobStatusReportSchema>;

type JobStatusReportInput = {
  job: {
    jobReqId: number;
    title: string;
    department: string | null;
    jobText: string | null;
    createdAt: Date | null;
  };
  applications: {
    applicationId: number;
    candidateId: number | null;
    candidateName: string | null;
    status: string | null;
    appliedAt: Date | null;
    resumeText?: string | null;
  }[];
  activities?: {
    type: string;
    description: string;
    createdAt: Date | null;
    candidateName?: string | null;
  }[];
};

export async function generateJobStatusReport(
  input: JobStatusReportInput
): Promise<JobStatusReport> {
  "use server";

  // Try to resolve the agent for the current organization
  const agent = await resolveAgentForOrg("job-report-generator");

  const applicationsText = input.applications
    .map(
      (a, i) => `
### Candidate ${i + 1}: ${a.candidateName || "Unknown"} (ID: ${a.candidateId})
- Status: ${a.status || "new"}
- Applied: ${a.appliedAt ? new Date(a.appliedAt).toLocaleDateString() : "Unknown"}
- Resume Summary: ${a.resumeText ? a.resumeText.slice(0, 500) + "..." : "No resume"}`
    )
    .join("\n");

  const activitiesText = input.activities?.length
    ? input.activities
        .slice(0, 20)
        .map(
          (act) =>
            `- [${act.createdAt ? new Date(act.createdAt).toLocaleDateString() : "?"}] ${act.type}: ${act.description}${act.candidateName ? ` (${act.candidateName})` : ""}`
        )
        .join("\n")
    : "No recent activities";

  const prompt = `## JOB
Title: ${input.job.title || "Position"}
Department: ${input.job.department || "N/A"}
Created: ${input.job.createdAt ? new Date(input.job.createdAt).toLocaleDateString() : "Unknown"}
Description:
${input.job.jobText || "No description provided"}

## APPLICATIONS (${input.applications.length} total)
${applicationsText || "No applications yet"}

## RECENT ACTIVITY
${activitiesText}

Today's date: ${new Date().toLocaleDateString()}`;

  if (!agent) {
    throw new Error("Job report generator agent not configured");
  }

  try {
    const result = await generateWithAgent({
      agent,
      prompt,
      output: jobStatusReportSchema,
      metadata: {
        jobTitle: input.job.title,
        candidateCount: input.applications.length.toString(),
      },
    });
    return result.object;
  } catch (error) {
    console.error("Job status report generation error:", error);
    throw new Error("Failed to generate job status report");
  }
}

export async function generateSocialPosts(
  input: SocialPostsInput
): Promise<SocialPosts> {
  "use server";

  // Try to resolve the agent for the current organization
  const agent = await resolveAgentForOrg("social-post-generator");

  const prompt = `## JOB
Title: ${input.title || "Position"}
Department: ${input.department || "N/A"}
Company: ${input.companyName || "Our company"}
Description:
${input.jobText || "No description provided"}`;

  if (!agent) {
    throw new Error("Social post generator agent not configured");
  }

  try {
    const result = await generateWithAgent({
      agent,
      prompt,
      output: socialPostsSchema,
      metadata: {
        jobTitle: input.title,
        department: input.department || "",
      },
    });
    return result.object;
  } catch (error) {
    console.error("Social posts generation error:", error);
    throw new Error("Failed to generate social posts");
  }
}

// =============================================================================
// CANDIDATE OUTREACH - EMAIL OR CALL PLAN GENERATION
// =============================================================================

const outreachContentSchema = z.object({
  subject: z.string(),
  content: z.string(),
  talkingPoints: z.array(z.string()),
  suggestedTone: z.string(),
});

export type OutreachContent = z.infer<typeof outreachContentSchema>;

type OutreachInput = {
  mode: "email" | "call";
  intent: string;
  candidate: {
    candidateId: number;
    name: string | null;
    email: string | null;
    phone: string | null;
    resumeText: string | null;
  };
  job: {
    jobReqId: number;
    title: string;
    department: string | null;
    jobText: string | null;
  };
  application?: {
    applicationId: number;
    status: string | null;
  } | null;
};

export async function generateOutreachContent(
  input: OutreachInput
): Promise<OutreachContent> {
  "use server";

  const agent = await resolveAgentForOrg("outreach-generator");

  // Fetch notes for context
  const [candidateNotes, jobNotes, applicationNotes] = await Promise.all([
    getCandidateNotesForAI(input.candidate.candidateId),
    getJobNotesForAI(input.job.jobReqId),
    input.application ? getApplicationNotesForAI(input.application.applicationId) : Promise.resolve(null),
  ]);

  const notesSection = (candidateNotes || jobNotes || applicationNotes) ? `
## RECRUITER NOTES
${candidateNotes ? `### Notes on Candidate\n${candidateNotes}` : ""}
${jobNotes ? `### Notes on Job\n${jobNotes}` : ""}
${applicationNotes ? `### Notes on Application\n${applicationNotes}` : ""}` : "";

  const prompt = `## MODE
${input.mode === "email" ? "Email" : "Call Plan"}

## INTENT
${input.intent}

## JOB
Title: ${input.job.title}
Department: ${input.job.department || "N/A"}
Description:
${input.job.jobText || "No description provided"}

## CANDIDATE
Name: ${input.candidate.name || "Unknown"}
Email: ${input.candidate.email || "N/A"}
Phone: ${input.candidate.phone || "N/A"}

Resume:
${input.candidate.resumeText || "No resume provided"}

## APPLICATION STATUS
${input.application?.status || "No application yet"}
${notesSection}`;

  if (!agent) {
    throw new Error("Outreach generator agent not configured");
  }

  try {
    const result = await generateWithAgent({
      agent,
      prompt,
      output: outreachContentSchema,
      metadata: {
        mode: input.mode,
        jobTitle: input.job.title,
        candidateName: input.candidate.name || "Unknown",
      },
    });
    return result.object;
  } catch (error) {
    console.error("Outreach generation error:", error);
    throw new Error("Failed to generate outreach content");
  }
}
