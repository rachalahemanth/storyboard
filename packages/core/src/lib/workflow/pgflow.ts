/**
 * pgflow - PostgreSQL-native workflow orchestration
 *
 * TypeScript client for pgflow SQL functions.
 * Provides declarative DAG workflows with:
 * - Per-step retries with exponential backoff
 * - Map/reduce parallel execution
 * - Full state persistence and observability
 */

import { Pool, PoolClient } from "pg";

// ============================================================================
// Types
// ============================================================================

export interface Flow {
  flow_slug: string;
  opt_max_attempts: number;
  opt_base_delay: number;
  opt_timeout: number;
  created_at: Date;
}

export interface Step {
  flow_slug: string;
  step_slug: string;
  step_type: "single" | "map";
  step_index: number;
  deps_count: number;
  opt_max_attempts: number | null;
  opt_base_delay: number | null;
  opt_timeout: number | null;
  opt_start_delay: number | null;
  created_at: Date;
}

export interface Run {
  run_id: string;
  flow_slug: string;
  status: "started" | "completed" | "failed";
  input: unknown;
  output: unknown | null;
  remaining_steps: number;
  started_at: Date;
  completed_at: Date | null;
  failed_at: Date | null;
}

export interface StepState {
  flow_slug: string;
  run_id: string;
  step_slug: string;
  status: "created" | "started" | "completed" | "failed";
  remaining_tasks: number | null;
  initial_tasks: number | null;
  remaining_deps: number;
  error_message: string | null;
  created_at: Date;
  started_at: Date | null;
  completed_at: Date | null;
  failed_at: Date | null;
}

export interface StepTask {
  flow_slug: string;
  run_id: string;
  step_slug: string;
  message_id: number | null;
  task_index: number;
  status: "queued" | "started" | "completed" | "failed";
  attempts_count: number;
  error_message: string | null;
  output: unknown | null;
  queued_at: Date;
  started_at: Date | null;
  completed_at: Date | null;
  failed_at: Date | null;
}

export interface TaskRecord {
  flow_slug: string;
  run_id: string;
  step_slug: string;
  input: unknown;
  msg_id: number;
  task_index: number;
}

export interface CreateFlowOptions {
  maxAttempts?: number;
  baseDelay?: number;
  timeout?: number;
}

export interface AddStepOptions {
  deps?: string[];
  maxAttempts?: number;
  baseDelay?: number;
  timeout?: number;
  startDelay?: number;
  stepType?: "single" | "map";
}

// ============================================================================
// Client
// ============================================================================

export class PgflowClient {
  constructor(private pool: Pool) {}

  /**
   * Create or update a flow definition
   */
  async createFlow(
    flowSlug: string,
    options: CreateFlowOptions = {}
  ): Promise<Flow> {
    const { maxAttempts = 3, baseDelay = 5, timeout = 60 } = options;
    const result = await this.pool.query<Flow>(
      `SELECT * FROM pgflow.create_flow($1, $2, $3, $4)`,
      [flowSlug, maxAttempts, baseDelay, timeout]
    );
    return result.rows[0];
  }

