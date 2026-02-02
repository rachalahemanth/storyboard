"use server";

/**
 * Scheduling Server Actions
 *
 * Server actions for the scheduling system. These actions handle
 * both public booking flows (no auth required) and authenticated
 * host management flows.
 */

import { db } from "../db/client";
import { user } from "../db/schema/auth";
import { eq, and } from "drizzle-orm";
import {
  createBooking,
  createMultiHostBooking,
  getEventType,
  getEventTypeBySlug,
  getEventTypeWithHosts,
  getUserEventTypes,
  getActiveUserEventTypes,
  createEventType as createEventTypeCore,
  updateEventType as updateEventTypeCore,
  deleteEventType as deleteEventTypeCore,
  getEventTypeHosts,
  setEventTypeHosts,
  addEventTypeHost,
  removeEventTypeHost,
  getUserSchedule,
  getUserSchedules,
  getScheduleWithAvailabilities,
  getUserScheduleWithAvailabilities,
  createSchedule as createScheduleCore,
  updateSchedule as updateScheduleCore,
  setScheduleAvailabilities,
  setDateOverride as setDateOverrideCore,
  deleteDateOverride as deleteDateOverrideCore,
  getDateOverridesInRange,
  getUserBookings,
  getUpcomingUserBookings,
  getBookingWithDetails,
  getBookingHosts,
  cancelBooking as cancelBookingCore,
  rescheduleBooking as rescheduleBookingCore,
  getAvailableDates as getAvailableDatesCore,
  getAvailableSlotsForDate,
  isSlotAvailable,
  isMultiHostSlotAvailable,
  selectRoundRobinHost,
  type CreateEventTypeInput as CoreCreateEventTypeInput,
  type CreateScheduleInput as CoreCreateScheduleInput,
} from "./scheduling";
import type {
  PublicEventType,
  PublicHostInfo,
  MultiHostInfo,
  BookingPageData,
  CreatePublicBookingInput,
  BookingConfirmation,
  BookingFilters,
  SchedulingActionResult,
  TimeSlot,
  MultiHostTimeSlot,
  AvailableSlotsResponse,
  AvailableDatesResponse,
  CreateEventTypeInput,
  UpdateEventTypeInput,
  UpdateScheduleInput,
  SetDateOverrideInput,
  AvailabilityBlock,
  EventTypeHostInput,
} from "../lib/scheduling/types";
import type { EventType, Schedule, Booking, DateOverride, EventTypeHost, SchedulingMode } from "../db/schema/scheduling";

// ============================================
// Public Actions (No Auth Required)
// ============================================

/**
 * Get event type data for public booking page
 * Includes multi-host information for collective and round-robin modes
 */
export async function getPublicEventType(
  userId: string,
  slug: string
): Promise<SchedulingActionResult<{ eventType: PublicEventType; host: PublicHostInfo; hosts?: MultiHostInfo[] }>> {
  try {
    const eventType = await getEventTypeBySlug(userId, slug);
    if (!eventType) {
      return { success: false, error: "Event type not found" };
    }

    const hostUser = await db.query.user.findFirst({
      where: eq(user.id, userId),
      columns: { id: true, name: true, image: true },
    });

    if (!hostUser) {
      return { success: false, error: "Host not found" };
    }

    // Get hosts for multi-host modes
    let hosts: MultiHostInfo[] | undefined;
    const mode = eventType.schedulingMode as SchedulingMode;

    if (mode === 'collective' || mode === 'round_robin') {
      const eventTypeHosts = await getEventTypeHosts(eventType.id);
      if (eventTypeHosts.length > 0) {
        // Fetch user info for each host
        const hostUsers = await Promise.all(
          eventTypeHosts.map(async (h) => {
            const hostInfo = await db.query.user.findFirst({
              where: eq(user.id, h.userId),
              columns: { id: true, name: true, image: true },
            });
            return hostInfo ? {
              id: hostInfo.id,
              name: hostInfo.name || "Unknown",
              image: hostInfo.image,
              isRequired: h.isRequired,
              priority: h.priority,
            } : null;
          })
        );
        hosts = hostUsers.filter((h): h is MultiHostInfo => h !== null);
      }
    }

    return {
      success: true,
      data: {
        eventType: {
          id: eventType.id,
          name: eventType.name,
          slug: eventType.slug,
          description: eventType.description,
          durationInMinutes: eventType.durationInMinutes,
          customFields: eventType.customFields,
          color: eventType.color,
          schedulingMode: mode,
        },
        host: {
          id: hostUser.id,
          name: hostUser.name || "Unknown",
          image: hostUser.image,
        },
        hosts,
      },
    };
  } catch (error) {
    console.error("Error fetching public event type:", error);
    return { success: false, error: "Failed to fetch event type" };
  }
}

