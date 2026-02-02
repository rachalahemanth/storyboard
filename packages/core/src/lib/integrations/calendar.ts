/**
 * Calendar Integration via Nango
 *
 * Provides calendar functionality using Nango-managed OAuth connections.
 * Supports Google Calendar and Outlook Calendar.
 */

import { proxyRequest, getUserIntegration } from './service';
import type { BusyTime, CalendarEvent, CreateCalendarEventInput, CalendarAttendee } from '../calendar/types';
import type { IntegrationProvider } from '../../db/schema/integrations';

// ============================================
// Types
// ============================================

interface GoogleCalendarEvent {
    id: string;
    summary: string;
    description?: string;
    start: { dateTime?: string; date?: string; timeZone?: string };
    end: { dateTime?: string; date?: string; timeZone?: string };
    attendees?: Array<{ email: string; displayName?: string; responseStatus?: string }>;
    hangoutLink?: string;
    conferenceData?: { entryPoints?: Array<{ uri: string; entryPointType: string }> };
}

interface GoogleFreeBusyResponse {
    calendars: {
        [key: string]: {
            busy: Array<{ start: string; end: string }>;
        };
    };
}

interface OutlookCalendarEvent {
    id: string;
    subject: string;
    body?: { content: string; contentType: string };
    start: { dateTime: string; timeZone: string };
    end: { dateTime: string; timeZone: string };
    attendees?: Array<{ emailAddress: { address: string; name?: string }; status?: { response: string } }>;
    onlineMeeting?: { joinUrl: string };
    webLink?: string;
}

interface OutlookScheduleResponse {
    value: Array<{
        scheduleId: string;
        scheduleItems: Array<{ start: { dateTime: string }; end: { dateTime: string } }>;
    }>;
}

// ============================================
// Google Calendar
// ============================================

/**
 * Get busy times from Google Calendar
 */
export async function getGoogleCalendarBusyTimes(
    userId: string,
    organizationId: string,
    start: Date,
    end: Date
): Promise<BusyTime[]> {
    const response = await proxyRequest<GoogleFreeBusyResponse>(
        userId,
        organizationId,
        'google-calendar',
        {
            method: 'POST',
            endpoint: '/calendar/v3/freeBusy',
            data: {
                timeMin: start.toISOString(),
                timeMax: end.toISOString(),
                items: [{ id: 'primary' }],
            },
        }
    );

    const primaryCalendar = response.calendars?.primary;
    if (!primaryCalendar?.busy) {
        return [];
    }

    return primaryCalendar.busy.map(slot => ({
        start: new Date(slot.start),
        end: new Date(slot.end),
    }));
}

/**
 * Create a Google Calendar event
 */
export async function createGoogleCalendarEvent(
    userId: string,
    organizationId: string,
    event: CreateCalendarEventInput
): Promise<CalendarEvent> {
    const requestBody: Record<string, unknown> = {
        summary: event.title,
        description: event.description,
        start: {
            dateTime: event.start.toISOString(),
            timeZone: event.timezone,
        },
        end: {
            dateTime: event.end.toISOString(),
            timeZone: event.timezone,
        },
        attendees: event.attendees.map(a => ({
            email: a.email,
            displayName: a.name,
        })),
    };

    // Add Google Meet if requested
    if (event.createMeetingLink && event.meetingProvider === 'google_meet') {
        requestBody.conferenceData = {
            createRequest: {
                requestId: crypto.randomUUID(),
                conferenceSolutionKey: { type: 'hangoutsMeet' },
            },
        };
    }

    const response = await proxyRequest<GoogleCalendarEvent>(
        userId,
        organizationId,
        'google-calendar',
        {
            method: 'POST',
            endpoint: '/calendar/v3/calendars/primary/events?conferenceDataVersion=1',
            data: requestBody,
        }
    );

    return mapGoogleEventToCalendarEvent(response);
}

/**
 * Update a Google Calendar event
 */
export async function updateGoogleCalendarEvent(
    userId: string,
    organizationId: string,
    eventId: string,
    updates: Partial<CreateCalendarEventInput>
): Promise<CalendarEvent> {
    const requestBody: Record<string, unknown> = {};

    if (updates.title) requestBody.summary = updates.title;
    if (updates.description) requestBody.description = updates.description;
    if (updates.start) {
        requestBody.start = {
            dateTime: updates.start.toISOString(),
            timeZone: updates.timezone,
        };
    }
    if (updates.end) {
        requestBody.end = {
            dateTime: updates.end.toISOString(),
            timeZone: updates.timezone,
        };
    }
    if (updates.attendees) {
        requestBody.attendees = updates.attendees.map(a => ({
            email: a.email,
            displayName: a.name,
        }));
    }

    const response = await proxyRequest<GoogleCalendarEvent>(
        userId,
        organizationId,
        'google-calendar',
        {
            method: 'PATCH',
            endpoint: `/calendar/v3/calendars/primary/events/${eventId}`,
            data: requestBody,
        }
    );

    return mapGoogleEventToCalendarEvent(response);
}

