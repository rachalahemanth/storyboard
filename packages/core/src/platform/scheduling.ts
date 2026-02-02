"use server";

import { db } from "../db/client";
import {
    eventTypes,
    eventTypeHosts,
    schedules,
    scheduleAvailabilities,
    dateOverrides,
    bookings,
    bookingHosts,
    type EventType,
    type NewEventType,
    type EventTypeHost,
    type NewEventTypeHost,
    type Schedule,
    type NewSchedule,
    type ScheduleAvailability,
    type NewScheduleAvailability,
    type DateOverride,
    type NewDateOverride,
    type Booking,
    type NewBooking,
    type BookingHost,
    type NewBookingHost,
    type DayOfWeek,
    type BookingStatus,
    type SchedulingMode,
    DAYS_OF_WEEK,
} from "../db/schema/scheduling";
import { user } from "../db/schema/auth";
import { eq, and, gte, lte, or, inArray, desc, asc } from "drizzle-orm";
import { getCalendarBusyTimes, createCalendarEvent, type CalendarCredentials } from "../lib/calendar";
import {
    emitBookingCreated,
    emitBookingCanceled,
    emitBookingRescheduled,
} from "../lib/scheduling/events";

// ============================================
// Helper: Get user info for events
// ============================================

async function getUserInfo(userId: string): Promise<{ name: string; email: string } | null> {
    const result = await db.query.user.findFirst({
        where: eq(user.id, userId),
        columns: { name: true, email: true },
    });
    if (!result) return null;
    return { name: result.name || 'Unknown', email: result.email };
}

// ============================================
// Event Types
// ============================================

export interface CreateEventTypeInput {
    organizationId: string;
    userId: string;
    name: string;
    slug: string;
    description?: string;
    durationInMinutes?: number;
    bufferBeforeMinutes?: number;
    bufferAfterMinutes?: number;
    color?: string;
    maxBookingsPerDay?: number;
    minNoticeMinutes?: number;
    maxAdvanceDays?: number;
}

export async function createEventType(input: CreateEventTypeInput): Promise<EventType> {
    const id = crypto.randomUUID();

    const [eventType] = await db.insert(eventTypes).values({
        id,
        organizationId: input.organizationId,
        userId: input.userId,
        name: input.name,
        slug: input.slug,
        description: input.description,
        durationInMinutes: input.durationInMinutes ?? 30,
        bufferBeforeMinutes: input.bufferBeforeMinutes ?? 0,
        bufferAfterMinutes: input.bufferAfterMinutes ?? 0,
        color: input.color,
        maxBookingsPerDay: input.maxBookingsPerDay,
        minNoticeMinutes: input.minNoticeMinutes ?? 60,
        maxAdvanceDays: input.maxAdvanceDays ?? 60,
        isActive: true,
    }).returning();

    return eventType!;
}

export async function getEventType(id: string): Promise<EventType | null> {
    const result = await db.query.eventTypes.findFirst({
        where: eq(eventTypes.id, id),
    });
    return result ?? null;
}

export async function getEventTypeBySlug(
    userId: string,
    slug: string
): Promise<EventType | null> {
    const result = await db.query.eventTypes.findFirst({
        where: and(
            eq(eventTypes.userId, userId),
            eq(eventTypes.slug, slug),
            eq(eventTypes.isActive, true)
        ),
    });
    return result ?? null;
}

export async function getUserEventTypes(userId: string): Promise<EventType[]> {
    return db.query.eventTypes.findMany({
        where: eq(eventTypes.userId, userId),
        orderBy: [asc(eventTypes.name)],
    });
}

export async function getActiveUserEventTypes(userId: string): Promise<EventType[]> {
    return db.query.eventTypes.findMany({
        where: and(
            eq(eventTypes.userId, userId),
            eq(eventTypes.isActive, true)
        ),
        orderBy: [asc(eventTypes.name)],
    });
}

export async function updateEventType(
    id: string,
    updates: Partial<Omit<NewEventType, 'id' | 'organizationId' | 'userId' | 'createdAt'>>
): Promise<EventType | null> {
    const [updated] = await db.update(eventTypes)
        .set({
            ...updates,
            updatedAt: new Date().toISOString(),
        })
        .where(eq(eventTypes.id, id))
        .returning();

    return updated ?? null;
}

export async function deleteEventType(id: string): Promise<boolean> {
    const result = await db.delete(eventTypes).where(eq(eventTypes.id, id));
    return (result.rowCount ?? 0) > 0;
}

// ============================================
// Event Type Hosts - Multi-host scheduling
// ============================================

export interface AddEventTypeHostInput {
    eventTypeId: string;
    userId: string;
    priority?: number;
    isRequired?: boolean;
}

export async function addEventTypeHost(input: AddEventTypeHostInput): Promise<EventTypeHost> {
    const id = crypto.randomUUID();

    const [host] = await db.insert(eventTypeHosts).values({
        id,
        eventTypeId: input.eventTypeId,
        userId: input.userId,
        priority: input.priority ?? 0,
        isRequired: input.isRequired ?? true,
    }).returning();

    return host!;
}