/**
 * Get available dates for a month
 */
export async function getAvailableDates(
  userId: string,
  eventTypeId: string,
  year: number,
  month: number,
  timezone?: string
): Promise<SchedulingActionResult<AvailableDatesResponse>> {
  try {
    const monthDate = new Date(year, month - 1, 1);
    const dates = await getAvailableDatesCore(userId, eventTypeId, monthDate);

    return {
      success: true,
      data: {
        month: `${year}-${String(month).padStart(2, "0")}`,
        dates,
        timezone: timezone || "UTC",
      },
    };
  } catch (error) {
    console.error("Error fetching available dates:", error);
    return { success: false, error: "Failed to fetch available dates" };
  }
}

/**
 * Get available time slots for a specific date
 * Returns slots with available host IDs for multi-host modes
 */
export async function getAvailableSlots(
  userId: string,
  eventTypeId: string,
  dateStr: string,
  timezone?: string
): Promise<SchedulingActionResult<AvailableSlotsResponse>> {
  try {
    const date = new Date(dateStr);
    const slots = await getAvailableSlotsForDate(userId, eventTypeId, date);

    return {
      success: true,
      data: {
        date: dateStr,
        slots: slots.map((s) => ({
          start: s.start,
          end: s.end,
          availableHostIds: s.availableHostIds,
        })),
        timezone: timezone || "UTC",
      },
    };
  } catch (error) {
    console.error("Error fetching available slots:", error);
    return { success: false, error: "Failed to fetch available slots" };
  }
}

/**
 * Create a booking (public - no auth required)
 * Supports multi-host modes: collective (all hosts) and round-robin (one host selected)
 */