/**
 * Delete a Google Calendar event
 */
export async function deleteGoogleCalendarEvent(
    userId: string,
    organizationId: string,
    eventId: string
): Promise<void> {
    await proxyRequest(
        userId,
        organizationId,
        'google-calendar',
        {
            method: 'DELETE',
            endpoint: `/calendar/v3/calendars/primary/events/${eventId}`,
        }
    );
}

function mapGoogleEventToCalendarEvent(event: GoogleCalendarEvent): CalendarEvent {
    const meetingLink = event.hangoutLink ||
        event.conferenceData?.entryPoints?.find(e => e.entryPointType === 'video')?.uri;

    return {
        id: event.id,
        title: event.summary,
        description: event.description,
        start: new Date(event.start.dateTime || event.start.date || ''),
        end: new Date(event.end.dateTime || event.end.date || ''),
        timezone: event.start.timeZone,
        attendees: event.attendees?.map(a => ({
            email: a.email,
            name: a.displayName,
            responseStatus: a.responseStatus as CalendarAttendee['responseStatus'],
        })),
        meetingLink,
    };
}

// ============================================
// Outlook Calendar
// ============================================

/**
 * Get busy times from Outlook Calendar
 */
export async function getOutlookCalendarBusyTimes(
    userId: string,
    organizationId: string,
    start: Date,
    end: Date
): Promise<BusyTime[]> {
    // Get user's email for schedule request
    const connection = await getUserIntegration(userId, organizationId, 'outlook-calendar');
    const userEmail = connection?.accountEmail;

    if (!userEmail) {
        throw new Error('Outlook connection missing account email');
    }

    const response = await proxyRequest<OutlookScheduleResponse>(
        userId,
        organizationId,
        'outlook-calendar',
        {
            method: 'POST',
            endpoint: '/me/calendar/getSchedule',
            data: {
                schedules: [userEmail],
                startTime: {
                    dateTime: start.toISOString(),
                    timeZone: 'UTC',
                },
                endTime: {
                    dateTime: end.toISOString(),
                    timeZone: 'UTC',
                },
            },
        }
    );

    const schedule = response.value?.[0];
    if (!schedule?.scheduleItems) {
        return [];
    }

    return schedule.scheduleItems.map(item => ({
        start: new Date(item.start.dateTime),
        end: new Date(item.end.dateTime),
    }));
}

/**
 * Create an Outlook Calendar event
 */
export async function createOutlookCalendarEvent(
    userId: string,
    organizationId: string,
    event: CreateCalendarEventInput
): Promise<CalendarEvent> {
    const requestBody: Record<string, unknown> = {
        subject: event.title,
        body: event.description ? {
            contentType: 'text',
            content: event.description,
        } : undefined,
        start: {
            dateTime: event.start.toISOString(),
            timeZone: event.timezone,
        },
        end: {
            dateTime: event.end.toISOString(),
            timeZone: event.timezone,
        },
        attendees: event.attendees.map(a => ({
            emailAddress: {
                address: a.email,
                name: a.name,
            },
            type: 'required',
        })),
    };

    // Add Teams meeting if requested
    if (event.createMeetingLink && event.meetingProvider === 'teams') {
        requestBody.isOnlineMeeting = true;
        requestBody.onlineMeetingProvider = 'teamsForBusiness';
    }

    const response = await proxyRequest<OutlookCalendarEvent>(
        userId,
        organizationId,
        'outlook-calendar',
        {
            method: 'POST',
            endpoint: '/me/events',
            data: requestBody,
        }
    );

    return mapOutlookEventToCalendarEvent(response);
}

/**
 * Update an Outlook Calendar event
 */
