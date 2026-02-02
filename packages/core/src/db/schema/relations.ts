import { relations } from "drizzle-orm";
import { organization, member, user, session, invitation } from './auth';
import { dataSources, documents } from './data';
import { apps, subscriptions, notifications, notificationPreferences } from './platform';
import { agents } from './agents';
import { memories, memoryExtractionConfig } from './memory';
import { notes } from './activity';
import { eventTypes, eventTypeHosts, schedules, scheduleAvailabilities, dateOverrides, bookings, bookingHosts } from './scheduling';
import { userIntegrations, organizationIntegrationSettings } from './integrations';

// ============================================
// Auth Relations
// ============================================

export const memberRelations = relations(member, ({ one }) => ({
  organization: one(organization, {
    fields: [member.organizationId],
    references: [organization.id],
  }),
  user: one(user, {
    fields: [member.userId],
    references: [user.id],
  }),
}));

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}));

export const invitationRelations = relations(invitation, ({ one }) => ({
  organization: one(organization, {
    fields: [invitation.organizationId],
    references: [organization.id],
  }),
  inviter: one(user, {
    fields: [invitation.inviterId],
    references: [user.id],
  }),
}));

// ============================================
// Platform Relations
// ============================================

export const appsRelations = relations(apps, ({ many }) => ({
  subscriptions: many(subscriptions),
  agents: many(agents),
  dataSources: many(dataSources),
  documents: many(documents),
  memories: many(memories),
  memoryExtractionConfigs: many(memoryExtractionConfig),
  notes: many(notes),
  notifications: many(notifications),
  notificationPreferences: many(notificationPreferences),
}));

export const subscriptionsRelations = relations(subscriptions, ({ one }) => ({
  organization: one(organization, {
    fields: [subscriptions.organizationId],
    references: [organization.id],
  }),
  app: one(apps, {
    fields: [subscriptions.appId],
    references: [apps.id],
  }),
}));

// ============================================
// Data Relations
// ============================================

export const dataSourcesRelations = relations(dataSources, ({ one, many }) => ({
  organization: one(organization, {
    fields: [dataSources.organizationId],
    references: [organization.id],
  }),
  app: one(apps, {
    fields: [dataSources.appId],
    references: [apps.id],
  }),
  createdByUser: one(user, {
    fields: [dataSources.createdBy],
    references: [user.id],
  }),
  documents: many(documents),
}));

export const documentsRelations = relations(documents, ({ one, many }) => ({
  dataSource: one(dataSources, {
    fields: [documents.dataSourceId],
    references: [dataSources.id],
  }),
  organization: one(organization, {
    fields: [documents.organizationId],
    references: [organization.id],
  }),
  app: one(apps, {
    fields: [documents.appId],
    references: [apps.id],
  }),
  createdByUser: one(user, {
    fields: [documents.createdBy],
    references: [user.id],
  }),
  parentDocument: one(documents, {
    fields: [documents.parentDocumentId],
    references: [documents.id],
    relationName: "documentChunks",
  }),
  chunks: many(documents, {
    relationName: "documentChunks",
  }),
}));

// ============================================
// Agents Relations
// ============================================

export const agentsRelations = relations(agents, ({ one }) => ({
  organization: one(organization, {
    fields: [agents.organizationId],
    references: [organization.id],
  }),
  app: one(apps, {
    fields: [agents.appId],
    references: [apps.id],
  }),
  baseAgent: one(agents, {
    fields: [agents.baseAgentId],
    references: [agents.id],
    relationName: "agentOverrides",
  }),
}));

// ============================================
// Memory Relations
// ============================================

export const memoriesRelations = relations(memories, ({ one }) => ({
  app: one(apps, {
    fields: [memories.appId],
    references: [apps.id],
  }),
}));

export const memoryExtractionConfigRelations = relations(memoryExtractionConfig, ({ one }) => ({
  app: one(apps, {
    fields: [memoryExtractionConfig.appId],
    references: [apps.id],
  }),
}));

