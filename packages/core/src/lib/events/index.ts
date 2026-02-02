/**
 * Events Module
 *
 * Real-time event system using PostgreSQL NOTIFY/LISTEN
 * bridged to an in-memory EventBus for SSE connections.
 */

export { eventBus, type Event } from './bus';
export { startPgListener, getPgListener, PgListener } from './pg-listener';
