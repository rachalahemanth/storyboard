/**
 * Scheduling Notification Handler
 *
 * Subscribes to scheduling events and sends appropriate notifications:
 * - Host notifications via the platform notification system (in_app + email)
 * - Guest emails via the scheduling email queue (external users)
 */

import { notify } from '../notifications';
import { send, QUEUES } from '../queue/pgmq';
import {
    SCHEDULING_EVENTS,
    onBookingCreated,
    onBookingCanceled,
    onBookingRescheduled,
    onBookingReminder,
    type BookingCreatedPayload,
    type BookingCanceledPayload,
    type BookingRescheduledPayload,
    type BookingReminderPayload,
} from './events';

// ============================================
// Notification Categories
// ============================================

export const SCHEDULING_NOTIFICATION_CATEGORIES = {
    BOOKING_NEW: 'scheduling_booking_new',
    BOOKING_CANCELED: 'scheduling_booking_canceled',
    BOOKING_RESCHEDULED: 'scheduling_booking_rescheduled',
    BOOKING_REMINDER: 'scheduling_booking_reminder',
} as const;

// ============================================
// Guest Email Queue
// ============================================

// Add scheduling emails queue to QUEUES if not present
// This would typically be done in pgmq.ts, but we define the message type here
export interface SchedulingEmailMessage {
    to: string;
    toName: string;
    subject: string;
    templateId: string;
    templateData: Record<string, unknown>;
    bookingId: string;
    organizationId: string;
}

/**
 * Queue an email for a guest (external user)
 */
async function queueGuestEmail(message: SchedulingEmailMessage): Promise<void> {
    // Use notification_delivery queue with a scheduling-specific structure
    // Or create a dedicated scheduling_emails queue
    await send(QUEUES.NOTIFICATION_DELIVERY, {
        ...message,
        channel: 'email',
        isGuestEmail: true,
    } as any);
}

// ============================================
// Date/Time Formatting Helpers
// ============================================

function formatDateTime(dateStr: string, timezone?: string): string {
    const date = new Date(dateStr);
    return date.toLocaleString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZone: timezone || 'UTC',
    });
}

function formatTime(dateStr: string, timezone?: string): string {
    const date = new Date(dateStr);
    return date.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        timeZone: timezone || 'UTC',
    });
}

// ============================================
// Event Handlers
// ============================================

/**
 * Handle booking created event
 */
async function handleBookingCreated(payload: BookingCreatedPayload): Promise<void> {
    const { booking, eventType, hostName, hostEmail } = payload;

    const startTime = formatDateTime(booking.startTime, booking.guestTimezone || undefined);
    const endTime = formatTime(booking.endTime, booking.guestTimezone || undefined);

    // 1. Notify host (platform user)
    await notify({
        organizationId: booking.organizationId,
        appId: 'scheduling', // Or the app that's using scheduling
        userIds: [booking.hostUserId],
        title: `New booking: ${booking.guestName}`,
        body: `${booking.guestName} booked "${eventType.name}" for ${startTime}`,
        category: SCHEDULING_NOTIFICATION_CATEGORIES.BOOKING_NEW,
        actionUrl: `/bookings/${booking.id}`,
        metadata: {
            bookingId: booking.id,
            eventTypeId: eventType.id,
            guestName: booking.guestName,
            guestEmail: booking.guestEmail,
            startTime: booking.startTime,
            endTime: booking.endTime,
        },
    });

    // 2. Email guest (external user)
    await queueGuestEmail({
        to: booking.guestEmail,
        toName: booking.guestName,
        subject: `Booking Confirmed: ${eventType.name} with ${hostName}`,
        templateId: 'scheduling_booking_confirmed',
        templateData: {
            guestName: booking.guestName,
            hostName,
            hostEmail,
            eventName: eventType.name,
            eventDescription: eventType.description,
            startTime,
            endTime,
            duration: eventType.durationInMinutes,
            meetingLink: booking.meetingLink,
            guestNotes: booking.guestNotes,
            // Cancel/reschedule links would go here
            cancelUrl: `/book/cancel/${booking.id}`,
            rescheduleUrl: `/book/reschedule/${booking.id}`,
        },
        bookingId: booking.id,
        organizationId: booking.organizationId,
    });
}

