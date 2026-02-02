/**
 * Nango Client
 *
 * Wrapper around the Nango SDK for managing OAuth integrations.
 * Provides a unified interface for connecting to external services.
 *
 * Setup:
 * 1. Create a Nango account at https://nango.dev
 * 2. Set NANGO_SECRET_KEY in your environment
 * 3. Configure integrations in Nango dashboard
 *
 * Self-hosting: https://nango.dev/docs/guides/platform/self-hosting
 */

import type { IntegrationProvider, INTEGRATION_PROVIDERS } from '../../db/schema/integrations';

// ============================================
// Types
// ============================================

export interface NangoConfig {
    secretKey: string;
    host?: string; // For self-hosted Nango
}

export interface NangoConnection {
    id: string;
    connectionId: string;
    integrationId: string;
    providerId: string;
    createdAt: string;
    updatedAt: string;
    credentials: NangoCredentials;
    metadata?: Record<string, unknown>;
}

export interface NangoCredentials {
    type: 'OAUTH2' | 'OAUTH1' | 'API_KEY' | 'BASIC';
    accessToken?: string;
    refreshToken?: string;
    expiresAt?: string;
    rawCredentials?: Record<string, unknown>;
}

export interface NangoProxyConfig {
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    endpoint: string;
    connectionId: string;
    providerConfigKey: string;
    data?: unknown;
    headers?: Record<string, string>;
    params?: Record<string, string>;
    retries?: number;
}

export interface NangoProxyResponse<T = unknown> {
    data: T;
    status: number;
    headers: Record<string, string>;
}

export interface ConnectSessionResult {
    token: string;
    expiresAt: string;
}

// ============================================
// Nango Client Class
// ============================================

export class NangoClient {
    private secretKey: string;
    private baseUrl: string;

    constructor(config: NangoConfig) {
        this.secretKey = config.secretKey;
        this.baseUrl = config.host || 'https://api.nango.dev';
    }

    private async request<T>(
        method: string,
        path: string,
        body?: unknown
    ): Promise<T> {
        const url = `${this.baseUrl}${path}`;
        const response = await fetch(url, {
            method,
            headers: {
                'Authorization': `Bearer ${this.secretKey}`,
                'Content-Type': 'application/json',
            },
            body: body ? JSON.stringify(body) : undefined,
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Nango API error: ${response.status} - ${error}`);
        }

        return response.json();
    }

    /**
     * Create a connect session for the frontend to initiate OAuth
     * Returns a token that can be used with Nango's frontend SDK
     */
    async createConnectSession(params: {
        endUserId: string; // Your user ID
        organizationId?: string;
        integrationId: string; // Nango integration ID (e.g., 'google-calendar')
        connectionId?: string; // Optional custom connection ID
        connectionConfig?: Record<string, unknown>;
    }): Promise<ConnectSessionResult> {
        return this.request<ConnectSessionResult>('POST', '/connect/sessions', {
            end_user: {
                id: params.endUserId,
                organization_id: params.organizationId,
            },
            allowed_integrations: [params.integrationId],
            integration_id: params.integrationId,
            connection_id: params.connectionId,
            connection_config: params.connectionConfig,
        });
    }

    /**
     * Get a connection by ID
     */
    async getConnection(
        integrationId: string,
        connectionId: string
    ): Promise<NangoConnection | null> {
        try {
            return await this.request<NangoConnection>(
                'GET',
                `/connection/${connectionId}?provider_config_key=${integrationId}`
            );
        } catch (error) {
            // Connection not found
            return null;
        }
    }

    /**
     * List all connections for a user
     */
    async listConnections(params?: {
        integrationId?: string;
        connectionId?: string;
    }): Promise<NangoConnection[]> {
        const queryParams = new URLSearchParams();
        if (params?.integrationId) {
            queryParams.set('provider_config_key', params.integrationId);
        }
        if (params?.connectionId) {
            queryParams.set('connection_id', params.connectionId);
        }
        const query = queryParams.toString();
        const path = query ? `/connections?${query}` : '/connections';

        const result = await this.request<{ connections: NangoConnection[] }>('GET', path);
        return result.connections;
    }

    /**
     * Delete a connection
     */
    async deleteConnection(
        integrationId: string,
        connectionId: string
    ): Promise<void> {
        await this.request(
            'DELETE',
            `/connection/${connectionId}?provider_config_key=${integrationId}`
        );
    }

    /**
     * Make a proxied API request through Nango
     * Nango automatically injects the user's credentials
     */
    async proxy<T = unknown>(config: NangoProxyConfig): Promise<NangoProxyResponse<T>> {
        const { method, endpoint, connectionId, providerConfigKey, data, headers, params, retries } = config;

        const queryParams = new URLSearchParams();
        queryParams.set('connection_id', connectionId);
        queryParams.set('provider_config_key', providerConfigKey);
        if (retries !== undefined) {
            queryParams.set('retries', String(retries));
        }

        const response = await fetch(`${this.baseUrl}/proxy${endpoint}?${queryParams}`, {
            method,
            headers: {
                'Authorization': `Bearer ${this.secretKey}`,
                'Content-Type': 'application/json',
                ...headers,
            },
            body: data ? JSON.stringify(data) : undefined,
        });

        const responseData = await response.json();

        return {
            data: responseData as T,
            status: response.status,
            headers: Object.fromEntries(response.headers.entries()),
        };
    }

    /**
     * Trigger a sync for a connection
     */
    async triggerSync(
        integrationId: string,
        connectionId: string,
        syncName: string
    ): Promise<void> {
        await this.request('POST', '/sync/trigger', {
            provider_config_key: integrationId,
            connection_id: connectionId,
            syncs: [syncName],
        });
    }

    /**
     * Get sync status for a connection
     */
    async getSyncStatus(
        integrationId: string,
        connectionId: string
    ): Promise<{ syncs: Array<{ name: string; status: string; lastSyncDate?: string }> }> {
        return this.request(
            'GET',
            `/sync/status?provider_config_key=${integrationId}&connection_id=${connectionId}`
        );
    }

    /**
     * Execute a Nango action
     */
    async triggerAction<TInput = unknown, TOutput = unknown>(
        integrationId: string,
        connectionId: string,
        actionName: string,
        input?: TInput
    ): Promise<TOutput> {
        return this.request<TOutput>('POST', '/action/trigger', {
            provider_config_key: integrationId,
            connection_id: connectionId,
            action_name: actionName,
            input,
        });
    }
}

// ============================================
// Singleton Instance
// ============================================

let nangoClient: NangoClient | null = null;

/**
 * Get the Nango client instance
 * Initializes with NANGO_SECRET_KEY from environment
 */
export function getNangoClient(): NangoClient {
    if (!nangoClient) {
        const secretKey = process.env.NANGO_SECRET_KEY;
        if (!secretKey) {
            throw new Error('NANGO_SECRET_KEY environment variable is not set');
        }
        nangoClient = new NangoClient({
            secretKey,
            host: process.env.NANGO_HOST, // Optional for self-hosted
        });
    }
    return nangoClient;
}

/**
 * Check if Nango is configured
 */
export function isNangoConfigured(): boolean {
    return !!process.env.NANGO_SECRET_KEY;
}
