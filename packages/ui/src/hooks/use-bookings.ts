"use client";

import * as React from "react";
import type { Booking, BookingFilters, BookingStatus } from "@repo/core/scheduling/types";

// ============================================
// Types
// ============================================

interface UseBookingsOptions {
  /** User ID */
  userId: string;
  /** Fetch bookings function */
  fetchBookings: (userId: string, filters?: BookingFilters) => Promise<Booking[]>;
  /** Initial filters */
  initialFilters?: BookingFilters;
  /** Auto-fetch on mount */
  autoFetch?: boolean;
}

interface UseBookingsReturn {
  // Data
  bookings: Booking[];
  // State
  loading: boolean;
  error: string | undefined;
  // Filters
  filters: BookingFilters;
  setFilters: React.Dispatch<React.SetStateAction<BookingFilters>>;
  // Actions
  refetch: () => Promise<void>;
  setStatusFilter: (status: BookingStatus[] | undefined) => void;
  setDateRange: (startDate: Date | undefined, endDate: Date | undefined) => void;
  clearFilters: () => void;
}

// ============================================
// Hook Implementation
// ============================================

export function useBookings({
  userId,
  fetchBookings,
  initialFilters = {},
  autoFetch = true,
}: UseBookingsOptions): UseBookingsReturn {
  const [bookings, setBookings] = React.useState<Booking[]>([]);
  const [loading, setLoading] = React.useState(autoFetch);
  const [error, setError] = React.useState<string | undefined>();
  const [filters, setFilters] = React.useState<BookingFilters>(initialFilters);

  const fetchData = React.useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      const data = await fetchBookings(userId, filters);
      setBookings(data);
    } catch (err) {
      console.error("Failed to fetch bookings:", err);
      setError("Failed to load bookings");
      setBookings([]);
    } finally {
      setLoading(false);
    }
  }, [userId, filters, fetchBookings]);

  // Auto-fetch on mount and when filters change
  React.useEffect(() => {
    if (autoFetch) {
      fetchData();
    }
  }, [fetchData, autoFetch]);

  const setStatusFilter = React.useCallback((status: BookingStatus[] | undefined) => {
    setFilters((prev) => ({ ...prev, status }));
  }, []);

  const setDateRange = React.useCallback(
    (startDate: Date | undefined, endDate: Date | undefined) => {
      setFilters((prev) => ({ ...prev, startDate, endDate }));
    },
    []
  );

  const clearFilters = React.useCallback(() => {
    setFilters({});
  }, []);

  return {
    bookings,
    loading,
    error,
    filters,
    setFilters,
    refetch: fetchData,
    setStatusFilter,
    setDateRange,
    clearFilters,
  };
}

// ============================================
// Upcoming Bookings Hook
// ============================================

interface UseUpcomingBookingsOptions {
  /** User ID */
  userId: string;
  /** Fetch upcoming bookings function */
  fetchUpcomingBookings: (userId: string, limit?: number) => Promise<Booking[]>;
  /** Number of bookings to fetch */
  limit?: number;
  /** Auto-fetch on mount */
  autoFetch?: boolean;
  /** Polling interval in ms (0 to disable) */
  pollInterval?: number;
}

interface UseUpcomingBookingsReturn {
  bookings: Booking[];
  loading: boolean;
  error: string | undefined;
  refetch: () => Promise<void>;
}

export function useUpcomingBookings({
  userId,
  fetchUpcomingBookings,
  limit = 5,
  autoFetch = true,
  pollInterval = 0,
}: UseUpcomingBookingsOptions): UseUpcomingBookingsReturn {
  const [bookings, setBookings] = React.useState<Booking[]>([]);
  const [loading, setLoading] = React.useState(autoFetch);
  const [error, setError] = React.useState<string | undefined>();

  const fetchData = React.useCallback(async () => {
    try {
      const data = await fetchUpcomingBookings(userId, limit);
      setBookings(data);
      setError(undefined);
    } catch (err) {
      console.error("Failed to fetch upcoming bookings:", err);
      setError("Failed to load upcoming bookings");
    } finally {
      setLoading(false);
    }
  }, [userId, limit, fetchUpcomingBookings]);

  // Initial fetch
  React.useEffect(() => {
    if (autoFetch) {
      fetchData();
    }
  }, [fetchData, autoFetch]);

  // Polling
  React.useEffect(() => {
    if (pollInterval <= 0) return;

    const interval = setInterval(fetchData, pollInterval);
    return () => clearInterval(interval);
  }, [fetchData, pollInterval]);

  return {
    bookings,
    loading,
    error,
    refetch: fetchData,
  };
}

