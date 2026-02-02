"use server";

import { db } from "@/db/client";
import { candidates, applications, jobRequisitions } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod/v4";
import { generateText, generateWithAgent } from "@repo/core/ai";
import { saveUploadedFile } from "@repo/core/utils/file-upload";
import { enqueueFileExtraction, getJobStatus } from "@repo/core/tools";
import { getCreateAuditValues, getUpdateAuditValues, requireOrgContext } from "./context";
import { resolveAgentForOrg } from "@/lib/agents/resolver";

// =============================================================================
// CANDIDATES
// =============================================================================

export async function getCandidates() {
  const { organizationId } = await requireOrgContext();

  return db.query.candidates.findMany({
    where: eq(candidates.organizationId, organizationId),
    orderBy: (candidates, { desc }) => [desc(candidates.createdAt)],
  });
}

export async function getCandidate(id: number) {
  const { organizationId } = await requireOrgContext();

  return db.query.candidates.findFirst({
    where: and(
      eq(candidates.candidateId, id),
      eq(candidates.organizationId, organizationId)
    ),
  });
}

export async function createCandidate(data: {
  name: string;
  email: string;
  phone?: string;
  resumeText?: string;
}) {
  const existing = await db.query.candidates.findFirst({
    where: eq(candidates.email, data.email),
  });

  if (existing) {
    return { error: `Candidate with email ${data.email} already exists.` };
  }

  const auditValues = await getCreateAuditValues();

  const [candidate] = await db
    .insert(candidates)
    .values({
      ...data,
      ...auditValues,
    })
    .returning();

  revalidatePath("/candidates");
  return { candidate };
}

export async function updateCandidate(
  id: number,
  data: Partial<{
    name: string;
    email: string;
    phone: string;
    resumeText: string;
  }>
) {
  const auditValues = await getUpdateAuditValues();
  const { organizationId } = await requireOrgContext();

  const [candidate] = await db
    .update(candidates)
    .set({
      ...data,
      ...auditValues,
    })
    .where(
      and(
        eq(candidates.candidateId, id),
        eq(candidates.organizationId, organizationId)
      )
    )
    .returning();

  revalidatePath("/candidates");
  return candidate;
}

export async function deleteCandidate(id: number) {
  const { organizationId } = await requireOrgContext();

  await db.delete(candidates).where(
    and(
      eq(candidates.candidateId, id),
      eq(candidates.organizationId, organizationId)
    )
  );
  revalidatePath("/candidates");
}

// Resume extraction schema
const candidateExtractionSchema = z.object({
  name: z.string().describe("Full name of the candidate"),
  email: z.string().nullable().describe("Email address if found"),
  phone: z.string().nullable().describe("Phone number if found"),
  resumeMarkdown: z
    .string()
    .describe(
      "Resume content formatted as markdown (excluding name, email, phone)"
    ),
});

export type ExtractedCandidate = z.infer<typeof candidateExtractionSchema>;

export interface UploadResult {
  jobId: string;
  fileName: string;
  filePath: string;
}

/**
 * Upload a resume file and queue extraction (async)
 */
export async function uploadAndQueueExtraction(
  formData: FormData
): Promise<UploadResult> {
  const file = formData.get("file") as File;
  if (!file) {
    throw new Error("No file provided");
  }

  const { path, name } = await saveUploadedFile(file);
  const jobId = await enqueueFileExtraction(path, "resume", name);

  return { jobId, fileName: name, filePath: path };
}

/**
 * Check the status of a file extraction job
 */
export async function getExtractionJobStatus(jobId: string) {
  return getJobStatus(jobId);
}

/**
 * Extract structured candidate data from resume text using AI
 */
