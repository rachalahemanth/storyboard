"use server";

import { db } from "../db/client";
import { apps, subscriptions, type AppId } from "../db/schema/platform";
import { eq, and } from "drizzle-orm";

/**
 * Check if an organization has access to a specific app
 */
export async function hasAppAccess(
    organizationId: string,
    appId: AppId
): Promise<boolean> {
    const result = await db
        .select({ id: subscriptions.id })
        .from(subscriptions)
        .innerJoin(apps, eq(apps.id, subscriptions.appId))
        .where(
            and(
                eq(subscriptions.organizationId, organizationId),
                eq(subscriptions.status, 'active'),
                eq(apps.id, appId),
                eq(apps.isActive, true)
            )
        )
        .limit(1);

    return result.length > 0;
}

/**
 * Get all apps an organization has access to
 */
export async function getOrganizationApps(organizationId: string) {
    const result = await db
        .select({
            id: apps.id,
            name: apps.name,
            description: apps.description,
            subscriptionStatus: subscriptions.status,
            startsAt: subscriptions.startsAt,
            expiresAt: subscriptions.expiresAt,
        })
        .from(subscriptions)
        .innerJoin(apps, eq(apps.id, subscriptions.appId))
        .where(
            and(
                eq(subscriptions.organizationId, organizationId),
                eq(subscriptions.status, 'active'),
                eq(apps.isActive, true)
            )
        );

    return result;
}

/**
 * Get all available apps (for display/selection)
 */
export async function getAvailableApps() {
    return db.query.apps.findMany({
        where: eq(apps.isActive, true),
    });
}

/**
 * Grant app access to an organization
 */
export async function grantAppAccess(
    organizationId: string,
    appId: AppId,
    options?: {
        expiresAt?: Date;
        metadata?: Record<string, unknown>;
    }
): Promise<{ success: boolean; message?: string; subscriptionId?: string }> {
    try {
        // Find the app
        const app = await db.query.apps.findFirst({
            where: eq(apps.id, appId),
        });

        if (!app) {
            return { success: false, message: `App '${appId}' not found` };
        }

        // Check if subscription already exists
        const existing = await db.query.subscriptions.findFirst({
            where: and(
                eq(subscriptions.organizationId, organizationId),
                eq(subscriptions.appId, app.id)
            ),
        });

        if (existing) {
            // Reactivate if canceled
            if (existing.status !== 'active') {
                await db
                    .update(subscriptions)
                    .set({
                        status: 'active',
                        expiresAt: options?.expiresAt?.toISOString() || null,
                        metadata: options?.metadata ? JSON.stringify(options.metadata) : null,
                        updatedAt: new Date().toISOString(),
                    })
                    .where(eq(subscriptions.id, existing.id));

                return { success: true, subscriptionId: existing.id };
            }
            return { success: false, message: "Organization already has access to this app" };
        }

        // Create new subscription
        const subscriptionId = crypto.randomUUID();
        await db.insert(subscriptions).values({
            id: subscriptionId,
            organizationId,
            appId: app.id,
            status: 'active',
            expiresAt: options?.expiresAt?.toISOString() || null,
            metadata: options?.metadata ? JSON.stringify(options.metadata) : null,
        });

        return { success: true, subscriptionId };
    } catch (error) {
        console.error("Error granting app access:", error);
        return { success: false, message: "Failed to grant app access" };
    }
}

/**
 * Revoke app access from an organization
 */
export async function revokeAppAccess(
    organizationId: string,
    appId: AppId
): Promise<{ success: boolean; message?: string }> {
    try {
        const app = await db.query.apps.findFirst({
            where: eq(apps.id, appId),
        });

        if (!app) {
            return { success: false, message: `App '${appId}' not found` };
        }

        await db
            .update(subscriptions)
            .set({
                status: 'canceled',
                updatedAt: new Date().toISOString(),
            })
            .where(
                and(
                    eq(subscriptions.organizationId, organizationId),
                    eq(subscriptions.appId, app.id)
                )
            );

        return { success: true };
    } catch (error) {
        console.error("Error revoking app access:", error);
        return { success: false, message: "Failed to revoke app access" };
    }
}
