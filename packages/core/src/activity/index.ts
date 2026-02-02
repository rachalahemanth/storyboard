/**
 * Activity Module
 *
 * Provides helpers for manual activity notes that complement the automatic audit system.
 *
 * Usage:
 * 1. Use audit triggers for automatic database change tracking
 * 2. Use this module for manual entries (comments, notes, status context)
 * 3. Query both together for a unified activity timeline
 */

import { sql, eq, and, desc } from "drizzle-orm";
import type { PgDatabase } from "drizzle-orm/pg-core";
import { notes, type ActivityNote, type NewActivityNote } from "../db/schema/activity";

// =============================================================================
// TYPES
// =============================================================================

export type { ActivityNote, NewActivityNote };

export interface ActivityContext {
  userId: string;
  userName?: string;
  organizationId?: string;
}

export interface CreateNoteInput {
  appId: string;
  entitySchema: string;
  entityTable: string;
  entityId: string | number;
  content: string;
  noteType?: string;
}

export interface UnifiedActivityEntry {
  id: string;
  type: "audit" | "note";
  op?: "INSERT" | "UPDATE" | "DELETE";
  noteType?: string;
  content?: string;
  changes?: Record<string, { old: unknown; new: unknown }> | null;
  record?: Record<string, unknown> | null;
  oldRecord?: Record<string, unknown> | null;
  userId: string | null;
  userName: string | null;
  ts: Date;
}

// =============================================================================
// NOTE OPERATIONS
// =============================================================================

/**
 * Create a new activity note
 */
export async function createNote(
  db: PgDatabase<any, any, any>,
  input: CreateNoteInput,
  context: ActivityContext
): Promise<ActivityNote> {
  const [note] = await db.insert(notes).values({
    appId: input.appId,
    entitySchema: input.entitySchema,
    entityTable: input.entityTable,
    entityId: String(input.entityId),
    content: input.content,
    noteType: input.noteType || "comment",
    userId: context.userId,
    userName: context.userName || null,
    organizationId: context.organizationId || null,
  }).returning();

  return note!;
}

/**
 * Update an existing note
 */
export async function updateNote(
  db: PgDatabase<any, any, any>,
  noteId: number,
  content: string,
  userId: string
): Promise<ActivityNote | null> {
  const [note] = await db
    .update(notes)
    .set({
      content,
      updatedAt: new Date(),
    })
    .where(and(eq(notes.id, noteId), eq(notes.userId, userId)))
    .returning();

  return note || null;
}

/**
 * Delete a note (only by owner)
 */
export async function deleteNote(
  db: PgDatabase<any, any, any>,
  noteId: number,
  userId: string
): Promise<boolean> {
  const result = await db
    .delete(notes)
    .where(and(eq(notes.id, noteId), eq(notes.userId, userId)))
    .returning({ id: notes.id });

  return result.length > 0;
}

/**
 * Get notes for an entity
 */
export async function getEntityNotes(
  db: PgDatabase<any, any, any>,
  entitySchema: string,
  entityTable: string,
  entityId: string | number,
  limit: number = 100
): Promise<ActivityNote[]> {
  return db
    .select()
    .from(notes)
    .where(
      and(
        eq(notes.entitySchema, entitySchema),
        eq(notes.entityTable, entityTable),
        eq(notes.entityId, String(entityId))
      )
    )
    .orderBy(desc(notes.createdAt))
    .limit(limit);
}

// =============================================================================
// UNIFIED TIMELINE
// =============================================================================

/**
 * Get unified activity timeline combining audit records and notes
 */
export async function getUnifiedTimeline(
  db: PgDatabase<any, any, any>,
  entitySchema: string,
  entityTable: string,
  entityId: string | number,
  pkColumn: string,
  options?: {
    limit?: number;
    skipAuditColumns?: Set<string>;
  }
): Promise<UnifiedActivityEntry[]> {
  const { limit = 50, skipAuditColumns } = options || {};
  const entityIdStr = String(entityId);
  const entityIdNum = typeof entityId === "number" ? entityId : parseInt(entityId, 10);

  // Fetch audit records
  const auditResult = await db.execute(sql`
    SELECT
      id,
      op,
      ts,
      record,
      old_record,
      user_id,
      user_name
    FROM audit.record_version
    WHERE table_schema = ${entitySchema}
      AND table_name = ${entityTable}
      AND (
        (record IS NOT NULL AND (record->>${pkColumn})::int = ${entityIdNum})
        OR (old_record IS NOT NULL AND (old_record->>${pkColumn})::int = ${entityIdNum})
      )
    ORDER BY ts DESC
    LIMIT ${limit}
  `);

  // Fetch notes
  const noteRecords = await getEntityNotes(db, entitySchema, entityTable, entityIdStr, limit);

  // Map audit records
  const auditEntries: UnifiedActivityEntry[] = (auditResult.rows as any[]).map((row) => ({
    id: `audit-${row.id}`,
    type: "audit" as const,
    op: row.op,
    record: row.record,
    oldRecord: row.old_record,
    changes: computeChangesInternal(row.old_record, row.record, skipAuditColumns),
    userId: row.user_id,
    userName: row.user_name,
    ts: new Date(row.ts),
  }));

  // Map notes
  const noteEntries: UnifiedActivityEntry[] = noteRecords.map((note) => ({
    id: `note-${note.id}`,
    type: "note" as const,
    noteType: note.noteType || "comment",
    content: note.content,
    userId: note.userId,
    userName: note.userName,
    ts: note.createdAt,
  }));

  // Merge and sort by timestamp (newest first)
  const combined = [...auditEntries, ...noteEntries].sort(
    (a, b) => b.ts.getTime() - a.ts.getTime()
  );

  return combined.slice(0, limit);
}

// =============================================================================
// UTILITIES
// =============================================================================

function computeChangesInternal(
  oldRecord: Record<string, unknown> | null,
  newRecord: Record<string, unknown> | null,
  skipColumns?: Set<string>
): Record<string, { old: unknown; new: unknown }> | null {
  if (!oldRecord || !newRecord) return null;

  const changes: Record<string, { old: unknown; new: unknown }> = {};

  for (const key of Object.keys(newRecord)) {
    if (skipColumns?.has(key)) continue;
    if (JSON.stringify(oldRecord[key]) !== JSON.stringify(newRecord[key])) {
      changes[key] = { old: oldRecord[key], new: newRecord[key] };
    }
  }

  return Object.keys(changes).length > 0 ? changes : null;
}