export async function removeEventTypeHost(eventTypeId: string, userId: string): Promise<boolean> {
    const result = await db.delete(eventTypeHosts)
        .where(and(
            eq(eventTypeHosts.eventTypeId, eventTypeId),
            eq(eventTypeHosts.userId, userId)
        ));
    return (result.rowCount ?? 0) > 0;
}

export async function getEventTypeHosts(eventTypeId: string): Promise<EventTypeHost[]> {
    return db.query.eventTypeHosts.findMany({
        where: eq(eventTypeHosts.eventTypeId, eventTypeId),
        orderBy: [asc(eventTypeHosts.priority)],
    });
}

export async function setEventTypeHosts(
    eventTypeId: string,
    hosts: Array<{ userId: string; priority?: number; isRequired?: boolean }>
): Promise<EventTypeHost[]> {
    // Delete existing hosts
    await db.delete(eventTypeHosts).where(eq(eventTypeHosts.eventTypeId, eventTypeId));

    if (hosts.length === 0) {
        return [];
    }

    // Insert new hosts
    const values = hosts.map((h, index) => ({
        id: crypto.randomUUID(),
        eventTypeId,
        userId: h.userId,
        priority: h.priority ?? index,
        isRequired: h.isRequired ?? true,
    }));

    return db.insert(eventTypeHosts).values(values).returning();
}

export async function getEventTypeWithHosts(eventTypeId: string) {
    const eventType = await db.query.eventTypes.findFirst({
        where: eq(eventTypes.id, eventTypeId),
        with: {
            hosts: {
                orderBy: [asc(eventTypeHosts.priority)],
            },
        },
    });
    return eventType ?? null;
}

// ============================================
// Schedules
// ============================================

export interface CreateScheduleInput {
    organizationId: string;
    userId: string;
    name?: string;
    timezone: string;
    isDefault?: boolean;
}

export async function createSchedule(input: CreateScheduleInput): Promise<Schedule> {
    const id = crypto.randomUUID();

    // If this is set as default, unset other defaults first
    if (input.isDefault !== false) {
        await db.update(schedules)
            .set({ isDefault: false })
            .where(eq(schedules.userId, input.userId));
    }

    const [schedule] = await db.insert(schedules).values({
        id,
        organizationId: input.organizationId,
        userId: input.userId,
        name: input.name ?? 'Default Schedule',
        timezone: input.timezone,
        isDefault: input.isDefault ?? true,
    }).returning();

    return schedule!;
}

export async function getSchedule(id: string): Promise<Schedule | null> {
    const result = await db.query.schedules.findFirst({
        where: eq(schedules.id, id),
    });
    return result ?? null;
}

export async function getUserSchedule(userId: string): Promise<Schedule | null> {
    // Get default schedule first
    let result = await db.query.schedules.findFirst({
        where: and(
            eq(schedules.userId, userId),
            eq(schedules.isDefault, true)
        ),
    });

    // Fall back to any schedule
    if (!result) {
        result = await db.query.schedules.findFirst({
            where: eq(schedules.userId, userId),
        });
    }

    return result ?? null;
}

export async function getUserSchedules(userId: string): Promise<Schedule[]> {
    return db.query.schedules.findMany({
        where: eq(schedules.userId, userId),
        orderBy: [desc(schedules.isDefault), asc(schedules.name)],
    });
}

export async function getScheduleWithAvailabilities(scheduleId: string) {
    const schedule = await db.query.schedules.findFirst({
        where: eq(schedules.id, scheduleId),
        with: {
            availabilities: true,
            dateOverrides: true,
        },
    });
    return schedule ?? null;
}

export async function getUserScheduleWithAvailabilities(userId: string) {
    const schedule = await getUserSchedule(userId);
    if (!schedule) return null;

    return getScheduleWithAvailabilities(schedule.id);
}

export async function updateSchedule(
    id: string,
    updates: Partial<Omit<NewSchedule, 'id' | 'organizationId' | 'userId' | 'createdAt'>>
): Promise<Schedule | null> {
    const [updated] = await db.update(schedules)
        .set({
            ...updates,
            updatedAt: new Date().toISOString(),
        })
        .where(eq(schedules.id, id))
        .returning();

    return updated ?? null;
}

export async function deleteSchedule(id: string): Promise<boolean> {
    const result = await db.delete(schedules).where(eq(schedules.id, id));
    return (result.rowCount ?? 0) > 0;
}

// ============================================
// Schedule Availabilities
// ============================================

export interface SetAvailabilityInput {
    scheduleId: string;
    availabilities: Array<{
        dayOfWeek: DayOfWeek;
        startTime: string; // "09:00"
        endTime: string;   // "17:00"
    }>;
}

export async function setScheduleAvailabilities(input: SetAvailabilityInput): Promise<ScheduleAvailability[]> {
    // Delete existing availabilities
    await db.delete(scheduleAvailabilities)
        .where(eq(scheduleAvailabilities.scheduleId, input.scheduleId));

    if (input.availabilities.length === 0) {
        return [];
    }

    // Insert new availabilities
    const values = input.availabilities.map(a => ({
        id: crypto.randomUUID(),
        scheduleId: input.scheduleId,
        dayOfWeek: a.dayOfWeek,
        startTime: a.startTime,
        endTime: a.endTime,
    }));

    return db.insert(scheduleAvailabilities).values(values).returning();
}

