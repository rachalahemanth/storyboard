import { pgSchema, text, timestamp, serial, index, foreignKey } from "drizzle-orm/pg-core";
import { apps } from './platform';

export const activitySchema = pgSchema("activity");

/**
 * Activity notes table for manual user entries (comments, notes, status updates with context)
 *
 * This complements the automatic audit.record_version table:
 * - audit.record_version: Automatic database change tracking (trigger-based)
 * - activity.notes: Manual user entries (comments, notes, context)
 *
 * Both can be queried together for a unified activity timeline.
 */
export const notes = activitySchema.table("notes", {
  id: serial("id").primaryKey(),

  // App scope
  appId: text("app_id").notNull(),

  // Entity reference (polymorphic)
  entitySchema: text("entity_schema").notNull(),  // e.g., 'ta', 'platform'
  entityTable: text("entity_table").notNull(),    // e.g., 'candidates', 'job_requisitions'
  entityId: text("entity_id").notNull(),          // The record's primary key (as string for flexibility)

  // Note content
  content: text("content").notNull(),
  noteType: text("note_type").default("comment"), // 'comment', 'status_update', 'system', etc.

  // User context
  userId: text("user_id"),
  userName: text("user_name"),
  organizationId: text("organization_id"),

  // Timestamps
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at"),
}, (table) => [
  index("notes_app_idx").on(table.appId),
  index("notes_entity_idx").on(table.entitySchema, table.entityTable, table.entityId),
  index("notes_org_idx").on(table.organizationId),
  index("notes_created_at_idx").on(table.createdAt),
  foreignKey({
    columns: [table.appId],
    foreignColumns: [apps.id],
    name: "notes_app_id_fk"
  }).onDelete("cascade"),
]);

export type ActivityNote = typeof notes.$inferSelect;
export type NewActivityNote = typeof notes.$inferInsert;
