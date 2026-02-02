/**
 * Notification Service
 *
 * Core notification handler for sending notifications across channels.
 * - in_app: Always stored in notifications table
 * - email: Queued to notification_delivery for async dispatch
 * - mention: In-app mention notification
 */

import { db } from "../../db/client";
import { notifications, notificationPreferences } from "../../db/schema/platform";
import type { NotificationChannel } from "../../db/schema/platform";
import { user } from "../../db/schema/auth";
import { enqueueNotificationDelivery } from "../queue/pgmq";
import { eventBus, type Event } from "../events";
import { eq, and, or, inArray } from "drizzle-orm";
import { nanoid } from "nanoid";

// ============================================
// Event Types
// ============================================

export const NOTIFICATION_EVENTS = {
  NOTIFICATION_CREATED: 'notification.created',
  NOTIFICATION_READ: 'notification.read',
  NOTIFICATION_READ_ALL: 'notification.read_all',
} as const;

export type NotificationEventType = typeof NOTIFICATION_EVENTS[keyof typeof NOTIFICATION_EVENTS];

/**
 * Emit a notification event to the EventBus
 */
function emitNotificationEvent(
  eventType: NotificationEventType,
  payload: {
    userId: string;
    organizationId: string;
    appId: string;
    notificationId?: string;
    notification?: {
      id: string;
      title: string;
      body?: string;
      category: string;
      actionUrl?: string;
      channel: NotificationChannel;
    };
  }
): void {
  const event: Event = {
    type: eventType,
    topic: `notification:${payload.userId}`,
    payload: payload as unknown as Record<string, unknown>,
    timestamp: new Date().toISOString(),
  };

  eventBus.publish(eventType, event);
  // Also publish to user-specific topic for filtering
  eventBus.publish(`notification:${payload.userId}`, event);
}

// Default channels when no preference is set
const DEFAULT_CHANNELS: NotificationChannel[] = ['in_app'];

export interface NotifyParams {
  organizationId: string;
  appId: string;
  userIds: string[];
  title: string;
  body?: string;
  category: string;
  actionUrl?: string;
  metadata?: Record<string, unknown>;
}

export interface NotifyResult {
  sent: {
    userId: string;
    channels: NotificationChannel[];
    notificationId?: string;
  }[];
  failed: {
    userId: string;
    error: string;
  }[];
}

/**
 * Get user's enabled channels for a category
 * Falls back to app-level preference, then global preference, then default
 */
async function getUserChannels(
  userId: string,
  appId: string,
  category: string
): Promise<NotificationChannel[]> {
  // Look for preferences in order: specific category+app, wildcard category+app, specific category global, wildcard global
  const prefs = await db
    .select()
    .from(notificationPreferences)
    .where(
      and(
        eq(notificationPreferences.userId, userId),
        or(
          // App-specific preferences
          and(eq(notificationPreferences.appId, appId), eq(notificationPreferences.category, category)),
          and(eq(notificationPreferences.appId, appId), eq(notificationPreferences.category, '*')),
          // Global preferences (appId is null)
          and(eq(notificationPreferences.category, category)),
          and(eq(notificationPreferences.category, '*'))
        )
      )
    );

  // Find most specific match
  const appCategoryPref = prefs.find(p => p.appId === appId && p.category === category);
  if (appCategoryPref) return appCategoryPref.channels as NotificationChannel[];

  const appWildcardPref = prefs.find(p => p.appId === appId && p.category === '*');
  if (appWildcardPref) return appWildcardPref.channels as NotificationChannel[];

  const globalCategoryPref = prefs.find(p => !p.appId && p.category === category);
  if (globalCategoryPref) return globalCategoryPref.channels as NotificationChannel[];

  const globalWildcardPref = prefs.find(p => !p.appId && p.category === '*');
  if (globalWildcardPref) return globalWildcardPref.channels as NotificationChannel[];

  return DEFAULT_CHANNELS;
}

/**
 * Send notifications to one or more users
 *
 * - Checks each user's preferences for the category
 * - Creates in_app notification record
 * - Queues email/mention for async delivery
 */
