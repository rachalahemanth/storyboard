"use client";

import * as React from "react";
import { PlusIcon, TrashIcon, CopyIcon } from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { Switch } from "../ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import type { AvailabilityBlock, DayOfWeek } from "@repo/core/scheduling/types";

interface WeeklyScheduleEditorProps {
  /** Current availability blocks */
  availabilities: AvailabilityBlock[];
  /** Callback when availabilities change */
  onChange: (availabilities: AvailabilityBlock[]) => void;
  /** Disabled state */
  disabled?: boolean;
  /** Custom class name */
  className?: string;
}

const DAYS: { value: DayOfWeek; label: string; shortLabel: string }[] = [
  { value: "monday", label: "Monday", shortLabel: "Mon" },
  { value: "tuesday", label: "Tuesday", shortLabel: "Tue" },
  { value: "wednesday", label: "Wednesday", shortLabel: "Wed" },
  { value: "thursday", label: "Thursday", shortLabel: "Thu" },
  { value: "friday", label: "Friday", shortLabel: "Fri" },
  { value: "saturday", label: "Saturday", shortLabel: "Sat" },
  { value: "sunday", label: "Sunday", shortLabel: "Sun" },
];

// Generate time options in 15-minute intervals
const TIME_OPTIONS = Array.from({ length: 96 }, (_, i) => {
  const hours = Math.floor(i / 4);
  const minutes = (i % 4) * 15;
  const time = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  const period = hours >= 12 ? "PM" : "AM";
  const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
  const label = `${displayHours}:${String(minutes).padStart(2, "0")} ${period}`;
  return { value: time, label };
});