  /**
   * Add a step to a flow
   */
  async addStep(
    flowSlug: string,
    stepSlug: string,
    options: AddStepOptions = {}
  ): Promise<Step> {
    const {
      deps = [],
      maxAttempts = null,
      baseDelay = null,
      timeout = null,
      startDelay = null,
      stepType = "single",
    } = options;
    const result = await this.pool.query<Step>(
      `SELECT * FROM pgflow.add_step($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        flowSlug,
        stepSlug,
        deps,
        maxAttempts,
        baseDelay,
        timeout,
        startDelay,
        stepType,
      ]
    );
    return result.rows[0];
  }

  /**
   * Start a new flow run
   */
  async startFlow(
    flowSlug: string,
    input: unknown,
    runId?: string
  ): Promise<Run> {
    const result = await this.pool.query<Run>(
      `SELECT * FROM pgflow.start_flow($1, $2, $3)`,
      [flowSlug, JSON.stringify(input), runId ?? null]
    );
    return result.rows[0];
  }

  /**
   * Get a run with all step states
   */
  async getRunWithStates(
    runId: string
  ): Promise<{ run: Run; steps: StepState[] } | null> {
    const runResult = await this.pool.query<Run>(
      `SELECT * FROM pgflow.runs WHERE run_id = $1`,
      [runId]
    );
    if (runResult.rows.length === 0) return null;

    const stepsResult = await this.pool.query<StepState>(
      `SELECT * FROM pgflow.step_states WHERE run_id = $1 ORDER BY step_slug`,
      [runId]
    );

    return {
      run: runResult.rows[0],
      steps: stepsResult.rows,
    };
  }

  /**
   * Read messages from a flow's queue (using pgmq)
   */
  async readTasks(
    flowSlug: string,
    visibilityTimeout: number = 60,
    limit: number = 10
  ): Promise<Array<{ msg_id: number; message: unknown }>> {
    const result = await this.pool.query(
      `SELECT * FROM pgmq.read($1, $2, $3)`,
      [flowSlug, visibilityTimeout, limit]
    );
    return result.rows.map((row) => ({
      msg_id: row.msg_id,
      message: row.message,
    }));
  }

  /**
   * Start tasks by claiming messages
   * Returns task records with input data
   */
  async startTasks(
    flowSlug: string,
    msgIds: number[],
    workerId: string
  ): Promise<TaskRecord[]> {
    const result = await this.pool.query<TaskRecord>(
      `SELECT * FROM pgflow.start_tasks($1, $2, $3)`,
      [flowSlug, msgIds, workerId]
    );
    return result.rows;
  }

  /**
   * Complete a task with its output
   */
  async completeTask(
    runId: string,
    stepSlug: string,
    taskIndex: number,
    output: unknown
  ): Promise<StepTask | null> {
    const result = await this.pool.query<StepTask>(
      `SELECT * FROM pgflow.complete_task($1, $2, $3, $4)`,
      [runId, stepSlug, taskIndex, JSON.stringify(output)]
    );
    return result.rows[0] ?? null;
  }

  /**
   * Fail a task with an error message
   */
  async failTask(
    runId: string,
    stepSlug: string,
    taskIndex: number,
    errorMessage: string
  ): Promise<StepTask | null> {
    const result = await this.pool.query<StepTask>(
      `SELECT * FROM pgflow.fail_task($1, $2, $3, $4)`,
      [runId, stepSlug, taskIndex, errorMessage]
    );
    return result.rows[0] ?? null;
  }

  /**
   * Get all tasks for a run
   */
  async getRunTasks(runId: string): Promise<StepTask[]> {
    const result = await this.pool.query<StepTask>(
      `SELECT * FROM pgflow.step_tasks WHERE run_id = $1 ORDER BY step_slug, task_index`,
      [runId]
    );
    return result.rows;
  }

  /**
   * Get flow definition
   */
  async getFlow(flowSlug: string): Promise<Flow | null> {
    const result = await this.pool.query<Flow>(
      `SELECT * FROM pgflow.flows WHERE flow_slug = $1`,
      [flowSlug]
    );
    return result.rows[0] ?? null;
  }

  /**
   * Get steps for a flow
   */
  async getFlowSteps(flowSlug: string): Promise<Step[]> {
    const result = await this.pool.query<Step>(
      `SELECT * FROM pgflow.steps WHERE flow_slug = $1 ORDER BY step_index`,
      [flowSlug]
    );
    return result.rows;
  }

  /**
   * List runs for a flow with optional status filter
   */
  async listRuns(
    flowSlug: string,
    options: { status?: Run["status"]; limit?: number; offset?: number } = {}
  ): Promise<Run[]> {
    const { status, limit = 50, offset = 0 } = options;
    let query = `SELECT * FROM pgflow.runs WHERE flow_slug = $1`;
    const params: unknown[] = [flowSlug];

    if (status) {
      query += ` AND status = $2`;
      params.push(status);
    }

    query += ` ORDER BY started_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limit, offset);

    const result = await this.pool.query<Run>(query, params);
    return result.rows;
  }
}

// ============================================================================
// Flow Builder (declarative API)
// ============================================================================

export interface StepDefinition {
  slug: string;
  deps?: string[];
  type?: "single" | "map";
  maxAttempts?: number;
  baseDelay?: number;
  timeout?: number;
}

export interface FlowDefinition {
  slug: string;
  maxAttempts?: number;
  baseDelay?: number;
  timeout?: number;
  steps: StepDefinition[];
}

/**
 * Register a flow definition with pgflow
 * Creates the flow and all steps in a transaction
 */
export async function registerFlow(
  pool: Pool,
  definition: FlowDefinition
): Promise<{ flow: Flow; steps: Step[] }> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Create flow
    const flowResult = await client.query<Flow>(
      `SELECT * FROM pgflow.create_flow($1, $2, $3, $4)`,
      [
        definition.slug,
        definition.maxAttempts ?? 3,
        definition.baseDelay ?? 5,
        definition.timeout ?? 60,
      ]
    );
    const flow = flowResult.rows[0];

    // Create steps
    const steps: Step[] = [];
    for (const stepDef of definition.steps) {
      const stepResult = await client.query<Step>(
        `SELECT * FROM pgflow.add_step($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          definition.slug,
          stepDef.slug,
          stepDef.deps ?? [],
          stepDef.maxAttempts ?? null,
          stepDef.baseDelay ?? null,
          stepDef.timeout ?? null,
          null, // startDelay
          stepDef.type ?? "single",
        ]
      );
      steps.push(stepResult.rows[0]);
    }

    await client.query("COMMIT");
    return { flow, steps };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// ============================================================================
// Factory
// ============================================================================

export function createPgflowClient(pool: Pool): PgflowClient {
  return new PgflowClient(pool);
}
