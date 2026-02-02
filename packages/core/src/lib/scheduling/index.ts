/**
 * Scheduling Module
 *
 * Event-driven scheduling system with notification integration.
 */

// Types
export * from './types';

// Events
export {
    SCHEDULING_EVENTS,
    type SchedulingEventType,
    type BookingCreatedPayload,
    type BookingCanceledPayload,
    type BookingRescheduledPayload,
    type BookingReminderPayload,
    type BookingCompletedPayload,
    type BookingNoShowPayload,
    // Emitters
    emitBookingCreated,
    emitBookingConfirmed,
    emitBookingCanceled,
    emitBookingRescheduled,
    emitBookingReminder,
    emitBookingCompleted,
    emitBookingNoShow,
    // Subscribers
    onSchedulingEvent,
    onBookingCreated,
    onBookingCanceled,
    onBookingRescheduled,
    onBookingReminder,
} from './events';

// Notification Handler
export {
    SCHEDULING_NOTIFICATION_CATEGORIES,
    type SchedulingEmailMessage,
    initSchedulingNotificationHandler,
    cleanupSchedulingNotificationHandler,
} from './notification-handler';
