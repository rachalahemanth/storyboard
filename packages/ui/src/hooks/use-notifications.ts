"use client";

import { useState, useEffect, useCallback, useRef } from "react";

export interface NotificationEvent {
  type: string;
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
      channel: "in_app" | "email" | "mention";
    };
  };
  timestamp: string;
}

export interface UseNotificationsOptions {
  /** SSE endpoint URL (default: /api/notifications/stream) */
  endpoint?: string;
  /** Callback when a new notification arrives */
  onNotification?: (event: NotificationEvent) => void;
  /** Whether to auto-connect (default: true) */
  autoConnect?: boolean;
}

export interface UseNotificationsReturn {
  /** Whether connected to the SSE stream */
  isConnected: boolean;
  /** Latest notification event */
  lastEvent: NotificationEvent | null;
  /** Unread count (incremented on new notifications, can be synced with server) */
  unreadCount: number;
  /** Set unread count (to sync with server) */
  setUnreadCount: (count: number) => void;
  /** Increment unread count */
  incrementUnread: () => void;
  /** Decrement unread count */
  decrementUnread: () => void;
  /** Reset unread count to zero */
  resetUnread: () => void;
  /** Manually connect to the stream */
  connect: () => void;
  /** Manually disconnect from the stream */
  disconnect: () => void;
}

/**
 * Hook for real-time notification updates via SSE
 *
 * @example
 * ```tsx
 * const { isConnected, unreadCount, lastEvent } = useNotifications({
 *   onNotification: (event) => {
 *     toast.info(event.payload.notification?.title);
 *   },
 * });
 * ```
 */
export function useNotifications(
  options: UseNotificationsOptions = {}
): UseNotificationsReturn {
  const {
    endpoint = "/api/notifications/stream",
    onNotification,
    autoConnect = true,
  } = options;

  const [isConnected, setIsConnected] = useState(false);
  const [lastEvent, setLastEvent] = useState<NotificationEvent | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);

  const eventSourceRef = useRef<EventSource | null>(null);
  const onNotificationRef = useRef(onNotification);

  // Keep callback ref up to date
  useEffect(() => {
    onNotificationRef.current = onNotification;
  }, [onNotification]);

  const connect = useCallback(() => {
    // Don't reconnect if already connected
    if (eventSourceRef.current?.readyState === EventSource.OPEN) {
      return;
    }

    // Close existing connection
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    const es = new EventSource(endpoint);
    eventSourceRef.current = es;

    es.onopen = () => {
      setIsConnected(true);
    };

    es.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);

        // Skip connection message
        if (data.type === "connected") {
          return;
        }

        const notificationEvent = data as NotificationEvent;
        setLastEvent(notificationEvent);

        // Increment unread count on new notification
        if (data.type === "notification.created") {
          setUnreadCount((prev) => prev + 1);
        }

        // Call the callback
        onNotificationRef.current?.(notificationEvent);
      } catch {
        // Ignore parse errors (e.g., ping messages)
      }
    };

    es.onerror = () => {
      setIsConnected(false);
      // EventSource will auto-reconnect
    };
  }, [endpoint]);

  const disconnect = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
      setIsConnected(false);
    }
  }, []);

  const incrementUnread = useCallback(() => {
    setUnreadCount((prev) => prev + 1);
  }, []);

  const decrementUnread = useCallback(() => {
    setUnreadCount((prev) => Math.max(0, prev - 1));
  }, []);

  const resetUnread = useCallback(() => {
    setUnreadCount(0);
  }, []);

  // Auto-connect on mount
  useEffect(() => {
    if (autoConnect) {
      connect();
    }

    return () => {
      disconnect();
    };
  }, [autoConnect, connect, disconnect]);

  return {
    isConnected,
    lastEvent,
    unreadCount,
    setUnreadCount,
    incrementUnread,
    decrementUnread,
    resetUnread,
    connect,
    disconnect,
  };
}
