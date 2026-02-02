import {
  getNotifications,
  getUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  sendNotification,
  getNotificationPreferences,
  updateNotificationPreferences,
  type NotificationItem,
  type NotificationPreferenceItem,
  type NotificationChannel,
} from "../lib/notifications/actions";

// =============================================================================
// TYPES
// =============================================================================

export interface AppNotifications {
  /**
   * Get notifications for the current user in this app
   */
  get: (options?: {
    limit?: number;
    offset?: number;
    category?: string;
    unreadOnly?: boolean;
  }) => Promise<{ notifications: NotificationItem[]; hasMore: boolean }>;

  /**
   * Get unread notification count for this app
   */
  getUnreadCount: () => Promise<number>;

  /**
   * Mark a notification as read
   */
  markAsRead: (notificationId: string) => Promise<{ success: boolean }>;

  /**
   * Mark all notifications as read in this app
   */
  markAllAsRead: () => Promise<{ success: boolean; count: number }>;

  /**
   * Send a notification to users in this app
   */
  send: (params: {
    userIds: string[];
    title: string;
    body?: string;
    category: string;
    actionUrl?: string;
    metadata?: Record<string, unknown>;
  }) => Promise<{ success: boolean; sent: number; failed: number }>;

  /**
   * Get user's notification preferences for this app
   */
  getPreferences: () => Promise<NotificationPreferenceItem[]>;

  /**
   * Update user's notification preferences for this app
   */
  updatePreferences: (
    category: string,
    channels: NotificationChannel[]
  ) => Promise<{ success: boolean }>;
}

export interface AppContext {
  /** The app identifier */
  appId: string;

  /** App-scoped notification utilities */
  notifications: AppNotifications;
}

// =============================================================================
// FACTORY
// =============================================================================

/**
 * Create an app context with scoped utilities.
 *
 * This factory provides app-specific wrappers around core functionality,
 * reducing boilerplate and ensuring consistent app identification.
 *
 * @example
 * ```ts
 * // apps/ta/src/lib/app.ts
 * import { createAppContext } from "@repo/core/platform/app";
 *
 * export const app = createAppContext("ta");
 *
 * // Then in your actions:
 * import { app } from "@/lib/app";
 *
 * export async function getNotifications(options) {
 *   return app.notifications.get(options);
 * }
 *
 * export async function sendWelcomeNotification(userId: string) {
 *   return app.notifications.send({
 *     userIds: [userId],
 *     title: "Welcome to TA!",
 *     category: "onboarding",
 *   });
 * }
 * ```
 */
export function createAppContext(appId: string): AppContext {
  return {
    appId,

    notifications: {
      get: (options) => getNotifications(appId, options),

      getUnreadCount: () => getUnreadCount(appId),

      markAsRead: (notificationId) => markNotificationAsRead(notificationId),

      markAllAsRead: () => markAllNotificationsAsRead(appId),

      send: (params) => sendNotification(appId, params),

      getPreferences: () => getNotificationPreferences(appId),

      updatePreferences: (category, channels) =>
        updateNotificationPreferences(appId, category, channels),
    },
  };
}

// Re-export types for convenience
export type { NotificationItem, NotificationPreferenceItem, NotificationChannel };
