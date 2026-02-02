import { pgSchema, text, boolean, timestamp, integer, index, foreignKey, unique, jsonb } from "drizzle-orm/pg-core";
import { organization, user } from './auth';

// Define scheduling schema
export const schedulingSchema = pgSchema("scheduling");

// Days of the week enum
export const DAYS_OF_WEEK = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const;
export type DayOfWeek = typeof DAYS_OF_WEEK[number];
export const dayOfWeekEnum = schedulingSchema.enum("day_of_week", DAYS_OF_WEEK);

// Booking status enum
export const bookingStatusValues = ['pending', 'confirmed', 'canceled', 'completed', 'no_show'] as const;
export type BookingStatus = typeof bookingStatusValues[number];
export const bookingStatus = schedulingSchema.enum("booking_status", bookingStatusValues);

// Scheduling mode enum for multi-host support
export const schedulingModeValues = ['single', 'collective', 'round_robin'] as const;
export type SchedulingMode = typeof schedulingModeValues[number];
export const schedulingMode = schedulingSchema.enum("scheduling_mode", schedulingModeValues);

// ============================================
// Event Types - Types of meetings users can offer
// ============================================
export const eventTypes = schedulingSchema.table("event_types", {
    id: text().primaryKey().notNull(),
    organizationId: text("organization_id").notNull(),
    userId: text("user_id").notNull(), // Owner of this event type
    name: text().notNull(), // e.g., "30 Minute Meeting", "Technical Interview"
    slug: text().notNull(), // URL-friendly identifier
    description: text(),
    durationInMinutes: integer("duration_in_minutes").notNull().default(30),
    bufferBeforeMinutes: integer("buffer_before_minutes").default(0), // Buffer time before meeting
    bufferAfterMinutes: integer("buffer_after_minutes").default(0), // Buffer time after meeting
    color: text(), // For UI display
    isActive: boolean("is_active").default(true).notNull(),
    // Multi-host scheduling mode
    // 'single': Only the owner hosts (default, backwards compatible)
    // 'collective': All assigned hosts must be available (e.g., panel interview, surgery with vet + tech)
    // 'round_robin': Any one available host can take the booking (e.g., any available vet)
    schedulingMode: schedulingMode("scheduling_mode").default('single').notNull(),
    // Booking settings
    maxBookingsPerDay: integer("max_bookings_per_day"), // null = unlimited
    minNoticeMinutes: integer("min_notice_minutes").default(60), // Minimum advance notice
    maxAdvanceDays: integer("max_advance_days").default(60), // How far in advance can be booked
    // Custom fields/questions for booking form
    customFields: jsonb("custom_fields").$type<CustomField[]>(),
    // Integration settings (stubbed for now)
    calendarIntegration: jsonb("calendar_integration").$type<CalendarIntegrationConfig>(),
    // Timestamps
    createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
    foreignKey({
        columns: [table.organizationId],
        foreignColumns: [organization.id],
        name: "event_types_organization_id_fk"
    }).onDelete("cascade"),
    foreignKey({
        columns: [table.userId],
        foreignColumns: [user.id],
        name: "event_types_user_id_fk"
    }).onDelete("cascade"),
    index("event_types_organization_id_idx").using("btree", table.organizationId.asc().nullsLast().op("text_ops")),
    index("event_types_user_id_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
    index("event_types_is_active_idx").using("btree", table.isActive.asc().nullsLast()),
    unique("event_types_user_slug_unique").on(table.userId, table.slug),
]);

// ============================================
// Event Type Hosts - Multiple hosts per event type
// ============================================
export const eventTypeHosts = schedulingSchema.table("event_type_hosts", {
    id: text().primaryKey().notNull(),
    eventTypeId: text("event_type_id").notNull(),
    userId: text("user_id").notNull(),
    // For round-robin: priority determines order (lower = higher priority)
    priority: integer().default(0).notNull(),
    // For collective: whether this host is required (vs optional attendee)
    isRequired: boolean("is_required").default(true).notNull(),
    createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
    foreignKey({
        columns: [table.eventTypeId],
        foreignColumns: [eventTypes.id],
        name: "event_type_hosts_event_type_id_fk"
    }).onDelete("cascade"),
    foreignKey({
        columns: [table.userId],
        foreignColumns: [user.id],
        name: "event_type_hosts_user_id_fk"
    }).onDelete("cascade"),
    index("event_type_hosts_event_type_id_idx").using("btree", table.eventTypeId.asc().nullsLast().op("text_ops")),
    index("event_type_hosts_user_id_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
    unique("event_type_hosts_unique").on(table.eventTypeId, table.userId),
]);

// ============================================
// Schedules - User availability settings
// ============================================
export const schedules = schedulingSchema.table("schedules", {
    id: text().primaryKey().notNull(),
    organizationId: text("organization_id").notNull(),
    userId: text("user_id").notNull(),
    name: text().default('Default Schedule'), // Users can have multiple schedules
    timezone: text().notNull(), // e.g., "America/New_York"
    isDefault: boolean("is_default").default(true).notNull(),
    createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
    foreignKey({
        columns: [table.organizationId],
        foreignColumns: [organization.id],
        name: "schedules_organization_id_fk"
    }).onDelete("cascade"),
    foreignKey({
        columns: [table.userId],
        foreignColumns: [user.id],
        name: "schedules_user_id_fk"
    }).onDelete("cascade"),
    index("schedules_user_id_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
    index("schedules_organization_id_idx").using("btree", table.organizationId.asc().nullsLast().op("text_ops")),
]);

// ============================================
// Schedule Availabilities - Time blocks per day of week
// ============================================
export const scheduleAvailabilities = schedulingSchema.table("schedule_availabilities", {
    id: text().primaryKey().notNull(),
    scheduleId: text("schedule_id").notNull(),
    dayOfWeek: dayOfWeekEnum("day_of_week").notNull(),
    startTime: text("start_time").notNull(), // "09:00" (24-hour format)
    endTime: text("end_time").notNull(), // "17:00" (24-hour format)
}, (table) => [
    foreignKey({
        columns: [table.scheduleId],
        foreignColumns: [schedules.id],
        name: "schedule_availabilities_schedule_id_fk"
    }).onDelete("cascade"),
    index("schedule_availabilities_schedule_id_idx").using("btree", table.scheduleId.asc().nullsLast().op("text_ops")),
]);

// ============================================
// Date Overrides - Specific date exceptions
// ============================================
export const dateOverrides = schedulingSchema.table("date_overrides", {
    id: text().primaryKey().notNull(),
    scheduleId: text("schedule_id").notNull(),
    date: text().notNull(), // "2024-03-15" (ISO date)
    isAvailable: boolean("is_available").notNull(), // false = blocked, true = custom availability
    // If isAvailable is true, these define the available times
    startTime: text("start_time"), // "09:00"
    endTime: text("end_time"), // "17:00"
    reason: text(), // e.g., "Holiday", "Vacation"
}, (table) => [
    foreignKey({
        columns: [table.scheduleId],
        foreignColumns: [schedules.id],
        name: "date_overrides_schedule_id_fk"
    }).onDelete("cascade"),
    index("date_overrides_schedule_id_idx").using("btree", table.scheduleId.asc().nullsLast().op("text_ops")),
    index("date_overrides_date_idx").using("btree", table.date.asc().nullsLast().op("text_ops")),
    unique("date_overrides_schedule_date_unique").on(table.scheduleId, table.date),
]);

// ============================================
// Bookings - Actual scheduled meetings
// ============================================
export const bookings = schedulingSchema.table("bookings", {
    id: text().primaryKey().notNull(),
    organizationId: text("organization_id").notNull(),
    eventTypeId: text("event_type_id").notNull(),
    hostUserId: text("host_user_id").notNull(), // Primary host (or assigned host for round-robin)
    // Guest information
    guestName: text("guest_name").notNull(),
    guestEmail: text("guest_email").notNull(),
    guestPhone: text("guest_phone"),
    guestTimezone: text("guest_timezone"),
    guestNotes: text("guest_notes"),
    // Meeting details
    startTime: timestamp("start_time", { mode: 'string', withTimezone: true }).notNull(),
    endTime: timestamp("end_time", { mode: 'string', withTimezone: true }).notNull(),
    status: bookingStatus().default('confirmed').notNull(),
    // Custom field responses
    customFieldResponses: jsonb("custom_field_responses").$type<Record<string, string>>(),
    // Calendar integration (stubbed)
    externalCalendarEventId: text("external_calendar_event_id"),
    externalCalendarProvider: text("external_calendar_provider"), // 'google', 'outlook', etc.
    // Meeting link (e.g., Zoom, Google Meet)
    meetingLink: text("meeting_link"),
    meetingProvider: text("meeting_provider"), // 'zoom', 'google_meet', 'teams'
    // Cancellation
    canceledAt: timestamp("canceled_at", { mode: 'string' }),
    canceledBy: text("canceled_by"), // 'host' or 'guest'
    cancellationReason: text("cancellation_reason"),
    // Rescheduling
    rescheduledFromBookingId: text("rescheduled_from_booking_id"),
    // Timestamps
    createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
    foreignKey({
        columns: [table.organizationId],
        foreignColumns: [organization.id],
        name: "bookings_organization_id_fk"
    }).onDelete("cascade"),
    foreignKey({
        columns: [table.eventTypeId],
        foreignColumns: [eventTypes.id],
        name: "bookings_event_type_id_fk"
    }).onDelete("cascade"),
    foreignKey({
        columns: [table.hostUserId],
        foreignColumns: [user.id],
        name: "bookings_host_user_id_fk"
    }).onDelete("cascade"),
    foreignKey({
        columns: [table.rescheduledFromBookingId],
        foreignColumns: [table.id],
        name: "bookings_rescheduled_from_fk"
    }),
    index("bookings_organization_id_idx").using("btree", table.organizationId.asc().nullsLast().op("text_ops")),
    index("bookings_event_type_id_idx").using("btree", table.eventTypeId.asc().nullsLast().op("text_ops")),
    index("bookings_host_user_id_idx").using("btree", table.hostUserId.asc().nullsLast().op("text_ops")),
    index("bookings_start_time_idx").using("btree", table.startTime.asc().nullsLast()),
    index("bookings_status_idx").using("btree", table.status.asc().nullsLast()),
    index("bookings_guest_email_idx").using("btree", table.guestEmail.asc().nullsLast().op("text_ops")),
]);

// ============================================
// Booking Hosts - All hosts participating in a booking (for collective mode)
// ============================================
export const bookingHosts = schedulingSchema.table("booking_hosts", {
    id: text().primaryKey().notNull(),
    bookingId: text("booking_id").notNull(),
    userId: text("user_id").notNull(),
    // Track individual host's response for collective bookings
    status: text().$type<'pending' | 'accepted' | 'declined'>().default('accepted').notNull(),
    respondedAt: timestamp("responded_at", { mode: 'string' }),
    createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
    foreignKey({
        columns: [table.bookingId],
        foreignColumns: [bookings.id],
        name: "booking_hosts_booking_id_fk"
    }).onDelete("cascade"),
    foreignKey({
        columns: [table.userId],
        foreignColumns: [user.id],
        name: "booking_hosts_user_id_fk"
    }).onDelete("cascade"),
    index("booking_hosts_booking_id_idx").using("btree", table.bookingId.asc().nullsLast().op("text_ops")),
    index("booking_hosts_user_id_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
    unique("booking_hosts_unique").on(table.bookingId, table.userId),
]);

// ============================================
// Type Definitions
// ============================================

export interface CustomField {
    id: string;
    label: string;
    type: 'text' | 'textarea' | 'select' | 'checkbox' | 'phone' | 'email';
    required: boolean;
    placeholder?: string;
    options?: string[]; // For select type
}

export interface CalendarIntegrationConfig {
    provider?: 'google' | 'outlook' | 'apple';
    enabled: boolean;
    calendarId?: string;
    createEvents?: boolean;
    checkConflicts?: boolean;
}

// ============================================
// Type Exports
// ============================================

export type EventType = typeof eventTypes.$inferSelect;
export type NewEventType = typeof eventTypes.$inferInsert;

export type Schedule = typeof schedules.$inferSelect;
export type NewSchedule = typeof schedules.$inferInsert;

export type ScheduleAvailability = typeof scheduleAvailabilities.$inferSelect;
export type NewScheduleAvailability = typeof scheduleAvailabilities.$inferInsert;

export type DateOverride = typeof dateOverrides.$inferSelect;
export type NewDateOverride = typeof dateOverrides.$inferInsert;

export type Booking = typeof bookings.$inferSelect;
export type NewBooking = typeof bookings.$inferInsert;

export type EventTypeHost = typeof eventTypeHosts.$inferSelect;
export type NewEventTypeHost = typeof eventTypeHosts.$inferInsert;

export type BookingHost = typeof bookingHosts.$inferSelect;
export type NewBookingHost = typeof bookingHosts.$inferInsert;
