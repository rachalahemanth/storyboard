/**
 * Calendar Integration Types
 *
 * These types define the interface for calendar providers (Google, Outlook, etc.)
 * The actual implementations are stubbed and should be implemented when
 * integrating with specific calendar services.
 */

export type CalendarProvider = 'google' | 'outlook' | 'apple';

export interface CalendarEvent {
    id: string;
    title: string;
    description?: string;
    start: Date;
    end: Date;
    timezone?: string;
    location?: string;
    attendees?: CalendarAttendee[];
    meetingLink?: string;
    isAllDay?: boolean;
}

export interface CalendarAttendee {
    email: string;
    name?: string;
    responseStatus?: 'accepted' | 'declined' | 'tentative' | 'needsAction';
    isOrganizer?: boolean;
}

export interface BusyTime {
    start: Date;
    end: Date;
}

export interface CreateCalendarEventInput {
    title: string;
    description?: string;
    start: Date;
    end: Date;
    timezone: string;
    attendees: CalendarAttendee[];
    location?: string;
    createMeetingLink?: boolean;
    meetingProvider?: 'google_meet' | 'zoom' | 'teams';
}

export interface CalendarCredentials {
    provider: CalendarProvider;
    accessToken: string;
    refreshToken?: string;
    expiresAt?: Date;
    calendarId?: string;
}

export interface ICalendarProvider {
    /**
     * Get busy times from the user's calendar within a date range
     */
    getBusyTimes(
        credentials: CalendarCredentials,
        start: Date,
        end: Date
    ): Promise<BusyTime[]>;

    /**
     * Create a calendar event
     */
    createEvent(
        credentials: CalendarCredentials,
        event: CreateCalendarEventInput
    ): Promise<CalendarEvent>;

    /**
     * Update a calendar event
     */
    updateEvent(
        credentials: CalendarCredentials,
        eventId: string,
        event: Partial<CreateCalendarEventInput>
    ): Promise<CalendarEvent>;

    /**
     * Delete a calendar event
     */
    deleteEvent(
        credentials: CalendarCredentials,
        eventId: string
    ): Promise<void>;

    /**
     * Get a single calendar event
     */
    getEvent(
        credentials: CalendarCredentials,
        eventId: string
    ): Promise<CalendarEvent | null>;
}
