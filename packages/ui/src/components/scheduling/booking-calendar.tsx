"use client";

import * as React from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import {
  getDatesInMonth,
  isSameDay,
  isToday,
  isPast,
  toDateString,
  getMonthStart,
} from "../../lib/scheduling-utils";

interface BookingCalendarProps {
  /** Available dates as ISO strings (YYYY-MM-DD) */
  availableDates: string[];
  /** Currently selected date */
  selectedDate?: Date;
  /** Callback when a date is selected */
  onDateSelect: (date: Date) => void;
  /** Minimum selectable date (defaults to today) */
  minDate?: Date;
  /** Maximum selectable date */
  maxDate?: Date;
  /** Month to display (controlled) */
  month?: Date;
  /** Callback when month changes */
  onMonthChange?: (month: Date) => void;
  /** Loading state */
  loading?: boolean;
  /** Custom class name */
  className?: string;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function BookingCalendar({
  availableDates,
  selectedDate,
  onDateSelect,
  minDate,
  maxDate,
  month: controlledMonth,
  onMonthChange,
  loading = false,
  className,
}: BookingCalendarProps) {
  const [internalMonth, setInternalMonth] = React.useState(
    () => controlledMonth || getMonthStart(new Date())
  );

  const month = controlledMonth || internalMonth;

  const handleMonthChange = (newMonth: Date) => {
    if (onMonthChange) {
      onMonthChange(newMonth);
    } else {
      setInternalMonth(newMonth);
    }
  };

  const goToPreviousMonth = () => {
    const prev = new Date(month.getFullYear(), month.getMonth() - 1, 1);
    handleMonthChange(prev);
  };

  const goToNextMonth = () => {
    const next = new Date(month.getFullYear(), month.getMonth() + 1, 1);
    handleMonthChange(next);
  };

  const canGoPrevious = React.useMemo(() => {
    const effective = minDate || new Date();
    const prevMonth = new Date(month.getFullYear(), month.getMonth() - 1, 1);
    const prevMonthEnd = new Date(month.getFullYear(), month.getMonth(), 0);
    return prevMonthEnd >= effective;
  }, [month, minDate]);

  const canGoNext = React.useMemo(() => {
    if (!maxDate) return true;
    const nextMonth = new Date(month.getFullYear(), month.getMonth() + 1, 1);
    return nextMonth <= maxDate;
  }, [month, maxDate]);

  // Create a set for O(1) lookup
  const availableDatesSet = React.useMemo(
    () => new Set(availableDates),
    [availableDates]
  );

  // Get dates to display, including padding for the grid
  const calendarDates = React.useMemo(() => {
    const dates = getDatesInMonth(month.getFullYear(), month.getMonth());
    if (dates.length === 0) return [];

    const firstDay = dates[0]!.getDay();
    const lastDay = dates[dates.length - 1]!.getDay();

    // Add padding at the start
    const paddingStart: (Date | null)[] = Array(firstDay).fill(null);

    // Add padding at the end
    const paddingEnd: (Date | null)[] = Array(6 - lastDay).fill(null);

    return [...paddingStart, ...dates, ...paddingEnd];
  }, [month]);

  const isDateAvailable = (date: Date): boolean => {
    return availableDatesSet.has(toDateString(date));
  };

  const isDateSelectable = (date: Date): boolean => {
    if (isPast(date)) return false;
    if (minDate && date < minDate) return false;
    if (maxDate && date > maxDate) return false;
    return isDateAvailable(date);
  };

  return (
    <div className={cn("w-full", className)}>
      {/* Header with month navigation */}
      <div className="flex items-center justify-between mb-4">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={goToPreviousMonth}
          disabled={!canGoPrevious || loading}
          aria-label="Previous month"
        >
          <ChevronLeftIcon className="size-4" />
        </Button>
        <h2 className="text-sm font-semibold">
          {MONTHS[month.getMonth()]} {month.getFullYear()}
        </h2>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={goToNextMonth}
          disabled={!canGoNext || loading}
          aria-label="Next month"
        >
          <ChevronRightIcon className="size-4" />
        </Button>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 mb-2">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="text-center text-xs font-medium text-muted-foreground py-2"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7 gap-1" role="grid" aria-label="Calendar">
        {calendarDates.map((date, index) => {
          if (!date) {
            return <div key={`empty-${index}`} className="aspect-square" />;
          }

          const isAvailable = isDateAvailable(date);
          const isSelectable = isDateSelectable(date);
          const isSelected = selectedDate && isSameDay(date, selectedDate);
          const today = isToday(date);
          const past = isPast(date);

          return (
            <button
              key={toDateString(date)}
              type="button"
              onClick={() => isSelectable && onDateSelect(date)}
              disabled={!isSelectable || loading}
              className={cn(
                "aspect-square rounded-md text-sm font-medium transition-colors",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                "disabled:pointer-events-none",
                {
                  // Selected state
                  "bg-primary text-primary-foreground hover:bg-primary/90":
                    isSelected,
                  // Available but not selected
                  "bg-primary/10 text-primary hover:bg-primary/20":
                    isAvailable && isSelectable && !isSelected,
                  // Today indicator (when not selected and available)
                  "ring-1 ring-primary":
                    today && !isSelected && isAvailable,
                  // Unavailable/past dates
                  "text-muted-foreground/50": !isAvailable || past,
                  "cursor-not-allowed opacity-50": !isSelectable,
                }
              )}
              aria-label={`${date.toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}${isAvailable ? ", available" : ", unavailable"}`}
              aria-selected={isSelected}
              aria-disabled={!isSelectable}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>

      {/* Loading overlay */}
      {loading && (
        <div className="absolute inset-0 bg-background/50 flex items-center justify-center">
          <div className="animate-spin rounded-full h-6 w-6 border-2 border-primary border-t-transparent" />
        </div>
      )}

      {/* Legend */}
      <div className="mt-4 flex items-center justify-center gap-4 text-xs text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <div className="size-3 rounded bg-primary/10" />
          <span>Available</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="size-3 rounded bg-primary" />
          <span>Selected</span>
        </div>
      </div>
    </div>
  );
}

export default BookingCalendar;
