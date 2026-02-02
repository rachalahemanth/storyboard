"use server";

import { db } from "../db/client";
import { apps, subscriptions, type AppId, type NewApp } from "../db/schema/platform";
import { organization } from "../db/schema/auth";
import { eq, and, desc } from "drizzle-orm";
import { headers } from "next/headers";
import { auth } from "../auth/index";
import { isUserAdmin } from "../auth/utils";
import { user } from "../db/schema/auth";

/**
 * Create a new app (platform admin only)
 */
export async function createApp(data: {
    id: AppId;
    name: string;
    description?: string;
}): Promise<{ success: boolean; message?: string; appId?: string }> {
    try {
        const authSession = await auth.api.getSession({
            headers: await headers(),
        });

        if (!authSession) {
            return { success: false, message: "Unauthorized" };
        }

        const currentUser = await db.query.user.findFirst({
            where: eq(user.id, authSession.user.id),
        });

        if (!currentUser || !isUserAdmin(currentUser)) {
            return { success: false, message: "Only platform admins can create apps" };
        }

        // Check if id already exists
        const existing = await db.query.apps.findFirst({
            where: eq(apps.id, data.id),
        });

        if (existing) {
            return { success: false, message: `App with id '${data.id}' already exists` };
        }

        await db.insert(apps).values({
            id: data.id,
            name: data.name,
            description: data.description || null,
        });

        return { success: true, appId: data.id };
    } catch (error) {
        console.error("Error creating app:", error);
        return { success: false, message: "Failed to create app" };
    }
}

/**
 * Get all apps with subscription counts
 */
export async function getAllApps() {
    const allApps = await db.query.apps.findMany({
        orderBy: [desc(apps.createdAt)],
    });

    // Get subscription counts for each app
    const appsWithCounts = await Promise.all(
        allApps.map(async (app) => {
            const activeSubscriptions = await db.query.subscriptions.findMany({
                where: and(
                    eq(subscriptions.appId, app.id),
                    eq(subscriptions.status, 'active')
                ),
            });

            return {
                ...app,
                activeSubscriptionCount: activeSubscriptions.length,
            };
        })
    );

    return appsWithCounts;
}

/**
 * Get all subscriptions for an app
 */
export async function getAppSubscriptions(appId: string) {
    const result = await db
        .select({
            subscriptionId: subscriptions.id,
            status: subscriptions.status,
            startsAt: subscriptions.startsAt,
            expiresAt: subscriptions.expiresAt,
            organizationId: organization.id,
            organizationName: organization.name,
            organizationSlug: organization.slug,
        })
        .from(subscriptions)
        .innerJoin(organization, eq(organization.id, subscriptions.organizationId))
        .where(eq(subscriptions.appId, appId))
        .orderBy(desc(subscriptions.createdAt));

    return result;
}

/**
 * Update app details
 */
export async function updateApp(
    appId: string,
    data: Partial<Pick<NewApp, 'name' | 'description' | 'isActive'>>
): Promise<{ success: boolean; message?: string }> {
    try {
        const authSession = await auth.api.getSession({
            headers: await headers(),
        });

        if (!authSession) {
            return { success: false, message: "Unauthorized" };
        }

        const currentUser = await db.query.user.findFirst({
            where: eq(user.id, authSession.user.id),
        });

        if (!currentUser || !isUserAdmin(currentUser)) {
            return { success: false, message: "Only platform admins can update apps" };
        }

        await db
            .update(apps)
            .set({
                ...data,
                updatedAt: new Date().toISOString(),
            })
            .where(eq(apps.id, appId));

        return { success: true };
    } catch (error) {
        console.error("Error updating app:", error);
        return { success: false, message: "Failed to update app" };
    }
}

/**
 * Seed default apps
 */
export async function seedApps(): Promise<{ success: boolean; message?: string }> {
    const defaultApps: Array<{ id: AppId; name: string; description: string }> = [
        {
            id: 'wellness',
            name: 'Intelligent Wellness Platform',
            description: 'AI-powered wellness platform combining physical fitness, mental health, and voice-based assistance',
        },
        {
            id: 'learning',
            name: 'Cognitive AI Learning System',
            description: 'AI tutor with personalized learning plans and adaptive intelligence',
        },
        {
            id: 'roommates',
            name: 'Vibe-Based Roommate Matching',
            description: 'AI-driven roommate matching using behavioral data and situational reasoning',
        },
        {
            id: 'storyboard',
            name: 'AI Comic Generator',
            description: 'AI system that converts scripts into comic-style visual panels',
        },
        {
            id: 'talent',
            name: 'Talent Acquisition',
            description: 'AI-powered recruitment and talent acquisition platform',
        },
        {
            id: 'crm',
            name: 'CRM & Support Management',
            description: 'AI-driven customer relationship and support management system',
        },
        {
            id: 'vpms',
            name: 'Veterinary Clinical Assistant',
            description: 'AI veterinary clinical documentation assistant',
        },
    ];

    try {
        for (const app of defaultApps) {
            const existing = await db.query.apps.findFirst({
                where: eq(apps.id, app.id),
            });

            if (!existing) {
                await db.insert(apps).values({
                    id: app.id,
                    name: app.name,
                    description: app.description,
                });
            }
        }

        return { success: true };
    } catch (error) {
        console.error("Error seeding apps:", error);
        return { success: false, message: "Failed to seed apps" };
    }
}
