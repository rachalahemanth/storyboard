"use client";

import * as React from "react";
import { CalendarIcon, ChevronRightIcon, ClockIcon, UserIcon, VideoIcon } from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { Avatar, AvatarFallback } from "../ui/avatar";
import { Skeleton } from "../ui/skeleton";
import { formatDate, formatTimeSlot } from "../../lib/scheduling-utils";
import type { Booking } from "@repo/core/scheduling/types";

interface UpcomingBookingsWidgetProps {
  /** List of upcoming bookings */
  bookings: Booking[];
  /** Event type names by ID */
  eventTypeNames?: Record<string, string>;
  /** Timezone for display */
  timezone?: string;
  /** Callback when a booking is clicked */
  onBookingClick?: (booking: Booking) => void;
  /** Callback when "View all" is clicked */
  onViewAll?: () => void;
  /** Loading state */
  loading?: boolean;
  /** Maximum number of bookings to show */
  maxItems?: number;
  /** Widget title */
  title?: string;
  /** Custom class name */
  className?: string;
}

export function UpcomingBookingsWidget({
  bookings,
  eventTypeNames = {},
  timezone = "UTC",
  onBookingClick,
  onViewAll,
  loading = false,
  maxItems = 5,
  title = "Upcoming Bookings",
  className,
}: UpcomingBookingsWidgetProps) {
  const displayBookings = bookings.slice(0, maxItems);
  const hasMore = bookings.length > maxItems;

  if (loading) {
    return (
      <div className={cn("rounded-lg border bg-card p-4 space-y-4", className)}>
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-8 w-16" />
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="size-10 rounded-full" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={cn("rounded-lg border bg-card", className)}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b">
        <h3 className="font-medium">{title}</h3>
        {onViewAll && bookings.length > 0 && (
          <Button variant="ghost" size="sm" onClick={onViewAll}>
            View all
            <ChevronRightIcon className="size-4 ml-1" />
          </Button>
        )}
      </div>

      {/* Content */}
      <div className="p-4">
        {bookings.length === 0 ? (
          <div className="text-center py-6">
            <CalendarIcon className="size-10 mx-auto mb-3 text-muted-foreground/50" />
            <p className="text-sm text-muted-foreground">
              No upcoming bookings
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {displayBookings.map((booking) => {
              const startTime = new Date(booking.startTime);
              const endTime = new Date(booking.endTime);
              const isToday =
                startTime.toDateString() === new Date().toDateString();

              return (
                <button
                  key={booking.id}
                  onClick={() => onBookingClick?.(booking)}
                  className={cn(
                    "w-full flex items-start gap-3 p-2 -mx-2 rounded-md transition-colors",
                    "hover:bg-muted/50 focus:bg-muted/50 focus:outline-none text-left"
                  )}
                >
                  <Avatar className="size-10 shrink-0">
                    <AvatarFallback className="bg-primary/10">
                      <UserIcon className="size-5 text-primary" />
                    </AvatarFallback>
                  </Avatar>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium truncate">
                        {booking.guestName}
                      </span>
                      {isToday && (
                        <span className="text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded">
                          Today
                        </span>
                      )}
                    </div>

                    {eventTypeNames[booking.eventTypeId] && (
                      <p className="text-sm text-muted-foreground truncate">
                        {eventTypeNames[booking.eventTypeId]}
                      </p>
                    )}

                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <CalendarIcon className="size-3" />
                        {formatDate(startTime, timezone, { format: "short" })}
                      </div>
                      <div className="flex items-center gap-1">
                        <ClockIcon className="size-3" />
                        {startTime.toLocaleTimeString("en-US", {
                          hour: "numeric",
                          minute: "2-digit",
                          hour12: true,
                          timeZone: timezone,
                        })}
                      </div>
                      {booking.meetingLink && (
                        <div className="flex items-center gap-1">
                          <VideoIcon className="size-3" />
                          Video
                        </div>
                      )}
                    </div>
                  </div>

                  <ChevronRightIcon className="size-4 text-muted-foreground shrink-0 mt-3" />
                </button>
              );
            })}

            {/* Show more indicator */}
            {hasMore && (
              <p className="text-xs text-center text-muted-foreground pt-2">
                +{bookings.length - maxItems} more booking
                {bookings.length - maxItems !== 1 && "s"}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default UpcomingBookingsWidget;
