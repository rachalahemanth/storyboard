/**
 * Integration Service
 *
 * High-level service for managing user integrations.
 * Combines database operations with Nango client for a complete solution.
 */

import { db } from '../../db/client';
import {
    userIntegrations,
    organizationIntegrationSettings,
    integrationWebhooks,
    INTEGRATION_PROVIDERS,
    type UserIntegration,
    type IntegrationProvider,
    type IntegrationCategory,
    type ConnectionStatus,
} from '../../db/schema/integrations';
import { eq, and, inArray } from 'drizzle-orm';
import { getNangoClient, isNangoConfigured, type NangoConnection } from './nango-client';

// ============================================
// Types
// ============================================

export interface ConnectIntegrationParams {
    userId: string;
    organizationId: string;
    provider: IntegrationProvider;
    redirectUrl?: string;
}

export interface ConnectIntegrationResult {
    sessionToken: string;
    expiresAt: string;
    integrationId: string;
}

export interface IntegrationStatus {
    provider: IntegrationProvider;
    category: IntegrationCategory;
    name: string;
    isConnected: boolean;
    connection?: UserIntegration;
    nangoConnection?: NangoConnection;
}

// ============================================
// Connection Management
// ============================================

/**
 * Create a connect session for a user to authenticate with a provider
 * Returns a token for use with Nango's frontend SDK
 */
export async function createConnectSession(
    params: ConnectIntegrationParams
): Promise<ConnectIntegrationResult> {
    const { userId, organizationId, provider } = params;

    const providerConfig = INTEGRATION_PROVIDERS[provider];
    if (!providerConfig) {
        throw new Error(`Unknown integration provider: ${provider}`);
    }

    // Check if org has this integration enabled
    const orgSettings = await getOrganizationIntegrationSettings(organizationId, provider);
    if (orgSettings && !orgSettings.isEnabled) {
        throw new Error(`Integration ${provider} is not enabled for this organization`);
    }

    const nango = getNangoClient();

    // Create connection ID: org:user:provider
    const connectionId = `${organizationId}:${userId}:${provider}`;

    const session = await nango.createConnectSession({
        endUserId: userId,
        organizationId,
        integrationId: providerConfig.nangoIntegrationId,
        connectionId,
        connectionConfig: orgSettings?.config as Record<string, unknown> | undefined,
    });

    return {
        sessionToken: session.token,
        expiresAt: session.expiresAt,
        integrationId: providerConfig.nangoIntegrationId,
    };
}

/**
 * Called after successful OAuth to record the connection
 * Typically triggered by Nango webhook or frontend callback
 */
export async function recordConnection(params: {
    userId: string;
    organizationId: string;
    provider: IntegrationProvider;
    nangoConnectionId: string;
    accountEmail?: string;
    accountName?: string;
    scopes?: string[];
    metadata?: Record<string, unknown>;
}): Promise<UserIntegration> {
    const { userId, organizationId, provider, nangoConnectionId, accountEmail, accountName, scopes, metadata } = params;

    const providerConfig = INTEGRATION_PROVIDERS[provider];
    if (!providerConfig) {
        throw new Error(`Unknown integration provider: ${provider}`);
    }

    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    // Upsert the connection
    const existing = await db.query.userIntegrations.findFirst({
        where: and(
            eq(userIntegrations.userId, userId),
            eq(userIntegrations.organizationId, organizationId),
            eq(userIntegrations.provider, provider)
        ),
    });

    if (existing) {
        const [updated] = await db.update(userIntegrations)
            .set({
                nangoConnectionId,
                status: 'active',
                statusMessage: null,
                accountEmail,
                accountName,
                scopes,
                metadata,
                connectedAt: now,
                lastUsedAt: now,
                updatedAt: now,
            })
            .where(eq(userIntegrations.id, existing.id))
            .returning();
        if (!updated) {
            throw new Error(`Failed to update user integration for user ${userId} and provider ${provider}`);
        }
        return updated;
    }

    const [connection] = await db.insert(userIntegrations).values({
        id,
        organizationId,
        userId,
        provider,
        category: providerConfig.category,
        nangoConnectionId,
        nangoIntegrationId: providerConfig.nangoIntegrationId,
        status: 'active',
        accountEmail,
        accountName,
        scopes,
        metadata,
        connectedAt: now,
        lastUsedAt: now,
    }).returning();

    if (!connection) {
        throw new Error(`Failed to record user integration for user ${userId} and provider ${provider}`);
    }

    return connection;
}

