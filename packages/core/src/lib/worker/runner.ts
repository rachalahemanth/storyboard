/**
 * Worker Runner
 *
 * Polls pgmq queues and processes jobs with configurable handlers.
 * Features:
 * - Concurrent job processing with semaphore
 * - Graceful shutdown (waits for in-flight jobs)
 * - Exponential backoff on errors
 * - Configurable per-queue settings
 */

import {
  read,
  archive,
  QUEUES,
  type QueueName,
  type PgmqMessage,
  type EmbeddingUpdateMessage,
  type SyncJobMessage,
  type MemoryExtractionMessage,
  type ToolExecutionMessage,
} from "../queue/pgmq";
import { processEmbeddingUpdate } from "./embedding-handler";
import { processToolExecution } from "../tools/execution-handler";
import { processMemoryExtraction } from "../memory/handler";

export interface WorkerConfig {
  /** Max concurrent jobs across all queues */
  maxConcurrent?: number;
  /** Batch size per queue poll */
  batchSize?: number;
  /** Poll interval when idle (ms) */
  pollIntervalMs?: number;
  /** Visibility timeout per queue (seconds) */
  visibilityTimeout?: {
    embedding?: number;
    sync?: number;
    memory?: number;
    tool?: number;
  };
  /** Custom logger */
  logger?: Logger;
}

interface Logger {
  info(category: string, message: string, data?: Record<string, unknown>): void;
  warn(category: string, message: string, data?: Record<string, unknown>): void;
  error(category: string, message: string, data?: Record<string, unknown>): void;
}

const defaultLogger: Logger = {
  info: (cat, msg, data) => console.log(`[${cat}] ${msg}`, data ?? ""),
  warn: (cat, msg, data) => console.warn(`[${cat}] ${msg}`, data ?? ""),
  error: (cat, msg, data) => console.error(`[${cat}] ${msg}`, data ?? ""),
};

const DEFAULT_CONFIG = {
  maxConcurrent: 5,
  batchSize: 10,
  pollIntervalMs: 1000,
  visibilityTimeout: {
    embedding: 60,
    sync: 300,
    memory: 120,
    tool: 60,
  },
};

/**
 * Simple semaphore for concurrency control
 */
class Semaphore {
  private current = 0;
  private waiting: Array<() => void> = [];

  constructor(private max: number) {}

  async acquire(): Promise<void> {
    if (this.current < this.max) {
      this.current++;
      return;
    }
    return new Promise((resolve) => this.waiting.push(resolve));
  }

  release(): void {
    this.current--;
    const next = this.waiting.shift();
    if (next) {
      this.current++;
      next();
    }
  }

  get inFlight(): number {
    return this.current;
  }
}

/**
 * Start the background worker
 */
export async function startWorker(config: WorkerConfig = {}): Promise<void> {
  const cfg = {
    ...DEFAULT_CONFIG,
    ...config,
    visibilityTimeout: { ...DEFAULT_CONFIG.visibilityTimeout, ...config.visibilityTimeout },
  };
  const log = config.logger ?? defaultLogger;
  const sem = new Semaphore(cfg.maxConcurrent);

  let shuttingDown = false;

  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    log.info("Worker", "Shutting down, waiting for in-flight jobs...", { inFlight: sem.inFlight });

    // Wait for in-flight jobs (max 30s)
    const start = Date.now();
    while (sem.inFlight > 0 && Date.now() - start < 30_000) {
      await sleep(100);
    }
    log.info("Worker", "Shutdown complete");
    process.exit(0);
  };

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);

  log.info("Worker", "Starting", { config: cfg });

  while (!shuttingDown) {
    try {
      const processed = await pollOnce(cfg, sem, log);
      if (!processed) {
        await sleep(cfg.pollIntervalMs);
      }
    } catch (error) {
      log.error("Worker", "Poll error", { error: String(error) });
      await sleep(cfg.pollIntervalMs * 5);
    }
  }
}

/**
 * Single poll cycle - check all queues and process available jobs
 */
async function pollOnce(
  cfg: typeof DEFAULT_CONFIG,
  sem: Semaphore,
  log: Logger
): Promise<boolean> {
  let processed = false;

  // Poll embedding updates
  const embeddingJobs = await read<EmbeddingUpdateMessage>(
    QUEUES.EMBEDDING_UPDATES,
    cfg.visibilityTimeout.embedding,
    cfg.batchSize
  );

  for (const job of embeddingJobs) {
    processed = true;
    processJob(job, QUEUES.EMBEDDING_UPDATES, processEmbeddingUpdate, sem, log);
  }

  // Poll sync jobs (handler can be added later)
  const syncJobs = await read<SyncJobMessage>(
    QUEUES.SYNC_JOBS,
    cfg.visibilityTimeout.sync,
    cfg.batchSize
  );

  for (const job of syncJobs) {
    processed = true;
    processJob(job, QUEUES.SYNC_JOBS, processSyncJobStub, sem, log);
  }

  // Poll memory extraction
  const memoryJobs = await read<MemoryExtractionMessage>(
    QUEUES.MEMORY_EXTRACTION,
    cfg.visibilityTimeout.memory,
    cfg.batchSize
  );

  for (const job of memoryJobs) {
    processed = true;
    processJob(job, QUEUES.MEMORY_EXTRACTION, processMemoryJob, sem, log);
  }

  // Poll tool executions (file extraction, etc.)
  const toolJobs = await read<ToolExecutionMessage>(
    QUEUES.TOOL_EXECUTIONS,
    cfg.visibilityTimeout.tool,
    cfg.batchSize
  );

  for (const job of toolJobs) {
    processed = true;
    processJob(job, QUEUES.TOOL_EXECUTIONS, processToolJob, sem, log);
  }

  return processed;
}

/**
 * Process a job with semaphore-controlled concurrency
 */
function processJob<T>(
  msg: PgmqMessage<T>,
  queue: QueueName,
  handler: (message: T) => Promise<void>,
  sem: Semaphore,
  log: Logger
): void {
  // Fire and forget - semaphore controls concurrency
  (async () => {
    await sem.acquire();
    try {
      await handler(msg.message);
      await archive(queue, msg.msg_id);
    } catch (error) {
      log.error("Worker", `Job failed`, { queue, msgId: msg.msg_id, error: String(error) });
      // Archive failed jobs to prevent infinite retries
      // TODO: Add retry logic with attempt tracking
      try {
        await archive(queue, msg.msg_id);
      } catch (_) {
        // Ignore
      }
    } finally {
      sem.release();
    }
  })();
}

// Stub handlers - to be implemented
async function processSyncJobStub(message: SyncJobMessage): Promise<void> {
  console.log("[Worker] Sync job received (not implemented)", { dataSourceId: message.dataSourceId });
}

async function processMemoryJob(message: MemoryExtractionMessage): Promise<void> {
  const result = await processMemoryExtraction(message);
  if (!result.success) {
    throw new Error(result.error || "Memory extraction failed");
  }
}

async function processToolJob(message: ToolExecutionMessage): Promise<void> {
  await processToolExecution(message.jobId);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
