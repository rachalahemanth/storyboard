"use server";

import { db } from "@/db/client";
import { people } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getCurrentUser } from "@repo/core/auth/actions";
import {
  getActionContext as getCoreActionContext,
  requireOrgContext as coreRequireOrgContext,
  type ScopedActionContext,
} from "@repo/core/platform/context";
import {
  getUnifiedTimeline,
  getEntityNotes,
  createNote,
  updateNote,
  deleteNote,
  type UnifiedActivityEntry,
  type ActivityNote,
} from "@repo/core/activity";

// =============================================================================
// TYPES
// =============================================================================

export interface CurrentPersonContext {
  person: NonNullable<Awaited<ReturnType<typeof db.query.people.findFirst>>>;
  user: { id: string; name: string; email: string };
  organizationId: string;
}

export interface OrgContext {
  organizationId: string;
  userId: string;
}

// Re-export platform context for convenience
export { type ScopedActionContext } from "@repo/core/platform/context";

// =============================================================================
// USER CONTEXT
// =============================================================================

/**
 * Get or create a person record for the current authenticated user.
 * This links the auth user to the TA-specific person/recruiter record.
 */
export async function getOrCreateCurrentPerson(): Promise<CurrentPersonContext> {
  const userContext = await getCurrentUser();

  if (!userContext?.currentUser) {
    throw new Error("Not authenticated");
  }

  const { currentUser, organizationId } = userContext;

  if (!organizationId) {
    throw new Error("No organization context");
  }

  // Try to find existing person record
  let person = await db.query.people.findFirst({
    where: and(
      eq(people.userId, currentUser.id),
      eq(people.organizationId, organizationId)
    ),
  });

  // Create person record if it doesn't exist
  if (!person) {
    const [newPerson] = await db
      .insert(people)
      .values({
        userId: currentUser.id,
        organizationId: organizationId,
        name: currentUser.name,
        email: currentUser.email,
      })
      .returning();
    person = newPerson!;
  }

  return {
    person: person!,
    user: {
      id: currentUser.id,
      name: currentUser.name,
      email: currentUser.email,
    },
    organizationId,
  };
}

/**
 * Get the current authenticated user context without creating a person record.
 */
export async function getCurrentUserContext() {
  return getCurrentUser();
}

/**
 * Get organization context for query operations.
 * Throws if not authenticated or no organization context.
 * Use this for all read operations to ensure org scoping.
 *
 * @deprecated Use getActionContext() from @repo/core/platform/context for new code.
 * This provides the same functionality plus scoped query helpers.
 */
export const requireOrgContext = coreRequireOrgContext;

/**
 * Get the full action context with scoped utilities.
 * Use this for new code - it provides orgScope() and auditCreate()/auditUpdate() helpers.
 *
 * @example
 * ```ts
 * const ctx = await getActionContext();
 * return db.query.candidates.findMany({
 *   where: ctx.orgScope(candidates),
 * });
 * ```
 */
export const getActionContext = getCoreActionContext;

/**
 * Get audit values for creating a new entity.
 * Returns the createdBy fields to include in the insert.
 */
export async function getCreateAuditValues() {
  const { person, organizationId } = await getOrCreateCurrentPerson();
  return {
    organizationId,
    createdById: person.personId,
    createdByName: person.name,
  };
}

/**
 * Get audit values for updating an entity.
 * Returns the updatedBy fields to include in the update.
 */
export async function getUpdateAuditValues() {
  const { person } = await getOrCreateCurrentPerson();
  return {
    updatedById: person.personId,
    updatedByName: person.name,
    updatedAt: new Date(),
  };
}

// =============================================================================
// ACTIVITY TIMELINE
// =============================================================================

// Columns to skip when computing changes for display
const SKIP_AUDIT_COLUMNS = new Set([
  "updated_at",
  "updated_by_id",
  "updated_by_name",
  "created_at",
  "created_by_id",
  "created_by_name",
  "organization_id",
]);

/**
 * Get unified activity for a job requisition (audit history + notes)
 */
export async function getJobActivity(
  jobReqId: number,
  limit: number = 50
): Promise<UnifiedActivityEntry[]> {
  return getUnifiedTimeline(
    db,
    "ta",
    "job_requisitions",
    jobReqId,
    "job_req_id",
    {
      limit,
      skipAuditColumns: SKIP_AUDIT_COLUMNS,
    }
  );
}

/**
 * Get unified activity for a candidate (audit history + notes)
 */