/**
 * Disconnect an integration
 */
export async function disconnectIntegration(
    userId: string,
    organizationId: string,
    provider: IntegrationProvider
): Promise<boolean> {
    const connection = await getUserIntegration(userId, organizationId, provider);
    if (!connection) {
        return false;
    }

    // Delete from Nango
    if (isNangoConfigured()) {
        try {
            const nango = getNangoClient();
            await nango.deleteConnection(
                connection.nangoIntegrationId,
                connection.nangoConnectionId
            );
        } catch (error) {
            console.error('Failed to delete Nango connection:', error);
            // Continue to update local status anyway
        }
    }

    // Update local status
    await db.update(userIntegrations)
        .set({
            status: 'revoked',
            statusMessage: 'Disconnected by user',
            updatedAt: new Date().toISOString(),
        })
        .where(eq(userIntegrations.id, connection.id));

    return true;
}

// ============================================
// Query Functions
// ============================================

/**
 * Get a user's integration connection
 */
export async function getUserIntegration(
    userId: string,
    organizationId: string,
    provider: IntegrationProvider
): Promise<UserIntegration | null> {
    const result = await db.query.userIntegrations.findFirst({
        where: and(
            eq(userIntegrations.userId, userId),
            eq(userIntegrations.organizationId, organizationId),
            eq(userIntegrations.provider, provider)
        ),
    });
    return result ?? null;
}

/**
 * Get all integrations for a user in an organization
 */
export async function getUserIntegrations(
    userId: string,
    organizationId: string,
    options?: {
        category?: IntegrationCategory;
        status?: ConnectionStatus[];
    }
): Promise<UserIntegration[]> {
    const conditions = [
        eq(userIntegrations.userId, userId),
        eq(userIntegrations.organizationId, organizationId),
    ];

    if (options?.category) {
        conditions.push(eq(userIntegrations.category, options.category));
    }

    if (options?.status && options.status.length > 0) {
        conditions.push(inArray(userIntegrations.status, options.status));
    }

    return db.query.userIntegrations.findMany({
        where: and(...conditions),
    });
}

/**
 * Get active calendar integrations for a user
 */
export async function getUserCalendarIntegrations(
    userId: string,
    organizationId: string
): Promise<UserIntegration[]> {
    return getUserIntegrations(userId, organizationId, {
        category: 'calendar',
        status: ['active'],
    });
}

/**
 * Get integration status for all available providers
 */
export async function getIntegrationStatuses(
    userId: string,
    organizationId: string,
    category?: IntegrationCategory
): Promise<IntegrationStatus[]> {
    // Get user's connections
    const connections = await getUserIntegrations(userId, organizationId, {
        category,
        status: ['active', 'pending', 'expired'],
    });

    const connectionMap = new Map(connections.map(c => [c.provider, c]));

    // Build status for each provider
    const statuses: IntegrationStatus[] = [];

    for (const [providerId, config] of Object.entries(INTEGRATION_PROVIDERS)) {
        if (category && config.category !== category) continue;

        const connection = connectionMap.get(providerId);

        statuses.push({
            provider: providerId as IntegrationProvider,
            category: config.category as IntegrationCategory,
            name: config.name,
            isConnected: connection?.status === 'active',
            connection: connection || undefined,
        });
    }

    return statuses;
}

// ============================================
// Organization Settings
// ============================================

/**
 * Get organization's settings for a provider
 */
export async function getOrganizationIntegrationSettings(
    organizationId: string,
    provider: IntegrationProvider
) {
    return db.query.organizationIntegrationSettings.findFirst({
        where: and(
            eq(organizationIntegrationSettings.organizationId, organizationId),
            eq(organizationIntegrationSettings.provider, provider)
        ),
    });
}

/**
 * Update organization's settings for a provider
 */
