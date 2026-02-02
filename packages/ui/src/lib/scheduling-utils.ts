/**
 * Scheduling Utilities
 *
 * Client-side utilities for the scheduling UI components.
 */

import type { TimeSlot, CalendarAddLinks } from "@repo/core/scheduling/types";

// ============================================
// Timezone Utilities
// ============================================

/**
 * Get the user's detected timezone
 */
export function getDetectedTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return "UTC";
  }
}

/**
 * Get a list of common timezones grouped by region
 */
export function getTimezoneGroups(): { label: string; timezones: { value: string; label: string }[] }[] {
  return [
    {
      label: "Americas",
      timezones: [
        { value: "America/New_York", label: "Eastern Time (ET)" },
        { value: "America/Chicago", label: "Central Time (CT)" },
        { value: "America/Denver", label: "Mountain Time (MT)" },
        { value: "America/Los_Angeles", label: "Pacific Time (PT)" },
        { value: "America/Anchorage", label: "Alaska Time (AKT)" },
        { value: "Pacific/Honolulu", label: "Hawaii Time (HT)" },
        { value: "America/Phoenix", label: "Arizona (no DST)" },
        { value: "America/Toronto", label: "Toronto (ET)" },
        { value: "America/Vancouver", label: "Vancouver (PT)" },
        { value: "America/Mexico_City", label: "Mexico City (CST)" },
        { value: "America/Sao_Paulo", label: "São Paulo (BRT)" },
        { value: "America/Buenos_Aires", label: "Buenos Aires (ART)" },
      ],
    },
    {
      label: "Europe",
      timezones: [
        { value: "Europe/London", label: "London (GMT/BST)" },
        { value: "Europe/Paris", label: "Paris (CET)" },
        { value: "Europe/Berlin", label: "Berlin (CET)" },
        { value: "Europe/Amsterdam", label: "Amsterdam (CET)" },
        { value: "Europe/Madrid", label: "Madrid (CET)" },
        { value: "Europe/Rome", label: "Rome (CET)" },
        { value: "Europe/Zurich", label: "Zurich (CET)" },
        { value: "Europe/Stockholm", label: "Stockholm (CET)" },
        { value: "Europe/Moscow", label: "Moscow (MSK)" },
        { value: "Europe/Istanbul", label: "Istanbul (TRT)" },
      ],
    },
    {
      label: "Asia & Pacific",
      timezones: [
        { value: "Asia/Dubai", label: "Dubai (GST)" },
        { value: "Asia/Kolkata", label: "India (IST)" },
        { value: "Asia/Bangkok", label: "Bangkok (ICT)" },
        { value: "Asia/Singapore", label: "Singapore (SGT)" },
        { value: "Asia/Hong_Kong", label: "Hong Kong (HKT)" },
        { value: "Asia/Shanghai", label: "Shanghai (CST)" },
        { value: "Asia/Tokyo", label: "Tokyo (JST)" },
        { value: "Asia/Seoul", label: "Seoul (KST)" },
        { value: "Australia/Sydney", label: "Sydney (AEST)" },
        { value: "Australia/Melbourne", label: "Melbourne (AEST)" },
        { value: "Australia/Perth", label: "Perth (AWST)" },
        { value: "Pacific/Auckland", label: "Auckland (NZST)" },
      ],
    },
    {
      label: "Africa & Middle East",
      timezones: [
        { value: "Africa/Cairo", label: "Cairo (EET)" },
        { value: "Africa/Johannesburg", label: "Johannesburg (SAST)" },
        { value: "Africa/Lagos", label: "Lagos (WAT)" },
        { value: "Africa/Nairobi", label: "Nairobi (EAT)" },
        { value: "Asia/Jerusalem", label: "Jerusalem (IST)" },
        { value: "Asia/Riyadh", label: "Riyadh (AST)" },
      ],
    },
  ];
}

/**
 * Format a timezone for display (e.g., "America/New_York" -> "Eastern Time (UTC-05:00)")
 */
export function formatTimezoneLabel(timezone: string): string {
  try {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      timeZoneName: "shortOffset",
    });
    const parts = formatter.formatToParts(now);
    const offset = parts.find((p) => p.type === "timeZoneName")?.value || "";

    // Get friendly name
    const groups = getTimezoneGroups();
    for (const group of groups) {
      const found = group.timezones.find((tz) => tz.value === timezone);
      if (found) {
        return `${found.label} (${offset})`;
      }
    }

    return `${timezone.replace(/_/g, " ")} (${offset})`;
  } catch {
    return timezone;
  }
}

