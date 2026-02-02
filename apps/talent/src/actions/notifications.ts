"use server";

/**
 * Notification actions for the TA app
 *
 * Wraps core notification actions with the TA app ID
 */

import {
  getNotifications as coreGetNotifications,
  getUnreadCount as coreGetUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead as coreMarkAllAsRead,
  sendNotification as coreSendNotification,
  getNotificationPreferences as coreGetPreferences,
  updateNotificationPreferences as coreUpdatePreferences,
  searchNotificationRecipients,
  type NotificationChannel,
} from "@repo/core/notifications/actions";
import { revalidatePath } from "next/cache";

const APP_ID = "ta";

// NOTE: Types should be imported directly from @repo/core/notifications/actions
// Do NOT re-export types from "use server" files as Next.js treats them as server references

/**
 * Get notifications for the current user
 */
export async function getNotifications(options?: {
  limit?: number;
  offset?: number;
  category?: string;
  unreadOnly?: boolean;
}) {
  return coreGetNotifications(APP_ID, options);
}

/**
 * Get unread notification count
 */
export async function getUnreadCount() {
  return coreGetUnreadCount(APP_ID);
}

/**
 * Mark a notification as read
 */
export async function markAsRead(notificationId: string) {
  const result = await markNotificationAsRead(notificationId);
  revalidatePath("/", "layout");
  return result;
}

/**
 * Mark all notifications as read
 */
export async function markAllAsRead() {
  const result = await coreMarkAllAsRead(APP_ID);
  revalidatePath("/", "layout");
  return result;
}

/**
 * Send a notification to users
 */
export async function sendNotification(params: {
  userIds: string[];
  title: string;
  body?: string;
  category: string;
  actionUrl?: string;
  metadata?: Record<string, unknown>;
}) {
  const result = await coreSendNotification(APP_ID, params);
  return result;
}

/**
 * Get user's notification preferences
 */
export async function getPreferences() {
  return coreGetPreferences(APP_ID);
}

/**
 * Update notification preferences
 */
export async function updatePreferences(
  category: string,
  channels: NotificationChannel[],
  global: boolean = false
) {
  const result = await coreUpdatePreferences(
    global ? null : APP_ID,
    category,
    channels
  );
  revalidatePath("/settings/notifications");
  return result;
}

/**
 * Search users for notification recipients
 */
export async function searchRecipients(query: string) {
  return searchNotificationRecipients(query);
}