export async function getScheduleAvailabilities(scheduleId: string): Promise<ScheduleAvailability[]> {
    return db.query.scheduleAvailabilities.findMany({
        where: eq(scheduleAvailabilities.scheduleId, scheduleId),
    });
}

// ============================================
// Date Overrides
// ============================================

export interface SetDateOverrideInput {
    scheduleId: string;
    date: string; // "2024-03-15"
    isAvailable: boolean;
    startTime?: string;
    endTime?: string;
    reason?: string;
}

export async function setDateOverride(input: SetDateOverrideInput): Promise<DateOverride> {
    const id = crypto.randomUUID();

    // Upsert the date override
    const existing = await db.query.dateOverrides.findFirst({
        where: and(
            eq(dateOverrides.scheduleId, input.scheduleId),
            eq(dateOverrides.date, input.date)
        ),
    });

    if (existing) {
        const [updated] = await db.update(dateOverrides)
            .set({
                isAvailable: input.isAvailable,
                startTime: input.startTime,
                endTime: input.endTime,
                reason: input.reason,
            })
            .where(eq(dateOverrides.id, existing.id))
            .returning();
        return updated!;
    }

    const [override] = await db.insert(dateOverrides).values({
        id,
        scheduleId: input.scheduleId,
        date: input.date,
        isAvailable: input.isAvailable,
        startTime: input.startTime,
        endTime: input.endTime,
        reason: input.reason,
    }).returning();

    return override!;
}

export async function deleteDateOverride(id: string): Promise<boolean> {
    const result = await db.delete(dateOverrides).where(eq(dateOverrides.id, id));
    return (result.rowCount ?? 0) > 0;
}

export async function getDateOverridesInRange(
    scheduleId: string,
    startDate: string,
    endDate: string
): Promise<DateOverride[]> {
    return db.query.dateOverrides.findMany({
        where: and(
            eq(dateOverrides.scheduleId, scheduleId),
            gte(dateOverrides.date, startDate),
            lte(dateOverrides.date, endDate)
        ),
    });
}

// ============================================
// Bookings
// ============================================

export interface CreateBookingInput {
    organizationId: string;
    eventTypeId: string;
    hostUserId: string;
    /** Additional hosts for collective mode bookings */
    additionalHostIds?: string[];
    guestName: string;
    guestEmail: string;
    guestPhone?: string;
    guestTimezone?: string;
    guestNotes?: string;
    startTime: Date;
    endTime: Date;
    customFieldResponses?: Record<string, string>;
    calendarCredentials?: CalendarCredentials;
}

export async function createBooking(input: CreateBookingInput): Promise<Booking> {
    const id = crypto.randomUUID();

    // Get the event type for context
    const eventType = await getEventType(input.eventTypeId);

    // Create calendar event if credentials provided
    let externalCalendarEventId: string | undefined;
    let externalCalendarProvider: string | undefined;

    if (input.calendarCredentials) {
        try {
            const calendarEvent = await createCalendarEvent(input.calendarCredentials, {
                title: eventType
                    ? `${input.guestName} + ${eventType.name}`
                    : `Meeting with ${input.guestName}`,
                description: input.guestNotes,
                start: input.startTime,
                end: input.endTime,
                timezone: input.guestTimezone || 'UTC',
                attendees: [
                    { email: input.guestEmail, name: input.guestName },
                ],
            });
            externalCalendarEventId = calendarEvent.id;
            externalCalendarProvider = input.calendarCredentials.provider;
        } catch (error) {
            console.error('Failed to create calendar event:', error);
            // Continue without calendar event
        }
    }

    const [booking] = await db.insert(bookings).values({
        id,
        organizationId: input.organizationId,
        eventTypeId: input.eventTypeId,
        hostUserId: input.hostUserId,
        guestName: input.guestName,
        guestEmail: input.guestEmail,
        guestPhone: input.guestPhone,
        guestTimezone: input.guestTimezone,
        guestNotes: input.guestNotes,
        startTime: input.startTime.toISOString(),
        endTime: input.endTime.toISOString(),
        status: 'confirmed',
        customFieldResponses: input.customFieldResponses,
        externalCalendarEventId,
        externalCalendarProvider,
    }).returning();

    const createdBooking = booking!;

    // For collective mode, add all hosts to bookingHosts table
    if (input.additionalHostIds && input.additionalHostIds.length > 0) {
        const allHostIds = [input.hostUserId, ...input.additionalHostIds];
        await addBookingHosts(createdBooking.id, allHostIds);
    }

    // Emit booking created event for notifications
    if (eventType) {
        const hostInfo = await getUserInfo(input.hostUserId);
        if (hostInfo) {
            emitBookingCreated({
                booking: createdBooking,
                eventType,
                hostName: hostInfo.name,
                hostEmail: hostInfo.email,
            });
        }
    }

    return createdBooking;
}

/**
 * Create a booking with automatic host selection for multi-host modes
 */
