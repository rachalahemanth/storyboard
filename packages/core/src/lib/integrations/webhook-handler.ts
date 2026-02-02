/**
 * Nango Webhook Route Handler
 *
 * Reusable Next.js route handler for Nango webhooks.
 * Apps can re-export this directly or wrap it with additional logic.
 *
 * Usage in app:
 * ```typescript
 * // app/api/webhooks/nango/route.ts
 * export { POST } from '@repo/core/integrations/webhook';
 * ```
 *
 * Or with custom logic:
 * ```typescript
 * // app/api/webhooks/nango/route.ts
 * import { createNangoWebhookHandler } from '@repo/core/integrations/webhook';
 *
 * export const POST = createNangoWebhookHandler({
 *   onConnectionCreated: async (payload) => {
 *     // Custom logic when a new connection is made
 *   },
 * });
 * ```
 */

import { handleNangoWebhook } from './service';

// ============================================
// Types
// ============================================

export interface NangoWebhookPayload {
    type: string;
    connectionId?: string;
    providerConfigKey?: string;
    provider?: string;
    environment?: string;
    success?: boolean;
    error?: string;
    operation?: string;
    [key: string]: unknown;
}

export interface WebhookHandlerOptions {
    /**
     * Secret for verifying webhook signatures (recommended)
     * Set NANGO_WEBHOOK_SECRET in environment
     */
    secret?: string;

    /**
     * Called when a new connection is created
     */
    onConnectionCreated?: (payload: NangoWebhookPayload) => Promise<void>;

    /**
     * Called when a connection is deleted
     */
    onConnectionDeleted?: (payload: NangoWebhookPayload) => Promise<void>;

    /**
     * Called when auth fails or is revoked
     */
    onAuthError?: (payload: NangoWebhookPayload) => Promise<void>;

    /**
     * Called when a sync completes
     */
    onSyncComplete?: (payload: NangoWebhookPayload) => Promise<void>;

    /**
     * Called for any webhook event (after specific handlers)
     */
    onAny?: (payload: NangoWebhookPayload) => Promise<void>;
}

// ============================================
// Signature Verification
// ============================================

async function verifySignature(
    payload: string,
    signature: string | null,
    secret: string
): Promise<boolean> {
    if (!signature) return false;

    try {
        const encoder = new TextEncoder();
        const key = await crypto.subtle.importKey(
            'raw',
            encoder.encode(secret),
            { name: 'HMAC', hash: 'SHA-256' },
            false,
            ['sign']
        );

        const signatureBuffer = await crypto.subtle.sign(
            'HMAC',
            key,
            encoder.encode(payload)
        );

        const expectedSignature = Array.from(new Uint8Array(signatureBuffer))
            .map(b => b.toString(16).padStart(2, '0'))
            .join('');

        return signature === expectedSignature;
    } catch {
        return false;
    }
}

// ============================================
// Route Handler Factory
// ============================================

/**
 * Create a Next.js route handler for Nango webhooks
 */
export function createNangoWebhookHandler(options: WebhookHandlerOptions = {}) {
    return async function POST(request: Request): Promise<Response> {
        try {
            const rawBody = await request.text();
            const payload: NangoWebhookPayload = JSON.parse(rawBody);

            // Verify signature if secret is configured
            const secret = options.secret || process.env.NANGO_WEBHOOK_SECRET;
            if (secret) {
                const signature = request.headers.get('x-nango-signature');
                const isValid = await verifySignature(rawBody, signature, secret);

                if (!isValid) {
                    console.error('[Nango Webhook] Invalid signature');
                    return new Response('Invalid signature', { status: 401 });
                }
            }

            // Process the webhook
            await handleNangoWebhook(payload);

            // Call specific handlers based on event type
            const eventType = payload.type;

            if (eventType === 'auth.created' && options.onConnectionCreated) {
                await options.onConnectionCreated(payload);
            }

            if (eventType === 'connection.deleted' && options.onConnectionDeleted) {
                await options.onConnectionDeleted(payload);
            }

            if ((eventType === 'auth.failed' || eventType === 'auth.revoked') && options.onAuthError) {
                await options.onAuthError(payload);
            }

            if (eventType?.startsWith('sync.') && eventType.endsWith('.success') && options.onSyncComplete) {
                await options.onSyncComplete(payload);
            }

            // Call generic handler
            if (options.onAny) {
                await options.onAny(payload);
            }

            return Response.json({ received: true });

        } catch (error) {
            console.error('[Nango Webhook] Error processing webhook:', error);
            return new Response(
                error instanceof Error ? error.message : 'Internal error',
                { status: 500 }
            );
        }
    };
}

// ============================================
// Default Handler Export
// ============================================

/**
 * Default POST handler - apps can re-export directly
 *
 * Usage:
 * ```typescript
 * // app/api/webhooks/nango/route.ts
 * export { POST } from '@repo/core/integrations/webhook';
 * ```
 */
export const POST = createNangoWebhookHandler();
