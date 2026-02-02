"use client";

import * as React from "react";
import {
  getDetectedTimezone,
  getMonthStart,
  toDateString,
} from "../lib/scheduling-utils";
import type { TimeSlot, PublicEventType, PublicHostInfo } from "@repo/core/scheduling/types";

// ============================================
// Types
// ============================================

interface UseSchedulingOptions {
  /** User ID of the host */
  userId: string;
  /** Event type ID */
  eventTypeId: string;
  /** Initial timezone (auto-detected if not provided) */
  initialTimezone?: string;
  /** Initial month to display */
  initialMonth?: Date;
  /** Callback for fetching available dates */
  fetchAvailableDates: (
    userId: string,
    eventTypeId: string,
    year: number,
    month: number,
    timezone: string
  ) => Promise<string[]>;
  /** Callback for fetching available slots */
  fetchAvailableSlots: (
    userId: string,
    eventTypeId: string,
    date: string,
    timezone: string
  ) => Promise<TimeSlot[]>;
}

interface UseSchedulingReturn {
  // State
  timezone: string;
  setTimezone: (tz: string) => void;
  month: Date;
  setMonth: (date: Date) => void;
  availableDates: string[];
  selectedDate: Date | undefined;
  setSelectedDate: (date: Date | undefined) => void;
  availableSlots: TimeSlot[];
  selectedSlot: TimeSlot | undefined;
  setSelectedSlot: (slot: TimeSlot | undefined) => void;
  // Loading states
  loadingDates: boolean;
  loadingSlots: boolean;
  // Error state
  error: string | undefined;
  // Actions
  goToPreviousMonth: () => void;
  goToNextMonth: () => void;
  reset: () => void;
}

// ============================================
// Hook Implementation
// ============================================

export function useScheduling({
  userId,
  eventTypeId,
  initialTimezone,
  initialMonth,
  fetchAvailableDates,
  fetchAvailableSlots,
}: UseSchedulingOptions): UseSchedulingReturn {
  // Core state
  const [timezone, setTimezone] = React.useState(
    () => initialTimezone || getDetectedTimezone()
  );
  const [month, setMonth] = React.useState(
    () => initialMonth || getMonthStart(new Date())
  );
  const [selectedDate, setSelectedDate] = React.useState<Date | undefined>();
  const [selectedSlot, setSelectedSlot] = React.useState<TimeSlot | undefined>();

  // Data state
  const [availableDates, setAvailableDates] = React.useState<string[]>([]);
  const [availableSlots, setAvailableSlots] = React.useState<TimeSlot[]>([]);

  // Loading state
  const [loadingDates, setLoadingDates] = React.useState(false);
  const [loadingSlots, setLoadingSlots] = React.useState(false);

  // Error state
  const [error, setError] = React.useState<string | undefined>();

  // Fetch available dates when month or timezone changes
  React.useEffect(() => {
    let cancelled = false;

    const loadDates = async () => {
      setLoadingDates(true);
      setError(undefined);
      try {
        const dates = await fetchAvailableDates(
          userId,
          eventTypeId,
          month.getFullYear(),
          month.getMonth() + 1,
          timezone
        );
        if (!cancelled) {
          setAvailableDates(dates);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to fetch available dates:", err);
          setError("Failed to load availability");
          setAvailableDates([]);
        }
      } finally {
        if (!cancelled) {
          setLoadingDates(false);
        }
      }
    };

    loadDates();

    return () => {
      cancelled = true;
    };
  }, [userId, eventTypeId, month, timezone, fetchAvailableDates]);

  // Fetch available slots when date changes
  React.useEffect(() => {
    if (!selectedDate) {
      setAvailableSlots([]);
      return;
    }

    let cancelled = false;

    const loadSlots = async () => {
      setLoadingSlots(true);
      setError(undefined);
      try {
        const slots = await fetchAvailableSlots(
          userId,
          eventTypeId,
          toDateString(selectedDate),
          timezone
        );
        if (!cancelled) {
          setAvailableSlots(slots);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to fetch available slots:", err);
          setError("Failed to load time slots");
          setAvailableSlots([]);
        }
      } finally {
        if (!cancelled) {
          setLoadingSlots(false);
        }
      }
    };

    loadSlots();

    return () => {
      cancelled = true;
    };
  }, [userId, eventTypeId, selectedDate, timezone, fetchAvailableSlots]);

  // Clear selected slot when date changes
  React.useEffect(() => {
    setSelectedSlot(undefined);
  }, [selectedDate]);

  // Actions
  const goToPreviousMonth = React.useCallback(() => {
    setMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  }, []);

  const goToNextMonth = React.useCallback(() => {
    setMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  }, []);

  const reset = React.useCallback(() => {
    setSelectedDate(undefined);
    setSelectedSlot(undefined);
    setError(undefined);
  }, []);

  return {
    timezone,
    setTimezone,
    month,
    setMonth,
    availableDates,
    selectedDate,
    setSelectedDate,
    availableSlots,
    selectedSlot,
    setSelectedSlot,
    loadingDates,
    loadingSlots,
    error,
    goToPreviousMonth,
    goToNextMonth,
    reset,
  };
}

// ============================================
// Booking Page Data Hook
// ============================================

interface UseBookingPageDataOptions {
  /** Fetch event type and host data */
  fetchEventTypeData: (
    userId: string,
    slug: string
  ) => Promise<{ eventType: PublicEventType; host: PublicHostInfo } | null>;
  /** User ID */
  userId: string;
  /** Event type slug */
  slug: string;
}

interface UseBookingPageDataReturn {
  eventType: PublicEventType | null;
  host: PublicHostInfo | null;
  loading: boolean;
  error: string | undefined;
  refetch: () => Promise<void>;
}

export function useBookingPageData({
  fetchEventTypeData,
  userId,
  slug,
}: UseBookingPageDataOptions): UseBookingPageDataReturn {
  const [eventType, setEventType] = React.useState<PublicEventType | null>(null);
  const [host, setHost] = React.useState<PublicHostInfo | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | undefined>();

  const fetchData = React.useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      const data = await fetchEventTypeData(userId, slug);
      if (data) {
        setEventType(data.eventType);
        setHost(data.host);
      } else {
        setError("Event type not found");
      }
    } catch (err) {
      console.error("Failed to fetch booking page data:", err);
      setError("Failed to load event type");
    } finally {
      setLoading(false);
    }
  }, [fetchEventTypeData, userId, slug]);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  return {
    eventType,
    host,
    loading,
    error,
    refetch: fetchData,
  };
}

export default useScheduling;