/**
 * Handle booking canceled event
 */
async function handleBookingCanceled(payload: BookingCanceledPayload): Promise<void> {
    const { booking, eventType, hostName, hostEmail, canceledBy, reason } = payload;

    const startTime = formatDateTime(booking.startTime, booking.guestTimezone || undefined);

    // 1. Notify host (if canceled by guest)
    if (canceledBy === 'guest') {
        await notify({
            organizationId: booking.organizationId,
            appId: 'scheduling',
            userIds: [booking.hostUserId],
            title: `Booking canceled by ${booking.guestName}`,
            body: reason
                ? `"${eventType.name}" on ${startTime} was canceled. Reason: ${reason}`
                : `"${eventType.name}" on ${startTime} was canceled.`,
            category: SCHEDULING_NOTIFICATION_CATEGORIES.BOOKING_CANCELED,
            actionUrl: `/bookings/${booking.id}`,
            metadata: {
                bookingId: booking.id,
                canceledBy,
                reason,
            },
        });
    }

    // 2. Email guest (if canceled by host)
    if (canceledBy === 'host') {
        await queueGuestEmail({
            to: booking.guestEmail,
            toName: booking.guestName,
            subject: `Booking Canceled: ${eventType.name} with ${hostName}`,
            templateId: 'scheduling_booking_canceled',
            templateData: {
                guestName: booking.guestName,
                hostName,
                hostEmail,
                eventName: eventType.name,
                startTime,
                reason,
                // Link to rebook
                rebookUrl: `/book/${booking.hostUserId}/${eventType.slug}`,
            },
            bookingId: booking.id,
            organizationId: booking.organizationId,
        });
    } else {
        // Also notify guest when they cancel (confirmation)
        await queueGuestEmail({
            to: booking.guestEmail,
            toName: booking.guestName,
            subject: `Booking Canceled: ${eventType.name}`,
            templateId: 'scheduling_booking_canceled_confirmation',
            templateData: {
                guestName: booking.guestName,
                hostName,
                eventName: eventType.name,
                startTime,
            },
            bookingId: booking.id,
            organizationId: booking.organizationId,
        });
    }
}

/**
 * Handle booking rescheduled event
 */
async function handleBookingRescheduled(payload: BookingRescheduledPayload): Promise<void> {
    const {
        booking,
        eventType,
        hostName,
        hostEmail,
        previousStartTime,
        rescheduledBy,
    } = payload;

    const newStartTime = formatDateTime(booking.startTime, booking.guestTimezone || undefined);
    const newEndTime = formatTime(booking.endTime, booking.guestTimezone || undefined);
    const oldStartTime = formatDateTime(previousStartTime.toISOString(), booking.guestTimezone || undefined);

    // 1. Notify host (if rescheduled by guest)
    if (rescheduledBy === 'guest') {
        await notify({
            organizationId: booking.organizationId,
            appId: 'scheduling',
            userIds: [booking.hostUserId],
            title: `Booking rescheduled by ${booking.guestName}`,
            body: `"${eventType.name}" moved from ${oldStartTime} to ${newStartTime}`,
            category: SCHEDULING_NOTIFICATION_CATEGORIES.BOOKING_RESCHEDULED,
            actionUrl: `/bookings/${booking.id}`,
            metadata: {
                bookingId: booking.id,
                rescheduledBy,
                previousStartTime: previousStartTime.toISOString(),
                newStartTime: booking.startTime,
            },
        });
    }

    // 2. Email guest
    await queueGuestEmail({
        to: booking.guestEmail,
        toName: booking.guestName,
        subject: `Booking Rescheduled: ${eventType.name} with ${hostName}`,
        templateId: 'scheduling_booking_rescheduled',
        templateData: {
            guestName: booking.guestName,
            hostName,
            hostEmail,
            eventName: eventType.name,
            oldStartTime,
            newStartTime,
            newEndTime,
            duration: eventType.durationInMinutes,
            meetingLink: booking.meetingLink,
            rescheduledBy,
            cancelUrl: `/book/cancel/${booking.id}`,
            rescheduleUrl: `/book/reschedule/${booking.id}`,
        },
        bookingId: booking.id,
        organizationId: booking.organizationId,
    });

    // 3. Also notify host if rescheduled by them (confirmation)
    if (rescheduledBy === 'host') {
        await notify({
            organizationId: booking.organizationId,
            appId: 'scheduling',
            userIds: [booking.hostUserId],
            title: `Booking rescheduled`,
            body: `"${eventType.name}" with ${booking.guestName} moved to ${newStartTime}`,
            category: SCHEDULING_NOTIFICATION_CATEGORIES.BOOKING_RESCHEDULED,
            actionUrl: `/bookings/${booking.id}`,
            metadata: {
                bookingId: booking.id,
                rescheduledBy,
            },
        });
    }
}

