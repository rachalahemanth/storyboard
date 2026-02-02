"use client";

import * as React from "react";
import { ArrowLeftIcon, ClockIcon, UserIcon } from "lucide-react";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { BookingCalendar } from "./booking-calendar";
import { TimeSlotPicker } from "./time-slot-picker";
import { TimezoneSelector, TimezoneDisplay } from "./timezone-selector";
import { BookingForm } from "./booking-form";
import { BookingConfirmation } from "./booking-confirmation";
import {
  formatDuration,
  getDetectedTimezone,
  getMonthStart,
  toDateString,
} from "../../lib/scheduling-utils";
import type {
  PublicEventType,
  PublicHostInfo,
  TimeSlot,
  BookingFormData,
  BookingConfirmation as BookingConfirmationData,
} from "@repo/core/scheduling/types";

type BookingStep = "date" | "time" | "details" | "confirmation";

interface BookingPageProps {
  /** Event type data */
  eventType: PublicEventType;
  /** Host information */
  host: PublicHostInfo;
  /** Fetch available dates for a month */
  fetchAvailableDates: (year: number, month: number, timezone: string) => Promise<string[]>;
  /** Fetch available time slots for a date */
  fetchAvailableSlots: (date: string, timezone: string) => Promise<TimeSlot[]>;
  /** Create a booking */
  createBooking: (data: {
    startTime: Date;
    endTime: Date;
    formData: BookingFormData;
  }) => Promise<BookingConfirmationData>;
  /** Initial step (for testing/debugging) */
  initialStep?: BookingStep;
  /** Custom class name */
  className?: string;
  /** Callback when booking is complete */
  onBookingComplete?: (booking: BookingConfirmationData) => void;
  /** Header content to render above the booking flow */
  headerContent?: React.ReactNode;
}

