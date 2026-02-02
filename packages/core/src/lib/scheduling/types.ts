/**
 * Scheduling Types
 *
 * Centralized type definitions for the scheduling system.
 * These types are used by UI components, hooks, and server actions.
 */

import type {
  EventType,
  Booking,
  Schedule,
  ScheduleAvailability,
  DateOverride,
  CustomField,
  BookingStatus,
  DayOfWeek,
  SchedulingMode,
  EventTypeHost,
  BookingHost,
} from "../../db/schema/scheduling";

// Re-export schema types
export type {
  EventType,
  Booking,
  Schedule,
  ScheduleAvailability,
  DateOverride,
  CustomField,
  BookingStatus,
  DayOfWeek,
  SchedulingMode,
  EventTypeHost,
  BookingHost,
};

// ============================================
// Time Slot Types
// ============================================

export interface TimeSlot {
  start: Date;
  end: Date;
}

/**
 * Time slot with multi-host availability information
 * For round-robin: shows which hosts are available for this slot
 * For collective: shows all participating hosts
 */
export interface MultiHostTimeSlot extends TimeSlot {
  /** IDs of hosts available for this slot (sorted by priority for round-robin) */
  availableHostIds: string[];
}

export interface TimeSlotDisplay {
  start: Date;
  end: Date;
  startFormatted: string;
  endFormatted: string;
  available: boolean;
  /** For multi-host modes */
  availableHostIds?: string[];
}

// ============================================
// Public Booking Page Types
// ============================================

export interface PublicEventType {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  durationInMinutes: number;
  customFields: CustomField[] | null;
  color: string | null;
  /** Multi-host scheduling mode */
  schedulingMode: SchedulingMode;
}

export interface PublicHostInfo {
  id: string;
  name: string;
  image: string | null;
}

/**
 * Extended host info with role for multi-host bookings
 */
export interface MultiHostInfo extends PublicHostInfo {
  /** For collective mode: whether this host is required */
  isRequired: boolean;
  /** For round-robin: priority (lower = higher priority) */
  priority: number;
}

export interface BookingPageData {
  eventType: PublicEventType;
  /** Primary host (owner) */
  host: PublicHostInfo;
  /** All hosts for multi-host event types */
  hosts?: MultiHostInfo[];
  availableDates: string[];
}

// ============================================
// Booking Form Types
// ============================================

export interface BookingFormData {
  guestName: string;
  guestEmail: string;
  guestPhone?: string;
  guestTimezone: string;
  guestNotes?: string;
  customFieldResponses?: Record<string, string>;
}

export interface CreatePublicBookingInput {
  eventTypeId: string;
  /** Primary host for booking (or selected host for round-robin) */
  hostUserId: string;
  /** Available hosts from slot check - used for multi-host booking creation */
  availableHostIds?: string[];
  startTime: Date;
  endTime: Date;
  guestName: string;
  guestEmail: string;
  guestPhone?: string;
  guestTimezone: string;
  guestNotes?: string;
  customFieldResponses?: Record<string, string>;
}

// ============================================
// Booking Confirmation Types
// ============================================

export interface BookingConfirmation {
  id: string;
  eventTypeName: string;
  hostName: string;
  hostEmail: string;
  startTime: Date;
  endTime: Date;
  guestTimezone: string;
  meetingLink?: string;
  meetingProvider?: string;
  /** For multi-host bookings: all participating hosts */
  hosts?: PublicHostInfo[];
}

// ============================================
// Availability Types
// ============================================

export interface AvailabilityBlock {
  dayOfWeek: DayOfWeek;
  startTime: string; // "09:00"
  endTime: string; // "17:00"
}

export interface ScheduleWithAvailabilities extends Schedule {
  availabilities: ScheduleAvailability[];
  dateOverrides?: DateOverride[];
}

export interface WeeklySchedule {
  monday: AvailabilityBlock[];
  tuesday: AvailabilityBlock[];
  wednesday: AvailabilityBlock[];
  thursday: AvailabilityBlock[];
  friday: AvailabilityBlock[];
  saturday: AvailabilityBlock[];
  sunday: AvailabilityBlock[];
}

// ============================================
// Booking List/Management Types
// ============================================

export interface BookingWithDetails extends Booking {
  eventType: EventType;
  hostUser?: {
    id: string;
    name: string | null;
    email: string;
    image: string | null;
  };
}

export interface BookingFilters {
  status?: BookingStatus[];
  startDate?: Date;
  endDate?: Date;
  search?: string;
}

// ============================================
// Event Type Management Types
// ============================================

export interface CreateEventTypeInput {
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
  customFields?: CustomField[];
  /** Multi-host scheduling mode */
  schedulingMode?: SchedulingMode;
  /** Hosts for multi-host event types */
  hosts?: EventTypeHostInput[];
}

export interface UpdateEventTypeInput {
  name?: string;
  slug?: string;
  description?: string;
  durationInMinutes?: number;
  bufferBeforeMinutes?: number;
  bufferAfterMinutes?: number;
  color?: string;
  isActive?: boolean;
  maxBookingsPerDay?: number;
  minNoticeMinutes?: number;
  maxAdvanceDays?: number;
  customFields?: CustomField[];
  /** Multi-host scheduling mode */
  schedulingMode?: SchedulingMode;
  /** Hosts for multi-host event types */
  hosts?: EventTypeHostInput[];
}

/**
 * Input for adding hosts to an event type
 */
export interface EventTypeHostInput {
  userId: string;
  /** For round-robin: priority (lower = higher priority) */
  priority?: number;
  /** For collective: whether this host is required */
  isRequired?: boolean;
}

// ============================================
// Schedule Management Types
// ============================================

export interface UpdateScheduleInput {
  name?: string;
  timezone?: string;
  isDefault?: boolean;
  availabilities?: AvailabilityBlock[];
}

export interface SetDateOverrideInput {
  date: string; // "2024-03-15"
  isAvailable: boolean;
  startTime?: string;
  endTime?: string;
  reason?: string;
}

// ============================================
// Calendar Add Types
// ============================================

export interface CalendarAddLinks {
  google: string;
  outlook: string;
  ics: string;
}

// ============================================
// API Response Types
// ============================================

export interface SchedulingActionResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface AvailableSlotsResponse {
  date: string;
  slots: MultiHostTimeSlot[];
  timezone: string;
}

export interface AvailableDatesResponse {
  month: string;
  dates: string[];
  timezone: string;
}
