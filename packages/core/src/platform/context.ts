"use server";

import { eq, and, SQL } from "drizzle-orm";
import { getCurrentUser } from "../auth/actions";

// =============================================================================
// TYPES
// =============================================================================

export interface ActionContext {
  /** Current authenticated user */
  user: {
    id: string;
    name: string;
    email: string;
  };
  /** Current organization ID */
  organizationId: string;
  /** Shorthand for user.id */
  userId: string;
  /** Whether user is a platform admin */
  isAdmin: boolean;
  /** User's role in the organization */
  role: string;
}

export interface ScopedActionContext extends ActionContext {
  /**
   * Creates an organization scope filter for a table.
   * Use this in your where clauses to ensure org-scoping.
   *
   * @example
   * ```ts
   * const ctx = await getActionContext();
   * const candidates = await db.query.candidates.findMany({
   *   where: ctx.orgScope(candidates),
   * });
   * ```
   */
  orgScope: <T extends { organizationId: unknown }>(
    table: T
  ) => SQL<unknown>;

  /**
   * Creates a combined filter with organization scope AND additional conditions.
   *
   * @example
   * ```ts
   * const ctx = await getActionContext();
   * const candidate = await db.query.candidates.findFirst({
   *   where: ctx.orgScopeAnd(candidates, eq(candidates.candidateId, id)),
   * });
   * ```
   */
  orgScopeAnd: <T extends { organizationId: unknown }>(
    table: T,
    ...conditions: (SQL<unknown> | undefined)[]
  ) => SQL<unknown>;

  /**
   * Returns audit values for creating a new entity.
   * Includes organizationId and createdBy fields.
   *
   * @example
   * ```ts
   * const ctx = await getActionContext();
   * await db.insert(candidates).values({
   *   ...data,
   *   ...ctx.auditCreate(),
   * });
   * ```
   */
  auditCreate: () => {
    organizationId: string;
    createdById: string;
    createdByName: string;
  };

  /**
   * Returns audit values for updating an entity.
   * Includes updatedBy fields and timestamp.
   *
   * @example
   * ```ts
   * const ctx = await getActionContext();
   * await db.update(candidates).set({
   *   ...data,
   *   ...ctx.auditUpdate(),
   * });
   * ```
   */
  auditUpdate: () => {
    updatedById: string;
    updatedByName: string;
    updatedAt: Date;
  };
}

// =============================================================================
// CONTEXT PROVIDERS
// =============================================================================

/**
 * Get the current action context for server actions.
 * Throws if not authenticated or no organization context.
 *
 * This is the primary helper for server actions that need auth + org context.
 * It provides scoped utilities for queries and audit tracking.
 *
 * @example
 * ```ts
 * export async function getCandidates() {
 *   const ctx = await getActionContext();
 *
 *   return db.query.candidates.findMany({
 *     where: ctx.orgScope(candidates),
 *     orderBy: (c, { desc }) => [desc(c.createdAt)],
 *   });
 * }
 *
 * export async function createCandidate(data: CandidateInput) {
 *   const ctx = await getActionContext();
 *
 *   return db.insert(candidates).values({
 *     ...data,
 *     ...ctx.auditCreate(),
 *   });
 * }
 * ```
 */
export async function getActionContext(): Promise<ScopedActionContext> {
  const userContext = await getCurrentUser();

  if (!userContext?.currentUser) {
    throw new Error("Not authenticated");
  }

  if (!userContext.organizationId) {
    throw new Error("No organization context");
  }

  const { currentUser, organizationId, isAdmin, role } = userContext;

  return {
    user: {
      id: currentUser.id,
      name: currentUser.name,
      email: currentUser.email,
    },
    organizationId,
    userId: currentUser.id,
    isAdmin,
    role,

    orgScope: <T extends { organizationId: unknown }>(table: T) =>
      eq(table.organizationId as any, organizationId),

    orgScopeAnd: <T extends { organizationId: unknown }>(
      table: T,
      ...conditions: (SQL<unknown> | undefined)[]
    ) => {
      const validConditions = conditions.filter(
        (c): c is SQL<unknown> => c !== undefined
      );
      return and(
        eq(table.organizationId as any, organizationId),
        ...validConditions
      ) as SQL<unknown>;
    },

    auditCreate: () => ({
      organizationId,
      createdById: currentUser.id,
      createdByName: currentUser.name,
    }),

    auditUpdate: () => ({
      updatedById: currentUser.id,
      updatedByName: currentUser.name,
      updatedAt: new Date(),
    }),
  };
}

/**
 * Get minimal organization context without the scoped utilities.
 * Throws if not authenticated or no organization context.
 *
 * Use this when you only need organizationId/userId without query helpers.
 */
export async function requireOrgContext(): Promise<{
  organizationId: string;
  userId: string;
}> {
  const userContext = await getCurrentUser();

  if (!userContext?.currentUser) {
    throw new Error("Not authenticated");
  }

  if (!userContext.organizationId) {
    throw new Error("No organization context");
  }

  return {
    organizationId: userContext.organizationId,
    userId: userContext.currentUser.id,
  };
}

/**
 * Get optional organization context.
 * Returns null if not authenticated or no organization context.
 *
 * Use this for actions that should work for both authenticated and unauthenticated users.
 */
export async function getOptionalOrgContext(): Promise<{
  organizationId: string;
  userId: string;
} | null> {
  try {
    const userContext = await getCurrentUser();

    if (!userContext?.currentUser || !userContext.organizationId) {
      return null;
    }

    return {
      organizationId: userContext.organizationId,
      userId: userContext.currentUser.id,
    };
  } catch {
    return null;
  }
}

/**
 * Require platform admin access.
 * Throws if not authenticated or not a platform admin.
 */
export async function requireAdminContext(): Promise<ActionContext> {
  const userContext = await getCurrentUser();

  if (!userContext?.currentUser) {
    throw new Error("Not authenticated");
  }

  if (!userContext.isAdmin) {
    throw new Error("Platform admin access required");
  }

  return {
    user: {
      id: userContext.currentUser.id,
      name: userContext.currentUser.name,
      email: userContext.currentUser.email,
    },
    organizationId: userContext.organizationId || "",
    userId: userContext.currentUser.id,
    isAdmin: true,
    role: "PLATFORM_ADMIN",
  };
}