export async function updateOrganizationIntegrationSettings(
    organizationId: string,
    provider: IntegrationProvider,
    settings: {
        isEnabled?: boolean;
        isRequired?: boolean;
        defaultScopes?: string[];
        config?: Record<string, unknown>;
    }
) {
    const existing = await getOrganizationIntegrationSettings(organizationId, provider);

    if (existing) {
        const [updated] = await db.update(organizationIntegrationSettings)
            .set({
                ...settings,
                updatedAt: new Date().toISOString(),
            })
            .where(eq(organizationIntegrationSettings.id, existing.id))
            .returning();
        return updated;
    }

    const [created] = await db.insert(organizationIntegrationSettings).values({
        id: crypto.randomUUID(),
        organizationId,
        provider,
        isEnabled: settings.isEnabled ?? true,
        isRequired: settings.isRequired ?? false,
        defaultScopes: settings.defaultScopes,
        config: settings.config,
    }).returning();

    return created;
}

// ============================================
// Proxy Helpers
// ============================================

/**
 * Make an authenticated API request through Nango
 */
export async function proxyRequest<T = unknown>(
    userId: string,
    organizationId: string,
    provider: IntegrationProvider,
    config: {
        method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
        endpoint: string;
        data?: unknown;
        headers?: Record<string, string>;
        params?: Record<string, string>;
    }
): Promise<T> {
    const connection = await getUserIntegration(userId, organizationId, provider);
    if (!connection || connection.status !== 'active') {
        throw new Error(`No active ${provider} connection for user`);
    }

    const nango = getNangoClient();

    // Update last used timestamp
    await db.update(userIntegrations)
        .set({ lastUsedAt: new Date().toISOString() })
        .where(eq(userIntegrations.id, connection.id));

    const response = await nango.proxy<T>({
        ...config,
        connectionId: connection.nangoConnectionId,
        providerConfigKey: connection.nangoIntegrationId,
    });

    return response.data;
}

// ============================================
// Webhook Handler
// ============================================

/**
 * Handle webhooks from Nango
 * Call this from your webhook endpoint
 */
export async function handleNangoWebhook(payload: {
    type: string;
    connectionId?: string;
    providerConfigKey?: string;
    [key: string]: unknown;
}): Promise<void> {
    const webhookId = crypto.randomUUID();

    // Log the webhook
    await db.insert(integrationWebhooks).values({
        id: webhookId,
        nangoConnectionId: payload.connectionId || null,
        provider: payload.providerConfigKey || null,
        eventType: payload.type.split('.')[0] || 'unknown',
        eventName: payload.type,
        payload,
    });

    try {
        // Handle specific webhook types
        switch (payload.type) {
            case 'auth.created':
            case 'auth.refreshed':
                // Connection was created or refreshed
                if (payload.connectionId) {
                    await updateConnectionStatus(payload.connectionId, 'active');
                }
                break;

            case 'auth.failed':
            case 'auth.revoked':
                // Connection failed or was revoked
                if (payload.connectionId) {
                    await updateConnectionStatus(
                        payload.connectionId,
                        payload.type === 'auth.revoked' ? 'revoked' : 'error',
                        String(payload.error || 'Authentication failed')
                    );
                }
                break;

            case 'connection.deleted':
                // Connection was deleted
                if (payload.connectionId) {
                    await updateConnectionStatus(payload.connectionId, 'revoked', 'Connection deleted');
                }
                break;
        }

        // Mark webhook as processed
        await db.update(integrationWebhooks)
            .set({ processedAt: new Date().toISOString() })
            .where(eq(integrationWebhooks.id, webhookId));

    } catch (error) {
        // Log error
        await db.update(integrationWebhooks)
            .set({
                processedAt: new Date().toISOString(),
                error: error instanceof Error ? error.message : 'Unknown error',
            })
            .where(eq(integrationWebhooks.id, webhookId));
        throw error;
    }
}

async function updateConnectionStatus(
    nangoConnectionId: string,
    status: ConnectionStatus,
    statusMessage?: string
): Promise<void> {
    await db.update(userIntegrations)
        .set({
            status,
            statusMessage: statusMessage || null,
            updatedAt: new Date().toISOString(),
        })
        .where(eq(userIntegrations.nangoConnectionId, nangoConnectionId));
}
