/**
 * pgflow Worker
 *
 * Processes tasks from pgflow queues with configurable handlers.
 * Uses pgmq for message consumption and pgflow functions for state management.
 */

import { Pool } from "pg";
import { PgflowClient, TaskRecord } from "./pgflow";

// ============================================================================
// Types
// ============================================================================

export type StepHandler<TInput = unknown, TOutput = unknown> = (
  input: TInput,
  context: TaskContext
) => Promise<TOutput>;

export interface TaskContext {
  runId: string;
  stepSlug: string;
  taskIndex: number;
  flowSlug: string;
  attemptNumber: number;
}

export interface WorkerConfig {
  /** Flow slug to process */
  flowSlug: string;
  /** Step handlers keyed by step slug */
  handlers: Record<string, StepHandler>;
  /** Worker ID (default: auto-generated UUID) */
  workerId?: string;
  /** Max concurrent tasks (default: 5) */
  maxConcurrent?: number;
  /** Poll interval in ms (default: 1000) */
  pollIntervalMs?: number;
  /** Visibility timeout in seconds (default: 60) */
  visibilityTimeout?: number;
  /** Batch size per poll (default: 10) */
  batchSize?: number;
  /** Logger */
  logger?: Logger;
}

export interface Logger {
  info: (message: string, meta?: Record<string, unknown>) => void;
  error: (message: string, meta?: Record<string, unknown>) => void;
  warn: (message: string, meta?: Record<string, unknown>) => void;
  debug: (message: string, meta?: Record<string, unknown>) => void;
}

// ============================================================================
// Worker
// ============================================================================

export class PgflowWorker {
  private client: PgflowClient;
  private running = false;
  private activeCount = 0;
  private workerId: string;
  private config: Required<
    Omit<WorkerConfig, "handlers" | "logger"> & {
      handlers: WorkerConfig["handlers"];
      logger: Logger;
    }
  >;

  constructor(
    private pool: Pool,
    config: WorkerConfig
  ) {
    this.client = new PgflowClient(pool);
    this.workerId = config.workerId ?? crypto.randomUUID();
    this.config = {
      flowSlug: config.flowSlug,
      handlers: config.handlers,
      workerId: this.workerId,
      maxConcurrent: config.maxConcurrent ?? 5,
      pollIntervalMs: config.pollIntervalMs ?? 1000,
      visibilityTimeout: config.visibilityTimeout ?? 60,
      batchSize: config.batchSize ?? 10,
      logger: config.logger ?? console,
    };
  }

  /**
   * Start processing tasks
   */
  async start(): Promise<void> {
    if (this.running) return;
    this.running = true;

    this.config.logger.info(`pgflow worker started`, {
      flowSlug: this.config.flowSlug,
      workerId: this.workerId,
    });

    while (this.running) {
      try {
        await this.poll();
      } catch (error) {
        this.config.logger.error(`Poll error`, {
          error: error instanceof Error ? error.message : String(error),
        });
      }
      await this.sleep(this.config.pollIntervalMs);
    }
  }

  /**
   * Stop processing (waits for active tasks)
   */
  async stop(): Promise<void> {
    this.running = false;
    this.config.logger.info(`Stopping worker, waiting for active tasks...`, {
      activeCount: this.activeCount,
    });

    // Wait for active tasks to complete (max 30s)
    const deadline = Date.now() + 30000;
    while (this.activeCount > 0 && Date.now() < deadline) {
      await this.sleep(100);
    }

    if (this.activeCount > 0) {
      this.config.logger.warn(`Force stopped with active tasks`, {
        activeCount: this.activeCount,
      });
    }
  }

  private async poll(): Promise<void> {
    // Check capacity
    const available = this.config.maxConcurrent - this.activeCount;
    if (available <= 0) return;

    // Read messages from queue
    const messages = await this.client.readTasks(
      this.config.flowSlug,
      this.config.visibilityTimeout,
      Math.min(available, this.config.batchSize)
    );

    if (messages.length === 0) return;

    // Claim tasks
    const msgIds = messages.map((m) => m.msg_id);
    const tasks = await this.client.startTasks(
      this.config.flowSlug,
      msgIds,
      this.workerId
    );

    // Process each task
    for (const task of tasks) {
      this.processTask(task).catch((error) => {
        this.config.logger.error(`Unhandled task error`, {
          runId: task.run_id,
          stepSlug: task.step_slug,
          error: error instanceof Error ? error.message : String(error),
        });
      });
    }
  }

  private async processTask(task: TaskRecord): Promise<void> {
    this.activeCount++;

    const context: TaskContext = {
      runId: task.run_id,
      stepSlug: task.step_slug,
      taskIndex: task.task_index,
      flowSlug: task.flow_slug,
      attemptNumber: 1, // TODO: get from task metadata
    };

    try {
      const handler = this.config.handlers[task.step_slug];
      if (!handler) {
        throw new Error(`No handler registered for step: ${task.step_slug}`);
      }

      this.config.logger.debug(`Processing task`, {
        runId: task.run_id,
        stepSlug: task.step_slug,
        taskIndex: task.task_index,
      });

      const output = await handler(task.input, context);

      await this.client.completeTask(
        task.run_id,
        task.step_slug,
        task.task_index,
        output
      );

      this.config.logger.debug(`Task completed`, {
        runId: task.run_id,
        stepSlug: task.step_slug,
        taskIndex: task.task_index,
      });
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);

      this.config.logger.error(`Task failed`, {
        runId: task.run_id,
        stepSlug: task.step_slug,
        taskIndex: task.task_index,
        error: errorMessage,
      });

      await this.client.failTask(
        task.run_id,
        task.step_slug,
        task.task_index,
        errorMessage
      );
    } finally {
      this.activeCount--;
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

/**
 * Create a pgflow worker
 */
export function createPgflowWorker(
  pool: Pool,
  config: WorkerConfig
): PgflowWorker {
  return new PgflowWorker(pool, config);
}