export async function createPublicBooking(
  input: CreatePublicBookingInput
): Promise<SchedulingActionResult<BookingConfirmation>> {
  try {
    // Get event type to validate
    const eventType = await getEventType(input.eventTypeId);
    if (!eventType) {
      return { success: false, error: "Event type not found" };
    }

    const mode = eventType.schedulingMode as SchedulingMode;
    let booking: Booking;
    let primaryHostUserId: string;
    let additionalHosts: PublicHostInfo[] = [];

    if (mode === 'single') {
      // Single host mode - use existing logic
      const slotAvailable = await isSlotAvailable(
        eventType,
        input.hostUserId,
        input.startTime,
        input.endTime
      );

      if (!slotAvailable) {
        return { success: false, error: "This time slot is no longer available" };
      }

      primaryHostUserId = input.hostUserId;
      booking = await createBooking({
        organizationId: eventType.organizationId,
        eventTypeId: input.eventTypeId,
        hostUserId: input.hostUserId,
        guestName: input.guestName,
        guestEmail: input.guestEmail,
        guestPhone: input.guestPhone,
        guestTimezone: input.guestTimezone,
        guestNotes: input.guestNotes,
        startTime: input.startTime,
        endTime: input.endTime,
        customFieldResponses: input.customFieldResponses,
      });
    } else {
      // Multi-host mode
      const slotCheck = await isMultiHostSlotAvailable(
        eventType,
        input.startTime,
        input.endTime
      );

      if (!slotCheck.available) {
        return { success: false, error: "This time slot is no longer available" };
      }

      // Use the available hosts from slot check or from input
      const availableHostIds = input.availableHostIds || slotCheck.availableHostIds;

      if (availableHostIds.length === 0) {
        return { success: false, error: "No hosts available for this slot" };
      }

      // Create booking with multi-host support
      booking = await createMultiHostBooking({
        organizationId: eventType.organizationId,
        eventTypeId: input.eventTypeId,
        availableHostIds,
        guestName: input.guestName,
        guestEmail: input.guestEmail,
        guestPhone: input.guestPhone,
        guestTimezone: input.guestTimezone,
        guestNotes: input.guestNotes,
        startTime: input.startTime,
        endTime: input.endTime,
        customFieldResponses: input.customFieldResponses,
      });

      primaryHostUserId = booking.hostUserId;

      // For collective mode, get all participating hosts
      if (mode === 'collective') {
        const bookingHostRecords = await getBookingHosts(booking.id);
        if (bookingHostRecords.length > 0) {
          const hostUsers = await Promise.all(
            bookingHostRecords.map(async (h) => {
              const hostInfo = await db.query.user.findFirst({
                where: eq(user.id, h.userId),
                columns: { id: true, name: true, image: true },
              });
              return hostInfo ? {
                id: hostInfo.id,
                name: hostInfo.name || "Unknown",
                image: hostInfo.image,
              } : null;
            })
          );
          additionalHosts = hostUsers.filter((h): h is PublicHostInfo => h !== null);
        }
      }
    }

    // Get primary host info
    const hostUser = await db.query.user.findFirst({
      where: eq(user.id, primaryHostUserId),
      columns: { id: true, name: true, email: true },
    });

    if (!hostUser) {
      return { success: false, error: "Host not found" };
    }

    return {
      success: true,
      data: {
        id: booking.id,
        eventTypeName: eventType.name,
        hostName: hostUser.name || "Unknown",
        hostEmail: hostUser.email,
        startTime: new Date(booking.startTime),
        endTime: new Date(booking.endTime),
        guestTimezone: input.guestTimezone,
        meetingLink: booking.meetingLink ?? undefined,
        meetingProvider: booking.meetingProvider ?? undefined,
        hosts: additionalHosts.length > 0 ? additionalHosts : undefined,
      },
    };
  } catch (error) {
    console.error("Error creating booking:", error);
    return { success: false, error: "Failed to create booking" };
  }
}

/**
 * Cancel a booking (by guest)
 */
export async function cancelBookingByGuest(
  bookingId: string,
  guestEmail: string,
  reason?: string
): Promise<SchedulingActionResult<void>> {
  try {
    const booking = await getBookingWithDetails(bookingId);
    if (!booking) {
      return { success: false, error: "Booking not found" };
    }

    // Verify guest email matches
    if (booking.guestEmail.toLowerCase() !== guestEmail.toLowerCase()) {
      return { success: false, error: "Email does not match booking" };
    }

    // Check if already canceled
    if (booking.status === "canceled") {
      return { success: false, error: "Booking is already canceled" };
    }

    await cancelBookingCore(bookingId, "guest", reason);

    return { success: true };
  } catch (error) {
    console.error("Error canceling booking:", error);
    return { success: false, error: "Failed to cancel booking" };
  }
}

/**
 * Reschedule a booking (by guest)
 */
