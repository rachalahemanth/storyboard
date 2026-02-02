/**
 * Integrations Module
 *
 * Unified integration management using Nango as the OAuth/API layer.
 *
 * Setup:
 * 1. Create a Nango account at https://nango.dev (or self-host)
 * 2. Set NANGO_SECRET_KEY and optionally NANGO_HOST in environment
 * 3. Configure integrations in Nango dashboard
 * 4. Add webhook endpoint to receive Nango events
 *
 * Usage:
 * ```typescript
 * import {
 *   createConnectSession,
 *   getUserIntegrations,
 *   getCalendarBusyTimes,
 * } from '@repo/core/integrations';
 *
 * // Start OAuth flow
 * const session = await createConnectSession({
 *   userId: 'user-123',
 *   organizationId: 'org-456',
 *   provider: 'google-calendar',
 * });
 *
 * // Use session.token with Nango frontend SDK
 *
 * // After connection, query calendar
 * const busyTimes = await getCalendarBusyTimes(
 *   'user-123',
 *   'org-456',
 *   startDate,
 *   endDate
 * );
 * ```
 */

// Nango Client
export {
    NangoClient,
    getNangoClient,
    isNangoConfigured,
    type NangoConfig,
    type NangoConnection,
    type NangoCredentials,
    type NangoProxyConfig,
    type NangoProxyResponse,
    type ConnectSessionResult,
} from './nango-client';

// Integration Service
export {
    // Connection management
    createConnectSession,
    recordConnection,
    disconnectIntegration,
    // Queries
    getUserIntegration,
    getUserIntegrations,
    getUserCalendarIntegrations,
    getIntegrationStatuses,
    // Organization settings
    getOrganizationIntegrationSettings,
    updateOrganizationIntegrationSettings,
    // Proxy
    proxyRequest,
    // Webhooks
    handleNangoWebhook,
    // Types
    type ConnectIntegrationParams,
    type ConnectIntegrationResult,
    type IntegrationStatus,
} from './service';

// Calendar Integration
export {
    // Google Calendar
    getGoogleCalendarBusyTimes,
    createGoogleCalendarEvent,
    updateGoogleCalendarEvent,
    deleteGoogleCalendarEvent,
    // Outlook Calendar
    getOutlookCalendarBusyTimes,
    createOutlookCalendarEvent,
    updateOutlookCalendarEvent,
    deleteOutlookCalendarEvent,
    // Unified interface
    getCalendarBusyTimes,
    createCalendarEvent,
} from './calendar';

// Webhook Handler
export {
    createNangoWebhookHandler,
    type NangoWebhookPayload,
    type WebhookHandlerOptions,
} from './webhook-handler';

// Re-export schema types
export {
    INTEGRATION_CATEGORIES,
    INTEGRATION_PROVIDERS,
    type IntegrationCategory,
    type IntegrationProvider,
    type ConnectionStatus,
    type UserIntegration,
    type OrganizationIntegrationSettings,
} from '../../db/schema/integrations';