// ============================================
// Single Booking Hook
// ============================================

interface UseBookingOptions {
  /** Booking ID */
  bookingId: string;
  /** Fetch booking function */
  fetchBooking: (bookingId: string) => Promise<Booking | null>;
  /** Auto-fetch on mount */
  autoFetch?: boolean;
}

interface UseBookingReturn {
  booking: Booking | null;
  loading: boolean;
  error: string | undefined;
  refetch: () => Promise<void>;
}

export function useBooking({
  bookingId,
  fetchBooking,
  autoFetch = true,
}: UseBookingOptions): UseBookingReturn {
  const [booking, setBooking] = React.useState<Booking | null>(null);
  const [loading, setLoading] = React.useState(autoFetch);
  const [error, setError] = React.useState<string | undefined>();

  const fetchData = React.useCallback(async () => {
    setLoading(true);
    setError(undefined);
    try {
      const data = await fetchBooking(bookingId);
      setBooking(data);
      if (!data) {
        setError("Booking not found");
      }
    } catch (err) {
      console.error("Failed to fetch booking:", err);
      setError("Failed to load booking");
      setBooking(null);
    } finally {
      setLoading(false);
    }
  }, [bookingId, fetchBooking]);

  React.useEffect(() => {
    if (autoFetch) {
      fetchData();
    }
  }, [fetchData, autoFetch]);

  return {
    booking,
    loading,
    error,
    refetch: fetchData,
  };
}

// ============================================
// Booking Actions Hook
// ============================================

interface UseBookingActionsOptions {
  /** Cancel booking function */
  cancelBooking?: (bookingId: string, reason?: string) => Promise<void>;
  /** Reschedule booking function */
  rescheduleBooking?: (
    bookingId: string,
    newStartTime: Date,
    newEndTime: Date
  ) => Promise<Booking>;
  /** Callback after successful action */
  onSuccess?: () => void;
  /** Callback after failed action */
  onError?: (error: string) => void;
}

interface UseBookingActionsReturn {
  // Actions
  cancel: (bookingId: string, reason?: string) => Promise<boolean>;
  reschedule: (
    bookingId: string,
    newStartTime: Date,
    newEndTime: Date
  ) => Promise<Booking | null>;
  // State
  canceling: boolean;
  rescheduling: boolean;
  error: string | undefined;
  clearError: () => void;
}

export function useBookingActions({
  cancelBooking,
  rescheduleBooking,
  onSuccess,
  onError,
}: UseBookingActionsOptions = {}): UseBookingActionsReturn {
  const [canceling, setCanceling] = React.useState(false);
  const [rescheduling, setRescheduling] = React.useState(false);
  const [error, setError] = React.useState<string | undefined>();

  const cancel = React.useCallback(
    async (bookingId: string, reason?: string): Promise<boolean> => {
      if (!cancelBooking) {
        setError("Cancel action not configured");
        return false;
      }

      setCanceling(true);
      setError(undefined);
      try {
        await cancelBooking(bookingId, reason);
        onSuccess?.();
        return true;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to cancel booking";
        setError(message);
        onError?.(message);
        return false;
      } finally {
        setCanceling(false);
      }
    },
    [cancelBooking, onSuccess, onError]
  );

  const reschedule = React.useCallback(
    async (
      bookingId: string,
      newStartTime: Date,
      newEndTime: Date
    ): Promise<Booking | null> => {
      if (!rescheduleBooking) {
        setError("Reschedule action not configured");
        return null;
      }

      setRescheduling(true);
      setError(undefined);
      try {
        const result = await rescheduleBooking(bookingId, newStartTime, newEndTime);
        onSuccess?.();
        return result;
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to reschedule booking";
        setError(message);
        onError?.(message);
        return null;
      } finally {
        setRescheduling(false);
      }
    },
    [rescheduleBooking, onSuccess, onError]
  );

  const clearError = React.useCallback(() => {
    setError(undefined);
  }, []);

  return {
    cancel,
    reschedule,
    canceling,
    rescheduling,
    error,
    clearError,
  };
}

export default useBookings;