/**
 * Handle booking reminder event
 */
async function handleBookingReminder(payload: BookingReminderPayload): Promise<void> {
    const { booking, eventType, hostName, hostEmail, reminderType } = payload;

    const startTime = formatDateTime(booking.startTime, booking.guestTimezone || undefined);

    const reminderText = {
        '24h': 'tomorrow',
        '1h': 'in 1 hour',
        '15m': 'in 15 minutes',
    }[reminderType];

    // 1. Notify host
    await notify({
        organizationId: booking.organizationId,
        appId: 'scheduling',
        userIds: [booking.hostUserId],
        title: `Upcoming: ${eventType.name} ${reminderText}`,
        body: `Meeting with ${booking.guestName} at ${startTime}`,
        category: SCHEDULING_NOTIFICATION_CATEGORIES.BOOKING_REMINDER,
        actionUrl: `/bookings/${booking.id}`,
        metadata: {
            bookingId: booking.id,
            reminderType,
        },
    });

    // 2. Email guest (only for 24h and 1h reminders, not 15m)
    if (reminderType !== '15m') {
        await queueGuestEmail({
            to: booking.guestEmail,
            toName: booking.guestName,
            subject: `Reminder: ${eventType.name} with ${hostName} ${reminderText}`,
            templateId: 'scheduling_booking_reminder',
            templateData: {
                guestName: booking.guestName,
                hostName,
                hostEmail,
                eventName: eventType.name,
                startTime,
                reminderType,
                meetingLink: booking.meetingLink,
                cancelUrl: `/book/cancel/${booking.id}`,
                rescheduleUrl: `/book/reschedule/${booking.id}`,
            },
            bookingId: booking.id,
            organizationId: booking.organizationId,
        });
    }
}

// ============================================
// Handler Registration
// ============================================

let isInitialized = false;
const unsubscribers: (() => void)[] = [];

/**
 * Initialize the scheduling notification handler
 * Call this once at application startup
 */
export function initSchedulingNotificationHandler(): void {
    if (isInitialized) {
        console.warn('[Scheduling] Notification handler already initialized');
        return;
    }

    // Subscribe to all scheduling events
    unsubscribers.push(
        onBookingCreated(async (event) => {
            try {
                await handleBookingCreated(event.payload);
            } catch (error) {
                console.error('[Scheduling] Error handling booking created:', error);
            }
        })
    );

    unsubscribers.push(
        onBookingCanceled(async (event) => {
            try {
                await handleBookingCanceled(event.payload);
            } catch (error) {
                console.error('[Scheduling] Error handling booking canceled:', error);
            }
        })
    );

    unsubscribers.push(
        onBookingRescheduled(async (event) => {
            try {
                await handleBookingRescheduled(event.payload);
            } catch (error) {
                console.error('[Scheduling] Error handling booking rescheduled:', error);
            }
        })
    );

    unsubscribers.push(
        onBookingReminder(async (event) => {
            try {
                await handleBookingReminder(event.payload);
            } catch (error) {
                console.error('[Scheduling] Error handling booking reminder:', error);
            }
        })
    );

    isInitialized = true;
    console.log('[Scheduling] Notification handler initialized');
}

/**
 * Cleanup the notification handler
 * Call this on application shutdown
 */
export function cleanupSchedulingNotificationHandler(): void {
    for (const unsubscribe of unsubscribers) {
        unsubscribe();
    }
    unsubscribers.length = 0;
    isInitialized = false;
    console.log('[Scheduling] Notification handler cleaned up');
}
