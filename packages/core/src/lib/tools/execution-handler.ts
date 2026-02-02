/**
 * Tool Execution Handler
 *
 * Processes tool execution jobs from the queue.
 * Supports file extraction and other background tools.
 */

import { db } from "../../db/client";
import { toolExecutionJobs } from "../../db/schema";
import { eq } from "drizzle-orm";
import { extractTextFromFile } from "./markitdown";
import { unlink } from "fs/promises";

// ============================================================================
// TOOL REGISTRY
// ============================================================================

type ToolExecuteFn = (params: Record<string, unknown>) => Promise<unknown>;

const TOOLS: Record<string, ToolExecuteFn> = {
  /**
   * Extract text from a file using markitdown-ts
   * Params: { filePath: string, cleanup?: boolean }
   * Returns: { text: string, title?: string }
   */
  extract_file: async (params) => {
    const { filePath, cleanup = true } = params as { filePath: string; cleanup?: boolean };
    if (!filePath) {
      throw new Error("filePath is required");
    }

    try {
      const result = await extractTextFromFile(filePath);
      return result;
    } finally {
      // Clean up temp file after extraction
      if (cleanup) {
        try {
          await unlink(filePath);
        } catch {
          // Ignore cleanup errors
        }
      }
    }
  },
};

// ============================================================================
// EXECUTION HANDLER
// ============================================================================

/**
 * Process a single tool execution job.
 *
 * Flow:
 * 1. Load job from database
 * 2. Guard: check job status (idempotent - skip if not queued)
 * 3. Update status to running
 * 4. Execute tool
 * 5. Update status to completed/failed
 */
export async function processToolExecution(jobId: string): Promise<void> {
  // 1. Load job from database
  const [job] = await db
    .select()
    .from(toolExecutionJobs)
    .where(eq(toolExecutionJobs.id, jobId))
    .limit(1);

  if (!job) {
    console.warn(`[ToolExecution] Job not found: ${jobId}`);
    return;
  }

  // 2. Guard: check job status (idempotent)
  if (job.status !== "queued") {
    console.warn(`[ToolExecution] Job ${jobId} already processed (status: ${job.status})`);
    return;
  }

  // 3. Update status to running
  await db
    .update(toolExecutionJobs)
    .set({ status: "running", updatedAt: new Date().toISOString() })
    .where(eq(toolExecutionJobs.id, jobId));

  try {
    // 4. Resolve and execute tool
    const toolFn = TOOLS[job.tool];
    if (!toolFn) {
      throw new Error(`Unknown tool: ${job.tool}`);
    }

    const result = await toolFn(job.params as Record<string, unknown>);

    // 5. Update status to completed
    await db
      .update(toolExecutionJobs)
      .set({
        status: "completed",
        result: result as Record<string, unknown>,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(toolExecutionJobs.id, jobId));

    console.log(`[ToolExecution] Job ${jobId} completed`, { tool: job.tool });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";

    // 5. Update status to failed
    await db
      .update(toolExecutionJobs)
      .set({
        status: "failed",
        error: errorMessage,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(toolExecutionJobs.id, jobId));

    console.error(`[ToolExecution] Job ${jobId} failed`, {
      tool: job.tool,
      error: errorMessage,
    });
  }
}

// ============================================================================
// CONVENIENCE FUNCTIONS
// ============================================================================

/**
 * Create a file extraction job and queue it for processing
 */
export async function enqueueFileExtraction(
  filePath: string,
  entityType?: string,
  entityId?: string
): Promise<string> {
  const [job] = await db
    .insert(toolExecutionJobs)
    .values({
      tool: "extract_file",
      params: { filePath },
      entityType,
      entityId,
    })
    .returning({ id: toolExecutionJobs.id });

  if (!job) {
    throw new Error("Failed to create extraction job");
  }

  // Queue the job for processing
  const { send, QUEUES } = await import("../queue/pgmq");
  await send(QUEUES.TOOL_EXECUTIONS, { jobId: job.id });

  return job.id;
}

/**
 * Get the status of a tool execution job
 */
export async function getJobStatus(jobId: string) {
  const [job] = await db
    .select()
    .from(toolExecutionJobs)
    .where(eq(toolExecutionJobs.id, jobId))
    .limit(1);

  return job ?? null;
}