export async function updateOutlookCalendarEvent(
    userId: string,
    organizationId: string,
    eventId: string,
    updates: Partial<CreateCalendarEventInput>
): Promise<CalendarEvent> {
    const requestBody: Record<string, unknown> = {};

    if (updates.title) requestBody.subject = updates.title;
    if (updates.description) {
        requestBody.body = { contentType: 'text', content: updates.description };
    }
    if (updates.start) {
        requestBody.start = {
            dateTime: updates.start.toISOString(),
            timeZone: updates.timezone,
        };
    }
    if (updates.end) {
        requestBody.end = {
            dateTime: updates.end.toISOString(),
            timeZone: updates.timezone,
        };
    }
    if (updates.attendees) {
        requestBody.attendees = updates.attendees.map(a => ({
            emailAddress: { address: a.email, name: a.name },
            type: 'required',
        }));
    }

    const response = await proxyRequest<OutlookCalendarEvent>(
        userId,
        organizationId,
        'outlook-calendar',
        {
            method: 'PATCH',
            endpoint: `/me/events/${eventId}`,
            data: requestBody,
        }
    );

    return mapOutlookEventToCalendarEvent(response);
}

/**
 * Delete an Outlook Calendar event
 */
export async function deleteOutlookCalendarEvent(
    userId: string,
    organizationId: string,
    eventId: string
): Promise<void> {
    await proxyRequest(
        userId,
        organizationId,
        'outlook-calendar',
        {
            method: 'DELETE',
            endpoint: `/me/events/${eventId}`,
        }
    );
}

function mapOutlookEventToCalendarEvent(event: OutlookCalendarEvent): CalendarEvent {
    return {
        id: event.id,
        title: event.subject,
        description: event.body?.content,
        start: new Date(event.start.dateTime),
        end: new Date(event.end.dateTime),
        timezone: event.start.timeZone,
        attendees: event.attendees?.map(a => ({
            email: a.emailAddress.address,
            name: a.emailAddress.name,
            responseStatus: mapOutlookResponseStatus(a.status?.response),
        })),
        meetingLink: event.onlineMeeting?.joinUrl,
    };
}

function mapOutlookResponseStatus(status?: string): CalendarAttendee['responseStatus'] {
    switch (status) {
        case 'accepted': return 'accepted';
        case 'declined': return 'declined';
        case 'tentativelyAccepted': return 'tentative';
        default: return 'needsAction';
    }
}

// ============================================
// Unified Calendar Interface
// ============================================

/**
 * Get busy times from any connected calendar
 */
export async function getCalendarBusyTimes(
    userId: string,
    organizationId: string,
    start: Date,
    end: Date
): Promise<BusyTime[]> {
    const allBusyTimes: BusyTime[] = [];

    // Try Google Calendar
    const googleConnection = await getUserIntegration(userId, organizationId, 'google-calendar');
    if (googleConnection?.status === 'active') {
        try {
            const googleBusy = await getGoogleCalendarBusyTimes(userId, organizationId, start, end);
            allBusyTimes.push(...googleBusy);
        } catch (error) {
            console.error('Failed to get Google Calendar busy times:', error);
        }
    }

    // Try Outlook Calendar
    const outlookConnection = await getUserIntegration(userId, organizationId, 'outlook-calendar');
    if (outlookConnection?.status === 'active') {
        try {
            const outlookBusy = await getOutlookCalendarBusyTimes(userId, organizationId, start, end);
            allBusyTimes.push(...outlookBusy);
        } catch (error) {
            console.error('Failed to get Outlook Calendar busy times:', error);
        }
    }

    return allBusyTimes;
}

/**
 * Create a calendar event using the user's preferred/connected calendar
 */
export async function createCalendarEvent(
    userId: string,
    organizationId: string,
    event: CreateCalendarEventInput,
    preferredProvider?: 'google-calendar' | 'outlook-calendar'
): Promise<CalendarEvent | null> {
    // Try preferred provider first
    if (preferredProvider) {
        const connection = await getUserIntegration(userId, organizationId, preferredProvider);
        if (connection?.status === 'active') {
            if (preferredProvider === 'google-calendar') {
                return createGoogleCalendarEvent(userId, organizationId, event);
            } else {
                return createOutlookCalendarEvent(userId, organizationId, event);
            }
        }
    }

    // Fall back to any connected calendar
    const googleConnection = await getUserIntegration(userId, organizationId, 'google-calendar');
    if (googleConnection?.status === 'active') {
        return createGoogleCalendarEvent(userId, organizationId, event);
    }

    const outlookConnection = await getUserIntegration(userId, organizationId, 'outlook-calendar');
    if (outlookConnection?.status === 'active') {
        return createOutlookCalendarEvent(userId, organizationId, event);
    }

    // No calendar connected
    return null;
}