export async function createMultiHostBooking(
    input: Omit<CreateBookingInput, 'hostUserId' | 'additionalHostIds'> & {
        /** Available host IDs from slot availability check */
        availableHostIds: string[];
    }
): Promise<Booking> {
    const eventType = await getEventType(input.eventTypeId);
    if (!eventType) {
        throw new Error('Event type not found');
    }

    const mode = eventType.schedulingMode as SchedulingMode;
    let hostUserId: string;
    let additionalHostIds: string[] = [];

    if (mode === 'round_robin') {
        // Select one host using round-robin algorithm
        const selected = await selectRoundRobinHost(
            input.eventTypeId,
            input.availableHostIds,
            input.startTime
        );
        if (!selected) {
            throw new Error('No available host found');
        }
        hostUserId = selected;
    } else if (mode === 'collective') {
        // Use first host as primary, rest as additional
        if (input.availableHostIds.length === 0) {
            throw new Error('No available hosts found');
        }
        hostUserId = input.availableHostIds[0]!;
        additionalHostIds = input.availableHostIds.slice(1);
    } else {
        // Single mode
        hostUserId = input.availableHostIds[0] || eventType.userId;
    }

    return createBooking({
        ...input,
        hostUserId,
        additionalHostIds: additionalHostIds.length > 0 ? additionalHostIds : undefined,
    });
}

// ============================================
// Booking Hosts - For collective mode
// ============================================

export async function addBookingHosts(
    bookingId: string,
    userIds: string[]
): Promise<BookingHost[]> {
    if (userIds.length === 0) return [];

    const values = userIds.map(userId => ({
        id: crypto.randomUUID(),
        bookingId,
        userId,
        status: 'accepted' as const,
    }));

    return db.insert(bookingHosts).values(values).returning();
}

export async function getBookingHosts(bookingId: string): Promise<BookingHost[]> {
    return db.query.bookingHosts.findMany({
        where: eq(bookingHosts.bookingId, bookingId),
    });
}

export async function updateBookingHostStatus(
    bookingId: string,
    userId: string,
    status: 'pending' | 'accepted' | 'declined'
): Promise<BookingHost | null> {
    const [updated] = await db.update(bookingHosts)
        .set({
            status,
            respondedAt: new Date().toISOString(),
        })
        .where(and(
            eq(bookingHosts.bookingId, bookingId),
            eq(bookingHosts.userId, userId)
        ))
        .returning();

    return updated ?? null;
}

export async function getBooking(id: string): Promise<Booking | null> {
    const result = await db.query.bookings.findFirst({
        where: eq(bookings.id, id),
    });
    return result ?? null;
}

export async function getBookingWithDetails(id: string) {
    return db.query.bookings.findFirst({
        where: eq(bookings.id, id),
        with: {
            eventType: true,
            hostUser: true,
        },
    });
}

export async function getUserBookings(
    userId: string,
    options?: {
        status?: BookingStatus[];
        startDate?: Date;
        endDate?: Date;
    }
): Promise<Booking[]> {
    const conditions = [eq(bookings.hostUserId, userId)];

    if (options?.status && options.status.length > 0) {
        conditions.push(inArray(bookings.status, options.status));
    }

    if (options?.startDate) {
        conditions.push(gte(bookings.startTime, options.startDate.toISOString()));
    }

    if (options?.endDate) {
        conditions.push(lte(bookings.endTime, options.endDate.toISOString()));
    }

    return db.query.bookings.findMany({
        where: and(...conditions),
        orderBy: [asc(bookings.startTime)],
    });
}

export async function getUpcomingUserBookings(userId: string, limit = 10): Promise<Booking[]> {
    return db.query.bookings.findMany({
        where: and(
            eq(bookings.hostUserId, userId),
            gte(bookings.startTime, new Date().toISOString()),
            eq(bookings.status, 'confirmed')
        ),
        orderBy: [asc(bookings.startTime)],
        limit,
    });
}

export async function updateBookingStatus(
    id: string,
    status: BookingStatus,
    options?: {
        canceledBy?: 'host' | 'guest';
        cancellationReason?: string;
    }
): Promise<Booking | null> {
    const updates: Partial<NewBooking> = {
        status,
        updatedAt: new Date().toISOString(),
    };

    if (status === 'canceled') {
        updates.canceledAt = new Date().toISOString();
        updates.canceledBy = options?.canceledBy;
        updates.cancellationReason = options?.cancellationReason;
    }

    const [updated] = await db.update(bookings)
        .set(updates)
        .where(eq(bookings.id, id))
        .returning();

    return updated ?? null;
}

export async function cancelBooking(
    id: string,
    canceledBy: 'host' | 'guest',
    reason?: string
): Promise<Booking | null> {
    // Get booking details before canceling
    const bookingDetails = await getBookingWithDetails(id);

    const updated = await updateBookingStatus(id, 'canceled', {
        canceledBy,
        cancellationReason: reason,
    });

    // Emit booking canceled event for notifications
    if (updated && bookingDetails?.eventType) {
        const hostInfo = await getUserInfo(updated.hostUserId);
        if (hostInfo) {
            emitBookingCanceled({
                booking: updated,
                eventType: bookingDetails.eventType,
                hostName: hostInfo.name,
                hostEmail: hostInfo.email,
                canceledBy,
                reason,
            });
        }
    }

    return updated;
}

/**
 * Reschedule a booking to a new time
 */
