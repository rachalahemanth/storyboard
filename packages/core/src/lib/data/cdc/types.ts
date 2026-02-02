/**
 * CDC (Change Data Capture) Types
 *
 * CDC handles real-time, event-driven data ingestion.
 * Each event represents a single record change that is processed immediately.
 *
 * Key differences from Sync:
 * - Input: Single events (not batches)
 * - Trigger: Webhooks, DB triggers, real-time feeds (not scheduled)
 * - Processing: Incremental apply (not full reconciliation)
 * - State: Event cursor/offset (not lastSyncAt timestamp)
 */

// ============================================
// Event Types
// ============================================

export type CdcOperation = "insert" | "update" | "delete";

/**
 * A single change event from a data source.
 * This is the universal contract for all CDC sources.
 */
export interface CdcEvent<T = Record<string, unknown>> {
  /** Unique event ID for deduplication */
  eventId: string;

  /** Source identifier (data source ID, table name, etc.) */
  source: string;

  /** Operation type */
  operation: CdcOperation;

  /** The record after the change (null for deletes) */
  record: T | null;

  /** The record before the change (for updates/deletes) */
  previousRecord?: T | null;

  /** When the change occurred at the source */
  timestamp: string;

  /** Organization context */
  organizationId: string;

  /** Optional: cursor/offset for replay */
  cursor?: string;
}

/**
 * Result of processing a CDC event
 */
export interface CdcProcessResult {
  success: boolean;
  eventId: string;
  documentId?: string;
  error?: string;
}

// ============================================
// Source Configuration
// ============================================

export type CdcSourceType = "webhook" | "database_trigger" | "polling" | "stream";

/**
 * Configuration for a CDC source
 */
export interface CdcSourceConfig {
  /** Unique identifier for this CDC source */
  id: string;

  /** Data source ID this CDC feeds into */
  dataSourceId: string;

  /** How events are received */
  type: CdcSourceType;

  /** Organization context */
  organizationId: string;

  /** Webhook-specific config */
  webhook?: {
    /** Secret for signature verification */
    secret?: string;
    /** Verification method */
    verification: "hmac" | "jwt" | "none";
    /** Events to listen for */
    events: string[];
  };

  /** Database trigger config */
  databaseTrigger?: {
    /** Tables to watch */
    tables: string[];
    /** Operations to capture */
    operations: CdcOperation[];
  };

  /** Polling config (for sources without push support) */
  polling?: {
    /** Field to use for cursor */
    cursorField: string;
    /** Polling interval in seconds */
    intervalSeconds: number;
  };

  /** Field mappings */
  mapping: {
    /** Field containing the record ID */
    idField: string;
    /** Fields to include in document content */
    contentFields: string[];
    /** Collection to write to */
    collection: string;
  };
}

// ============================================
// Handler Contract
// ============================================

/**
 * CDC event handler interface.
 * Implementations handle specific source types.
 */
export interface CdcHandler {
  /**
   * Process a single CDC event.
   * Must be idempotent - same event processed twice should have same result.
   */
  processEvent(event: CdcEvent): Promise<CdcProcessResult>;

  /**
   * Process multiple events in order.
   * Events are processed sequentially to maintain ordering guarantees.
   */
  processBatch(events: CdcEvent[]): Promise<CdcProcessResult[]>;

  /**
   * Get the last processed cursor for replay/resume.
   */
  getLastCursor(sourceId: string): Promise<string | null>;

  /**
   * Update the cursor after successful processing.
   */
  updateCursor(sourceId: string, cursor: string): Promise<void>;
}

// ============================================
// Webhook Types
// ============================================

/**
 * Raw webhook payload before transformation
 */
export interface WebhookPayload {
  /** Webhook event type (e.g., "candidate.created") */
  eventType: string;

  /** Raw payload from the source */
  payload: unknown;

  /** Headers from the request */
  headers: Record<string, string>;

  /** Timestamp when received */
  receivedAt: string;
}

/**
 * Webhook transformer - converts source-specific payloads to CdcEvents
 */
export interface WebhookTransformer {
  /** Source this transformer handles (e.g., "greenhouse", "salesforce") */
  source: string;

  /** Verify webhook signature */
  verify(payload: WebhookPayload, secret: string): boolean;

  /** Transform raw payload to CDC event(s) */
  transform(payload: WebhookPayload): CdcEvent[];
}
