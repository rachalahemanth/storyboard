"use client";

import * as React from "react";
import { PlusIcon, TrashIcon, CalendarOffIcon } from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Switch } from "../ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { formatDate, toDateString, parseDate } from "../../lib/scheduling-utils";
import type { DateOverride, SetDateOverrideInput } from "@repo/core/scheduling/types";

interface DateOverrideEditorProps {
  /** Current date overrides */
  overrides: DateOverride[];
  /** Callback to add/update an override */
  onAddOverride: (input: SetDateOverrideInput) => Promise<void>;
  /** Callback to delete an override */
  onDeleteOverride: (overrideId: string) => Promise<void>;
  /** Timezone for display */
  timezone: string;
  /** Disabled state */
  disabled?: boolean;
  /** Custom class name */
  className?: string;
}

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

export function DateOverrideEditor({
  overrides,
  onAddOverride,
  onDeleteOverride,
  timezone,
  disabled = false,
  className,
}: DateOverrideEditorProps) {
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Form state
  const [selectedDate, setSelectedDate] = React.useState("");
  const [isAvailable, setIsAvailable] = React.useState(true);
  const [startTime, setStartTime] = React.useState("09:00");
  const [endTime, setEndTime] = React.useState("17:00");
  const [reason, setReason] = React.useState("");

  // Sort overrides by date
  const sortedOverrides = React.useMemo(() => {
    return [...overrides].sort((a, b) => a.date.localeCompare(b.date));
  }, [overrides]);

  // Separate upcoming and past overrides
  const { upcoming, past } = React.useMemo(() => {
    const today = toDateString(new Date());
    return {
      upcoming: sortedOverrides.filter((o) => o.date >= today),
      past: sortedOverrides.filter((o) => o.date < today),
    };
  }, [sortedOverrides]);

  const resetForm = () => {
    setSelectedDate("");
    setIsAvailable(true);
    setStartTime("09:00");
    setEndTime("17:00");
    setReason("");
  };

  const handleSubmit = async () => {
    if (!selectedDate) return;

    setIsSubmitting(true);
    try {
      await onAddOverride({
        date: selectedDate,
        isAvailable,
        startTime: isAvailable ? startTime : undefined,
        endTime: isAvailable ? endTime : undefined,
        reason: reason || undefined,
      });
      resetForm();
      setIsDialogOpen(false);
    } catch (error) {
      console.error("Failed to add override:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (overrideId: string) => {
    try {
      await onDeleteOverride(overrideId);
    } catch (error) {
      console.error("Failed to delete override:", error);
    }
  };

  const renderOverrideItem = (override: DateOverride) => {
    const date = parseDate(override.date);
    const isPast = override.date < toDateString(new Date());

    return (
      <div
        key={override.id}
        className={cn(
          "flex items-center justify-between py-3 px-4 rounded-md border",
          isPast && "opacity-50",
          override.isAvailable ? "bg-green-50 dark:bg-green-950/20" : "bg-red-50 dark:bg-red-950/20"
        )}
      >
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium">
            {formatDate(date, timezone, { format: "long" })}
          </p>
          <p className="text-xs text-muted-foreground">
            {override.isAvailable ? (
              <>
                Available {override.startTime} - {override.endTime}
              </>
            ) : (
              <>Unavailable{override.reason && `: ${override.reason}`}</>
            )}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={() => handleDelete(override.id)}
          disabled={disabled || isPast}
          aria-label="Delete override"
        >
          <TrashIcon className="size-3.5 text-muted-foreground" />
        </Button>
      </div>
    );
  };

  return (
    <div className={cn("space-y-4", className)}>
      {/* Add override dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" disabled={disabled}>
            <PlusIcon className="size-4 mr-2" />
            Add date override
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Date Override</DialogTitle>
            <DialogDescription>
              Override your availability for a specific date.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Date picker */}
            <div className="space-y-2">
              <Label htmlFor="override-date">Date</Label>
              <Input
                id="override-date"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                min={toDateString(new Date())}
              />
            </div>

            {/* Available toggle */}
            <div className="flex items-center justify-between">
              <div>
                <Label>Available</Label>
                <p className="text-xs text-muted-foreground">
                  Toggle off to block this entire day
                </p>
              </div>
              <Switch
                checked={isAvailable}
                onCheckedChange={setIsAvailable}
              />
            </div>

            {/* Time range (only if available) */}
            {isAvailable && (
              <div className="space-y-2">
                <Label>Available hours</Label>
                <div className="flex items-center gap-2">
                  <Select value={startTime} onValueChange={setStartTime}>
                    <SelectTrigger className="w-28">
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
                  <Select value={endTime} onValueChange={setEndTime}>
                    <SelectTrigger className="w-28">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TIME_OPTIONS.filter((opt) => opt.value > startTime).map(
                        (opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        )
                      )}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {/* Reason (optional) */}
            <div className="space-y-2">
              <Label htmlFor="override-reason">Reason (optional)</Label>
              <Input
                id="override-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={isAvailable ? "e.g., Extended hours" : "e.g., Holiday, Vacation"}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                resetForm();
                setIsDialogOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={!selectedDate || isSubmitting}
            >
              {isSubmitting ? "Saving..." : "Save override"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* List of overrides */}
      {upcoming.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium">Upcoming overrides</h4>
          <div className="space-y-2">
            {upcoming.map(renderOverrideItem)}
          </div>
        </div>
      )}

      {past.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium text-muted-foreground">
            Past overrides
          </h4>
          <div className="space-y-2">
            {past.slice(0, 3).map(renderOverrideItem)}
            {past.length > 3 && (
              <p className="text-xs text-muted-foreground text-center">
                +{past.length - 3} more
              </p>
            )}
          </div>
        </div>
      )}

      {/* Empty state */}
      {overrides.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          <CalendarOffIcon className="size-10 mx-auto mb-3 opacity-50" />
          <p className="text-sm">No date overrides</p>
          <p className="text-xs">
            Add overrides to block specific dates or change your hours
          </p>
        </div>
      )}
    </div>
  );
}

export default DateOverrideEditor;
