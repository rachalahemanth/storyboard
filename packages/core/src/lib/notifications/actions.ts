"use server";

import { db } from "../../db/client";
import { notifications, notificationPreferences } from "../../db/schema/platform";
import { user } from "../../db/schema/auth";
import { eq, and, desc, isNull, inArray, ilike, or } from "drizzle-orm";
import { nanoid } from "nanoid";
import { notify as notifyService, type NotifyParams } from "./index";
import { getCurrentUser } from "../../auth/actions";

// =============================================================================
// TYPES
// =============================================================================

export type NotificationChannel = "in_app" | "email" | "mention";

export interface NotificationItem {
  id: string;
  title: string;
  body: string | null;
  category: string;
  actionUrl: string | null;
  channel: NotificationChannel;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPreferenceItem {
  category: string;
  channels: NotificationChannel[];
  appId: string | null;
}

// =============================================================================
// CONTEXT HELPERS
// =============================================================================

async function requireAuth() {
  const ctx = await getCurrentUser();
  if (!ctx?.currentUser) {
    throw new Error("Not authenticated");
  }
  return {
    userId: ctx.currentUser.id,
    organizationId: ctx.organizationId,
  };
}

// =============================================================================
// NOTIFICATION QUERIES
// =============================================================================

/**
 * Get notifications for the current user
 */
export async function getNotifications(
  appId: string,
  options?: {
    limit?: number;
    offset?: number;
    category?: string;
    unreadOnly?: boolean;
  }
): Promise<{ notifications: NotificationItem[]; hasMore: boolean }> {
  const { userId, organizationId } = await requireAuth();

  if (!organizationId) {
    return { notifications: [], hasMore: false };
  }

  const limit = options?.limit ?? 20;
  const offset = options?.offset ?? 0;

  const conditions = [
    eq(notifications.userId, userId),
    eq(notifications.appId, appId),
    eq(notifications.organizationId, organizationId),
  ];

  if (options?.category) {
    conditions.push(eq(notifications.category, options.category));
  }

  if (options?.unreadOnly) {
    conditions.push(isNull(notifications.readAt));
  }

  const results = await db
    .select()
    .from(notifications)
    .where(and(...conditions))
    .orderBy(desc(notifications.createdAt))
    .limit(limit + 1)
    .offset(offset);

  const hasMore = results.length > limit;
  const items = results.slice(0, limit);

  return {
    notifications: items.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      category: n.category,
      actionUrl: n.actionUrl,
      channel: n.channel as NotificationChannel,
      readAt: n.readAt,
      createdAt: n.createdAt,
    })),
    hasMore,
  };
}

/**
 * Get unread notification count
 */
export async function getUnreadCount(appId: string): Promise<number> {
  const { userId, organizationId } = await requireAuth();

  if (!organizationId) {
    return 0;
  }

  const results = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, userId),
        eq(notifications.appId, appId),
        eq(notifications.organizationId, organizationId),
        isNull(notifications.readAt)
      )
    );

  return results.length;
}

// =============================================================================
// NOTIFICATION MUTATIONS
// =============================================================================

/**
 * Mark a notification as read
 */
export async function markNotificationAsRead(
  notificationId: string
): Promise<{ success: boolean }> {
  const { userId } = await requireAuth();

  await db
    .update(notifications)
    .set({ readAt: new Date().toISOString() })
    .where(
      and(
        eq(notifications.id, notificationId),
        eq(notifications.userId, userId)
      )
    );

  return { success: true };
}

/**
 * Mark all notifications as read for the current user in an app
 */
export async function markAllNotificationsAsRead(
  appId: string
): Promise<{ success: boolean; count: number }> {
  const { userId, organizationId } = await requireAuth();

  if (!organizationId) {
    return { success: false, count: 0 };
  }

  const result = await db
    .update(notifications)
    .set({ readAt: new Date().toISOString() })
    .where(
      and(
        eq(notifications.userId, userId),
        eq(notifications.appId, appId),
        eq(notifications.organizationId, organizationId),
        isNull(notifications.readAt)
      )
    );

  return { success: true, count: result.rowCount ?? 0 };
}

/**
 * Send a notification to one or more users
 */
export async function sendNotification(
  appId: string,
  params: {
    userIds: string[];
    title: string;
    body?: string;
    category: string;
    actionUrl?: string;
    metadata?: Record<string, unknown>;
  }
): Promise<{ success: boolean; sent: number; failed: number }> {
  const { organizationId } = await requireAuth();

  if (!organizationId) {
    throw new Error("No organization context");
  }

  const result = await notifyService({
    organizationId,
    appId,
    userIds: params.userIds,
    title: params.title,
    body: params.body,
    category: params.category,
    actionUrl: params.actionUrl,
    metadata: params.metadata,
  });

  return {
    success: result.failed.length === 0,
    sent: result.sent.length,
    failed: result.failed.length,
  };
}

// =============================================================================
// PREFERENCES
// =============================================================================

/**
 * Get user's notification preferences
 */
export async function getNotificationPreferences(
  appId: string
): Promise<NotificationPreferenceItem[]> {
  const { userId } = await requireAuth();

  const prefs = await db
    .select()
    .from(notificationPreferences)
    .where(
      and(
        eq(notificationPreferences.userId, userId),
        or(
          eq(notificationPreferences.appId, appId),
          isNull(notificationPreferences.appId)
        )
      )
    );

  return prefs.map((p) => ({
    category: p.category,
    channels: p.channels as NotificationChannel[],
    appId: p.appId,
  }));
}

/**
 * Update user's notification preferences for a category
 */
export async function updateNotificationPreferences(
  appId: string | null,
  category: string,
  channels: NotificationChannel[]
): Promise<{ success: boolean }> {
  const { userId } = await requireAuth();

  const id = nanoid();

  await db
    .insert(notificationPreferences)
    .values({
      id,
      userId,
      appId,
      category,
      channels,
    })
    .onConflictDoUpdate({
      target: [
        notificationPreferences.userId,
        notificationPreferences.appId,
        notificationPreferences.category,
      ],
      set: {
        channels,
        updatedAt: new Date().toISOString(),
      },
    });

  return { success: true };
}

// =============================================================================
// USER SEARCH (for compose)
// =============================================================================

/**
 * Search users in the organization for notification recipients
 */
export async function searchNotificationRecipients(
  query: string
): Promise<{ id: string; name: string; email: string }[]> {
  const { organizationId } = await requireAuth();

  if (!organizationId || !query || query.length < 2) {
    return [];
  }

  // Get members of the organization
  const { member } = await import("../../db/schema/auth");

  const members = await db
    .select({
      userId: member.userId,
    })
    .from(member)
    .where(eq(member.organizationId, organizationId));

  if (members.length === 0) {
    return [];
  }

  const memberUserIds = members.map((m) => m.userId);

  const users = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
    })
    .from(user)
    .where(
      and(
        inArray(user.id, memberUserIds),
        or(ilike(user.name, `%${query}%`), ilike(user.email, `%${query}%`))
      )
    )
    .limit(10);

  return users;
}
