/**
 * CDC (Change Data Capture) Module
 *
 * Event-driven data ingestion for real-time changes.
 *
 * Use CDC when:
 * - Source supports webhooks or real-time events
 * - You need immediate data freshness
 * - Changes are granular (single records)
 *
 * Use Sync (not CDC) when:
 * - Doing initial data load
 * - Source doesn't support events
 * - Need full reconciliation
 * - Scheduled batch updates
 */

// Types
export type {
  CdcOperation,
  CdcEvent,
  CdcProcessResult,
  CdcSourceType,
  CdcSourceConfig,
  CdcHandler,
  WebhookPayload,
  WebhookTransformer,
} from "./types";

// Handler
export {
  DefaultCdcHandler,
  createCdcHandler,
  processCdcEvent,
} from "./handler";

// Webhook
export {
  registerTransformer,
  getTransformer,
  processWebhook,
  genericTransformer,
  greenhouseTransformer,
  salesforceTransformer,
} from "./webhook";