export async function rescheduleBooking(
    id: string,
    newStartTime: Date,
    newEndTime: Date,
    rescheduledBy: 'host' | 'guest'
): Promise<Booking | null> {
    // Get booking details before rescheduling
    const bookingDetails = await getBookingWithDetails(id);
    if (!bookingDetails) return null;

    const previousStartTime = new Date(bookingDetails.startTime);
    const previousEndTime = new Date(bookingDetails.endTime);

    const [updated] = await db.update(bookings)
        .set({
            startTime: newStartTime.toISOString(),
            endTime: newEndTime.toISOString(),
            updatedAt: new Date().toISOString(),
        })
        .where(eq(bookings.id, id))
        .returning();

    if (!updated) return null;

    // Emit booking rescheduled event for notifications
    if (bookingDetails.eventType) {
        const hostInfo = await getUserInfo(updated.hostUserId);
        if (hostInfo) {
            emitBookingRescheduled({
                booking: updated,
                eventType: bookingDetails.eventType,
                hostName: hostInfo.name,
                hostEmail: hostInfo.email,
                previousStartTime,
                previousEndTime,
                rescheduledBy,
            });
        }
    }

    return updated;
}

// ============================================
// Availability Calculation
// ============================================

interface TimeSlot {
    start: Date;
    end: Date;
}

interface AvailabilityOptions {
    eventType: EventType;
    schedule: Schedule & {
        availabilities: ScheduleAvailability[];
        dateOverrides?: DateOverride[];
    };
    startDate: Date;
    endDate: Date;
    calendarCredentials?: CalendarCredentials;
}

/**
 * Get available time slots for booking
 * This is the core availability calculation logic
 */
export async function getAvailableSlots(options: AvailabilityOptions): Promise<TimeSlot[]> {
    const { eventType, schedule, startDate, endDate, calendarCredentials } = options;

    // Group availabilities by day of week
    const availabilityByDay = new Map<DayOfWeek, ScheduleAvailability[]>();
    for (const day of DAYS_OF_WEEK) {
        availabilityByDay.set(day, []);
    }
    for (const avail of schedule.availabilities) {
        availabilityByDay.get(avail.dayOfWeek)?.push(avail);
    }

    // Create a map of date overrides
    const overrideByDate = new Map<string, DateOverride>();
    for (const override of schedule.dateOverrides || []) {
        overrideByDate.set(override.date, override);
    }

    // Get existing bookings in the range
    const existingBookings = await getUserBookings(eventType.userId, {
        status: ['confirmed', 'pending'],
        startDate,
        endDate,
    });

    // Get calendar busy times if credentials provided
    let calendarBusyTimes: TimeSlot[] = [];
    if (calendarCredentials) {
        try {
            calendarBusyTimes = await getCalendarBusyTimes(
                calendarCredentials,
                startDate,
                endDate
            );
        } catch (error) {
            console.error('Failed to fetch calendar busy times:', error);
        }
    }

    // Generate all possible slots
    const slots: TimeSlot[] = [];
    const slotDuration = eventType.durationInMinutes;
    const bufferBefore = eventType.bufferBeforeMinutes ?? 0;
    const bufferAfter = eventType.bufferAfterMinutes ?? 0;
    const minNotice = eventType.minNoticeMinutes ?? 60;
    const now = new Date();
    const minStartTime = new Date(now.getTime() + minNotice * 60 * 1000);

    // Iterate through each day
    const currentDate = new Date(startDate);
    while (currentDate <= endDate) {
        const dateStr = currentDate.toISOString().split('T')[0]!;
        const dayOfWeek = getDayOfWeek(currentDate);

        // Check for date override
        const override = overrideByDate.get(dateStr);
        if (override) {
            if (!override.isAvailable) {
                // Day is blocked
                currentDate.setDate(currentDate.getDate() + 1);
                continue;
            }
            // Use override times
            if (override.startTime && override.endTime) {
                const daySlots = generateDaySlots(
                    currentDate,
                    override.startTime,
                    override.endTime,
                    slotDuration,
                    schedule.timezone
                );
                slots.push(...daySlots);
            }
        } else {
            // Use regular availability
            const dayAvailabilities = availabilityByDay.get(dayOfWeek) || [];
            for (const avail of dayAvailabilities) {
                const daySlots = generateDaySlots(
                    currentDate,
                    avail.startTime,
                    avail.endTime,
                    slotDuration,
                    schedule.timezone
                );
                slots.push(...daySlots);
            }
        }

        currentDate.setDate(currentDate.getDate() + 1);
    }

    // Filter slots based on constraints
    return slots.filter(slot => {
        // Must be after minimum notice time
        if (slot.start < minStartTime) {
            return false;
        }

        // Check for conflicts with existing bookings (including buffers)
        const slotWithBuffer = {
            start: new Date(slot.start.getTime() - bufferBefore * 60 * 1000),
            end: new Date(slot.end.getTime() + bufferAfter * 60 * 1000),
        };

        for (const booking of existingBookings) {
            const bookingStart = new Date(booking.startTime);
            const bookingEnd = new Date(booking.endTime);

            if (doIntervalsOverlap(slotWithBuffer, { start: bookingStart, end: bookingEnd })) {
                return false;
            }
        }

        // Check for conflicts with calendar events
        for (const busyTime of calendarBusyTimes) {
            if (doIntervalsOverlap(slotWithBuffer, busyTime)) {
                return false;
            }
        }

        return true;
    });
}