export async function rescheduleBookingByGuest(
  bookingId: string,
  guestEmail: string,
  newStartTime: Date,
  newEndTime: Date
): Promise<SchedulingActionResult<BookingConfirmation>> {
  try {
    const booking = await getBookingWithDetails(bookingId);
    if (!booking) {
      return { success: false, error: "Booking not found" };
    }

    // Verify guest email matches
    if (booking.guestEmail.toLowerCase() !== guestEmail.toLowerCase()) {
      return { success: false, error: "Email does not match booking" };
    }

    // Check if already canceled
    if (booking.status === "canceled") {
      return { success: false, error: "Cannot reschedule a canceled booking" };
    }

    // Get event type
    const eventType = await getEventType(booking.eventTypeId);
    if (!eventType) {
      return { success: false, error: "Event type not found" };
    }

    // Verify new slot is available
    const slotAvailable = await isSlotAvailable(
      eventType,
      booking.hostUserId,
      newStartTime,
      newEndTime
    );

    if (!slotAvailable) {
      return { success: false, error: "This time slot is no longer available" };
    }

    // Reschedule
    const updated = await rescheduleBookingCore(bookingId, newStartTime, newEndTime, "guest");
    if (!updated) {
      return { success: false, error: "Failed to reschedule booking" };
    }

    // Get host info
    const hostUser = await db.query.user.findFirst({
      where: eq(user.id, booking.hostUserId),
      columns: { name: true, email: true },
    });

    return {
      success: true,
      data: {
        id: updated.id,
        eventTypeName: eventType.name,
        hostName: hostUser?.name || "Unknown",
        hostEmail: hostUser?.email || "",
        startTime: newStartTime,
        endTime: newEndTime,
        guestTimezone: booking.guestTimezone || "UTC",
        meetingLink: updated.meetingLink ?? undefined,
        meetingProvider: updated.meetingProvider ?? undefined,
      },
    };
  } catch (error) {
    console.error("Error rescheduling booking:", error);
    return { success: false, error: "Failed to reschedule booking" };
  }
}

// ============================================
// Authenticated Actions (Host)
// ============================================

/**
 * Get current user's event types
 */
export async function getMyEventTypes(
  userId: string
): Promise<SchedulingActionResult<EventType[]>> {
  try {
    const eventTypes = await getUserEventTypes(userId);
    return { success: true, data: eventTypes };
  } catch (error) {
    console.error("Error fetching event types:", error);
    return { success: false, error: "Failed to fetch event types" };
  }
}

/**
 * Get current user's active event types
 */
export async function getMyActiveEventTypes(
  userId: string
): Promise<SchedulingActionResult<EventType[]>> {
  try {
    const eventTypes = await getActiveUserEventTypes(userId);
    return { success: true, data: eventTypes };
  } catch (error) {
    console.error("Error fetching event types:", error);
    return { success: false, error: "Failed to fetch event types" };
  }
}

/**
 * Create a new event type
 * Supports multi-host modes (collective, round_robin)
 */
export async function createEventType(
  userId: string,
  organizationId: string,
  input: CreateEventTypeInput
): Promise<SchedulingActionResult<EventType>> {
  try {
    const eventType = await createEventTypeCore({
      organizationId,
      userId,
      name: input.name,
      slug: input.slug,
      description: input.description,
      durationInMinutes: input.durationInMinutes,
      bufferBeforeMinutes: input.bufferBeforeMinutes,
      bufferAfterMinutes: input.bufferAfterMinutes,
      color: input.color,
      maxBookingsPerDay: input.maxBookingsPerDay,
      minNoticeMinutes: input.minNoticeMinutes,
      maxAdvanceDays: input.maxAdvanceDays,
    });

    // Set custom fields if provided
    if (input.customFields && input.customFields.length > 0) {
      await updateEventTypeCore(eventType.id, { customFields: input.customFields });
    }

    // Set scheduling mode if provided
    if (input.schedulingMode) {
      await updateEventTypeCore(eventType.id, { schedulingMode: input.schedulingMode });
    }

    // Set hosts if provided (for multi-host modes)
    if (input.hosts && input.hosts.length > 0) {
      await setEventTypeHosts(eventType.id, input.hosts);
    }

    return { success: true, data: eventType };
  } catch (error) {
    console.error("Error creating event type:", error);
    return { success: false, error: "Failed to create event type" };
  }
}

/**
 * Update an event type
 * Supports updating scheduling mode and hosts
 */
export async function updateEventType(
  userId: string,
  eventTypeId: string,
  input: UpdateEventTypeInput
): Promise<SchedulingActionResult<EventType>> {
  try {
    // Verify ownership
    const existing = await getEventType(eventTypeId);
    if (!existing || existing.userId !== userId) {
      return { success: false, error: "Event type not found" };
    }

    // Extract hosts from input for separate handling
    const { hosts, ...updateFields } = input;

    const updated = await updateEventTypeCore(eventTypeId, updateFields);
    if (!updated) {
      return { success: false, error: "Failed to update event type" };
    }

    // Update hosts if provided
    if (hosts !== undefined) {
      await setEventTypeHosts(eventTypeId, hosts);
    }

    return { success: true, data: updated };
  } catch (error) {
    console.error("Error updating event type:", error);
    return { success: false, error: "Failed to update event type" };
  }
}

