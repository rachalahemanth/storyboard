/**
 * Background Worker
 *
 * Polls for jobs from pgmq queues:
 * - sync_jobs: Data source sync jobs
 * - embedding_updates: Embedding updates triggered by data mutations
 * - tool_executions: Tool execution jobs
 * - memory_extraction: Memory extraction jobs (summarization + fact extraction)
 *
 * Uses pgmq's visibility timeout for distributed safety.
 */

import {
  read,
  archive,
  send,
  QUEUES,
  type SyncJobMessage,
  type EmbeddingUpdateMessage,
  type ToolExecutionMessage,
  type MemoryExtractionMessage,
  type PgmqMessage,
} from "../../queue";
import { processSyncJob } from "./handler";
import { processEmbeddingUpdate } from "./embedding-update";
import { processToolExecution } from "../../tools/execution-handler";
import { processMemoryExtraction } from "../../memory/handler";
import { logger } from "../../utils/logger";

/** Memory extraction retry config */
const MEMORY_MAX_RETRIES = 3;
const MEMORY_RETRY_BASE_DELAY_MS = 5000;

interface WorkerConfig {
  batchSize: number;
  pollIntervalMs: number;
  maxConcurrent: number;
  syncVtSeconds: number;
  embeddingVtSeconds: number;
  toolVtSeconds: number;
  memoryVtSeconds: number;
}

const DEFAULT_CONFIG: WorkerConfig = {
  batchSize: 10,
  pollIntervalMs: 1_000,
  maxConcurrent: 5,
  syncVtSeconds: 300,
  embeddingVtSeconds: 60,
  toolVtSeconds: 60,
  memoryVtSeconds: 120, // 2 minutes for LLM extraction
};

/**
 * Start the background worker loop
 */
export async function startWorker(
  config: Partial<WorkerConfig> = {}
): Promise<void> {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  let shuttingDown = false;

  logger.info("Worker", "Starting background worker");

  const shutdown = () => {
    logger.info("Worker", "Shutting down");
    shuttingDown = true;
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);

  while (!shuttingDown) {
    try {
      let processedAny = false;

      // Process sync jobs
      const syncJobs = await read<SyncJobMessage>(QUEUES.SYNC_JOBS, cfg.syncVtSeconds, cfg.batchSize);
      if (syncJobs.length > 0) {
        await Promise.all(
          syncJobs.slice(0, cfg.maxConcurrent).map((job) => processSyncJobMessage(job))
        );
        processedAny = true;
      }

      // Process embedding updates
      const embeddingJobs = await read<EmbeddingUpdateMessage>(
        QUEUES.EMBEDDING_UPDATES,
        cfg.embeddingVtSeconds,
        cfg.batchSize
      );
      if (embeddingJobs.length > 0) {
        await Promise.all(
          embeddingJobs.slice(0, cfg.maxConcurrent).map((job) => processEmbeddingUpdateMessage(job))
        );
        processedAny = true;
      }

      // Process tool executions
      const toolJobs = await read<ToolExecutionMessage>(
        QUEUES.TOOL_EXECUTIONS,
        cfg.toolVtSeconds,
        cfg.batchSize
      );
      if (toolJobs.length > 0) {
        await Promise.all(
          toolJobs.slice(0, cfg.maxConcurrent).map((job) => processToolExecutionMessage(job))
        );
        processedAny = true;
      }

      // Process memory extraction
      const memoryJobs = await read<MemoryExtractionMessage>(
        QUEUES.MEMORY_EXTRACTION,
        cfg.memoryVtSeconds,
        cfg.batchSize
      );
      if (memoryJobs.length > 0) {
        await Promise.all(
          memoryJobs.slice(0, cfg.maxConcurrent).map((job) => processMemoryExtractionMessage(job))
        );
        processedAny = true;
      }

      if (!processedAny) {
        await sleep(cfg.pollIntervalMs);
      }
    } catch (error) {
      logger.error("Worker", "Error in main loop", error);
      await sleep(cfg.pollIntervalMs * 5);
    }
  }

  logger.info("Worker", "Stopped");
}

/**
 * Process a single sync job message
 */