export async function notify(params: NotifyParams): Promise<NotifyResult> {
  const { organizationId, appId, userIds, title, body, category, actionUrl, metadata } = params;

  const result: NotifyResult = { sent: [], failed: [] };

  // Validate users exist
  const existingUsers = await db
    .select({ id: user.id, email: user.email })
    .from(user)
    .where(inArray(user.id, userIds));

  const existingUserIds = new Set(existingUsers.map(u => u.id));
  const userEmailMap = new Map(existingUsers.map(u => [u.id, u.email]));

  for (const userId of userIds) {
    if (!existingUserIds.has(userId)) {
      result.failed.push({ userId, error: 'User not found' });
      continue;
    }

    try {
      const channels = await getUserChannels(userId, appId, category);

      if (channels.length === 0) {
        result.sent.push({ userId, channels: [] });
        continue;
      }

      let notificationId: string | undefined;

      // Always create in_app notification if in_app channel is enabled
      if (channels.includes('in_app') || channels.includes('mention')) {
        notificationId = nanoid();
        await db.insert(notifications).values({
          id: notificationId,
          organizationId,
          appId,
          userId,
          title,
          body,
          category,
          actionUrl,
          channel: channels.includes('mention') ? 'mention' : 'in_app',
          metadata,
        });
      }

      // Queue email for async delivery
      if (channels.includes('email')) {
        const emailNotificationId = notificationId || nanoid();

        // Create email notification record if we haven't created one yet
        if (!notificationId) {
          await db.insert(notifications).values({
            id: emailNotificationId,
            organizationId,
            appId,
            userId,
            title,
            body,
            category,
            actionUrl,
            channel: 'email',
            metadata,
          });
        }

        await enqueueNotificationDelivery({
          notificationId: emailNotificationId,
          channel: 'email',
          userId,
          organizationId,
          appId,
          title,
          body,
          actionUrl,
          metadata,
        });
      }

      // Emit event for real-time updates
      if (notificationId) {
        emitNotificationEvent(NOTIFICATION_EVENTS.NOTIFICATION_CREATED, {
          userId,
          organizationId,
          appId,
          notificationId,
          notification: {
            id: notificationId,
            title,
            body,
            category,
            actionUrl,
            channel: channels.includes('mention') ? 'mention' : 'in_app',
          },
        });
      }

      result.sent.push({ userId, channels, notificationId });
    } catch (error) {
      result.failed.push({
        userId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  return result;
}

/**
 * Mark a notification as read
 */
export async function markAsRead(notificationId: string, userId: string): Promise<boolean> {
  const result = await db
    .update(notifications)
    .set({ readAt: new Date().toISOString() })
    .where(
      and(
        eq(notifications.id, notificationId),
        eq(notifications.userId, userId)
      )
    );

  return (result.rowCount ?? 0) > 0;
}

/**
 * Mark all notifications as read for a user in an app
 */
export async function markAllAsRead(userId: string, appId: string): Promise<number> {
  const result = await db
    .update(notifications)
    .set({ readAt: new Date().toISOString() })
    .where(
      and(
        eq(notifications.userId, userId),
        eq(notifications.appId, appId),
        eq(notifications.readAt, null as any)
      )
    );

  return result.rowCount ?? 0;
}

/**
 * Get unread notification count for a user
 */
export async function getUnreadCount(userId: string, appId?: string): Promise<number> {
  const conditions = [
    eq(notifications.userId, userId),
    eq(notifications.readAt, null as any)
  ];

  if (appId) {
    conditions.push(eq(notifications.appId, appId));
  }

  const result = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(and(...conditions));

  return result.length;
}

/**
 * Update user notification preferences
 */
export async function updatePreferences(
  userId: string,
  appId: string | null,
  category: string,
  channels: NotificationChannel[]
): Promise<void> {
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
      target: [notificationPreferences.userId, notificationPreferences.appId, notificationPreferences.category],
      set: {
        channels,
        updatedAt: new Date().toISOString(),
      },
    });
}

/**
 * Get user's notification preferences
 */
export async function getPreferences(
  userId: string,
  appId?: string
): Promise<{ category: string; channels: NotificationChannel[]; appId: string | null }[]> {
  const conditions = [eq(notificationPreferences.userId, userId)];

  if (appId) {
    conditions.push(
      or(
        eq(notificationPreferences.appId, appId),
        eq(notificationPreferences.appId, null as any)
      )!
    );
  }

  const prefs = await db
    .select()
    .from(notificationPreferences)
    .where(and(...conditions));

  return prefs.map(p => ({
    category: p.category,
    channels: p.channels as NotificationChannel[],
    appId: p.appId,
  }));
}
