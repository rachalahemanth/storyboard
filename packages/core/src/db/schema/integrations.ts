import { pgSchema, text, boolean, timestamp, index, foreignKey, unique, jsonb } from "drizzle-orm/pg-core";
import { organization, user } from './auth';

// Define integrations schema
export const integrationsSchema = pgSchema("integrations");

// ============================================
// Integration Providers
// ============================================

// Supported integration categories
export const INTEGRATION_CATEGORIES = [
    'calendar',
    'crm',
    'email',
    'storage',
    'communication',
    'hr',
    'job_board',
    'ats',
    'payment',
    'analytics',
    'other',
] as const;

export type IntegrationCategory = typeof INTEGRATION_CATEGORIES[number];

// Supported providers (maps to Nango integration IDs)
export const INTEGRATION_PROVIDERS = {
    // Calendar
    'google-calendar': { category: 'calendar', name: 'Google Calendar', nangoIntegrationId: 'google-calendar' },
    'outlook-calendar': { category: 'calendar', name: 'Outlook Calendar', nangoIntegrationId: 'outlook-calendar' },
    // CRM
    'salesforce': { category: 'crm', name: 'Salesforce', nangoIntegrationId: 'salesforce' },
    'hubspot': { category: 'crm', name: 'HubSpot', nangoIntegrationId: 'hubspot' },
    // Email
    'gmail': { category: 'email', name: 'Gmail', nangoIntegrationId: 'google-mail' },
    'outlook-mail': { category: 'email', name: 'Outlook Mail', nangoIntegrationId: 'microsoft-outlook' },
    // Storage
    'google-drive': { category: 'storage', name: 'Google Drive', nangoIntegrationId: 'google-drive' },
    'dropbox': { category: 'storage', name: 'Dropbox', nangoIntegrationId: 'dropbox' },
    'onedrive': { category: 'storage', name: 'OneDrive', nangoIntegrationId: 'onedrive' },
    // Communication
    'slack': { category: 'communication', name: 'Slack', nangoIntegrationId: 'slack' },
    'teams': { category: 'communication', name: 'Microsoft Teams', nangoIntegrationId: 'microsoft-teams' },
    'zoom': { category: 'communication', name: 'Zoom', nangoIntegrationId: 'zoom' },
    // HR / ATS
    'greenhouse': { category: 'ats', name: 'Greenhouse', nangoIntegrationId: 'greenhouse' },
    'lever': { category: 'ats', name: 'Lever', nangoIntegrationId: 'lever' },
    'workday': { category: 'hr', name: 'Workday', nangoIntegrationId: 'workday' },
    'bamboohr': { category: 'hr', name: 'BambooHR', nangoIntegrationId: 'bamboohr' },
    // Job Boards
    'linkedin': { category: 'job_board', name: 'LinkedIn', nangoIntegrationId: 'linkedin' },
    'indeed': { category: 'job_board', name: 'Indeed', nangoIntegrationId: 'indeed' },
} as const;

export type IntegrationProvider = keyof typeof INTEGRATION_PROVIDERS;

// Connection status
export const connectionStatusValues = ['pending', 'active', 'expired', 'revoked', 'error'] as const;
export type ConnectionStatus = typeof connectionStatusValues[number];
export const connectionStatus = integrationsSchema.enum("connection_status", connectionStatusValues);

// ============================================
// User Integrations (Connections)
// ============================================

/**
 * Tracks user connections to external services via Nango
 * Each row represents a user's authenticated connection to a provider
 */
