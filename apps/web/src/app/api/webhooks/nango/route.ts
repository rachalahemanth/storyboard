/**
 * Nango Webhook Handler
 *
 * Receives webhooks from Nango for integration events:
 * - auth.created - New OAuth connection established
 * - auth.refreshed - Token refreshed
 * - auth.failed - Auth failed
 * - auth.revoked - User revoked access
 * - connection.deleted - Connection was deleted
 * - sync.* - Sync events
 *
 * Configure this URL in Nango dashboard:
 * https://your-domain.com/api/webhooks/nango
 *
 * Set NANGO_WEBHOOK_SECRET for signature verification.
 */

import { createNangoWebhookHandler } from "@repo/core/integrations/webhook";

export const POST = createNangoWebhookHandler({
    // Optional: Add custom handlers for specific events
    // onConnectionCreated: async (payload) => {
    //     // Send welcome notification, trigger initial sync, etc.
    // },
    // onAuthError: async (payload) => {
    //     // Notify user to reconnect
    // },
});
