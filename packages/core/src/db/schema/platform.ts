import { pgSchema, text, boolean, timestamp, unique, foreignKey, index, jsonb } from "drizzle-orm/pg-core"
import { organization, user } from './auth';

// Define platform schema for apps and subscriptions
export const platformSchema = pgSchema("platform");

export const subscriptionStatus = platformSchema.enum("subscription_status", ['active', 'canceled', 'past_due', 'trialing'])

// Apps - available applications (id is the slug)
export const apps = platformSchema.table("apps", {
    id: text().primaryKey().notNull(),  // Slug: 'wellness', 'learning', 'roommates', 'storyboard', 'talent', 'crm', 'vpms'
    name: text().notNull(),              // 'Talent Acquisition', 'Paworx'
    description: text(),
    isActive: boolean("is_active").default(true).notNull(),
    createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
});

// Subscriptions - links organizations to apps they have access to
export const subscriptions = platformSchema.table("subscriptions", {
    id: text().primaryKey().notNull(),
    organizationId: text("organization_id").notNull(),
    appId: text("app_id").notNull(),
    status: subscriptionStatus().default('active').notNull(),
    startsAt: timestamp("starts_at", { mode: 'string' }).defaultNow().notNull(),
    expiresAt: timestamp("expires_at", { mode: 'string' }),
    metadata: text(), // JSON string for flexibility
    createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
    foreignKey({
        columns: [table.organizationId],
        foreignColumns: [organization.id],
        name: "subscriptions_organization_id_fk"
    }).onDelete("cascade"),
    foreignKey({
        columns: [table.appId],
        foreignColumns: [apps.id],
        name: "subscriptions_app_id_fk"
    }).onDelete("cascade"),
    index("subscriptions_organization_id_idx").using("btree", table.organizationId.asc().nullsLast().op("text_ops")),
    index("subscriptions_app_id_idx").using("btree", table.appId.asc().nullsLast().op("text_ops")),
    index("subscriptions_status_idx").using("btree", table.status.asc().nullsLast()),
    // Unique constraint: one subscription per org-app pair
    unique("subscriptions_org_app_unique").on(table.organizationId, table.appId),
]);

// Type exports
export type App = typeof apps.$inferSelect;
export type NewApp = typeof apps.$inferInsert;
export type Subscription = typeof subscriptions.$inferSelect;
export type NewSubscription = typeof subscriptions.$inferInsert;

// App IDs as const for type safety
export const APP_IDS = ['wellness', 'learning', 'roommates', 'storyboard', 'talent', 'crm', 'vpms'] as const;
export type AppId = typeof APP_IDS[number];

// ============================================
// Notifications
// ============================================

export const notificationChannel = platformSchema.enum("notification_channel", ['in_app', 'email', 'mention']);

// Notifications - all notifications sent to users
export const notifications = platformSchema.table("notifications", {
    id: text().primaryKey().notNull(),
    organizationId: text("organization_id").notNull(),
    appId: text("app_id").notNull(),
    userId: text("user_id").notNull(),
    title: text().notNull(),
    body: text(),
    category: text().notNull(),  // e.g., 'mention', 'system', 'update'
    actionUrl: text("action_url"),
    channel: notificationChannel().notNull(),
    metadata: jsonb(),  // Additional data for the notification
    readAt: timestamp("read_at", { mode: 'string' }),
    createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
    foreignKey({
        columns: [table.organizationId],
        foreignColumns: [organization.id],
        name: "notifications_organization_id_fk"
    }).onDelete("cascade"),
    foreignKey({
        columns: [table.appId],
        foreignColumns: [apps.id],
        name: "notifications_app_id_fk"
    }).onDelete("cascade"),
    foreignKey({
        columns: [table.userId],
        foreignColumns: [user.id],
        name: "notifications_user_id_fk"
    }).onDelete("cascade"),
    index("notifications_user_id_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
    index("notifications_org_app_idx").using("btree", table.organizationId.asc().nullsLast().op("text_ops"), table.appId.asc().nullsLast().op("text_ops")),
    index("notifications_category_idx").using("btree", table.category.asc().nullsLast().op("text_ops")),
    index("notifications_created_at_idx").using("btree", table.createdAt.desc().nullsLast()),
    index("notifications_unread_idx").using("btree", table.userId.asc().nullsLast().op("text_ops"), table.readAt.asc().nullsLast()),
]);

// Notification Preferences - user preferences per app per category
export const notificationPreferences = platformSchema.table("notification_preferences", {
    id: text().primaryKey().notNull(),
    userId: text("user_id").notNull(),
    appId: text("app_id"),  // null = global preference
    category: text().notNull(),  // e.g., 'mention', 'system', 'update', or '*' for all
    channels: jsonb().$type<string[]>().notNull().default(['in_app']),  // enabled channels
    createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
    foreignKey({
        columns: [table.userId],
        foreignColumns: [user.id],
        name: "notification_preferences_user_id_fk"
    }).onDelete("cascade"),
    foreignKey({
        columns: [table.appId],
        foreignColumns: [apps.id],
        name: "notification_preferences_app_id_fk"
    }).onDelete("cascade"),
    index("notification_preferences_user_id_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
    unique("notification_preferences_user_app_category_unique").on(table.userId, table.appId, table.category),
]);

// Type exports for notifications
export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;
export type NotificationPreference = typeof notificationPreferences.$inferSelect;
export type NewNotificationPreference = typeof notificationPreferences.$inferInsert;
export type NotificationChannel = typeof notificationChannel.enumValues[number];