/**
 * Validate that a specific time slot is available for booking
 */
export async function isSlotAvailable(
    eventType: EventType,
    userId: string,
    startTime: Date,
    endTime: Date,
    calendarCredentials?: CalendarCredentials
): Promise<boolean> {
    const schedule = await getUserScheduleWithAvailabilities(userId);
    if (!schedule) {
        return false;
    }

    // Get one day around the slot for context
    const startDate = new Date(startTime);
    startDate.setHours(0, 0, 0, 0);
    const endDate = new Date(startTime);
    endDate.setHours(23, 59, 59, 999);

    const availableSlots = await getAvailableSlots({
        eventType,
        schedule: schedule as AvailabilityOptions['schedule'],
        startDate,
        endDate,
        calendarCredentials,
    });

    // Check if requested slot matches any available slot
    return availableSlots.some(slot =>
        slot.start.getTime() === startTime.getTime() &&
        slot.end.getTime() === endTime.getTime()
    );
}

// ============================================
// Multi-Host Availability Calculation
// ============================================

export interface MultiHostTimeSlot extends TimeSlot {
    /** For round-robin: which hosts are available for this slot */
    availableHostIds: string[];
}

interface MultiHostAvailabilityOptions {
    eventType: EventType;
    hosts: Array<{
        userId: string;
        isRequired: boolean;
        priority: number;
    }>;
    startDate: Date;
    endDate: Date;
    hostCalendarCredentials?: Map<string, CalendarCredentials>;
}

/**
 * Get available slots considering all hosts based on scheduling mode
 * - collective: All required hosts must be available (intersection)
 * - round_robin: At least one host must be available (union with tracking)
 */
export async function getMultiHostAvailableSlots(
    options: MultiHostAvailabilityOptions
): Promise<MultiHostTimeSlot[]> {
    const { eventType, hosts, startDate, endDate, hostCalendarCredentials } = options;
    const mode = eventType.schedulingMode as SchedulingMode;

    // Get all hosts' schedules and slots
    const hostSlotsByUser = new Map<string, TimeSlot[]>();

    for (const host of hosts) {
        const schedule = await getUserScheduleWithAvailabilities(host.userId);
        if (!schedule) {
            // For collective mode, if a required host has no schedule, no slots available
            if (mode === 'collective' && host.isRequired) {
                return [];
            }
            continue;
        }

        const slots = await getAvailableSlots({
            eventType: { ...eventType, userId: host.userId },
            schedule: schedule as AvailabilityOptions['schedule'],
            startDate,
            endDate,
            calendarCredentials: hostCalendarCredentials?.get(host.userId),
        });

        hostSlotsByUser.set(host.userId, slots);
    }

    if (mode === 'collective') {
        return calculateCollectiveSlots(hosts, hostSlotsByUser);
    } else if (mode === 'round_robin') {
        return calculateRoundRobinSlots(hosts, hostSlotsByUser);
    }

    // For single mode, just return owner's slots
    const ownerSlots = hostSlotsByUser.get(eventType.userId) || [];
    return ownerSlots.map(slot => ({
        ...slot,
        availableHostIds: [eventType.userId],
    }));
}

/**
 * Calculate slots where ALL required hosts are available (intersection)
 */
function calculateCollectiveSlots(
    hosts: Array<{ userId: string; isRequired: boolean }>,
    hostSlotsByUser: Map<string, TimeSlot[]>
): MultiHostTimeSlot[] {
    const requiredHosts = hosts.filter(h => h.isRequired);
    if (requiredHosts.length === 0) return [];

    // Start with the first required host's slots
    const firstHostSlots = hostSlotsByUser.get(requiredHosts[0]!.userId);
    if (!firstHostSlots || firstHostSlots.length === 0) return [];

    const result: MultiHostTimeSlot[] = [];

    // For each slot from the first host, check if all other required hosts have it
    for (const slot of firstHostSlots) {
        let allAvailable = true;
        const availableHostIds: string[] = [];

        for (const host of hosts) {
            const hostSlots = hostSlotsByUser.get(host.userId);
            if (!hostSlots) {
                if (host.isRequired) {
                    allAvailable = false;
                    break;
                }
                continue;
            }

            const hasSlot = hostSlots.some(
                s => s.start.getTime() === slot.start.getTime() &&
                     s.end.getTime() === slot.end.getTime()
            );

            if (hasSlot) {
                availableHostIds.push(host.userId);
            } else if (host.isRequired) {
                allAvailable = false;
                break;
            }
        }

        if (allAvailable) {
            result.push({
                ...slot,
                availableHostIds,
            });
        }
    }

    return result;
}

/**
 * Calculate slots where ANY host is available (union with tracking)
 */
