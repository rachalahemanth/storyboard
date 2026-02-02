import { createAppContext } from "@repo/core/platform/app";

/**
 * Talent App Context
 *
 * Provides app-scoped utilities for notifications, etc.
 *
 * @example
 * ```ts
 * import { app } from "@/lib/app";
 *
 * // Get notifications
 * const { notifications } = await app.notifications.get();
 *
 * // Send a notification
 * await app.notifications.send({
 *   userIds: [userId],
 *   title: "New Application",
 *   category: "application",
 * });
 * ```
 */
export const app = createAppContext("talent");

// Re-export for convenience
export const { appId, notifications } = app;
