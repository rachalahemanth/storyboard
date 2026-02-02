"use client";

import * as React from "react";
import {
  CheckCircle2Icon,
  CalendarIcon,
  ClockIcon,
  MailIcon,
  VideoIcon,
  DownloadIcon,
  ExternalLinkIcon,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { Separator } from "../ui/separator";
import {
  formatTimeSlot,
  formatDate,
  formatDuration,
  generateGoogleCalendarUrl,
  generateOutlookCalendarUrl,
  generateOffice365CalendarUrl,
  downloadICalFile,
} from "../../lib/scheduling-utils";
import type { BookingConfirmation as BookingConfirmationData } from "@repo/core/scheduling/types";

interface BookingConfirmationProps {
  /** Booking confirmation data */
  booking: BookingConfirmationData;
  /** Event type name */
  eventTypeName: string;
  /** Duration in minutes */
  durationInMinutes: number;
  /** Host name */
  hostName: string;
  /** Show add to calendar options */
  showCalendarLinks?: boolean;
  /** Custom success message */
  successMessage?: string;
  /** Callback when user wants to schedule another */
  onScheduleAnother?: () => void;
  /** Custom class name */
  className?: string;
}

export function BookingConfirmation({
  booking,
  eventTypeName,
  durationInMinutes,
  hostName,
  showCalendarLinks = true,
  successMessage,
  onScheduleAnother,
  className,
}: BookingConfirmationProps) {
  const startTime = new Date(booking.startTime);
  const endTime = new Date(booking.endTime);
  const timezone = booking.guestTimezone || "UTC";

  const calendarEvent = React.useMemo(
    () => ({
      title: `${eventTypeName} with ${hostName}`,
      description: booking.meetingLink
        ? `Join meeting: ${booking.meetingLink}`
        : undefined,
      location: booking.meetingLink || undefined,
      startTime,
      endTime,
    }),
    [eventTypeName, hostName, booking.meetingLink, startTime, endTime]
  );

  const handleDownloadIcs = () => {
    downloadICalFile(calendarEvent, `${eventTypeName.replace(/\s+/g, "-")}.ics`);
  };

  return (
    <div className={cn("text-center space-y-6", className)}>
      {/* Success icon and message */}
      <div className="space-y-3">
        <div className="mx-auto flex items-center justify-center size-16 rounded-full bg-green-100 dark:bg-green-900/30">
          <CheckCircle2Icon className="size-8 text-green-600 dark:text-green-400" />
        </div>
        <div>
          <h2 className="text-xl font-semibold">Booking Confirmed</h2>
          <p className="text-sm text-muted-foreground mt-1">
            {successMessage ||
              "A confirmation email has been sent to your inbox."}
          </p>
        </div>
      </div>

      {/* Booking details card */}
      <div className="rounded-lg border bg-card p-6 text-left space-y-4">
        <div>
          <h3 className="font-semibold text-lg">{eventTypeName}</h3>
          <p className="text-sm text-muted-foreground">with {hostName}</p>
        </div>

        <Separator />

        <div className="space-y-3">
          {/* Date */}
          <div className="flex items-start gap-3">
            <CalendarIcon className="size-5 text-muted-foreground shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">
                {formatDate(startTime, timezone, { format: "long" })}
              </p>
            </div>
          </div>

          {/* Time */}
          <div className="flex items-start gap-3">
            <ClockIcon className="size-5 text-muted-foreground shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">
                {formatTimeSlot({ start: startTime, end: endTime }, timezone)}
              </p>
              <p className="text-sm text-muted-foreground">
                {formatDuration(durationInMinutes)}
              </p>
            </div>
          </div>

          {/* Meeting link */}
          {booking.meetingLink && (
            <div className="flex items-start gap-3">
              <VideoIcon className="size-5 text-muted-foreground shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">
                  {booking.meetingProvider === "google_meet"
                    ? "Google Meet"
                    : booking.meetingProvider === "zoom"
                    ? "Zoom"
                    : booking.meetingProvider === "teams"
                    ? "Microsoft Teams"
                    : "Video Call"}
                </p>
                <a
                  href={booking.meetingLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-primary hover:underline inline-flex items-center gap-1"
                >
                  Join meeting
                  <ExternalLinkIcon className="size-3" />
                </a>
              </div>
            </div>
          )}

          {/* Confirmation email sent */}
          <div className="flex items-start gap-3">
            <MailIcon className="size-5 text-muted-foreground shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Confirmation sent</p>
              <p className="text-sm text-muted-foreground">
                Check your email for details
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Add to calendar */}
      {showCalendarLinks && (
        <div className="space-y-3">
          <p className="text-sm font-medium">Add to calendar</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              variant="outline"
              size="sm"
              asChild
            >
              <a
                href={generateGoogleCalendarUrl(calendarEvent)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Google Calendar
              </a>
            </Button>
            <Button
              variant="outline"
              size="sm"
              asChild
            >
              <a
                href={generateOutlookCalendarUrl(calendarEvent)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Outlook.com
              </a>
            </Button>
            <Button
              variant="outline"
              size="sm"
              asChild
            >
              <a
                href={generateOffice365CalendarUrl(calendarEvent)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Office 365
              </a>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={handleDownloadIcs}
            >
              <DownloadIcon className="size-4 mr-1.5" />
              Download .ics
            </Button>
          </div>
        </div>
      )}

      {/* Schedule another */}
      {onScheduleAnother && (
        <Button
          variant="ghost"
          onClick={onScheduleAnother}
          className="text-primary"
        >
          Schedule another meeting
        </Button>
      )}

      {/* Booking ID for reference */}
      <p className="text-xs text-muted-foreground">
        Booking reference: {booking.id.slice(0, 8)}
      </p>
    </div>
  );
}

export default BookingConfirmation;