// ============================================
// Time Formatting Utilities
// ============================================

/**
 * Format a time slot for display
 */
export function formatTimeSlot(
  slot: TimeSlot,
  timezone: string,
  options?: { includeDate?: boolean; use24Hour?: boolean }
): string {
  const { includeDate = false, use24Hour = false } = options || {};

  const formatOptions: Intl.DateTimeFormatOptions = {
    hour: "numeric",
    minute: "2-digit",
    hour12: !use24Hour,
    timeZone: timezone,
  };

  if (includeDate) {
    formatOptions.weekday = "short";
    formatOptions.month = "short";
    formatOptions.day = "numeric";
  }

  const startTime = new Date(slot.start).toLocaleTimeString("en-US", formatOptions);
  const endTime = new Date(slot.end).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: !use24Hour,
    timeZone: timezone,
  });

  return `${startTime} - ${endTime}`;
}

/**
 * Format a date for display
 */
export function formatDate(
  date: Date,
  timezone: string,
  options?: { format?: "short" | "medium" | "long" | "full" }
): string {
  const { format = "medium" } = options || {};

  const formatOptions: Intl.DateTimeFormatOptions = {
    timeZone: timezone,
  };

  switch (format) {
    case "short":
      formatOptions.month = "numeric";
      formatOptions.day = "numeric";
      break;
    case "medium":
      formatOptions.weekday = "short";
      formatOptions.month = "short";
      formatOptions.day = "numeric";
      break;
    case "long":
      formatOptions.weekday = "long";
      formatOptions.month = "long";
      formatOptions.day = "numeric";
      formatOptions.year = "numeric";
      break;
    case "full":
      formatOptions.weekday = "long";
      formatOptions.month = "long";
      formatOptions.day = "numeric";
      formatOptions.year = "numeric";
      break;
  }

  return new Date(date).toLocaleDateString("en-US", formatOptions);
}

/**
 * Format duration in minutes to human-readable string
 */
export function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} min`;
  }

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (remainingMinutes === 0) {
    return hours === 1 ? "1 hour" : `${hours} hours`;
  }

  return `${hours}h ${remainingMinutes}m`;
}

// ============================================
// Calendar Link Generators
// ============================================

interface CalendarEventDetails {
  title: string;
  description?: string;
  location?: string;
  startTime: Date;
  endTime: Date;
}

/**
 * Generate Google Calendar add URL
 */
export function generateGoogleCalendarUrl(event: CalendarEventDetails): string {
  const formatDate = (date: Date) => date.toISOString().replace(/-|:|\.\d{3}/g, "");

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates: `${formatDate(event.startTime)}/${formatDate(event.endTime)}`,
  });

  if (event.description) {
    params.set("details", event.description);
  }

  if (event.location) {
    params.set("location", event.location);
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Generate Outlook calendar add URL
 */
export function generateOutlookCalendarUrl(event: CalendarEventDetails): string {
  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: event.title,
    startdt: event.startTime.toISOString(),
    enddt: event.endTime.toISOString(),
  });

  if (event.description) {
    params.set("body", event.description);
  }

  if (event.location) {
    params.set("location", event.location);
  }

  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
}

/**
 * Generate Office 365 calendar add URL
 */
export function generateOffice365CalendarUrl(event: CalendarEventDetails): string {
  const params = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: event.title,
    startdt: event.startTime.toISOString(),
    enddt: event.endTime.toISOString(),
  });

  if (event.description) {
    params.set("body", event.description);
  }

  if (event.location) {
    params.set("location", event.location);
  }

  return `https://outlook.office.com/calendar/0/deeplink/compose?${params.toString()}`;
}

/**
 * Generate Yahoo Calendar add URL
 */
export function generateYahooCalendarUrl(event: CalendarEventDetails): string {
  const formatDate = (date: Date) => date.toISOString().replace(/-|:|\.\d{3}/g, "").slice(0, -1);

  const params = new URLSearchParams({
    v: "60",
    title: event.title,
    st: formatDate(event.startTime),
    et: formatDate(event.endTime),
  });

  if (event.description) {
    params.set("desc", event.description);
  }

  if (event.location) {
    params.set("in_loc", event.location);
  }

  return `https://calendar.yahoo.com/?${params.toString()}`;
}

