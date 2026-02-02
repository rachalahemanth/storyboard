"use client";

import * as React from "react";
import { PlusIcon, CalendarIcon } from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { EventTypeCard } from "./event-type-card";
import type { EventType } from "@repo/core/scheduling/types";

interface EventTypeListProps {
  /** List of event types */
  eventTypes: EventType[];
  /** Callback when create is clicked */
  onCreate?: () => void;
  /** Callback when edit is clicked */
  onEdit?: (eventType: EventType) => void;
  /** Callback when delete is clicked */
  onDelete?: (eventType: EventType) => void;
  /** Callback when active status is toggled */
  onToggleActive?: (eventType: EventType, active: boolean) => void;
  /** Callback when link is copied */
  onCopyLink?: (eventType: EventType) => void;
  /** Base URL for booking links */
  bookingBaseUrl?: string;
  /** Loading state */
  loading?: boolean;
  /** Show create button */
  showCreate?: boolean;
  /** Custom class name */
  className?: string;
}

export function EventTypeList({
  eventTypes,
  onCreate,
  onEdit,
  onDelete,
  onToggleActive,
  onCopyLink,
  bookingBaseUrl,
  loading = false,
  showCreate = true,
  className,
}: EventTypeListProps) {
  // Separate active and inactive event types
  const { active, inactive } = React.useMemo(() => {
    return {
      active: eventTypes.filter((et) => et.isActive),
      inactive: eventTypes.filter((et) => !et.isActive),
    };
  }, [eventTypes]);

  if (eventTypes.length === 0) {
    return (
      <div className={cn("text-center py-12", className)}>
        <CalendarIcon className="size-12 mx-auto mb-4 text-muted-foreground/50" />
        <h3 className="text-lg font-medium mb-2">No event types</h3>
        <p className="text-sm text-muted-foreground mb-6">
          Create your first event type to start accepting bookings.
        </p>
        {showCreate && onCreate && (
          <Button onClick={onCreate}>
            <PlusIcon className="size-4 mr-2" />
            Create event type
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className={cn("space-y-6", className)}>
      {/* Header with create button */}
      {showCreate && onCreate && (
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">Event Types</h2>
            <p className="text-sm text-muted-foreground">
              {eventTypes.length} event type{eventTypes.length !== 1 && "s"}
            </p>
          </div>
          <Button onClick={onCreate}>
            <PlusIcon className="size-4 mr-2" />
            New event type
          </Button>
        </div>
      )}

      {/* Active event types */}
      {active.length > 0 && (
        <div className="space-y-3">
          {inactive.length > 0 && (
            <h3 className="text-sm font-medium text-muted-foreground">
              Active ({active.length})
            </h3>
          )}
          {active.map((eventType) => (
            <EventTypeCard
              key={eventType.id}
              eventType={eventType}
              bookingBaseUrl={bookingBaseUrl}
              onEdit={onEdit ? () => onEdit(eventType) : undefined}
              onDelete={onDelete ? () => onDelete(eventType) : undefined}
              onToggleActive={
                onToggleActive
                  ? (active) => onToggleActive(eventType, active)
                  : undefined
              }
              onCopyLink={onCopyLink ? () => onCopyLink(eventType) : undefined}
              loading={loading}
            />
          ))}
        </div>
      )}

      {/* Inactive event types */}
      {inactive.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-muted-foreground">
            Inactive ({inactive.length})
          </h3>
          {inactive.map((eventType) => (
            <EventTypeCard
              key={eventType.id}
              eventType={eventType}
              bookingBaseUrl={bookingBaseUrl}
              onEdit={onEdit ? () => onEdit(eventType) : undefined}
              onDelete={onDelete ? () => onDelete(eventType) : undefined}
              onToggleActive={
                onToggleActive
                  ? (active) => onToggleActive(eventType, active)
                  : undefined
              }
              onCopyLink={onCopyLink ? () => onCopyLink(eventType) : undefined}
              loading={loading}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default EventTypeList;