/**
 * Delete an event type
 */
export async function deleteEventType(
  userId: string,
  eventTypeId: string
): Promise<SchedulingActionResult<void>> {
  try {
    // Verify ownership
    const existing = await getEventType(eventTypeId);
    if (!existing || existing.userId !== userId) {
      return { success: false, error: "Event type not found" };
    }

    const deleted = await deleteEventTypeCore(eventTypeId);
    if (!deleted) {
      return { success: false, error: "Failed to delete event type" };
    }

    return { success: true };
  } catch (error) {
    console.error("Error deleting event type:", error);
    return { success: false, error: "Failed to delete event type" };
  }
}

/**
 * Get current user's schedule
 */
export async function getMySchedule(
  userId: string
): Promise<SchedulingActionResult<Schedule | null>> {
  try {
    const schedule = await getUserSchedule(userId);
    return { success: true, data: schedule };
  } catch (error) {
    console.error("Error fetching schedule:", error);
    return { success: false, error: "Failed to fetch schedule" };
  }
}

/**
 * Get current user's schedule with availabilities
 */
export async function getMyScheduleWithAvailabilities(userId: string): Promise<
  SchedulingActionResult<
    | (Schedule & {
        availabilities: import("../db/schema/scheduling").ScheduleAvailability[];
        dateOverrides: DateOverride[];
      })
    | null
  >
> {
  try {
    const schedule = await getUserScheduleWithAvailabilities(userId);
    return { success: true, data: schedule };
  } catch (error) {
    console.error("Error fetching schedule:", error);
    return { success: false, error: "Failed to fetch schedule" };
  }
}

/**
 * Create a schedule for the user
 */
export async function createSchedule(
  userId: string,
  organizationId: string,
  input: { name?: string; timezone: string; isDefault?: boolean }
): Promise<SchedulingActionResult<Schedule>> {
  try {
    const schedule = await createScheduleCore({
      organizationId,
      userId,
      name: input.name,
      timezone: input.timezone,
      isDefault: input.isDefault,
    });

    return { success: true, data: schedule };
  } catch (error) {
    console.error("Error creating schedule:", error);
    return { success: false, error: "Failed to create schedule" };
  }
}

/**
 * Update schedule and availabilities
 */
export async function updateSchedule(
  userId: string,
  scheduleId: string,
  input: UpdateScheduleInput
): Promise<SchedulingActionResult<Schedule>> {
  try {
    // Verify ownership
    const schedule = await getScheduleWithAvailabilities(scheduleId);
    if (!schedule || schedule.userId !== userId) {
      return { success: false, error: "Schedule not found" };
    }

    // Update schedule fields
    const updated = await updateScheduleCore(scheduleId, {
      name: input.name,
      timezone: input.timezone,
      isDefault: input.isDefault,
    });

    if (!updated) {
      return { success: false, error: "Failed to update schedule" };
    }

    // Update availabilities if provided
    if (input.availabilities) {
      await setScheduleAvailabilities({
        scheduleId,
        availabilities: input.availabilities,
      });
    }

    return { success: true, data: updated };
  } catch (error) {
    console.error("Error updating schedule:", error);
    return { success: false, error: "Failed to update schedule" };
  }
}

/**
 * Set date override
 */
export async function setDateOverride(
  userId: string,
  scheduleId: string,
  input: SetDateOverrideInput
): Promise<SchedulingActionResult<DateOverride>> {
  try {
    // Verify ownership
    const schedule = await getScheduleWithAvailabilities(scheduleId);
    if (!schedule || schedule.userId !== userId) {
      return { success: false, error: "Schedule not found" };
    }

    const override = await setDateOverrideCore({
      scheduleId,
      date: input.date,
      isAvailable: input.isAvailable,
      startTime: input.startTime,
      endTime: input.endTime,
      reason: input.reason,
    });

    return { success: true, data: override };
  } catch (error) {
    console.error("Error setting date override:", error);
    return { success: false, error: "Failed to set date override" };
  }
}