/**
 * Generate iCal/ICS file content
 */
export function generateICalEvent(
  event: CalendarEventDetails & { organizerEmail?: string; attendeeEmail?: string }
): string {
  const formatICalDate = (date: Date) =>
    date
      .toISOString()
      .replace(/-|:|\.\d{3}/g, "")
      .slice(0, -1);

  const uid = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}@booking`;
  const now = new Date();

  let ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Scheduling//Booking//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:REQUEST",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${formatICalDate(now)}Z`,
    `DTSTART:${formatICalDate(event.startTime)}Z`,
    `DTEND:${formatICalDate(event.endTime)}Z`,
    `SUMMARY:${escapeICalText(event.title)}`,
  ];

  if (event.description) {
    ics.push(`DESCRIPTION:${escapeICalText(event.description)}`);
  }

  if (event.location) {
    ics.push(`LOCATION:${escapeICalText(event.location)}`);
  }

  if (event.organizerEmail) {
    ics.push(`ORGANIZER:mailto:${event.organizerEmail}`);
  }

  if (event.attendeeEmail) {
    ics.push(`ATTENDEE;RSVP=TRUE:mailto:${event.attendeeEmail}`);
  }

  ics.push("END:VEVENT", "END:VCALENDAR");

  return ics.join("\r\n");
}

/**
 * Escape text for iCal format
 */
function escapeICalText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

/**
 * Generate all calendar add links
 */
export function generateCalendarAddLinks(event: CalendarEventDetails): CalendarAddLinks {
  const icsContent = generateICalEvent(event);
  const icsBlob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
  const icsUrl = URL.createObjectURL(icsBlob);

  return {
    google: generateGoogleCalendarUrl(event),
    outlook: generateOutlookCalendarUrl(event),
    ics: icsUrl,
  };
}

/**
 * Download ICS file
 */
export function downloadICalFile(event: CalendarEventDetails, filename = "event.ics"): void {
  const icsContent = generateICalEvent(event);
  const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// ============================================
// Date Utilities
// ============================================

/**
 * Get the start of a month
 */
export function getMonthStart(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

/**
 * Get the end of a month
 */
export function getMonthEnd(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0);
}

/**
 * Get all dates in a month
 */
export function getDatesInMonth(year: number, month: number): Date[] {
  const dates: Date[] = [];
  const start = new Date(year, month, 1);
  const end = new Date(year, month + 1, 0);

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    dates.push(new Date(d));
  }

  return dates;
}

/**
 * Check if two dates are the same day
 */
export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Check if a date is today
 */
export function isToday(date: Date): boolean {
  return isSameDay(date, new Date());
}

/**
 * Check if a date is in the past
 */
export function isPast(date: Date): boolean {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const checkDate = new Date(date);
  checkDate.setHours(0, 0, 0, 0);
  return checkDate < today;
}

/**
 * Format date to ISO string (YYYY-MM-DD)
 */
export function toDateString(date: Date): string {
  return date.toISOString().split("T")[0];
}

/**
 * Parse ISO date string to Date
 */
export function parseDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day);
}

// ============================================
// Validation Utilities
// ============================================

/**
 * Validate email format
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Validate phone format (basic validation)
 */
export function isValidPhone(phone: string): boolean {
  const phoneRegex = /^[+]?[(]?[0-9]{1,4}[)]?[-\s./0-9]*$/;
  return phone.length >= 7 && phoneRegex.test(phone);
}

/**
 * Generate a slug from a string
 */
export function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// ============================================
// Color Utilities
// ============================================

/**
 * Default event type colors
 */
export const EVENT_TYPE_COLORS = [
  { value: "#4F46E5", label: "Indigo" },
  { value: "#7C3AED", label: "Purple" },
  { value: "#EC4899", label: "Pink" },
  { value: "#EF4444", label: "Red" },
  { value: "#F97316", label: "Orange" },
  { value: "#EAB308", label: "Yellow" },
  { value: "#22C55E", label: "Green" },
  { value: "#14B8A6", label: "Teal" },
  { value: "#06B6D4", label: "Cyan" },
  { value: "#3B82F6", label: "Blue" },
];

/**
 * Get a random event type color
 */
export function getRandomEventColor(): string {
  return EVENT_TYPE_COLORS[Math.floor(Math.random() * EVENT_TYPE_COLORS.length)].value;
}
