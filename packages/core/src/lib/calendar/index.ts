/**
 * Calendar Integration Module
 *
 * This module provides calendar integration functionality for the scheduling system.
 * Currently uses a stub implementation - replace with actual providers as needed.
 */

export * from './types';
export * from './stub';

import type {
    CalendarProvider,
    ICalendarProvider,
    CalendarCredentials,
    BusyTime,
    CreateCalendarEventInput,
    CalendarEvent,
} from './types';
import { stubCalendarProvider, StubCalendarProvider } from './stub';

// Provider registry - add real implementations here
const providers: Record<CalendarProvider, ICalendarProvider> = {
    google: stubCalendarProvider,
    outlook: stubCalendarProvider,
    apple: stubCalendarProvider,
};

/**
 * Get the calendar provider implementation for a given provider type
 */
export function getCalendarProvider(provider: CalendarProvider): ICalendarProvider {
    return providers[provider] || stubCalendarProvider;
}

/**
 * Register a calendar provider implementation
 * Use this to add real provider implementations
 *
 * @example
 * ```ts
 * import { GoogleCalendarProvider } from './google';
 * registerCalendarProvider('google', new GoogleCalendarProvider());
 * ```
 */
export function registerCalendarProvider(
    provider: CalendarProvider,
    implementation: ICalendarProvider
): void {
    providers[provider] = implementation;
}

/**
 * Check if a provider has a real implementation (not stub)
 */
export function hasRealProvider(provider: CalendarProvider): boolean {
    return !(providers[provider] instanceof StubCalendarProvider);
}

/**
 * Get busy times from a user's calendar
 */
export async function getCalendarBusyTimes(
    credentials: CalendarCredentials,
    start: Date,
    end: Date
): Promise<BusyTime[]> {
    const provider = getCalendarProvider(credentials.provider);
    return provider.getBusyTimes(credentials, start, end);
}

/**
 * Create a calendar event for a booking
 */
export async function createCalendarEvent(
    credentials: CalendarCredentials,
    event: CreateCalendarEventInput
): Promise<CalendarEvent> {
    const provider = getCalendarProvider(credentials.provider);
    return provider.createEvent(credentials, event);
}

/**
 * Update a calendar event
 */
export async function updateCalendarEvent(
    credentials: CalendarCredentials,
    eventId: string,
    updates: Partial<CreateCalendarEventInput>
): Promise<CalendarEvent> {
    const provider = getCalendarProvider(credentials.provider);
    return provider.updateEvent(credentials, eventId, updates);
}

/**
 * Delete a calendar event
 */
export async function deleteCalendarEvent(
    credentials: CalendarCredentials,
    eventId: string
): Promise<void> {
    const provider = getCalendarProvider(credentials.provider);
    return provider.deleteEvent(credentials, eventId);
}