/**
 * Delete date override
 */
export async function deleteDateOverride(
  userId: string,
  scheduleId: string,
  overrideId: string
): Promise<SchedulingActionResult<void>> {
  try {
    // Verify ownership
    const schedule = await getScheduleWithAvailabilities(scheduleId);
    if (!schedule || schedule.userId !== userId) {
      return { success: false, error: "Schedule not found" };
    }

    // Verify the override belongs to this schedule
    const override = schedule.dateOverrides?.find((o) => o.id === overrideId);
    if (!override) {
      return { success: false, error: "Date override not found" };
    }

    await deleteDateOverrideCore(overrideId);

    return { success: true };
  } catch (error) {
    console.error("Error deleting date override:", error);
    return { success: false, error: "Failed to delete date override" };
  }
}

/**
 * Get date overrides for a range
 */
export async function getDateOverrides(
  userId: string,
  scheduleId: string,
  startDate: string,
  endDate: string
): Promise<SchedulingActionResult<DateOverride[]>> {
  try {
    // Verify ownership
    const schedule = await getScheduleWithAvailabilities(scheduleId);
    if (!schedule || schedule.userId !== userId) {
      return { success: false, error: "Schedule not found" };
    }

    const overrides = await getDateOverridesInRange(scheduleId, startDate, endDate);

    return { success: true, data: overrides };
  } catch (error) {
    console.error("Error fetching date overrides:", error);
    return { success: false, error: "Failed to fetch date overrides" };
  }
}

/**
 * Get current user's bookings
 */
export async function getMyBookings(
  userId: string,
  filters?: BookingFilters
): Promise<SchedulingActionResult<Booking[]>> {
  try {
    const bookings = await getUserBookings(userId, {
      status: filters?.status,
      startDate: filters?.startDate,
      endDate: filters?.endDate,
    });

    return { success: true, data: bookings };
  } catch (error) {
    console.error("Error fetching bookings:", error);
    return { success: false, error: "Failed to fetch bookings" };
  }
}

/**
 * Get upcoming bookings
 */
export async function getMyUpcomingBookings(
  userId: string,
  limit = 10
): Promise<SchedulingActionResult<Booking[]>> {
  try {
    const bookings = await getUpcomingUserBookings(userId, limit);
    return { success: true, data: bookings };
  } catch (error) {
    console.error("Error fetching upcoming bookings:", error);
    return { success: false, error: "Failed to fetch upcoming bookings" };
  }
}

/**
 * Cancel a booking (by host)
 */
export async function cancelBookingByHost(
  userId: string,
  bookingId: string,
  reason?: string
): Promise<SchedulingActionResult<void>> {
  try {
    const booking = await getBookingWithDetails(bookingId);
    if (!booking) {
      return { success: false, error: "Booking not found" };
    }

    // Verify ownership
    if (booking.hostUserId !== userId) {
      return { success: false, error: "Not authorized to cancel this booking" };
    }

    // Check if already canceled
    if (booking.status === "canceled") {
      return { success: false, error: "Booking is already canceled" };
    }

    await cancelBookingCore(bookingId, "host", reason);

    return { success: true };
  } catch (error) {
    console.error("Error canceling booking:", error);
    return { success: false, error: "Failed to cancel booking" };
  }
}

/**
 * Reschedule a booking (by host)
 */