export const userIntegrations = integrationsSchema.table("user_integrations", {
    id: text().primaryKey().notNull(),
    organizationId: text("organization_id").notNull(),
    userId: text("user_id").notNull(),
    // Provider info
    provider: text().notNull(), // e.g., 'google-calendar', 'salesforce'
    category: text().notNull(), // e.g., 'calendar', 'crm'
    // Nango connection info
    nangoConnectionId: text("nango_connection_id").notNull(), // Nango's connection ID
    nangoIntegrationId: text("nango_integration_id").notNull(), // Nango's integration ID
    // Status
    status: connectionStatus().default('pending').notNull(),
    statusMessage: text("status_message"), // Error message or status details
    // Metadata
    accountEmail: text("account_email"), // The connected account's email/identifier
    accountName: text("account_name"), // Display name for the connection
    scopes: jsonb().$type<string[]>(), // Granted OAuth scopes
    metadata: jsonb().$type<Record<string, unknown>>(), // Provider-specific metadata
    // Timestamps
    connectedAt: timestamp("connected_at", { mode: 'string' }),
    lastUsedAt: timestamp("last_used_at", { mode: 'string' }),
    expiresAt: timestamp("expires_at", { mode: 'string' }), // Token expiration (if known)
    createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
    foreignKey({
        columns: [table.organizationId],
        foreignColumns: [organization.id],
        name: "user_integrations_organization_id_fk"
    }).onDelete("cascade"),
    foreignKey({
        columns: [table.userId],
        foreignColumns: [user.id],
        name: "user_integrations_user_id_fk"
    }).onDelete("cascade"),
    index("user_integrations_organization_id_idx").using("btree", table.organizationId.asc().nullsLast().op("text_ops")),
    index("user_integrations_user_id_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
    index("user_integrations_provider_idx").using("btree", table.provider.asc().nullsLast().op("text_ops")),
    index("user_integrations_category_idx").using("btree", table.category.asc().nullsLast().op("text_ops")),
    index("user_integrations_status_idx").using("btree", table.status.asc().nullsLast()),
    // A user can only have one active connection per provider per org
    unique("user_integrations_user_provider_unique").on(table.userId, table.organizationId, table.provider),
]);

// ============================================
// Organization Integration Settings
// ============================================

/**
 * Organization-level integration settings
 * Controls which integrations are enabled for an organization
 */
export const organizationIntegrationSettings = integrationsSchema.table("organization_integration_settings", {
    id: text().primaryKey().notNull(),
    organizationId: text("organization_id").notNull(),
    provider: text().notNull(),
    // Settings
    isEnabled: boolean("is_enabled").default(true).notNull(),
    isRequired: boolean("is_required").default(false).notNull(), // Required for users to connect
    // Configuration
    defaultScopes: jsonb("default_scopes").$type<string[]>(), // Default OAuth scopes to request
    config: jsonb().$type<Record<string, unknown>>(), // Provider-specific org config
    // Timestamps
    createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
    foreignKey({
        columns: [table.organizationId],
        foreignColumns: [organization.id],
        name: "org_integration_settings_organization_id_fk"
    }).onDelete("cascade"),
    index("org_integration_settings_organization_id_idx").using("btree", table.organizationId.asc().nullsLast().op("text_ops")),
    unique("org_integration_settings_org_provider_unique").on(table.organizationId, table.provider),
]);

// ============================================
// Integration Webhooks Log
// ============================================

/**
 * Logs webhooks received from Nango (credential updates, etc.)
 */
export const integrationWebhooks = integrationsSchema.table("integration_webhooks", {
    id: text().primaryKey().notNull(),
    // Webhook info
    nangoConnectionId: text("nango_connection_id"),
    provider: text(),
    eventType: text("event_type").notNull(), // e.g., 'auth', 'sync', 'error'
    eventName: text("event_name").notNull(), // e.g., 'connection.created', 'connection.deleted'
    // Payload
    payload: jsonb().notNull(),
    // Processing status
    processedAt: timestamp("processed_at", { mode: 'string' }),
    error: text(),
    // Timestamps
    receivedAt: timestamp("received_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
    index("integration_webhooks_connection_id_idx").using("btree", table.nangoConnectionId.asc().nullsLast().op("text_ops")),
    index("integration_webhooks_event_type_idx").using("btree", table.eventType.asc().nullsLast().op("text_ops")),
    index("integration_webhooks_received_at_idx").using("btree", table.receivedAt.desc().nullsLast()),
]);

// ============================================
// Type Exports
// ============================================

export type UserIntegration = typeof userIntegrations.$inferSelect;
export type NewUserIntegration = typeof userIntegrations.$inferInsert;

export type OrganizationIntegrationSettings = typeof organizationIntegrationSettings.$inferSelect;
export type NewOrganizationIntegrationSettings = typeof organizationIntegrationSettings.$inferInsert;

export type IntegrationWebhook = typeof integrationWebhooks.$inferSelect;
export type NewIntegrationWebhook = typeof integrationWebhooks.$inferInsert;
