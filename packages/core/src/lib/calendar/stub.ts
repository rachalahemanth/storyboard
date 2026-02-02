/**
 * Stub Calendar Provider
 *
 * This is a placeholder implementation that should be replaced with actual
 * calendar provider implementations (Google Calendar, Outlook, etc.)
 *
 * To implement a real provider:
 * 1. Create a new file (e.g., google.ts, outlook.ts)
 * 2. Implement the ICalendarProvider interface
 * 3. Add OAuth flow for user authentication
 * 4. Store credentials securely (encrypted in database)
 */

import type {
    ICalendarProvider,
    CalendarCredentials,
    BusyTime,
    CalendarEvent,
    CreateCalendarEventInput,
} from './types';

export class StubCalendarProvider implements ICalendarProvider {
    async getBusyTimes(
        _credentials: CalendarCredentials,
        _start: Date,
        _end: Date
    ): Promise<BusyTime[]> {
        // TODO: Implement actual calendar API call
        // For Google Calendar:
        //   - Use googleapis library
        //   - Call calendar.freebusy.query
        // For Outlook:
        //   - Use Microsoft Graph API
        //   - Call /me/calendar/getSchedule
        console.warn('[Calendar Stub] getBusyTimes called - returning empty array');
        return [];
    }

    async createEvent(
        _credentials: CalendarCredentials,
        event: CreateCalendarEventInput
    ): Promise<CalendarEvent> {
        // TODO: Implement actual calendar event creation
        // For Google Calendar:
        //   - Use calendar.events.insert
        //   - Handle conferenceData for Google Meet
        // For Outlook:
        //   - Use /me/calendar/events POST
        //   - Handle onlineMeeting for Teams
        console.warn('[Calendar Stub] createEvent called - returning mock event');

        return {
            id: `stub-${Date.now()}`,
            title: event.title,
            description: event.description,
            start: event.start,
            end: event.end,
            timezone: event.timezone,
            attendees: event.attendees,
            location: event.location,
        };
    }

    async updateEvent(
        _credentials: CalendarCredentials,
        eventId: string,
        event: Partial<CreateCalendarEventInput>
    ): Promise<CalendarEvent> {
        // TODO: Implement actual calendar event update
        console.warn('[Calendar Stub] updateEvent called - returning mock event');

        return {
            id: eventId,
            title: event.title || 'Updated Event',
            start: event.start || new Date(),
            end: event.end || new Date(),
            timezone: event.timezone,
            attendees: event.attendees,
        };
    }

    async deleteEvent(
        _credentials: CalendarCredentials,
        eventId: string
    ): Promise<void> {
        // TODO: Implement actual calendar event deletion
        console.warn(`[Calendar Stub] deleteEvent called for event ${eventId}`);
    }

    async getEvent(
        _credentials: CalendarCredentials,
        eventId: string
    ): Promise<CalendarEvent | null> {
        // TODO: Implement actual calendar event retrieval
        console.warn(`[Calendar Stub] getEvent called for event ${eventId}`);
        return null;
    }
}

// Export a singleton instance for the stub
export const stubCalendarProvider = new StubCalendarProvider();
