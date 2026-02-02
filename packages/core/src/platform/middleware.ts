import { db } from "../db/client";
import { apps, subscriptions, type AppId } from "../db/schema/platform";
import { session } from "../db/schema/auth";
import { eq, and } from "drizzle-orm";

/**
 * Verify app access for middleware usage (no headers dependency)
 * Use this in Next.js middleware
 */
export async function verifyAppAccess(
    sessionToken: string,
    appId: AppId
): Promise<{
    hasAccess: boolean;
    organizationId: string | null;
    userId: string | null;
}> {
    try {
        // Get session from token
        const sessionRecord = await db.query.session.findFirst({
            where: eq(session.token, sessionToken),
        });

        if (!sessionRecord || new Date(sessionRecord.expiresAt) < new Date()) {
            return { hasAccess: false, organizationId: null, userId: null };
        }

        const activeOrgId = sessionRecord.activeOrganizationId;

        if (!activeOrgId) {
            return { hasAccess: false, organizationId: null, userId: sessionRecord.userId };
        }

        // Check app access
        const result = await db
            .select({ id: subscriptions.id })
            .from(subscriptions)
            .innerJoin(apps, eq(apps.id, subscriptions.appId))
            .where(
                and(
                    eq(subscriptions.organizationId, activeOrgId),
                    eq(subscriptions.status, 'active'),
                    eq(apps.id, appId),
                    eq(apps.isActive, true)
                )
            )
            .limit(1);

        return {
            hasAccess: result.length > 0,
            organizationId: activeOrgId,
            userId: sessionRecord.userId,
        };
    } catch (error) {
        console.error("Error verifying app access:", error);
        return { hasAccess: false, organizationId: null, userId: null };
    }
}

/**
 * Get session token from cookies string
 */
export function extractSessionToken(cookieHeader: string | null): string | null {
    if (!cookieHeader) return null;

    const cookies = cookieHeader.split(';').reduce((acc, cookie) => {
        const parts = cookie.trim().split('=');
        const key = parts[0];
        const value = parts.slice(1).join('='); // Handle values with = in them
        if (key) {
            acc[key] = value;
        }
        return acc;
    }, {} as Record<string, string>);

    // better-auth uses 'better-auth.session_token' by default
    return cookies['better-auth.session_token'] || cookies['__Secure-better-auth.session_token'] || null;
}