export async function rescheduleBookingByHost(
  userId: string,
  bookingId: string,
  newStartTime: Date,
  newEndTime: Date
): Promise<SchedulingActionResult<Booking>> {
  try {
    const booking = await getBookingWithDetails(bookingId);
    if (!booking) {
      return { success: false, error: "Booking not found" };
    }

    // Verify ownership
    if (booking.hostUserId !== userId) {
      return { success: false, error: "Not authorized to reschedule this booking" };
    }

    // Check if already canceled
    if (booking.status === "canceled") {
      return { success: false, error: "Cannot reschedule a canceled booking" };
    }

    const updated = await rescheduleBookingCore(bookingId, newStartTime, newEndTime, "host");
    if (!updated) {
      return { success: false, error: "Failed to reschedule booking" };
    }

    return { success: true, data: updated };
  } catch (error) {
    console.error("Error rescheduling booking:", error);
    return { success: false, error: "Failed to reschedule booking" };
  }
}

// ============================================
// Event Type Host Management
// ============================================

/**
 * Get hosts for an event type
 */
export async function getEventTypeHostsAction(
  userId: string,
  eventTypeId: string
): Promise<SchedulingActionResult<EventTypeHost[]>> {
  try {
    // Verify ownership
    const eventType = await getEventType(eventTypeId);
    if (!eventType || eventType.userId !== userId) {
      return { success: false, error: "Event type not found" };
    }

    const hosts = await getEventTypeHosts(eventTypeId);
    return { success: true, data: hosts };
  } catch (error) {
    console.error("Error fetching event type hosts:", error);
    return { success: false, error: "Failed to fetch hosts" };
  }
}

/**
 * Set all hosts for an event type (replaces existing)
 */
export async function setEventTypeHostsAction(
  userId: string,
  eventTypeId: string,
  hosts: EventTypeHostInput[]
): Promise<SchedulingActionResult<EventTypeHost[]>> {
  try {
    // Verify ownership
    const eventType = await getEventType(eventTypeId);
    if (!eventType || eventType.userId !== userId) {
      return { success: false, error: "Event type not found" };
    }

    const result = await setEventTypeHosts(eventTypeId, hosts);
    return { success: true, data: result };
  } catch (error) {
    console.error("Error setting event type hosts:", error);
    return { success: false, error: "Failed to set hosts" };
  }
}

/**
 * Add a host to an event type
 */
export async function addEventTypeHostAction(
  userId: string,
  eventTypeId: string,
  hostInput: EventTypeHostInput
): Promise<SchedulingActionResult<EventTypeHost>> {
  try {
    // Verify ownership
    const eventType = await getEventType(eventTypeId);
    if (!eventType || eventType.userId !== userId) {
      return { success: false, error: "Event type not found" };
    }

    const host = await addEventTypeHost({
      eventTypeId,
      userId: hostInput.userId,
      priority: hostInput.priority,
      isRequired: hostInput.isRequired,
    });
    return { success: true, data: host };
  } catch (error) {
    console.error("Error adding event type host:", error);
    return { success: false, error: "Failed to add host" };
  }
}

/**
 * Remove a host from an event type
 */
export async function removeEventTypeHostAction(
  userId: string,
  eventTypeId: string,
  hostUserId: string
): Promise<SchedulingActionResult<void>> {
  try {
    // Verify ownership
    const eventType = await getEventType(eventTypeId);
    if (!eventType || eventType.userId !== userId) {
      return { success: false, error: "Event type not found" };
    }

    await removeEventTypeHost(eventTypeId, hostUserId);
    return { success: true };
  } catch (error) {
    console.error("Error removing event type host:", error);
    return { success: false, error: "Failed to remove host" };
  }
}

/**
 * Get event type with hosts included
 */
export async function getEventTypeWithHostsAction(
  userId: string,
  eventTypeId: string
): Promise<SchedulingActionResult<EventType & { hosts: EventTypeHost[] }>> {
  try {
    // Verify ownership
    const eventType = await getEventType(eventTypeId);
    if (!eventType || eventType.userId !== userId) {
      return { success: false, error: "Event type not found" };
    }

    const eventTypeWithHosts = await getEventTypeWithHosts(eventTypeId);
    if (!eventTypeWithHosts) {
      return { success: false, error: "Event type not found" };
    }

    return { success: true, data: eventTypeWithHosts as EventType & { hosts: EventTypeHost[] } };
  } catch (error) {
    console.error("Error fetching event type with hosts:", error);
    return { success: false, error: "Failed to fetch event type" };
  }
}
