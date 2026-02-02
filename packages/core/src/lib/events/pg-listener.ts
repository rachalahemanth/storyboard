/**
 * PostgreSQL NOTIFY/LISTEN Bridge
 *
 * Listens for pgmq_events notifications and publishes to event bus.
 *
 * NOTE: pg_notify sends only lightweight reference {id, topic, event}
 * Full payload is fetched from pgmq.events table using the ID
 */

import { Pool } from 'pg';
import { eventBus, type Event } from './bus';
import { db } from '../../db/client';
import { sql } from 'drizzle-orm';

export class PgListener {
  private pool: Pool;
  private listening = false;

  constructor(connectionString: string) {
    this.pool = new Pool({ connectionString });
  }

  async start(): Promise<void> {
    if (this.listening) {
      return;
    }

    const client = await this.pool.connect();

    // Listen to the pgmq_events channel
    await client.query('LISTEN pgmq_events');

    client.on('notification', async (msg) => {
      if (msg.channel === 'pgmq_events' && msg.payload) {
        try {
          const notification = JSON.parse(msg.payload);

          // Fetch full event payload from pgmq.events table using the ID
          // pg_notify only sends lightweight reference {id, topic, event}
          const result = await db.execute(
            sql`SELECT payload FROM pgmq.events WHERE id = ${notification.id} LIMIT 1`
          );

          const row = result.rows[0] as { payload: Record<string, unknown> } | undefined;
          if (!row) {
            return;
          }

          const event: Event = {
            type: notification.event,
            topic: notification.topic,
            payload: row.payload,
            timestamp: new Date().toISOString(),
          };

          // Publish to event bus
          eventBus.publish(notification.topic, event);
        } catch (error) {
          console.error('[PgListener] Error processing notification:', error);
        }
      }
    });

    this.listening = true;
    console.log('[PgListener] Started listening for events');
  }

  async stop(): Promise<void> {
    if (!this.listening) return;

    await this.pool.end();
    this.listening = false;
  }
}

// Singleton instance
let listenerInstance: PgListener | null = null;

export function startPgListener(connectionString?: string): PgListener {
  if (!listenerInstance) {
    const connString = connectionString || process.env.DATABASE_URL;
    if (!connString) {
      throw new Error('DATABASE_URL not set');
    }
    listenerInstance = new PgListener(connString);
  }
  return listenerInstance;
}

export function getPgListener(): PgListener | null {
  return listenerInstance;
}
