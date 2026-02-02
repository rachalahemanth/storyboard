"use client";

import * as React from "react";
import {
  ClockIcon,
  LinkIcon,
  MoreHorizontalIcon,
  PencilIcon,
  TrashIcon,
  CopyIcon,
  ExternalLinkIcon,
  ToggleLeftIcon,
  ToggleRightIcon,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Switch } from "../ui/switch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { formatDuration } from "../../lib/scheduling-utils";
import type { EventType } from "@repo/core/scheduling/types";

interface EventTypeCardProps {
  /** Event type data */
  eventType: EventType;
  /** Base URL for booking links */
  bookingBaseUrl?: string;
  /** Callback when edit is clicked */
  onEdit?: () => void;
  /** Callback when delete is clicked */
  onDelete?: () => void;
  /** Callback when active status is toggled */
  onToggleActive?: (active: boolean) => void;
  /** Callback when link is copied */
  onCopyLink?: () => void;
  /** Loading state */
  loading?: boolean;
  /** Custom class name */
  className?: string;
}

export function EventTypeCard({
  eventType,
  bookingBaseUrl = "/book",
  onEdit,
  onDelete,
  onToggleActive,
  onCopyLink,
  loading = false,
  className,
}: EventTypeCardProps) {
  const bookingUrl = `${bookingBaseUrl}/${eventType.userId}/${eventType.slug}`;
  const fullBookingUrl = typeof window !== "undefined"
    ? `${window.location.origin}${bookingUrl}`
    : bookingUrl;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(fullBookingUrl);
      onCopyLink?.();
    } catch (error) {
      console.error("Failed to copy link:", error);
    }
  };

  return (
    <div
      className={cn(
        "relative rounded-lg border bg-card p-4 transition-all hover:shadow-sm",
        !eventType.isActive && "opacity-60",
        className
      )}
    >
      {/* Color indicator */}
      <div
        className="absolute left-0 top-0 bottom-0 w-1 rounded-l-lg"
        style={{ backgroundColor: eventType.color || "#4F46E5" }}
      />

      <div className="flex items-start gap-4 pl-3">
        {/* Main content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-medium truncate">{eventType.name}</h3>
            {!eventType.isActive && (
              <Badge variant="secondary" className="text-xs">
                Inactive
              </Badge>
            )}
          </div>

          {eventType.description && (
            <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
              {eventType.description}
            </p>
          )}

          <div className="flex items-center gap-4 mt-3 text-sm text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <ClockIcon className="size-4" />
              {formatDuration(eventType.durationInMinutes)}
            </div>
            <div className="flex items-center gap-1.5">
              <LinkIcon className="size-4" />
              <span className="truncate max-w-[150px]">/{eventType.slug}</span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          {/* Active toggle */}
          {onToggleActive && (
            <Switch
              checked={eventType.isActive}
              onCheckedChange={onToggleActive}
              disabled={loading}
              aria-label={eventType.isActive ? "Deactivate" : "Activate"}
            />
          )}

          {/* Copy link button */}
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handleCopyLink}
            disabled={loading}
            title="Copy booking link"
          >
            <CopyIcon className="size-4" />
          </Button>

          {/* More actions menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" disabled={loading}>
                <MoreHorizontalIcon className="size-4" />
                <span className="sr-only">More options</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {onEdit && (
                <DropdownMenuItem onClick={onEdit}>
                  <PencilIcon className="size-4 mr-2" />
                  Edit
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={handleCopyLink}>
                <CopyIcon className="size-4 mr-2" />
                Copy link
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <a href={bookingUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLinkIcon className="size-4 mr-2" />
                  Preview
                </a>
              </DropdownMenuItem>
              {onToggleActive && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => onToggleActive(!eventType.isActive)}>
                    {eventType.isActive ? (
                      <>
                        <ToggleLeftIcon className="size-4 mr-2" />
                        Deactivate
                      </>
                    ) : (
                      <>
                        <ToggleRightIcon className="size-4 mr-2" />
                        Activate
                      </>
                    )}
                  </DropdownMenuItem>
                </>
              )}
              {onDelete && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={onDelete}
                    className="text-destructive focus:text-destructive"
                  >
                    <TrashIcon className="size-4 mr-2" />
                    Delete
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </div>
  );
}

export default EventTypeCard;