export async function getCandidateActivity(
  candidateId: number,
  limit: number = 50
): Promise<UnifiedActivityEntry[]> {
  return getUnifiedTimeline(
    db,
    "ta",
    "candidates",
    candidateId,
    "candidate_id",
    {
      limit,
      skipAuditColumns: SKIP_AUDIT_COLUMNS,
    }
  );
}

/**
 * Get unified activity for an application (audit history + notes)
 */
export async function getApplicationActivity(
  applicationId: number,
  limit: number = 50
): Promise<UnifiedActivityEntry[]> {
  return getUnifiedTimeline(
    db,
    "ta",
    "applications",
    applicationId,
    "application_id",
    {
      limit,
      skipAuditColumns: SKIP_AUDIT_COLUMNS,
    }
  );
}

// =============================================================================
// NOTE OPERATIONS
// =============================================================================

/**
 * Add a note to a job requisition
 */
export async function addJobNote(
  jobReqId: number,
  content: string
): Promise<ActivityNote> {
  const { person, organizationId } = await getOrCreateCurrentPerson();

  return createNote(
    db,
    {
      appId: "ta",
      entitySchema: "ta",
      entityTable: "job_requisitions",
      entityId: jobReqId,
      content,
      noteType: "comment",
    },
    {
      userId: person.userId || String(person.personId),
      userName: person.name,
      organizationId: organizationId || undefined,
    }
  );
}

/**
 * Add a note to a candidate
 */
export async function addCandidateNote(
  candidateId: number,
  content: string
): Promise<ActivityNote> {
  const { person, organizationId } = await getOrCreateCurrentPerson();

  return createNote(
    db,
    {
      appId: "ta",
      entitySchema: "ta",
      entityTable: "candidates",
      entityId: candidateId,
      content,
      noteType: "comment",
    },
    {
      userId: person.userId || String(person.personId),
      userName: person.name,
      organizationId: organizationId || undefined,
    }
  );
}

/**
 * Add a note to an application
 */
export async function addApplicationNote(
  applicationId: number,
  content: string
): Promise<ActivityNote> {
  const { person, organizationId } = await getOrCreateCurrentPerson();

  return createNote(
    db,
    {
      appId: "ta",
      entitySchema: "ta",
      entityTable: "applications",
      entityId: applicationId,
      content,
      noteType: "comment",
    },
    {
      userId: person.userId || String(person.personId),
      userName: person.name,
      organizationId: organizationId || undefined,
    }
  );
}

/**
 * Update an existing note
 */
export async function editNote(
  noteId: number,
  content: string
): Promise<ActivityNote | null> {
  const { person } = await getOrCreateCurrentPerson();
  const userId = person.userId || String(person.personId);

  return updateNote(db, noteId, content, userId);
}

/**
 * Delete a note (only by owner)
 */
export async function removeNote(noteId: number): Promise<boolean> {
  const { person } = await getOrCreateCurrentPerson();
  const userId = person.userId || String(person.personId);

  return deleteNote(db, noteId, userId);
}

// =============================================================================
// NOTES FOR AI CONTEXT
// =============================================================================

/**
 * Get candidate notes formatted for AI context
 */
export async function getCandidateNotesForAI(
  candidateId: number,
  limit: number = 20
): Promise<string | null> {
  const notesResult = await getEntityNotes(db, "ta", "candidates", candidateId, limit);
  if (notesResult.length === 0) return null;

  return notesResult
    .map((n) => `[${n.createdAt.toLocaleDateString()}] ${n.userName || "Unknown"}: ${n.content}`)
    .join("\n");
}

/**
 * Get job notes formatted for AI context
 */
export async function getJobNotesForAI(
  jobReqId: number,
  limit: number = 20
): Promise<string | null> {
  const notesResult = await getEntityNotes(db, "ta", "job_requisitions", jobReqId, limit);
  if (notesResult.length === 0) return null;

  return notesResult
    .map((n) => `[${n.createdAt.toLocaleDateString()}] ${n.userName || "Unknown"}: ${n.content}`)
    .join("\n");
}

/**
 * Get application notes formatted for AI context
 */
export async function getApplicationNotesForAI(
  applicationId: number,
  limit: number = 20
): Promise<string | null> {
  const notesResult = await getEntityNotes(db, "ta", "applications", applicationId, limit);
  if (notesResult.length === 0) return null;

  return notesResult
    .map((n) => `[${n.createdAt.toLocaleDateString()}] ${n.userName || "Unknown"}: ${n.content}`)
    .join("\n");
}