export function BookingPage({
  eventType,
  host,
  fetchAvailableDates,
  fetchAvailableSlots,
  createBooking,
  initialStep = "date",
  className,
  onBookingComplete,
  headerContent,
}: BookingPageProps) {
  // State
  const [step, setStep] = React.useState<BookingStep>(initialStep);
  const [timezone, setTimezone] = React.useState(getDetectedTimezone);
  const [month, setMonth] = React.useState(getMonthStart(new Date()));
  const [availableDates, setAvailableDates] = React.useState<string[]>([]);
  const [selectedDate, setSelectedDate] = React.useState<Date | undefined>();
  const [availableSlots, setAvailableSlots] = React.useState<TimeSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = React.useState<TimeSlot | undefined>();
  const [booking, setBooking] = React.useState<BookingConfirmationData | undefined>();
  const [error, setError] = React.useState<string | undefined>();

  // Loading states
  const [loadingDates, setLoadingDates] = React.useState(false);
  const [loadingSlots, setLoadingSlots] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);

  // Fetch available dates when month or timezone changes
  React.useEffect(() => {
    const loadDates = async () => {
      setLoadingDates(true);
      setError(undefined);
      try {
        const dates = await fetchAvailableDates(
          month.getFullYear(),
          month.getMonth() + 1,
          timezone
        );
        setAvailableDates(dates);
      } catch (err) {
        console.error("Failed to fetch available dates:", err);
        setError("Failed to load availability. Please try again.");
      } finally {
        setLoadingDates(false);
      }
    };
    loadDates();
  }, [month, timezone, fetchAvailableDates]);

  // Fetch available slots when date changes
  React.useEffect(() => {
    if (!selectedDate) {
      setAvailableSlots([]);
      return;
    }

    const loadSlots = async () => {
      setLoadingSlots(true);
      setError(undefined);
      try {
        const slots = await fetchAvailableSlots(toDateString(selectedDate), timezone);
        setAvailableSlots(slots);
        // Auto-advance to time step on mobile when date is selected
        if (slots.length > 0) {
          setStep("time");
        }
      } catch (err) {
        console.error("Failed to fetch available slots:", err);
        setError("Failed to load time slots. Please try again.");
      } finally {
        setLoadingSlots(false);
      }
    };
    loadSlots();
  }, [selectedDate, timezone, fetchAvailableSlots]);

  // Handle date selection
  const handleDateSelect = (date: Date) => {
    setSelectedDate(date);
    setSelectedSlot(undefined);
  };

  // Handle slot selection
  const handleSlotSelect = (slot: TimeSlot) => {
    setSelectedSlot(slot);
    setStep("details");
  };

  // Handle form submission
  const handleFormSubmit = async (formData: BookingFormData) => {
    if (!selectedSlot) return;

    setSubmitting(true);
    setError(undefined);
    try {
      const result = await createBooking({
        startTime: new Date(selectedSlot.start),
        endTime: new Date(selectedSlot.end),
        formData: { ...formData, guestTimezone: timezone },
      });
      setBooking(result);
      setStep("confirmation");
      onBookingComplete?.(result);
    } catch (err) {
      console.error("Failed to create booking:", err);
      setError(err instanceof Error ? err.message : "Failed to create booking. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  // Handle going back
  const handleBack = () => {
    if (step === "details") {
      setStep("time");
    } else if (step === "time") {
      setStep("date");
    }
  };

  // Handle schedule another
  const handleScheduleAnother = () => {
    setSelectedDate(undefined);
    setSelectedSlot(undefined);
    setBooking(undefined);
    setStep("date");
  };

  // Render confirmation step
  if (step === "confirmation" && booking) {
    return (
      <div className={cn("max-w-lg mx-auto p-6", className)}>
        <BookingConfirmation
          booking={booking}
          eventTypeName={eventType.name}
          durationInMinutes={eventType.durationInMinutes}
          hostName={host.name}
          onScheduleAnother={handleScheduleAnother}
        />
      </div>
    );
  }

  return (
    <div className={cn("min-h-screen bg-background", className)}>
      <div className="max-w-4xl mx-auto p-4 md:p-6 lg:p-8">
        {headerContent}

        {/* Event type info header */}
        <div className="mb-6 md:mb-8">
          <div className="flex items-start gap-4">
            <Avatar className="size-12 shrink-0">
              <AvatarImage src={host.image || undefined} alt={host.name} />
              <AvatarFallback>
                <UserIcon className="size-6" />
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-muted-foreground">{host.name}</p>
              <h1 className="text-xl md:text-2xl font-semibold truncate">
                {eventType.name}
              </h1>
              {eventType.description && (
                <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                  {eventType.description}
                </p>
              )}
              <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
                <div className="flex items-center gap-1.5">
                  <ClockIcon className="size-4" />
                  {formatDuration(eventType.durationInMinutes)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Error message */}
        {error && (
          <div className="mb-4 p-3 rounded-md bg-destructive/10 text-destructive text-sm">
            {error}
          </div>
        )}

        {/* Main content */}
        <div className="grid md:grid-cols-2 gap-6 lg:gap-8">
          {/* Left column: Calendar + Timezone */}
          <div className="space-y-4">
            {/* Back button (mobile) */}
            {step === "time" && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleBack}
                className="md:hidden -ml-2 mb-2"
              >
                <ArrowLeftIcon className="size-4 mr-1" />
                Back
              </Button>
            )}

            {/* Calendar */}
            <div className={cn("relative", step === "time" && "hidden md:block")}>
              <BookingCalendar
                availableDates={availableDates}
                selectedDate={selectedDate}
                onDateSelect={handleDateSelect}
                month={month}
                onMonthChange={setMonth}
                loading={loadingDates}
              />
            </div>

            {/* Timezone selector */}
            <div className={cn(step === "time" && "hidden md:block")}>
              <TimezoneSelector
                value={timezone}
                onChange={setTimezone}
                className="w-full"
              />
            </div>
          </div>

          {/* Right column: Time slots or Form */}
          <div>
            {(step === "date" || step === "time") && (
              <>
                {/* Time slot picker */}
                <TimeSlotPicker
                  slots={availableSlots}
                  selectedSlot={selectedSlot}
                  onSlotSelect={handleSlotSelect}
                  timezone={timezone}
                  loading={loadingSlots}
                  selectedDate={selectedDate}
                />

                {/* Timezone display (mobile) */}
                <div className="mt-4 md:hidden">
                  <TimezoneDisplay
                    timezone={timezone}
                    onChangeClick={() => setStep("date")}
                  />
                </div>
              </>
            )}

            {step === "details" && selectedSlot && (
              <div>
                {/* Back button (desktop) */}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleBack}
                  className="hidden md:flex -ml-2 mb-4"
                >
                  <ArrowLeftIcon className="size-4 mr-1" />
                  Back
                </Button>

                <BookingForm
                  eventTypeName={eventType.name}
                  selectedSlot={selectedSlot}
                  timezone={timezone}
                  customFields={eventType.customFields}
                  onSubmit={handleFormSubmit}
                  onBack={handleBack}
                  loading={submitting}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default BookingPage;
