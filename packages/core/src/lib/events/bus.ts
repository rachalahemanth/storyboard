/**
 * Event Bus
 *
 * In-process pub/sub for broadcasting events to connected clients.
 * Uses EventEmitter for SSE connections.
 */

import { EventEmitter } from 'events';

export interface Event {
  type: string;
  topic: string;
  payload: Record<string, unknown>;
  timestamp: string;
}

class EventBus extends EventEmitter {
  private static instance: EventBus;

  private constructor() {
    super();
    this.setMaxListeners(1000); // Allow many SSE connections
  }

  static getInstance(): EventBus {
    if (!EventBus.instance) {
      EventBus.instance = new EventBus();
    }
    return EventBus.instance;
  }

  /**
   * Publish an event to all subscribers
   */
  publish(topic: string, event: Event): void {
    this.emit(topic, event);
    // Also emit to wildcard channel for all events
    this.emit('*', event);
  }

  /**
   * Subscribe to events for a specific topic
   */
  subscribe(topic: string, handler: (event: Event) => void): () => void {
    this.on(topic, handler);

    // Return unsubscribe function
    return () => {
      this.off(topic, handler);
    };
  }

  /**
   * Subscribe to all events
   */
  subscribeAll(handler: (event: Event) => void): () => void {
    return this.subscribe('*', handler);
  }
}

// Export singleton instance
export const eventBus = EventBus.getInstance();
