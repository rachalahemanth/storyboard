/**
 * Scheduling Events
 *
 * Event definitions and emitter for the scheduling system.
 * These events are consumed by notification handlers and other subscribers.
 */

import { eventBus, type Event } from '../events';
import type { Booking, EventType } from '../../db/schema/scheduling';

// ============================================
// Event Types
// ============================================

export const SCHEDULING_EVENTS = {
    BOOKING_CREATED: 'scheduling.booking.created',
    BOOKING_CONFIRMED: 'scheduling.booking.confirmed',
    BOOKING_CANCELED: 'scheduling.booking.canceled',
    BOOKING_RESCHEDULED: 'scheduling.booking.rescheduled',
    BOOKING_REMINDER: 'scheduling.booking.reminder',
    BOOKING_COMPLETED: 'scheduling.booking.completed',
    BOOKING_NO_SHOW: 'scheduling.booking.no_show',
} as const;

export type SchedulingEventType = typeof SCHEDULING_EVENTS[keyof typeof SCHEDULING_EVENTS];

// ============================================
// Event Payloads
// ============================================

export interface BookingCreatedPayload {
    booking: Booking;
    eventType: EventType;
    hostName: string;
    hostEmail: string;
}

export interface BookingCanceledPayload {
    booking: Booking;
    eventType: EventType;
    hostName: string;
    hostEmail: string;
    canceledBy: 'host' | 'guest';
    reason?: string;
}

export interface BookingRescheduledPayload {
    booking: Booking;
    eventType: EventType;
    hostName: string;
    hostEmail: string;
    previousStartTime: Date;
    previousEndTime: Date;
    rescheduledBy: 'host' | 'guest';
}

export interface BookingReminderPayload {
    booking: Booking;
    eventType: EventType;
    hostName: string;
    hostEmail: string;
    reminderType: '24h' | '1h' | '15m';
}

export interface BookingCompletedPayload {
    booking: Booking;
    eventType: EventType;
}

export interface BookingNoShowPayload {
    booking: Booking;
    eventType: EventType;
    markedBy: 'host' | 'system';
}

// Union type for all scheduling event payloads
export type SchedulingEventPayload =
    | { type: typeof SCHEDULING_EVENTS.BOOKING_CREATED; data: BookingCreatedPayload }
    | { type: typeof SCHEDULING_EVENTS.BOOKING_CONFIRMED; data: BookingCreatedPayload }
    | { type: typeof SCHEDULING_EVENTS.BOOKING_CANCELED; data: BookingCanceledPayload }
    | { type: typeof SCHEDULING_EVENTS.BOOKING_RESCHEDULED; data: BookingRescheduledPayload }
    | { type: typeof SCHEDULING_EVENTS.BOOKING_REMINDER; data: BookingReminderPayload }
    | { type: typeof SCHEDULING_EVENTS.BOOKING_COMPLETED; data: BookingCompletedPayload }
    | { type: typeof SCHEDULING_EVENTS.BOOKING_NO_SHOW; data: BookingNoShowPayload };

// ============================================
// Event Emitter Functions
// ============================================

function emitSchedulingEvent<T extends SchedulingEventPayload>(
    eventType: T['type'],
    payload: T['data']
): void {
    const event: Event = {
        type: eventType,
        topic: `scheduling:${payload.booking?.organizationId || 'unknown'}`,
        payload: payload as unknown as Record<string, unknown>,
        timestamp: new Date().toISOString(),
    };

    eventBus.publish(eventType, event);
    // Also publish to general scheduling topic
    eventBus.publish('scheduling.*', event);
}

/**
 * Emit when a new booking is created
 */
export function emitBookingCreated(payload: BookingCreatedPayload): void {
    emitSchedulingEvent(SCHEDULING_EVENTS.BOOKING_CREATED, payload);
}

/**
 * Emit when a booking is confirmed (same as created for now, but could differ with approval flows)
 */
export function emitBookingConfirmed(payload: BookingCreatedPayload): void {
    emitSchedulingEvent(SCHEDULING_EVENTS.BOOKING_CONFIRMED, payload);
}

/**
 * Emit when a booking is canceled
 */
export function emitBookingCanceled(payload: BookingCanceledPayload): void {
    emitSchedulingEvent(SCHEDULING_EVENTS.BOOKING_CANCELED, payload);
}

/**
 * Emit when a booking is rescheduled
 */
export function emitBookingRescheduled(payload: BookingRescheduledPayload): void {
    emitSchedulingEvent(SCHEDULING_EVENTS.BOOKING_RESCHEDULED, payload);
}

/**
 * Emit a booking reminder
 */
export function emitBookingReminder(payload: BookingReminderPayload): void {
    emitSchedulingEvent(SCHEDULING_EVENTS.BOOKING_REMINDER, payload);
}

/**
 * Emit when a booking is marked as completed
 */
export function emitBookingCompleted(payload: BookingCompletedPayload): void {
    emitSchedulingEvent(SCHEDULING_EVENTS.BOOKING_COMPLETED, payload);
}

/**
 * Emit when a booking is marked as no-show
 */
export function emitBookingNoShow(payload: BookingNoShowPayload): void {
    emitSchedulingEvent(SCHEDULING_EVENTS.BOOKING_NO_SHOW, payload);
}

// ============================================
// Subscription Helpers
// ============================================

export type SchedulingEventHandler<T> = (event: Event & { payload: T }) => void | Promise<void>;

/**
 * Subscribe to all scheduling events
 */
export function onSchedulingEvent(
    handler: (event: Event) => void | Promise<void>
): () => void {
    return eventBus.subscribe('scheduling.*', handler);
}

/**
 * Subscribe to a specific scheduling event type
 */
export function onBookingCreated(handler: SchedulingEventHandler<BookingCreatedPayload>): () => void {
    return eventBus.subscribe(SCHEDULING_EVENTS.BOOKING_CREATED, handler as any);
}

export function onBookingCanceled(handler: SchedulingEventHandler<BookingCanceledPayload>): () => void {
    return eventBus.subscribe(SCHEDULING_EVENTS.BOOKING_CANCELED, handler as any);
}

export function onBookingRescheduled(handler: SchedulingEventHandler<BookingRescheduledPayload>): () => void {
    return eventBus.subscribe(SCHEDULING_EVENTS.BOOKING_RESCHEDULED, handler as any);
}

export function onBookingReminder(handler: SchedulingEventHandler<BookingReminderPayload>): () => void {
    return eventBus.subscribe(SCHEDULING_EVENTS.BOOKING_REMINDER, handler as any);
}