// ============================================
// Activity Relations
// ============================================

export const notesRelations = relations(notes, ({ one }) => ({
  app: one(apps, {
    fields: [notes.appId],
    references: [apps.id],
  }),
}));

// ============================================
// Notification Relations
// ============================================

export const notificationsRelations = relations(notifications, ({ one }) => ({
  organization: one(organization, {
    fields: [notifications.organizationId],
    references: [organization.id],
  }),
  app: one(apps, {
    fields: [notifications.appId],
    references: [apps.id],
  }),
  user: one(user, {
    fields: [notifications.userId],
    references: [user.id],
  }),
}));

export const notificationPreferencesRelations = relations(notificationPreferences, ({ one }) => ({
  user: one(user, {
    fields: [notificationPreferences.userId],
    references: [user.id],
  }),
  app: one(apps, {
    fields: [notificationPreferences.appId],
    references: [apps.id],
  }),
}));

// ============================================
// Scheduling Relations
// ============================================

export const eventTypesRelations = relations(eventTypes, ({ one, many }) => ({
  organization: one(organization, {
    fields: [eventTypes.organizationId],
    references: [organization.id],
  }),
  user: one(user, {
    fields: [eventTypes.userId],
    references: [user.id],
  }),
  bookings: many(bookings),
  hosts: many(eventTypeHosts),
}));

export const eventTypeHostsRelations = relations(eventTypeHosts, ({ one }) => ({
  eventType: one(eventTypes, {
    fields: [eventTypeHosts.eventTypeId],
    references: [eventTypes.id],
  }),
  user: one(user, {
    fields: [eventTypeHosts.userId],
    references: [user.id],
  }),
}));

export const schedulesRelations = relations(schedules, ({ one, many }) => ({
  organization: one(organization, {
    fields: [schedules.organizationId],
    references: [organization.id],
  }),
  user: one(user, {
    fields: [schedules.userId],
    references: [user.id],
  }),
  availabilities: many(scheduleAvailabilities),
  dateOverrides: many(dateOverrides),
}));

export const scheduleAvailabilitiesRelations = relations(scheduleAvailabilities, ({ one }) => ({
  schedule: one(schedules, {
    fields: [scheduleAvailabilities.scheduleId],
    references: [schedules.id],
  }),
}));

export const dateOverridesRelations = relations(dateOverrides, ({ one }) => ({
  schedule: one(schedules, {
    fields: [dateOverrides.scheduleId],
    references: [schedules.id],
  }),
}));

export const bookingsRelations = relations(bookings, ({ one, many }) => ({
  organization: one(organization, {
    fields: [bookings.organizationId],
    references: [organization.id],
  }),
  eventType: one(eventTypes, {
    fields: [bookings.eventTypeId],
    references: [eventTypes.id],
  }),
  hostUser: one(user, {
    fields: [bookings.hostUserId],
    references: [user.id],
  }),
  rescheduledFrom: one(bookings, {
    fields: [bookings.rescheduledFromBookingId],
    references: [bookings.id],
    relationName: "rescheduledBookings",
  }),
  hosts: many(bookingHosts),
}));

export const bookingHostsRelations = relations(bookingHosts, ({ one }) => ({
  booking: one(bookings, {
    fields: [bookingHosts.bookingId],
    references: [bookings.id],
  }),
  user: one(user, {
    fields: [bookingHosts.userId],
    references: [user.id],
  }),
}));

// ============================================
// Integration Relations
// ============================================

export const userIntegrationsRelations = relations(userIntegrations, ({ one }) => ({
  organization: one(organization, {
    fields: [userIntegrations.organizationId],
    references: [organization.id],
  }),
  user: one(user, {
    fields: [userIntegrations.userId],
    references: [user.id],
  }),
}));

export const organizationIntegrationSettingsRelations = relations(organizationIntegrationSettings, ({ one }) => ({
  organization: one(organization, {
    fields: [organizationIntegrationSettings.organizationId],
    references: [organization.id],
  }),
}));
