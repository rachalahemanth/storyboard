"use client";

import * as React from "react";
import { GlobeIcon, CheckIcon } from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "../ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../ui/popover";
import {
  getDetectedTimezone,
  getTimezoneGroups,
  formatTimezoneLabel,
} from "../../lib/scheduling-utils";

interface TimezoneSelectorProps {
  /** Selected timezone */
  value: string;
  /** Callback when timezone changes */
  onChange: (timezone: string) => void;
  /** Placeholder text */
  placeholder?: string;
  /** Auto-detect on mount */
  autoDetect?: boolean;
  /** Disabled state */
  disabled?: boolean;
  /** Custom class name */
  className?: string;
  /** Size variant */
  size?: "sm" | "default";
}

export function TimezoneSelector({
  value,
  onChange,
  placeholder = "Select timezone",
  autoDetect = true,
  disabled = false,
  className,
  size = "default",
}: TimezoneSelectorProps) {
  const [open, setOpen] = React.useState(false);
  const timezoneGroups = React.useMemo(() => getTimezoneGroups(), []);

  // Auto-detect timezone on mount
  React.useEffect(() => {
    if (autoDetect && !value) {
      const detected = getDetectedTimezone();
      onChange(detected);
    }
  }, [autoDetect, value, onChange]);

  // Get display label for current value
  const displayLabel = React.useMemo(() => {
    if (!value) return placeholder;
    return formatTimezoneLabel(value);
  }, [value, placeholder]);

  // Flatten timezones for search
  const allTimezones = React.useMemo(() => {
    return timezoneGroups.flatMap((group) =>
      group.timezones.map((tz) => ({
        ...tz,
        group: group.label,
        searchLabel: `${tz.label} ${tz.value}`.toLowerCase(),
      }))
    );
  }, [timezoneGroups]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label="Select timezone"
          disabled={disabled}
          className={cn(
            "justify-between font-normal",
            size === "sm" ? "h-8 text-xs" : "h-9 text-sm",
            !value && "text-muted-foreground",
            className
          )}
        >
          <div className="flex items-center gap-2 truncate">
            <GlobeIcon className="size-4 shrink-0 opacity-50" />
            <span className="truncate">{displayLabel}</span>
          </div>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[300px] p-0" align="start">
        <Command>
          <CommandInput placeholder="Search timezone..." />
          <CommandList>
            <CommandEmpty>No timezone found.</CommandEmpty>

            {/* Detected timezone at the top */}
            <CommandGroup heading="Detected">
              <CommandItem
                value={getDetectedTimezone()}
                onSelect={(currentValue) => {
                  onChange(currentValue);
                  setOpen(false);
                }}
              >
                <GlobeIcon className="mr-2 size-4 opacity-50" />
                <span className="flex-1">
                  {formatTimezoneLabel(getDetectedTimezone())}
                </span>
                {value === getDetectedTimezone() && (
                  <CheckIcon className="ml-2 size-4" />
                )}
              </CommandItem>
            </CommandGroup>

            {/* Grouped timezones */}
            {timezoneGroups.map((group) => (
              <CommandGroup key={group.label} heading={group.label}>
                {group.timezones.map((tz) => (
                  <CommandItem
                    key={tz.value}
                    value={tz.value}
                    onSelect={(currentValue) => {
                      onChange(currentValue);
                      setOpen(false);
                    }}
                  >
                    <span className="flex-1">{tz.label}</span>
                    {value === tz.value && (
                      <CheckIcon className="ml-2 size-4" />
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Inline timezone display with optional change button
 */
interface TimezoneDisplayProps {
  timezone: string;
  onChangeClick?: () => void;
  className?: string;
}

export function TimezoneDisplay({
  timezone,
  onChangeClick,
  className,
}: TimezoneDisplayProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-1.5 text-xs text-muted-foreground",
        className
      )}
    >
      <GlobeIcon className="size-3.5" />
      <span>{formatTimezoneLabel(timezone)}</span>
      {onChangeClick && (
        <button
          type="button"
          onClick={onChangeClick}
          className="text-primary hover:underline focus:outline-none focus:underline"
        >
          Change
        </button>
      )}
    </div>
  );
}

export default TimezoneSelector;
