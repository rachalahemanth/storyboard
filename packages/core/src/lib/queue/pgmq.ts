/**
 * pgmq Client
 *
 * Typed access to pgmq queues for background job processing.
 *
 * Queues:
 * - ai_continuations: AI run continuations (budget exceeded, HITL response)
 * - sync_jobs: Data source sync jobs
 * - embedding_updates: Embedding updates triggered by data mutations
 */

import { db } from "../../db/client";
import { sql } from "drizzle-orm";

// Queue names
export const QUEUES = {
  AI_CONTINUATIONS: "ai_continuations",
  SYNC_JOBS: "sync_jobs",
  EMBEDDING_UPDATES: "embedding_updates",
  TOOL_EXECUTIONS: "tool_executions",
  MEMORY_EXTRACTION: "memory_extraction",
  NOTIFICATION_DELIVERY: "notification_delivery",
} as const;

export type QueueName = typeof QUEUES[keyof typeof QUEUES];

// Message types
export interface ContinuationMessage {
  streamId: string;
  conversationId: string;
  reason: "budget_exceeded" | "hitl_response" | "retry";
}

export interface SyncJobMessage {
  dataSourceId: string;
  organizationId: string;
  userId: string;
  action: "sync" | "resync";
}

export interface EmbeddingUpdateMessage {
  dataSourceId: string;
  organizationId: string;
  tableName: string;
  rowIds: string[];
  operation: "insert" | "update" | "delete";
  /** User ID - set by application, null when triggered by database */
  userId?: string;
  /** Timestamp when triggered - set by database trigger */
  triggeredAt?: string;
}

export interface ToolExecutionMessage {
  jobId: string;  // UUID from tool_execution_jobs
}

export interface NotificationDeliveryMessage {
  notificationId: string;
  channel: "email" | "mention";
  userId: string;
  organizationId: string;
  appId: string;
  title: string;
  body?: string;
  actionUrl?: string;
  metadata?: Record<string, unknown>;
}

export type MemorySource =
  | {
      type: "audit";
      tableSchema: string;
      tableName: string;
      rowId: string;
      operation: "INSERT" | "UPDATE";
    }
  | {
      type: "note";
      noteId: number;
      entitySchema: string;
      entityTable: string;
      entityId: string;
    };

export interface MemoryExtractionMessage {
  applicationId: string;
  organizationId: string;
  source: MemorySource;
  /** Entity type for audit/note sources */
  entityType?: string;
  /** Entity ID for audit/note sources */
  entityId?: string;
  /** Pre-extracted content for audit/note sources */
  content?: string;
  /** Retry attempt count - tracked in payload to survive re-enqueue */
  attempt?: number;
  /** Timestamp when triggered */
  triggeredAt?: string;
}

// pgmq message wrapper
export interface PgmqMessage<T> {
  msg_id: string;
  read_ct: number;
  enqueued_at: Date;
  vt: Date; // visibility timeout
  message: T;
}

/**
 * Send a message to a queue
 */
export async function send<T>(
  queue: QueueName,
  message: T,
  delaySeconds = 0
): Promise<string> {
  const result = await db.execute(sql`
    SELECT pgmq.send(
      ${queue}::text,
      ${JSON.stringify(message)}::jsonb,
      ${delaySeconds}::integer
    ) as msg_id
  `);
  return (result.rows[0] as any).msg_id;
}

/**
 * Read messages from a queue with visibility timeout
 * Messages become invisible to other readers for vtSeconds
 */
export async function read<T>(
  queue: QueueName,
  vtSeconds = 30,
  limit = 1
): Promise<PgmqMessage<T>[]> {
  const result = await db.execute(sql`
    SELECT * FROM pgmq.read(
      ${queue}::text,
      ${vtSeconds}::integer,
      ${limit}::integer
    )
  `);

  return result.rows.map((row: any) => ({
    msg_id: row.msg_id.toString(),
    read_ct: row.read_ct,
    enqueued_at: row.enqueued_at,
    vt: row.vt,
    message: row.message as T,
  }));
}

/**
 * Delete a message after successful processing
 */
export async function archive(queue: QueueName, msgId: string): Promise<boolean> {
  const result = await db.execute(sql`
    SELECT pgmq.archive(${queue}::text, ${msgId}::bigint) as archived
  `);
  return (result.rows[0] as any)?.archived ?? false;
}

/**
 * Delete a message without archiving
 */
export async function deleteMsg(queue: QueueName, msgId: string): Promise<boolean> {
  const result = await db.execute(sql`
    SELECT pgmq.delete(${queue}::text, ${msgId}::bigint) as deleted
  `);
  return (result.rows[0] as any)?.deleted ?? false;
}

/**
 * Extend visibility timeout for a message (if processing takes longer)
 */
export async function setVt(
  queue: QueueName,
  msgId: string,
  vtSeconds: number
): Promise<boolean> {
  const result = await db.execute(sql`
    SELECT pgmq.set_vt(${queue}::text, ${msgId}::bigint, ${vtSeconds}::integer) as msg_id
  `);
  return (result.rows[0] as any)?.msg_id != null;
}

/**
 * Get queue metrics
 */
export async function metrics(queue: QueueName): Promise<{
  queue_length: number;
  newest_msg_age_sec: number | null;
  oldest_msg_age_sec: number | null;
  total_messages: number;
}> {
  const result = await db.execute(sql`
    SELECT * FROM pgmq.metrics(${queue}::text)
  `);
  const row = result.rows[0] as any;
  return {
    queue_length: row?.queue_length ?? 0,
    newest_msg_age_sec: row?.newest_msg_age_sec,
    oldest_msg_age_sec: row?.oldest_msg_age_sec,
    total_messages: row?.total_messages ?? 0,
  };
}

// Convenience functions for specific queues

/**
 * Enqueue an AI continuation
 */
export async function enqueueContinuation(
  streamId: string,
  conversationId: string,
  reason: ContinuationMessage["reason"],
  delaySeconds = 0
): Promise<string> {
  return send<ContinuationMessage>(QUEUES.AI_CONTINUATIONS, { streamId, conversationId, reason }, delaySeconds);
}

/**
 * Enqueue a data source sync job
 */
export async function enqueueSyncJob(
  dataSourceId: string,
  organizationId: string,
  userId: string,
  action: SyncJobMessage["action"] = "sync"
): Promise<string> {
  return send<SyncJobMessage>(QUEUES.SYNC_JOBS, {
    dataSourceId,
    organizationId,
    userId,
    action,
  });
}

/**
 * Enqueue an embedding update job
 */
export async function enqueueEmbeddingUpdate(
  params: EmbeddingUpdateMessage
): Promise<string> {
  return send<EmbeddingUpdateMessage>(QUEUES.EMBEDDING_UPDATES, params);
}

/**
 * Enqueue a memory extraction job
 */
export async function enqueueMemoryExtraction(
  params: Omit<MemoryExtractionMessage, "attempt">,
  delaySeconds = 0
): Promise<string> {
  return send<MemoryExtractionMessage>(
    QUEUES.MEMORY_EXTRACTION,
    { ...params, attempt: 1 },
    delaySeconds
  );
}

/**
 * Enqueue a notification for external channel delivery (email, mention)
 */
export async function enqueueNotificationDelivery(
  params: NotificationDeliveryMessage
): Promise<string> {
  return send<NotificationDeliveryMessage>(QUEUES.NOTIFICATION_DELIVERY, params);
}

