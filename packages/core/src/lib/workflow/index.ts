/**
 * Workflow orchestration powered by pgflow
 *
 * pgflow provides PostgreSQL-native DAG workflows with:
 * - Declarative flow definitions that compile to SQL
 * - Per-step retries with exponential backoff
 * - Map/reduce parallel task execution
 * - Full state persistence and SQL-queryable observability
 *
 * @example
 * ```ts
 * import { createPgflowClient, registerFlow } from '@core/lib/workflow';
 *
 * // Define a flow
 * await registerFlow(pool, {
 *   slug: 'document_processing',
 *   steps: [
 *     { slug: 'extract', type: 'single' },
 *     { slug: 'chunk', deps: ['extract'], type: 'map' },
 *     { slug: 'embed', deps: ['chunk'], type: 'map' },
 *     { slug: 'store', deps: ['embed'], type: 'single' },
 *   ],
 * });
 *
 * // Start a flow run
 * const client = createPgflowClient(pool);
 * const run = await client.startFlow('document_processing', { fileId: '123' });
 * ```
 */

export {
  // Client
  PgflowClient,
  createPgflowClient,
  // Flow registration
  registerFlow,
  // Types
  type Flow,
  type Step,
  type Run,
  type StepState,
  type StepTask,
  type TaskRecord,
  type CreateFlowOptions,
  type AddStepOptions,
  type FlowDefinition,
  type StepDefinition,
} from "./pgflow";

export {
  // Worker
  PgflowWorker,
  createPgflowWorker,
  // Types
  type StepHandler,
  type TaskContext,
  type WorkerConfig,
  type Logger,
} from "./worker";
