"use client";

import * as React from "react";
import { CalendarIcon, SearchIcon, FilterIcon, ChevronDownIcon } from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { BookingCard } from "./booking-card";
import type { Booking, BookingStatus } from "@repo/core/scheduling/types";

interface BookingListProps {
  /** List of bookings */
  bookings: Booking[];
  /** Event type names by ID */
  eventTypeNames?: Record<string, string>;
  /** Durations by event type ID */
  eventTypeDurations?: Record<string, number>;
  /** Timezone for display */
  timezone?: string;
  /** Callback when cancel is clicked */
  onCancelBooking?: (booking: Booking) => void;
  /** Callback when reschedule is clicked */
  onRescheduleBooking?: (booking: Booking) => void;
  /** Callback when view details is clicked */
  onViewDetails?: (booking: Booking) => void;
  /** Status filter value */
  statusFilter?: BookingStatus[];
  /** Callback when status filter changes */
  onStatusFilterChange?: (status: BookingStatus[]) => void;
  /** Search query */
  searchQuery?: string;
  /** Callback when search changes */
  onSearchChange?: (query: string) => void;
  /** Loading state */
  loading?: boolean;
  /** Show filters */
  showFilters?: boolean;
  /** Show search */
  showSearch?: boolean;
  /** Custom class name */
  className?: string;
}

const STATUS_OPTIONS: { value: BookingStatus; label: string }[] = [
  { value: "confirmed", label: "Confirmed" },
  { value: "pending", label: "Pending" },
  { value: "completed", label: "Completed" },
  { value: "canceled", label: "Canceled" },
  { value: "no_show", label: "No Show" },
];

export function BookingList({
  bookings,
  eventTypeNames = {},
  eventTypeDurations = {},
  timezone = "UTC",
  onCancelBooking,
  onRescheduleBooking,
  onViewDetails,
  statusFilter = [],
  onStatusFilterChange,
  searchQuery = "",
  onSearchChange,
  loading = false,
  showFilters = true,
  showSearch = true,
  className,
}: BookingListProps) {
  // Filter bookings locally if filter handlers are not provided
  const filteredBookings = React.useMemo(() => {
    let result = [...bookings];

    // Apply status filter
    if (statusFilter.length > 0) {
      result = result.filter((b) => statusFilter.includes(b.status));
    }

    // Apply search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (b) =>
          b.guestName.toLowerCase().includes(query) ||
          b.guestEmail.toLowerCase().includes(query)
      );
    }

    return result;
  }, [bookings, statusFilter, searchQuery]);

  // Group bookings by date
  const groupedBookings = React.useMemo(() => {
    const groups: { date: string; bookings: Booking[] }[] = [];
    const dateMap = new Map<string, Booking[]>();

    for (const booking of filteredBookings) {
      const dateKey = new Date(booking.startTime).toISOString().split("T")[0];
      if (!dateMap.has(dateKey)) {
        dateMap.set(dateKey, []);
      }
      dateMap.get(dateKey)!.push(booking);
    }

    // Sort dates descending (most recent first)
    const sortedDates = Array.from(dateMap.keys()).sort((a, b) =>
      b.localeCompare(a)
    );

    for (const date of sortedDates) {
      groups.push({
        date,
        bookings: dateMap.get(date)!.sort(
          (a, b) =>
            new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
        ),
      });
    }

    return groups;
  }, [filteredBookings]);

  const formatGroupDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (dateStr === today.toISOString().split("T")[0]) {
      return "Today";
    }
    if (dateStr === tomorrow.toISOString().split("T")[0]) {
      return "Tomorrow";
    }
    if (dateStr === yesterday.toISOString().split("T")[0]) {
      return "Yesterday";
    }

    return date.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year:
        date.getFullYear() !== today.getFullYear() ? "numeric" : undefined,
    });
  };

  if (bookings.length === 0) {
    return (
      <div className={cn("text-center py-12", className)}>
        <CalendarIcon className="size-12 mx-auto mb-4 text-muted-foreground/50" />
        <h3 className="text-lg font-medium mb-2">No bookings</h3>
        <p className="text-sm text-muted-foreground">
          Bookings will appear here once people start scheduling with you.
        </p>
      </div>
    );
  }

  return (
    <div className={cn("space-y-4", className)}>
      {/* Filters and Search */}
      {(showFilters || showSearch) && (
        <div className="flex items-center gap-3">
          {showSearch && (
            <div className="relative flex-1">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                placeholder="Search bookings..."
                value={searchQuery}
                onChange={(e) => onSearchChange?.(e.target.value)}
                className="pl-9"
              />
            </div>
          )}

          {showFilters && onStatusFilterChange && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="default">
                  <FilterIcon className="size-4 mr-2" />
                  Status
                  {statusFilter.length > 0 && (
                    <span className="ml-1.5 bg-primary text-primary-foreground text-xs rounded-full px-1.5 py-0.5">
                      {statusFilter.length}
                    </span>
                  )}
                  <ChevronDownIcon className="size-4 ml-2" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel>Filter by status</DropdownMenuLabel>
                <DropdownMenuSeparator />
                {STATUS_OPTIONS.map((option) => (
                  <DropdownMenuCheckboxItem
                    key={option.value}
                    checked={statusFilter.includes(option.value)}
                    onCheckedChange={(checked) => {
                      if (checked) {
                        onStatusFilterChange([...statusFilter, option.value]);
                      } else {
                        onStatusFilterChange(
                          statusFilter.filter((s) => s !== option.value)
                        );
                      }
                    }}
                  >
                    {option.label}
                  </DropdownMenuCheckboxItem>
                ))}
                {statusFilter.length > 0 && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuCheckboxItem
                      checked={false}
                      onCheckedChange={() => onStatusFilterChange([])}
                    >
                      Clear filters
                    </DropdownMenuCheckboxItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      )}

      {/* Results info */}
      {(searchQuery || statusFilter.length > 0) && (
        <p className="text-sm text-muted-foreground">
          Showing {filteredBookings.length} of {bookings.length} booking
          {bookings.length !== 1 && "s"}
        </p>
      )}

      {/* Empty filtered state */}
      {filteredBookings.length === 0 && bookings.length > 0 && (
        <div className="text-center py-8">
          <SearchIcon className="size-10 mx-auto mb-3 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">
            No bookings match your filters
          </p>
        </div>
      )}

      {/* Grouped booking list */}
      <div className="space-y-6">
        {groupedBookings.map((group) => (
          <div key={group.date} className="space-y-3">
            <h3 className="text-sm font-medium text-muted-foreground sticky top-0 bg-background py-1">
              {formatGroupDate(group.date)}
            </h3>
            <div className="space-y-3">
              {group.bookings.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  eventTypeName={eventTypeNames[booking.eventTypeId]}
                  durationInMinutes={eventTypeDurations[booking.eventTypeId]}
                  timezone={timezone}
                  onCancel={
                    onCancelBooking ? () => onCancelBooking(booking) : undefined
                  }
                  onReschedule={
                    onRescheduleBooking
                      ? () => onRescheduleBooking(booking)
                      : undefined
                  }
                  onViewDetails={
                    onViewDetails ? () => onViewDetails(booking) : undefined
                  }
                  loading={loading}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default BookingList;