export function WeeklyScheduleEditor({
  availabilities,
  onChange,
  disabled = false,
  className,
}: WeeklyScheduleEditorProps) {
  // Group availabilities by day
  const availabilityByDay = React.useMemo(() => {
    const map = new Map<DayOfWeek, AvailabilityBlock[]>();
    for (const day of DAYS) {
      map.set(day.value, []);
    }
    for (const avail of availabilities) {
      map.get(avail.dayOfWeek)?.push(avail);
    }
    return map;
  }, [availabilities]);

  // Check if a day has any availability
  const isDayEnabled = (day: DayOfWeek) => {
    return (availabilityByDay.get(day)?.length || 0) > 0;
  };

  // Toggle a day on/off
  const toggleDay = (day: DayOfWeek, enabled: boolean) => {
    if (enabled) {
      // Add default availability (9am - 5pm)
      const newAvail: AvailabilityBlock = {
        dayOfWeek: day,
        startTime: "09:00",
        endTime: "17:00",
      };
      onChange([...availabilities, newAvail]);
    } else {
      // Remove all availabilities for this day
      onChange(availabilities.filter((a) => a.dayOfWeek !== day));
    }
  };

  // Add a time block to a day
  const addTimeBlock = (day: DayOfWeek) => {
    const dayBlocks = availabilityByDay.get(day) || [];
    let startTime = "09:00";
    let endTime = "17:00";

    // Try to find a gap or add after the last block
    if (dayBlocks.length > 0) {
      const lastBlock = dayBlocks[dayBlocks.length - 1];
      const lastEndHour = parseInt(lastBlock.endTime.split(":")[0]);
      if (lastEndHour < 20) {
        startTime = lastBlock.endTime;
        const endHour = Math.min(lastEndHour + 2, 23);
        endTime = `${String(endHour).padStart(2, "0")}:00`;
      }
    }

    const newAvail: AvailabilityBlock = {
      dayOfWeek: day,
      startTime,
      endTime,
    };
    onChange([...availabilities, newAvail]);
  };

  // Update a time block
  const updateTimeBlock = (
    day: DayOfWeek,
    index: number,
    field: "startTime" | "endTime",
    value: string
  ) => {
    const dayBlocks = availabilityByDay.get(day) || [];
    const updatedBlocks = [...dayBlocks];
    updatedBlocks[index] = { ...updatedBlocks[index], [field]: value };

    // Replace all blocks for this day
    const newAvailabilities = availabilities.filter((a) => a.dayOfWeek !== day);
    onChange([...newAvailabilities, ...updatedBlocks]);
  };

  // Remove a time block
  const removeTimeBlock = (day: DayOfWeek, index: number) => {
    const dayBlocks = availabilityByDay.get(day) || [];
    const updatedBlocks = dayBlocks.filter((_, i) => i !== index);

    const newAvailabilities = availabilities.filter((a) => a.dayOfWeek !== day);
    onChange([...newAvailabilities, ...updatedBlocks]);
  };

  // Copy availability from one day to others
  const copyToWeekdays = (fromDay: DayOfWeek) => {
    const sourceBlocks = availabilityByDay.get(fromDay) || [];
    if (sourceBlocks.length === 0) return;

    const weekdays: DayOfWeek[] = ["monday", "tuesday", "wednesday", "thursday", "friday"];
    const newAvailabilities = availabilities.filter(
      (a) => !weekdays.includes(a.dayOfWeek) || a.dayOfWeek === fromDay
    );

    for (const day of weekdays) {
      if (day !== fromDay) {
        for (const block of sourceBlocks) {
          newAvailabilities.push({ ...block, dayOfWeek: day });
        }
      }
    }

    onChange(newAvailabilities);
  };

  return (
    <div className={cn("space-y-4", className)}>
      {DAYS.map((day) => {
        const enabled = isDayEnabled(day.value);
        const blocks = availabilityByDay.get(day.value) || [];

        return (
          <div key={day.value} className="flex items-start gap-4">
            {/* Day toggle */}
            <div className="w-28 flex items-center gap-2 pt-2">
              <Switch
                checked={enabled}
                onCheckedChange={(checked) => toggleDay(day.value, checked)}
                disabled={disabled}
              />
              <span
                className={cn(
                  "text-sm font-medium",
                  !enabled && "text-muted-foreground"
                )}
              >
                {day.shortLabel}
              </span>
            </div>

            {/* Time blocks */}
            <div className="flex-1 space-y-2">
              {enabled ? (
                <>
                  {blocks.map((block, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <Select
                        value={block.startTime}
                        onValueChange={(value) =>
                          updateTimeBlock(day.value, index, "startTime", value)
                        }
                        disabled={disabled}
                      >
                        <SelectTrigger className="w-28" size="sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TIME_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      <span className="text-muted-foreground">-</span>

                      <Select
                        value={block.endTime}
                        onValueChange={(value) =>
                          updateTimeBlock(day.value, index, "endTime", value)
                        }
                        disabled={disabled}
                      >
                        <SelectTrigger className="w-28" size="sm">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TIME_OPTIONS.filter(
                            (opt) => opt.value > block.startTime
                          ).map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => removeTimeBlock(day.value, index)}
                        disabled={disabled}
                        aria-label="Remove time block"
                      >
                        <TrashIcon className="size-3.5 text-muted-foreground" />
                      </Button>
                    </div>
                  ))}

                  {/* Add time block button */}
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => addTimeBlock(day.value)}
                      disabled={disabled}
                      className="text-xs"
                    >
                      <PlusIcon className="size-3.5 mr-1" />
                      Add hours
                    </Button>

                    {/* Copy to weekdays button (only show on first enabled weekday) */}
                    {["monday", "tuesday", "wednesday", "thursday", "friday"].includes(
                      day.value
                    ) &&
                      blocks.length > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToWeekdays(day.value)}
                          disabled={disabled}
                          className="text-xs text-muted-foreground"
                        >
                          <CopyIcon className="size-3.5 mr-1" />
                          Copy to weekdays
                        </Button>
                      )}
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground py-2">Unavailable</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default WeeklyScheduleEditor;
