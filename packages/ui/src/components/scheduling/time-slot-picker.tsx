"use client";

import * as React from "react";
import { ClockIcon } from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { ScrollArea } from "../ui/scroll-area";
import { formatTimeSlot } from "../../lib/scheduling-utils";
import type { TimeSlot } from "@repo/core/scheduling/types";

interface TimeSlotPickerProps {
  /** Available time slots */
  slots: TimeSlot[];
  /** Currently selected slot */
  selectedSlot?: TimeSlot;
  /** Callback when a slot is selected */
  onSlotSelect: (slot: TimeSlot) => void;
  /** Timezone for display */
  timezone: string;
  /** Use 24-hour format */
  use24Hour?: boolean;
  /** Loading state */
  loading?: boolean;
  /** Selected date (for display) */
  selectedDate?: Date;
  /** Custom class name */
  className?: string;
}

export function TimeSlotPicker({
  slots,
  selectedSlot,
  onSlotSelect,
  timezone,
  use24Hour = false,
  loading = false,
  selectedDate,
  className,
}: TimeSlotPickerProps) {
  const isSlotSelected = (slot: TimeSlot): boolean => {
    if (!selectedSlot) return false;
    return (
      new Date(slot.start).getTime() === new Date(selectedSlot.start).getTime() &&
      new Date(slot.end).getTime() === new Date(selectedSlot.end).getTime()
    );
  };

  const formatSlotTime = (slot: TimeSlot): string => {
    const start = new Date(slot.start);
    return start.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: !use24Hour,
      timeZone: timezone,
    });
  };

  // Group slots by morning/afternoon/evening for better organization
  const groupedSlots = React.useMemo(() => {
    const groups = {
      morning: [] as TimeSlot[],
      afternoon: [] as TimeSlot[],
      evening: [] as TimeSlot[],
    };

    for (const slot of slots) {
      const hour = new Date(slot.start).getHours();
      if (hour < 12) {
        groups.morning.push(slot);
      } else if (hour < 17) {
        groups.afternoon.push(slot);
      } else {
        groups.evening.push(slot);
      }
    }

    return groups;
  }, [slots]);

  if (loading) {
    return (
      <div className={cn("flex flex-col items-center justify-center py-12", className)}>
        <div className="animate-spin rounded-full h-8 w-8 border-2 border-primary border-t-transparent mb-3" />
        <p className="text-sm text-muted-foreground">Loading available times...</p>
      </div>
    );
  }

  if (slots.length === 0) {
    return (
      <div className={cn("flex flex-col items-center justify-center py-12 text-center", className)}>
        <ClockIcon className="size-10 text-muted-foreground/50 mb-3" />
        <p className="text-sm font-medium">No times available</p>
        <p className="text-xs text-muted-foreground mt-1">
          {selectedDate
            ? "Please select a different date"
            : "Please select a date first"}
        </p>
      </div>
    );
  }

  const hasGroups =
    groupedSlots.morning.length > 0 ||
    groupedSlots.afternoon.length > 0 ||
    groupedSlots.evening.length > 0;

  // If there are only a few slots, show them in a simple grid
  if (slots.length <= 8) {
    return (
      <div className={cn("space-y-3", className)}>
        {selectedDate && (
          <p className="text-sm font-medium">
            {selectedDate.toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
              timeZone: timezone,
            })}
          </p>
        )}
        <div className="grid grid-cols-2 gap-2">
          {slots.map((slot) => {
            const selected = isSlotSelected(slot);
            return (
              <Button
                key={new Date(slot.start).toISOString()}
                variant={selected ? "default" : "outline"}
                size="sm"
                onClick={() => onSlotSelect(slot)}
                className={cn(
                  "justify-center",
                  selected && "ring-2 ring-primary ring-offset-2"
                )}
              >
                {formatSlotTime(slot)}
              </Button>
            );
          })}
        </div>
      </div>
    );
  }

  // For many slots, use grouped layout with scroll
  return (
    <div className={cn("space-y-4", className)}>
      {selectedDate && (
        <p className="text-sm font-medium">
          {selectedDate.toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
            timeZone: timezone,
          })}
        </p>
      )}

      <ScrollArea className="h-[280px] pr-4">
        <div className="space-y-4">
          {groupedSlots.morning.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-muted-foreground mb-2">
                Morning
              </h4>
              <div className="grid grid-cols-3 gap-2">
                {groupedSlots.morning.map((slot) => {
                  const selected = isSlotSelected(slot);
                  return (
                    <Button
                      key={new Date(slot.start).toISOString()}
                      variant={selected ? "default" : "outline"}
                      size="sm"
                      onClick={() => onSlotSelect(slot)}
                      className={cn(
                        "justify-center text-xs",
                        selected && "ring-2 ring-primary ring-offset-2"
                      )}
                    >
                      {formatSlotTime(slot)}
                    </Button>
                  );
                })}
              </div>
            </div>
          )}

          {groupedSlots.afternoon.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-muted-foreground mb-2">
                Afternoon
              </h4>
              <div className="grid grid-cols-3 gap-2">
                {groupedSlots.afternoon.map((slot) => {
                  const selected = isSlotSelected(slot);
                  return (
                    <Button
                      key={new Date(slot.start).toISOString()}
                      variant={selected ? "default" : "outline"}
                      size="sm"
                      onClick={() => onSlotSelect(slot)}
                      className={cn(
                        "justify-center text-xs",
                        selected && "ring-2 ring-primary ring-offset-2"
                      )}
                    >
                      {formatSlotTime(slot)}
                    </Button>
                  );
                })}
              </div>
            </div>
          )}

          {groupedSlots.evening.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-muted-foreground mb-2">
                Evening
              </h4>
              <div className="grid grid-cols-3 gap-2">
                {groupedSlots.evening.map((slot) => {
                  const selected = isSlotSelected(slot);
                  return (
                    <Button
                      key={new Date(slot.start).toISOString()}
                      variant={selected ? "default" : "outline"}
                      size="sm"
                      onClick={() => onSlotSelect(slot)}
                      className={cn(
                        "justify-center text-xs",
                        selected && "ring-2 ring-primary ring-offset-2"
                      )}
                    >
                      {formatSlotTime(slot)}
                    </Button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

export default TimeSlotPicker;