async function processSyncJobMessage(msg: PgmqMessage<SyncJobMessage>): Promise<void> {
  const { msg_id, message } = msg;

  try {
    await processSyncJob(message);
    await archive(QUEUES.SYNC_JOBS, msg_id);
  } catch (error) {
    logger.error("Worker", `Sync failed for data source`, {
      dataSourceId: message.dataSourceId,
      error
    });
    try {
      await archive(QUEUES.SYNC_JOBS, msg_id);
    } catch (_) {
      // Ignore archive errors
    }
  }
}

/**
 * Process a single embedding update message
 */
async function processEmbeddingUpdateMessage(msg: PgmqMessage<EmbeddingUpdateMessage>): Promise<void> {
  const { msg_id, message } = msg;

  try {
    await processEmbeddingUpdate(message);
    await archive(QUEUES.EMBEDDING_UPDATES, msg_id);
  } catch (error) {
    logger.error("Worker", `Embedding sync failed`, {
      table: message.tableName,
      operation: message.operation,
      error,
    });
    try {
      await archive(QUEUES.EMBEDDING_UPDATES, msg_id);
    } catch (_) {
      // Ignore archive errors
    }
  }
}

/**
 * Process a single tool execution message
 */
async function processToolExecutionMessage(msg: PgmqMessage<ToolExecutionMessage>): Promise<void> {
  const { msg_id, message } = msg;

  try {
    await processToolExecution(message.jobId);
    await archive(QUEUES.TOOL_EXECUTIONS, msg_id);
  } catch (error) {
    logger.error("Worker", `Tool execution failed`, {
      jobId: message.jobId,
      error,
    });
    try {
      await archive(QUEUES.TOOL_EXECUTIONS, msg_id);
    } catch (_) {
      // Ignore archive errors
    }
  }
}

/**
 * Process a single memory extraction message with retry logic.
 * Tracks attempt count in message payload to survive re-enqueue.
 */
async function processMemoryExtractionMessage(
  msg: PgmqMessage<MemoryExtractionMessage>
): Promise<void> {
  const { msg_id, message } = msg;
  const attempt = message.attempt ?? 1;

  try {
    const result = await processMemoryExtraction(message);

    if (result.success) {
      logger.info("Worker", "Memory extraction completed", {
        source: message.source,
        memoriesCreated: result.memoriesCreated,
        attempt,
      });
      await archive(QUEUES.MEMORY_EXTRACTION, msg_id);
    } else {
      // Job returned failure - check if we should retry
      await handleMemoryExtractionFailure(msg_id, message, attempt, result.error);
    }
  } catch (error) {
    // Unexpected error - check if we should retry
    await handleMemoryExtractionFailure(msg_id, message, attempt, String(error));
  }
}

/**
 * Handle memory extraction failure with retry logic.
 * Archives current message and re-enqueues with incremented attempt if under max retries.
 */
async function handleMemoryExtractionFailure(
  msgId: string,
  message: MemoryExtractionMessage,
  attempt: number,
  error?: string
): Promise<void> {
  // Archive the failed message first
  try {
    await archive(QUEUES.MEMORY_EXTRACTION, msgId);
  } catch (_) {
    // Ignore archive errors
  }

  if (attempt < MEMORY_MAX_RETRIES) {
    // Calculate exponential backoff delay
    const delayMs = MEMORY_RETRY_BASE_DELAY_MS * Math.pow(2, attempt - 1);
    const delaySeconds = Math.ceil(delayMs / 1000);

    logger.warn("Worker", "Memory extraction failed, scheduling retry", {
      source: message.source,
      attempt,
      nextAttempt: attempt + 1,
      maxRetries: MEMORY_MAX_RETRIES,
      delaySeconds,
      error,
    });

    // Re-enqueue with incremented attempt count
    await send<MemoryExtractionMessage>(
      QUEUES.MEMORY_EXTRACTION,
      { ...message, attempt: attempt + 1 },
      delaySeconds
    );
  } else {
    logger.error("Worker", "Memory extraction failed permanently", {
      source: message.source,
      attempts: attempt,
      error,
    });
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