function calculateRoundRobinSlots(
    hosts: Array<{ userId: string; priority: number }>,
    hostSlotsByUser: Map<string, TimeSlot[]>
): MultiHostTimeSlot[] {
    // Create a map of slot key -> available host IDs
    const slotHostsMap = new Map<string, Set<string>>();
    const slotMap = new Map<string, TimeSlot>();

    for (const host of hosts) {
        const hostSlots = hostSlotsByUser.get(host.userId);
        if (!hostSlots) continue;

        for (const slot of hostSlots) {
            const key = `${slot.start.getTime()}-${slot.end.getTime()}`;

            if (!slotHostsMap.has(key)) {
                slotHostsMap.set(key, new Set());
                slotMap.set(key, slot);
            }

            slotHostsMap.get(key)!.add(host.userId);
        }
    }

    // Convert to array and sort hosts by priority
    const result: MultiHostTimeSlot[] = [];
    const sortedHosts = [...hosts].sort((a, b) => a.priority - b.priority);

    for (const [key, hostIds] of slotHostsMap) {
        const slot = slotMap.get(key)!;
        // Sort available hosts by priority
        const sortedAvailableHosts = sortedHosts
            .filter(h => hostIds.has(h.userId))
            .map(h => h.userId);

        result.push({
            ...slot,
            availableHostIds: sortedAvailableHosts,
        });
    }

    // Sort by start time
    return result.sort((a, b) => a.start.getTime() - b.start.getTime());
}

/**
 * Select a host for round-robin booking
 * Uses weighted round-robin based on current booking counts
 */
export async function selectRoundRobinHost(
    eventTypeId: string,
    availableHostIds: string[],
    slotStartTime: Date
): Promise<string | null> {
    if (availableHostIds.length === 0) return null;
    if (availableHostIds.length === 1) return availableHostIds[0]!;

    // Get booking counts for each host in the current week
    const weekStart = new Date(slotStartTime);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());
    weekStart.setHours(0, 0, 0, 0);

    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);

    const hostBookingCounts = new Map<string, number>();

    for (const hostId of availableHostIds) {
        const hostBookings = await getUserBookings(hostId, {
            status: ['confirmed', 'pending'],
            startDate: weekStart,
            endDate: weekEnd,
        });

        // Only count bookings for this event type
        const eventTypeBookings = hostBookings.filter(b => b.eventTypeId === eventTypeId);
        hostBookingCounts.set(hostId, eventTypeBookings.length);
    }

    // Select host with fewest bookings (load balancing)
    let selectedHost = availableHostIds[0]!;
    let minBookings = hostBookingCounts.get(selectedHost) ?? 0;

    for (const hostId of availableHostIds) {
        const count = hostBookingCounts.get(hostId) ?? 0;
        if (count < minBookings) {
            minBookings = count;
            selectedHost = hostId;
        }
    }

    return selectedHost;
}

/**
 * Validate multi-host slot availability
 */
export async function isMultiHostSlotAvailable(
    eventType: EventType,
    startTime: Date,
    endTime: Date,
    hostCalendarCredentials?: Map<string, CalendarCredentials>
): Promise<{ available: boolean; availableHostIds: string[] }> {
    const mode = eventType.schedulingMode as SchedulingMode;

    // For single mode, use existing logic
    if (mode === 'single') {
        const available = await isSlotAvailable(eventType, eventType.userId, startTime, endTime);
        return {
            available,
            availableHostIds: available ? [eventType.userId] : [],
        };
    }

    // Get event type hosts
    const hosts = await getEventTypeHosts(eventType.id);
    if (hosts.length === 0) {
        // Fall back to owner only
        const available = await isSlotAvailable(eventType, eventType.userId, startTime, endTime);
        return {
            available,
            availableHostIds: available ? [eventType.userId] : [],
        };
    }

    // Get one day around the slot for context
    const startDate = new Date(startTime);
    startDate.setHours(0, 0, 0, 0);
    const endDate = new Date(startTime);
    endDate.setHours(23, 59, 59, 999);

    const availableSlots = await getMultiHostAvailableSlots({
        eventType,
        hosts: hosts.map(h => ({
            userId: h.userId,
            isRequired: h.isRequired,
            priority: h.priority,
        })),
        startDate,
        endDate,
        hostCalendarCredentials,
    });

    // Find matching slot
    const matchingSlot = availableSlots.find(
        slot => slot.start.getTime() === startTime.getTime() &&
                slot.end.getTime() === endTime.getTime()
    );

    return {
        available: !!matchingSlot,
        availableHostIds: matchingSlot?.availableHostIds || [],
    };
}

// ============================================
// Helper Functions
// ============================================

function getDayOfWeek(date: Date): DayOfWeek {
    const days: DayOfWeek[] = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    return days[date.getDay()]!;
}

function generateDaySlots(
    date: Date,
    startTimeStr: string,
    endTimeStr: string,
    durationMinutes: number,
    _timezone: string
): TimeSlot[] {
    const slots: TimeSlot[] = [];

    const startParts = startTimeStr.split(':').map(Number);
    const endParts = endTimeStr.split(':').map(Number);
    const startHour = startParts[0] ?? 0;
    const startMin = startParts[1] ?? 0;
    const endHour = endParts[0] ?? 0;
    const endMin = endParts[1] ?? 0;

    const dayStart = new Date(date);
    dayStart.setHours(startHour, startMin, 0, 0);

    const dayEnd = new Date(date);
    dayEnd.setHours(endHour, endMin, 0, 0);

    let slotStart = new Date(dayStart);
    while (slotStart < dayEnd) {
        const slotEnd = new Date(slotStart.getTime() + durationMinutes * 60 * 1000);

        if (slotEnd <= dayEnd) {
            slots.push({
                start: new Date(slotStart),
                end: new Date(slotEnd),
            });
        }

        // Move to next slot (using 15-minute intervals for slot starts)
        slotStart = new Date(slotStart.getTime() + 15 * 60 * 1000);
    }

    return slots;
}