export async function extractCandidateFromResume(
  content: string
): Promise<ExtractedCandidate> {
  // Try to resolve the agent for the current organization
  const agent = await resolveAgentForOrg("resume-extractor");

  const prompt = `## RESUME CONTENT
${content}

## YOUR TASK
Extract the following:
1. **name**: Full name of the candidate
2. **email**: Email address (null if not found)
3. **phone**: Phone number (null if not found)
4. **resumeMarkdown**: The resume content formatted as clean markdown with the following structure:
   - DO NOT include name, email, or phone in this field (they are extracted separately)
   - Start with a brief **Summary** section (2-3 sentences)
   - Include **Experience** section with job titles, companies, dates, and bullet points for responsibilities/achievements
   - Include **Education** section with degrees, institutions, and dates
   - Include **Skills** section as a comma-separated list or bullet points
   - Include any other relevant sections (Certifications, Projects, etc.)
   - Use proper markdown: ## for section headers, **bold** for emphasis, - for bullet points
   - Keep it concise but comprehensive

Be accurate and only include information that is clearly present in the resume.`;

  if (agent) {
    // Use agent configuration
    const result = await generateWithAgent({
      agent,
      prompt,
      output: candidateExtractionSchema,
    });
    return result.object;
  }

  // Fallback to direct call if agent not found (shouldn't happen after seeding)
  const result = await generateText({
    model: "openai/gpt-oss-120b",
    prompt,
    temperature: 0.1,
    functionId: "extract-candidate-from-resume",
    output: candidateExtractionSchema,
  });

  return result.object;
}

/**
 * Create candidate from extracted resume content
 */
export async function createCandidateFromExtractedResume(content: string) {
  const extracted = await extractCandidateFromResume(content);
  return createCandidate({
    name: extracted.name,
    email: extracted.email || `${Date.now()}@placeholder.com`,
    phone: extracted.phone || undefined,
    resumeText: extracted.resumeMarkdown,
  });
}

// =============================================================================
// APPLICATIONS
// =============================================================================

export async function getApplications() {
  const { organizationId } = await requireOrgContext();

  return db.query.applications.findMany({
    where: eq(applications.organizationId, organizationId),
    orderBy: (apps, { desc }) => [desc(apps.appliedAt)],
    with: {
      candidate: true,
      jobRequisition: true,
    },
  });
}

export async function getApplication(id: number) {
  const { organizationId } = await requireOrgContext();

  return db.query.applications.findFirst({
    where: and(
      eq(applications.applicationId, id),
      eq(applications.organizationId, organizationId)
    ),
    with: {
      candidate: true,
      jobRequisition: true,
      interviews: true,
      offers: true,
    },
  });
}

export async function createApplication(data: {
  candidateId: number;
  candidateName?: string;
  candidateEmail?: string;
  jobReqId: number;
  jobTitle?: string;
  applicationText?: string;
  status?: string;
}) {
  const auditValues = await getCreateAuditValues();

  const [application] = await db
    .insert(applications)
    .values({
      ...data,
      ...auditValues,
    })
    .returning();

  revalidatePath("/pipeline");
  return application;
}

export async function updateApplication(
  id: number,
  data: Partial<{
    status: string;
    applicationText: string;
  }>
) {
  const auditValues = await getUpdateAuditValues();
  const { organizationId } = await requireOrgContext();

  const [application] = await db
    .update(applications)
    .set({
      ...data,
      ...auditValues,
    })
    .where(
      and(
        eq(applications.applicationId, id),
        eq(applications.organizationId, organizationId)
      )
    )
    .returning();

  revalidatePath("/pipeline");
  return application;
}

export async function deleteApplication(id: number) {
  const { organizationId } = await requireOrgContext();

  await db.delete(applications).where(
    and(
      eq(applications.applicationId, id),
      eq(applications.organizationId, organizationId)
    )
  );
  revalidatePath("/pipeline");
}

// =============================================================================
// JOBS
// =============================================================================

export async function getJobs() {
  const { organizationId } = await requireOrgContext();

  return db.query.jobRequisitions.findMany({
    where: eq(jobRequisitions.organizationId, organizationId),
    orderBy: (jobs, { desc }) => [desc(jobs.createdAt)],
  });
}

