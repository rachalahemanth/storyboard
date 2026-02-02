"use client";

import * as React from "react";
import {
  CalendarIcon,
  ClockIcon,
  MailIcon,
  MoreHorizontalIcon,
  VideoIcon,
  XCircleIcon,
  RefreshCwIcon,
  ExternalLinkIcon,
  UserIcon,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Avatar, AvatarFallback } from "../ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { formatDate, formatTimeSlot, formatDuration } from "../../lib/scheduling-utils";
import type { Booking, BookingStatus } from "@repo/core/scheduling/types";

interface BookingCardProps {
  /** Booking data */
  booking: Booking;
  /** Event type name (if available) */
  eventTypeName?: string;
  /** Duration in minutes (if available) */
  durationInMinutes?: number;
  /** Timezone for display */
  timezone?: string;
  /** Callback when cancel is clicked */
  onCancel?: () => void;
  /** Callback when reschedule is clicked */
  onReschedule?: () => void;
  /** Callback when view details is clicked */
  onViewDetails?: () => void;
  /** Loading state */
  loading?: boolean;
  /** Show compact version */
  compact?: boolean;
  /** Custom class name */
  className?: string;
}

const STATUS_CONFIG: Record<BookingStatus, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  pending: { label: "Pending", variant: "outline" },
  confirmed: { label: "Confirmed", variant: "default" },
  canceled: { label: "Canceled", variant: "destructive" },
  completed: { label: "Completed", variant: "secondary" },
  no_show: { label: "No Show", variant: "destructive" },
};

export function BookingCard({
  booking,
  eventTypeName,
  durationInMinutes,
  timezone = "UTC",
  onCancel,
  onReschedule,
  onViewDetails,
  loading = false,
  compact = false,
  className,
}: BookingCardProps) {
  const startTime = new Date(booking.startTime);
  const endTime = new Date(booking.endTime);
  const isPast = startTime < new Date();
  const isCanceled = booking.status === "canceled";
  const canModify = !isPast && !isCanceled && (onCancel || onReschedule);

  const statusConfig = STATUS_CONFIG[booking.status];

  if (compact) {
    return (
      <div
        className={cn(
          "flex items-center gap-3 p-3 rounded-md border bg-card",
          (isCanceled || isPast) && "opacity-60",
          className
        )}
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium truncate">{booking.guestName}</span>
            <Badge variant={statusConfig.variant} className="text-xs">
              {statusConfig.label}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {formatDate(startTime, timezone, { format: "short" })} •{" "}
            {startTime.toLocaleTimeString("en-US", {
              hour: "numeric",
              minute: "2-digit",
              hour12: true,
              timeZone: timezone,
            })}
          </p>
        </div>
        {onViewDetails && (
          <Button variant="ghost" size="icon-sm" onClick={onViewDetails}>
            <ExternalLinkIcon className="size-4" />
          </Button>
        )}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-lg border bg-card overflow-hidden",
        (isCanceled || isPast) && "opacity-60",
        className
      )}
    >
      <div className="p-4 space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <Avatar className="size-10">
              <AvatarFallback>
                <UserIcon className="size-5" />
              </AvatarFallback>
            </Avatar>
            <div>
              <h3 className="font-medium">{booking.guestName}</h3>
              {eventTypeName && (
                <p className="text-sm text-muted-foreground">{eventTypeName}</p>
              )}
            </div>
          </div>
          <Badge variant={statusConfig.variant}>{statusConfig.label}</Badge>
        </div>

        {/* Details */}
        <div className="space-y-2 text-sm">
          {/* Date & Time */}
          <div className="flex items-center gap-2 text-muted-foreground">
            <CalendarIcon className="size-4" />
            <span>{formatDate(startTime, timezone, { format: "long" })}</span>
          </div>
          <div className="flex items-center gap-2 text-muted-foreground">
            <ClockIcon className="size-4" />
            <span>
              {formatTimeSlot({ start: startTime, end: endTime }, timezone)}
              {durationInMinutes && (
                <span className="ml-2">({formatDuration(durationInMinutes)})</span>
              )}
            </span>
          </div>

          {/* Email */}
          <div className="flex items-center gap-2 text-muted-foreground">
            <MailIcon className="size-4" />
            <a
              href={`mailto:${booking.guestEmail}`}
              className="hover:underline truncate"
            >
              {booking.guestEmail}
            </a>
          </div>

          {/* Meeting link */}
          {booking.meetingLink && (
            <div className="flex items-center gap-2 text-muted-foreground">
              <VideoIcon className="size-4" />
              <a
                href={booking.meetingLink}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline truncate"
              >
                Join meeting
              </a>
            </div>
          )}
        </div>

        {/* Notes */}
        {booking.guestNotes && (
          <div className="text-sm">
            <p className="font-medium text-xs text-muted-foreground mb-1">Notes</p>
            <p className="text-muted-foreground line-clamp-2">{booking.guestNotes}</p>
          </div>
        )}

        {/* Cancellation info */}
        {isCanceled && booking.cancellationReason && (
          <div className="text-sm bg-destructive/10 text-destructive rounded-md p-2">
            <p className="font-medium text-xs mb-0.5">
              Canceled by {booking.canceledBy}
            </p>
            <p>{booking.cancellationReason}</p>
          </div>
        )}
      </div>

      {/* Actions */}
      {canModify && (
        <div className="px-4 py-3 bg-muted/30 border-t flex items-center justify-end gap-2">
          {onReschedule && (
            <Button
              variant="outline"
              size="sm"
              onClick={onReschedule}
              disabled={loading}
            >
              <RefreshCwIcon className="size-4 mr-1.5" />
              Reschedule
            </Button>
          )}
          {onCancel && (
            <Button
              variant="outline"
              size="sm"
              onClick={onCancel}
              disabled={loading}
              className="text-destructive hover:text-destructive"
            >
              <XCircleIcon className="size-4 mr-1.5" />
              Cancel
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export default BookingCard;
