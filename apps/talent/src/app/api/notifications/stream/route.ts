import { NextRequest } from "next/server";
import { eventBus, type Event } from "@repo/core/events";
import { getCurrentUser } from "@repo/core/auth/actions";
import { NOTIFICATION_EVENTS } from "@repo/core/notifications";

/**
 * SSE endpoint for real-time notification updates
 *
 * Streams notification events to the connected client, filtered by user ID.
 */
export async function GET(req: NextRequest) {
  // Authenticate
  let userId: string;
  try {
    const ctx = await getCurrentUser();
    if (!ctx?.currentUser?.id) {
      return new Response("Unauthorized", { status: 401 });
    }
    userId = ctx.currentUser.id;
  } catch {
    return new Response("Unauthorized", { status: 401 });
  }

  // Create a readable stream for SSE
  const stream = new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();

      // Send initial connection message
      controller.enqueue(
        encoder.encode(`data: ${JSON.stringify({ type: "connected", userId })}\n\n`)
      );

      // Subscribe to user-specific notification events
      const unsubscribe = eventBus.subscribe(
        `notification:${userId}`,
        (event: Event) => {
          try {
            const data = JSON.stringify({
              type: event.type,
              payload: event.payload,
              timestamp: event.timestamp,
            });
            controller.enqueue(encoder.encode(`data: ${data}\n\n`));
          } catch {
            // Client disconnected
          }
        }
      );

      // Also subscribe to specific event types for this user
      const unsubscribeCreated = eventBus.subscribe(
        NOTIFICATION_EVENTS.NOTIFICATION_CREATED,
        (event: Event) => {
          // Only send if it's for this user
          if ((event.payload as any)?.userId === userId) {
            try {
              const data = JSON.stringify({
                type: event.type,
                payload: event.payload,
                timestamp: event.timestamp,
              });
              controller.enqueue(encoder.encode(`data: ${data}\n\n`));
            } catch {
              // Client disconnected
            }
          }
        }
      );

      // Keep-alive ping every 30 seconds
      const pingInterval = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: ping\n\n`));
        } catch {
          clearInterval(pingInterval);
        }
      }, 30000);

      // Cleanup on close
      req.signal.addEventListener("abort", () => {
        unsubscribe();
        unsubscribeCreated();
        clearInterval(pingInterval);
        try {
          controller.close();
        } catch {
          // Already closed
        }
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no", // Disable nginx buffering
    },
  });
}
