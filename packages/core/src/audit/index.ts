/**
 * Audit Module
 *
 * PostgreSQL-based audit logging using triggers.
 * See: packages/core/scripts/init-audit.sql
 *
 * Usage:
 * 1. Run init-audit.sql to set up the audit schema
 * 2. Enable auditing on tables: SELECT audit.enable_tracking('ta.candidates');
 * 3. Set user context before operations: await setAuditContext(db, { userId, userName, organizationId })
 * 4. Query history: await getRecordHistory(db, 'ta', 'candidates', recordId)
 */

import { sql } from "drizzle-orm";
import type { PgDatabase } from "drizzle-orm/pg-core";

// =============================================================================
// TYPES
// =============================================================================

export interface AuditContext {
    userId: string;
    userName?: string;
    organizationId?: string;
}

export interface AuditRecord {
    id: number;
    recordId: string | null;
    oldRecordId: string | null;
    op: "INSERT" | "UPDATE" | "DELETE" | "TRUNCATE";
    ts: Date;
    tableSchema: string;
    tableName: string;
    record: Record<string, unknown> | null;
    oldRecord: Record<string, unknown> | null;
    userId: string | null;
    userName: string | null;
    organizationId: string | null;
}

// =============================================================================
// CONTEXT MANAGEMENT
// =============================================================================

/**
 * Set the audit context for the current transaction/session.
 * Call this before performing any audited operations.
 *
 * @example
 * ```ts
 * await setAuditContext(db, {
 *   userId: user.id,
 *   userName: user.name,
 *   organizationId: org.id
 * });
 *
 * // Now any INSERT/UPDATE/DELETE will capture user info
 * await db.insert(candidates).values({ ... });
 * ```
 */
export async function setAuditContext(
    db: PgDatabase<any, any, any>,
    context: AuditContext
): Promise<void> {
    const { userId, userName, organizationId } = context;

    await db.execute(sql`
        SELECT
            set_config('audit.user_id', ${userId}, true),
            set_config('audit.user_name', ${userName || ""}, true),
            set_config('audit.organization_id', ${organizationId || ""}, true)
    `);
}

/**
 * Clear the audit context (optional, session vars are cleared on disconnect anyway)
 */
export async function clearAuditContext(
    db: PgDatabase<any, any, any>
): Promise<void> {
    await db.execute(sql`
        SELECT
            set_config('audit.user_id', '', true),
            set_config('audit.user_name', '', true),
            set_config('audit.organization_id', '', true)
    `);
}

// =============================================================================
// QUERY HELPERS
// =============================================================================

/**
 * Get the audit history for a specific record
 */
export async function getRecordHistory(
    db: PgDatabase<any, any, any>,
    tableSchema: string,
    tableName: string,
    recordId: string,
    limit: number = 100
): Promise<AuditRecord[]> {
    const result = await db.execute(sql`
        SELECT * FROM audit.get_record_history(
            ${tableSchema}::name,
            ${tableName}::name,
            ${recordId}::uuid,
            ${limit}
        )
    `);

    return (result.rows as any[]).map(mapAuditRecord);
}

/**
 * Get recent activity for an organization
 */
export async function getOrgActivity(
    db: PgDatabase<any, any, any>,
    organizationId: string,
    options?: {
        limit?: number;
        tableSchema?: string;
        tableName?: string;
    }
): Promise<AuditRecord[]> {
    const { limit = 100, tableSchema, tableName } = options || {};

    const result = await db.execute(sql`
        SELECT * FROM audit.get_org_activity(
            ${organizationId},
            ${limit},
            ${tableSchema || null}::name,
            ${tableName || null}::name
        )
    `);

    return (result.rows as any[]).map(mapAuditRecord);
}

/**
 * Get recent activity across all organizations (admin use)
 */
export async function getRecentActivity(
    db: PgDatabase<any, any, any>,
    options?: {
        limit?: number;
        tableSchema?: string;
        tableName?: string;
    }
): Promise<AuditRecord[]> {
    const { limit = 100, tableSchema, tableName } = options || {};

    const result = await db.execute(sql`
        SELECT
            id,
            op,
            ts,
            table_schema,
            table_name,
            record,
            old_record,
            user_id,
            user_name,
            organization_id
        FROM audit.record_version
        WHERE (${tableSchema}::name IS NULL OR table_schema = ${tableSchema}::name)
        AND (${tableName}::name IS NULL OR table_name = ${tableName}::name)
        ORDER BY ts DESC
        LIMIT ${limit}
    `);

    return (result.rows as any[]).map(mapAuditRecord);
}

// =============================================================================
// ADMIN FUNCTIONS
// =============================================================================

/**
 * Enable auditing on a table
 */
export async function enableAuditing(
    db: PgDatabase<any, any, any>,
    tableSchema: string,
    tableName: string
): Promise<void> {
    await db.execute(sql`
        SELECT audit.enable_tracking(${`${tableSchema}.${tableName}`}::regclass)
    `);
}

/**
 * Disable auditing on a table
 */
export async function disableAuditing(
    db: PgDatabase<any, any, any>,
    tableSchema: string,
    tableName: string
): Promise<void> {
    await db.execute(sql`
        SELECT audit.disable_tracking(${`${tableSchema}.${tableName}`}::regclass)
    `);
}

// =============================================================================
// UTILITIES
// =============================================================================

function mapAuditRecord(row: any): AuditRecord {
    return {
        id: row.id,
        recordId: row.record_id,
        oldRecordId: row.old_record_id,
        op: row.op,
        ts: new Date(row.ts),
        tableSchema: row.table_schema,
        tableName: row.table_name,
        record: row.record,
        oldRecord: row.old_record,
        userId: row.user_id,
        userName: row.user_name,
        organizationId: row.organization_id,
    };
}

/**
 * Compute the changes between old and new records
 * Useful for displaying "what changed" in UI
 */
export function computeChanges(
    oldRecord: Record<string, unknown> | null,
    newRecord: Record<string, unknown> | null,
    skipColumns?: Set<string>
): Record<string, { old: unknown; new: unknown }> | null {
    if (!oldRecord || !newRecord) return null;

    const changes: Record<string, { old: unknown; new: unknown }> = {};

    // Check all keys in new record
    for (const key of Object.keys(newRecord)) {
        if (skipColumns?.has(key)) continue;
        if (JSON.stringify(oldRecord[key]) !== JSON.stringify(newRecord[key])) {
            changes[key] = { old: oldRecord[key], new: newRecord[key] };
        }
    }

    // Check for deleted keys
    for (const key of Object.keys(oldRecord)) {
        if (skipColumns?.has(key)) continue;
        if (!(key in newRecord)) {
            changes[key] = { old: oldRecord[key], new: undefined };
        }
    }

    return Object.keys(changes).length > 0 ? changes : null;
}

/**
 * Format an audit operation for display
 */
export function formatAuditOp(op: string): string {
    switch (op) {
        case "INSERT":
            return "Created";
        case "UPDATE":
            return "Updated";
        case "DELETE":
            return "Deleted";
        case "TRUNCATE":
            return "Truncated";
        default:
            return op;
    }
}

/**
 * Format field name for display (snake_case to Title Case)
 */
export function formatFieldName(field: string): string {
    return field
        .split("_")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
}