function doIntervalsOverlap(a: TimeSlot, b: TimeSlot): boolean {
    return a.start < b.end && b.start < a.end;
}

// ============================================
// Public Booking Page Helpers
// ============================================

/**
 * Get event type for public booking page (by user ID and event slug)
 */
export async function getPublicEventType(
    userId: string,
    eventSlug: string
): Promise<EventType | null> {
    return getEventTypeBySlug(userId, eventSlug);
}

/**
 * Get available dates for a user's event type (for calendar display)
 * Supports multi-host modes (collective and round-robin)
 */
export async function getAvailableDates(
    userId: string,
    eventTypeId: string,
    month: Date,
    calendarCredentials?: CalendarCredentials,
    hostCalendarCredentials?: Map<string, CalendarCredentials>
): Promise<string[]> {
    const eventType = await getEventType(eventTypeId);
    if (!eventType || eventType.userId !== userId) {
        return [];
    }

    // Get start and end of month
    const startDate = new Date(month.getFullYear(), month.getMonth(), 1);
    const endDate = new Date(month.getFullYear(), month.getMonth() + 1, 0, 23, 59, 59);

    // Limit to max advance days
    const maxAdvanceDate = new Date();
    maxAdvanceDate.setDate(maxAdvanceDate.getDate() + (eventType.maxAdvanceDays ?? 60));
    const effectiveEndDate = endDate < maxAdvanceDate ? endDate : maxAdvanceDate;

    const mode = eventType.schedulingMode as SchedulingMode;
    let availableSlots: TimeSlot[];

    if (mode === 'single') {
        // Single host mode - use existing logic
        const schedule = await getUserScheduleWithAvailabilities(userId);
        if (!schedule) {
            return [];
        }

        availableSlots = await getAvailableSlots({
            eventType,
            schedule: schedule as AvailabilityOptions['schedule'],
            startDate,
            endDate: effectiveEndDate,
            calendarCredentials,
        });
    } else {
        // Multi-host mode
        const hosts = await getEventTypeHosts(eventTypeId);
        if (hosts.length === 0) {
            // Fall back to owner
            const schedule = await getUserScheduleWithAvailabilities(userId);
            if (!schedule) {
                return [];
            }
            availableSlots = await getAvailableSlots({
                eventType,
                schedule: schedule as AvailabilityOptions['schedule'],
                startDate,
                endDate: effectiveEndDate,
                calendarCredentials,
            });
        } else {
            availableSlots = await getMultiHostAvailableSlots({
                eventType,
                hosts: hosts.map(h => ({
                    userId: h.userId,
                    isRequired: h.isRequired,
                    priority: h.priority,
                })),
                startDate,
                endDate: effectiveEndDate,
                hostCalendarCredentials,
            });
        }
    }

    // Get unique dates
    const dates = new Set<string>();
    for (const slot of availableSlots) {
        dates.add(slot.start.toISOString().split('T')[0]!);
    }

    return Array.from(dates).sort();
}

/**
 * Get available time slots for a specific date
 * Supports multi-host modes - returns slots with available host information
 */
export async function getAvailableSlotsForDate(
    userId: string,
    eventTypeId: string,
    date: Date,
    calendarCredentials?: CalendarCredentials,
    hostCalendarCredentials?: Map<string, CalendarCredentials>
): Promise<MultiHostTimeSlot[]> {
    const eventType = await getEventType(eventTypeId);
    if (!eventType || eventType.userId !== userId) {
        return [];
    }

    const startDate = new Date(date);
    startDate.setHours(0, 0, 0, 0);
    const endDate = new Date(date);
    endDate.setHours(23, 59, 59, 999);

    const mode = eventType.schedulingMode as SchedulingMode;

    if (mode === 'single') {
        // Single host mode
        const schedule = await getUserScheduleWithAvailabilities(userId);
        if (!schedule) {
            return [];
        }

        const slots = await getAvailableSlots({
            eventType,
            schedule: schedule as AvailabilityOptions['schedule'],
            startDate,
            endDate,
            calendarCredentials,
        });

        // Add host info to slots
        return slots.map(slot => ({
            ...slot,
            availableHostIds: [userId],
        }));
    }

    // Multi-host mode
    const hosts = await getEventTypeHosts(eventTypeId);
    if (hosts.length === 0) {
        // Fall back to owner
        const schedule = await getUserScheduleWithAvailabilities(userId);
        if (!schedule) {
            return [];
        }
        const slots = await getAvailableSlots({
            eventType,
            schedule: schedule as AvailabilityOptions['schedule'],
            startDate,
            endDate,
            calendarCredentials,
        });
        return slots.map(slot => ({
            ...slot,
            availableHostIds: [userId],
        }));
    }

    return getMultiHostAvailableSlots({
        eventType,
        hosts: hosts.map(h => ({
            userId: h.userId,
            isRequired: h.isRequired,
            priority: h.priority,
        })),
        startDate,
        endDate,
        hostCalendarCredentials,
    });
}