export async function getJob(id: number) {
  const { organizationId } = await requireOrgContext();

  return db.query.jobRequisitions.findFirst({
    where: and(
      eq(jobRequisitions.jobReqId, id),
      eq(jobRequisitions.organizationId, organizationId)
    ),
  });
}

export async function createJob(data: {
  title: string;
  department?: string;
  jobText?: string;
  status?: string;
}) {
  const auditValues = await getCreateAuditValues();

  const [job] = await db
    .insert(jobRequisitions)
    .values({
      ...data,
      ...auditValues,
    })
    .returning();

  revalidatePath("/jobs");
  return job;
}

export async function updateJob(
  id: number,
  data: Partial<{
    title: string;
    department: string;
    jobText: string;
    status: string;
  }>
) {
  const auditValues = await getUpdateAuditValues();
  const { organizationId } = await requireOrgContext();

  const [job] = await db
    .update(jobRequisitions)
    .set({
      ...data,
      ...auditValues,
    })
    .where(
      and(
        eq(jobRequisitions.jobReqId, id),
        eq(jobRequisitions.organizationId, organizationId)
      )
    )
    .returning();

  revalidatePath("/jobs");
  return job;
}

export async function deleteJob(id: number) {
  const { organizationId } = await requireOrgContext();

  await db.delete(jobRequisitions).where(
    and(
      eq(jobRequisitions.jobReqId, id),
      eq(jobRequisitions.organizationId, organizationId)
    )
  );
  revalidatePath("/jobs");
}

// Job description generation schema
const jobDescriptionSchema = z.object({
  description: z.string().describe("The complete job description"),
});

/**
 * Generate or enrich a job description using AI
 */
export async function generateJobDescription(input: {
  title: string;
  department?: string;
  existingDescription?: string;
}): Promise<string> {
  "use server";

  // Try to resolve the agent for the current organization
  const agent = await resolveAgentForOrg("job-description-generator");

  const isEnrich = !!input.existingDescription?.trim();

  const prompt = isEnrich
    ? `## JOB DETAILS
Title: ${input.title}
Department: ${input.department || "Not specified"}

## EXISTING DESCRIPTION
${input.existingDescription}

## YOUR TASK
Improve this job description by:
- Making it more compelling and professional
- Adding any missing standard sections (responsibilities, requirements, qualifications)
- Improving clarity and readability
- Ensuring inclusive language
- Keeping the same general requirements but making them more specific if needed

Return only the improved job description text, formatted with clear sections using markdown headers.`
    : `## JOB DETAILS
Title: ${input.title}
Department: ${input.department || "Not specified"}

## YOUR TASK
Create a professional job description that includes:
- A brief overview of the role (2-3 sentences)
- Key responsibilities (5-7 bullet points)
- Required qualifications and skills
- Preferred qualifications (nice to have)
- What makes this role exciting

Use markdown formatting with clear section headers. Make it compelling while remaining realistic and inclusive.`;

  try {
    if (agent) {
      // Use agent configuration
      const result = await generateWithAgent({
        agent,
        prompt,
        output: jobDescriptionSchema,
        metadata: {
          jobTitle: input.title,
          department: input.department || "",
          mode: isEnrich ? "enrich" : "generate",
        },
      });
      return result.object.description;
    }

    // Fallback to direct call if agent not found
    const result = await generateText({
      model: "openai/gpt-oss-120b",
      prompt,
      temperature: 0.7,
      functionId: "job-description-generator",
      metadata: {
        jobTitle: input.title,
        department: input.department || "",
        mode: isEnrich ? "enrich" : "generate",
      },
      output: jobDescriptionSchema,
    });

    return result.object.description;
  } catch (error) {
    console.error("Job description generation error:", error);
    throw new Error("Failed to generate job description");
  }
}
