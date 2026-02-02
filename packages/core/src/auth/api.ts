"use server";

import { db } from "../db/client";
import { member, user, organization } from "../db/schema/index";
import { auth } from "./index";
import { isUserAdmin } from "./utils";
import { signTokenPair, signAccessToken, verifyRefreshToken } from "./jwt";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";

/**
 * Get JWT tokens for the currently authenticated session.
 * Call this after successful Better Auth sign-in to get tokens for cross-app auth.
 *
 * This validates the session cookie and returns JWT tokens.
 */
export async function getSessionTokens() {
    try {
        // Check JWT_SECRET is configured
        if (!process.env.JWT_SECRET) {
            console.error("JWT_SECRET environment variable is not set");
            return { success: false, error: "Server configuration error: JWT_SECRET not set" };
        }

        const authSession = await auth.api.getSession({
            headers: await headers(),
        });

        if (!authSession) {
            console.error("No session found in getSessionTokens");
            return { success: false, error: "Not authenticated - no session found" };
        }

        const currentUser = await db.query.user.findFirst({
            where: eq(user.id, authSession.user.id),
        });

        if (!currentUser) {
            return { success: false, error: "User not found" };
        }

        const isPlatformAdmin = isUserAdmin(currentUser);

        // Get membership
        let membership = null;
        if (!isPlatformAdmin) {
            membership = await db.query.member.findFirst({
                where: eq(member.userId, currentUser.id),
            });
        } else {
            const activeOrgId = (authSession.session as any)?.activeOrganizationId;
            if (activeOrgId) {
                membership = { organizationId: activeOrgId, role: 'PLATFORM_ADMIN' };
            } else {
                const [firstOrg] = await db
                    .select()
                    .from(organization)
                    .orderBy(organization.name)
                    .limit(1);
                if (firstOrg) {
                    membership = { organizationId: firstOrg.id, role: 'PLATFORM_ADMIN' };
                }
            }
        }

        // Generate tokens
        const { accessToken, refreshToken } = await signTokenPair({
            sub: currentUser.id,
            email: currentUser.email,
            name: currentUser.name,
            orgId: membership?.organizationId || null,
            role: isPlatformAdmin ? 'PLATFORM_ADMIN' : (membership?.role || 'MEMBER'),
            isAdmin: isPlatformAdmin,
        });

        return {
            success: true,
            accessToken,
            refreshToken,
            user: {
                id: currentUser.id,
                email: currentUser.email,
                name: currentUser.name,
            },
            organizationId: membership?.organizationId || null,
            role: isPlatformAdmin ? 'PLATFORM_ADMIN' : (membership?.role || 'MEMBER'),
            isAdmin: isPlatformAdmin,
        };
    } catch (error) {
        console.error("Error getting session tokens:", error);
        return { success: false, error: "Failed to get tokens" };
    }
}

/**
 * Refresh access token using a refresh token.
 */
export async function refreshTokens(refreshToken: string) {
    try {
        const userId = await verifyRefreshToken(refreshToken);
        if (!userId) {
            return { success: false, error: "Invalid refresh token" };
        }

        const currentUser = await db.query.user.findFirst({
            where: eq(user.id, userId),
        });

        if (!currentUser) {
            return { success: false, error: "User not found" };
        }

        const isPlatformAdmin = isUserAdmin(currentUser);

        // Get membership
        let membership = null;
        if (!isPlatformAdmin) {
            membership = await db.query.member.findFirst({
                where: eq(member.userId, currentUser.id),
            });
        } else {
            const [firstOrg] = await db
                .select()
                .from(organization)
                .orderBy(organization.name)
                .limit(1);
            if (firstOrg) {
                membership = { organizationId: firstOrg.id, role: 'PLATFORM_ADMIN' };
            }
        }

        // Generate new access token only
        const accessToken = await signAccessToken({
            sub: currentUser.id,
            email: currentUser.email,
            name: currentUser.name,
            orgId: membership?.organizationId || null,
            role: isPlatformAdmin ? 'PLATFORM_ADMIN' : (membership?.role || 'MEMBER'),
            isAdmin: isPlatformAdmin,
        });

        return { success: true, accessToken };
    } catch (error) {
        console.error("Error refreshing tokens:", error);
        return { success: false, error: "Failed to refresh token" };
    }
}
