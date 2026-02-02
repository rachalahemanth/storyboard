/**
 * Webhook Receiver for CDC
 *
 * Receives webhooks from external services, transforms them to CDC events,
 * and routes them to the appropriate handler.
 */

import { createHmac } from "crypto";
import type {
  CdcEvent,
  WebhookPayload,
  WebhookTransformer,
  CdcProcessResult,
} from "./types";
import { processCdcEvent } from "./handler";
import { logger } from "../../utils/logger";

// ============================================
// Webhook Transformers Registry
// ============================================

const transformers = new Map<string, WebhookTransformer>();

/**
 * Register a webhook transformer for a source
 */
export function registerTransformer(transformer: WebhookTransformer): void {
  transformers.set(transformer.source, transformer);
}

/**
 * Get transformer for a source
 */
export function getTransformer(source: string): WebhookTransformer | undefined {
  return transformers.get(source);
}

// ============================================
// Generic Webhook Transformer
// ============================================

/**
 * Generic transformer that handles common webhook patterns.
 * Can be used as a fallback or for simple integrations.
 */
export const genericTransformer: WebhookTransformer = {
  source: "generic",

  verify(payload: WebhookPayload, secret: string): boolean {
    // Check for common signature headers
    const signature =
      payload.headers["x-signature"] ||
      payload.headers["x-webhook-signature"] ||
      payload.headers["x-hub-signature-256"];

    if (!signature || !secret) return true; // No verification configured

    // Compute expected signature
    const hmac = createHmac("sha256", secret);
    hmac.update(JSON.stringify(payload.payload));
    const expected = `sha256=${hmac.digest("hex")}`;

    return signature === expected;
  },

  transform(payload: WebhookPayload): CdcEvent[] {
    const { eventType, payload: data } = payload;

    // Parse operation from event type
    let operation: "insert" | "update" | "delete" = "update";
    const eventLower = eventType.toLowerCase();
    if (eventLower.includes("created") || eventLower.includes("create")) {
      operation = "insert";
    } else if (eventLower.includes("deleted") || eventLower.includes("delete")) {
      operation = "delete";
    }

    // Extract source from event type (e.g., "candidate.created" -> "candidate")
    const source = eventType.split(".")[0] || "unknown";

    return [
      {
        eventId: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
        source,
        operation,
        record: operation === "delete" ? null : (data as Record<string, unknown>),
        previousRecord: operation === "delete" ? (data as Record<string, unknown>) : undefined,
        timestamp: payload.receivedAt,
        organizationId: "", // Must be set by caller
      },
    ];
  },
};

// Register generic transformer
registerTransformer(genericTransformer);

// ============================================
// Webhook Processing
// ============================================

export interface WebhookProcessOptions {
  /** Data source ID to route events to */
  dataSourceId: string;

  /** Organization ID */
  organizationId: string;

  /** Source type for transformer lookup */
  source: string;

  /** Secret for signature verification */
  secret?: string;
}

/**
 * Process an incoming webhook and route to CDC handler
 */
export async function processWebhook(
  payload: WebhookPayload,
  options: WebhookProcessOptions
): Promise<CdcProcessResult[]> {
  const { dataSourceId, organizationId, source, secret } = options;

  // Get transformer
  const transformer = getTransformer(source) || genericTransformer;

  // Verify signature
  if (secret && !transformer.verify(payload, secret)) {
    logger.warn("CDC", "Webhook signature verification failed", {
      source,
      eventType: payload.eventType,
    });

    return [
      {
        success: false,
        eventId: "verification_failed",
        error: "Webhook signature verification failed",
      },
    ];
  }

  // Transform to CDC events
  let events: CdcEvent[];
  try {
    events = transformer.transform(payload);
  } catch (error) {
    logger.error("CDC", "Failed to transform webhook", {
      source,
      eventType: payload.eventType,
      error,
    });

    return [
      {
        success: false,
        eventId: "transform_failed",
        error: `Failed to transform webhook: ${error}`,
      },
    ];
  }

  // Add organization context
  events = events.map((e) => ({
    ...e,
    organizationId,
  }));

  // Process each event
  const results: CdcProcessResult[] = [];
  for (const event of events) {
    const result = await processCdcEvent(dataSourceId, event);
    results.push(result);
  }

  logger.info("CDC", "Processed webhook", {
    source,
    eventType: payload.eventType,
    eventsCount: events.length,
    successCount: results.filter((r) => r.success).length,
  });

  return results;
}

// ============================================
// Source-Specific Transformers
// ============================================

/**
 * Greenhouse ATS webhook transformer
 */
export const greenhouseTransformer: WebhookTransformer = {
  source: "greenhouse",

  verify(payload: WebhookPayload, secret: string): boolean {
    const signature = payload.headers["signature"];
    if (!signature || !secret) return true;

    const hmac = createHmac("sha256", secret);
    hmac.update(JSON.stringify(payload.payload));
    return signature === hmac.digest("hex");
  },

  transform(payload: WebhookPayload): CdcEvent[] {
    const data = payload.payload as any;
    const action = data.action as string;

    let operation: "insert" | "update" | "delete" = "update";
    if (action === "new_candidate_application") {
      operation = "insert";
    } else if (action === "delete_candidate") {
      operation = "delete";
    }

    const application = data.payload?.application || data.payload;

    return [
      {
        eventId: `gh_${data.payload?.id || Date.now()}`,
        source: "applications",
        operation,
        record: operation === "delete" ? null : application,
        previousRecord: operation === "delete" ? application : undefined,
        timestamp: payload.receivedAt,
        organizationId: "",
      },
    ];
  },
};

registerTransformer(greenhouseTransformer);

/**
 * Salesforce webhook transformer (Platform Events / CDC)
 */
export const salesforceTransformer: WebhookTransformer = {
  source: "salesforce",

  verify(payload: WebhookPayload, secret: string): boolean {
    // Salesforce uses OAuth, verification happens at connection level
    return true;
  },

  transform(payload: WebhookPayload): CdcEvent[] {
    const data = payload.payload as any;

    // Salesforce CDC format
    const changeType = data.ChangeEventHeader?.changeType;
    let operation: "insert" | "update" | "delete" = "update";

    if (changeType === "CREATE") {
      operation = "insert";
    } else if (changeType === "DELETE" || changeType === "UNDELETE") {
      operation = "delete";
    }

    const entityName = data.ChangeEventHeader?.entityName || "unknown";

    return [
      {
        eventId: data.ChangeEventHeader?.commitNumber || `sf_${Date.now()}`,
        source: entityName.toLowerCase(),
        operation,
        record: operation === "delete" ? null : data,
        previousRecord: undefined, // Salesforce doesn't provide previous values
        timestamp: data.ChangeEventHeader?.commitTimestamp || payload.receivedAt,
        organizationId: "",
      },
    ];
  },
};

registerTransformer(salesforceTransformer);
