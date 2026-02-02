"use server";

import { db } from "../db/client";
import { member, user, session, organization, authEvent } from "../db/schema/index";
import { auth } from "./index";
import { isUserAdmin } from "./utils";
import {
  signTokenPair,
  signAccessToken,
  verifyAccessToken,
  extractBearerToken,
} from "./jwt";
import { eq, inArray, not, sql, desc } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

const AUTH_BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

/**
 * Get current user from JWT token.
 * This is a lightweight check that doesn't require a database call.
 * Use this when you just need basic user context.
 */
export const getCurrentUserFromToken = async (): Promise<{
    currentUser: { id: string; email: string; name: string };
    organizationId: string | null;
    role: string;
    isAdmin: boolean;
    isImpersonating: false;
    fromToken: true;
} | null> => {
    const headersList = await headers();
    const authHeader = headersList.get("authorization");
    const token = extractBearerToken(authHeader);

    if (!token) return null;

    const payload = await verifyAccessToken(token);
    if (!payload) return null;

    return {
        currentUser: {
            id: payload.sub,
            email: payload.email,
            name: payload.name,
        },
        organizationId: payload.orgId,
        role: payload.role,
        isAdmin: payload.isAdmin,
        isImpersonating: false,
        fromToken: true,
    };
};

export const getCurrentUser = async () => {
    const headersList = await headers();

    // 1. Try JWT token first (for cross-app auth)
    const authHeader = headersList.get("authorization");
    const token = extractBearerToken(authHeader);

    if (token) {
        const payload = await verifyAccessToken(token);
        if (payload) {
            // Fetch fresh user data from DB to ensure it's up-to-date
            const currentUser = await db.query.user.findFirst({
                where: eq(user.id, payload.sub),
            });

            if (currentUser) {
                return {
                    user: { id: currentUser.id, email: currentUser.email, name: currentUser.name },
                    session: { id: "jwt", userId: currentUser.id },
                    currentUser,
                    organizationId: payload.orgId,
                    role: payload.role,
                    isAdmin: payload.isAdmin,
                    isImpersonating: false,
                    fromToken: true,
                };
            }
        }
    }

    // 2. Fall back to cookie-based session
    const authSession = await auth.api.getSession({
        headers: headersList,
    });

    if (!authSession) {
        redirect(`${AUTH_BASE_URL}/auth/sign-in`);
    }

    // Check if this is an impersonation session (admin plugin sets impersonatedBy)
    const impersonatedBy = (authSession.session as any)?.impersonatedBy;
    const isImpersonating = !!impersonatedBy;

    const currentUser = await db.query.user.findFirst({
        where: eq(user.id, authSession.user.id),
    });

    if (!currentUser) {
        redirect(`${AUTH_BASE_URL}/auth/sign-in`);
    }

    // If impersonating, get the actual admin user for context
    let actualUser = null;
    if (isImpersonating && impersonatedBy) {
        actualUser = await db.query.user.findFirst({
            where: eq(user.id, impersonatedBy),
        });
    }

    const isAdmin = isUserAdmin(currentUser);

    // If impersonating, return the impersonated user's context
    if (isImpersonating) {
        const membership = await db.query.member.findFirst({
            where: eq(member.userId, authSession.user.id),
        });

        return {
            ...authSession,
            currentUser,
            organizationId: membership?.organizationId || null,
            role: membership?.role || 'MEMBER',
            isAdmin: false,
            isImpersonating: true,
            actualUser,
        };
    }

    // Platform admins don't require organization membership
    if (isAdmin) {
        const activeOrgId = (authSession.session as any)?.activeOrganizationId || null;

        return {
            ...authSession,
            currentUser,
            organizationId: activeOrgId,
            role: 'PLATFORM_ADMIN',
            isAdmin: true,
            isImpersonating: false,
        };
    }

    // Get user's active organization (respects organization switching)
    const activeOrgId = (authSession.session as any)?.activeOrganizationId;

    // If user has an active org set, use that (for multi-org users)
    if (activeOrgId) {
        // Verify user is a member of this organization
        const membership = await db.query.member.findFirst({
            where: (members, { and, eq }) =>
                and(
                    eq(members.userId, authSession.user.id),
                    eq(members.organizationId, activeOrgId)
                ),
        });

        if (!membership) {
            // Active org is invalid, clear it and fall back to first membership
            await db
                .update(session)
                .set({ activeOrganizationId: null })
                .where(eq(session.id, authSession.session.id));
        } else {
            return {
                ...authSession,
                currentUser,
                organizationId: membership.organizationId,
                role: membership.role,
                isAdmin: false,
                isImpersonating: false,
            };
        }
    }

    // No active org set, or it was invalid - use first membership
    const membership = await db.query.member.findFirst({
        where: eq(member.userId, authSession.user.id),
    });

    if (!membership) {
        redirect(`${AUTH_BASE_URL}/auth/sign-in?error=no_membership`);
    }

    return {
        ...authSession,
        currentUser,
        organizationId: membership.organizationId,
        role: membership.role,
        isAdmin: false,
        isImpersonating: false,
    }
}

export const getOrganizationContext = async () => {
    const headersList = await headers();

    // 1. Try JWT token first
    const authHeader = headersList.get("authorization");
    const token = extractBearerToken(authHeader);

    if (token) {
        const payload = await verifyAccessToken(token);
        if (payload && payload.orgId) {
            return {
                organizationId: payload.orgId,
                userId: payload.sub,
                role: payload.role,
            };
        }
    }

    // 2. Fall back to cookie-based session
    const session = await auth.api.getSession({
        headers: headersList,
    });
    if (!session) {
        return null;
    }
    const activeOrgId = (session?.session as any)?.activeOrganizationId;

    if (!activeOrgId) {
        return null;
    }

    // Get user's role in the organization
    const membership = await db.query.member.findFirst({
        where: eq(member.userId, session.user.id),
    });

    return {
        organizationId: activeOrgId,
        userId: session.user.id,
        role: membership?.role || 'MEMBER',
    };
}

export const signIn = async (email: string, password: string) => {
    try {
        await auth.api.signInEmail({
            body: {
                email,
                password,
            }
        })

        // Check user role for redirect
        // Note: We look up by email since session cookie isn't available in the same request
        const currentUser = await db.query.user.findFirst({
            where: eq(user.email, email),
        });

        if (!currentUser) {
            return {
                success: false,
                message: "User not found.",
                isPlatformAdmin: false,
                isOrgOwnerOrAdmin: false,
            };
        }

        const isPlatformAdmin = isUserAdmin(currentUser);

        // Check if user is an organization owner or admin
        let membership = null;
        let isOrgOwnerOrAdmin = false;
        if (!isPlatformAdmin) {
            membership = await db.query.member.findFirst({
                where: eq(member.userId, currentUser.id),
            });
            isOrgOwnerOrAdmin = membership?.role === 'OWNER' || membership?.role === 'ADMIN';
        } else {
            // For platform admins, get first org as default
            const [firstOrg] = await db
                .select()
                .from(organization)
                .orderBy(organization.name)
                .limit(1);
            if (firstOrg) {
                membership = { organizationId: firstOrg.id, role: 'PLATFORM_ADMIN' };
            }
        }

        // Generate JWT tokens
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
            message: "Signed in successfully.",
            isPlatformAdmin,
            isOrgOwnerOrAdmin,
            accessToken,
            refreshToken,
        }
    } catch (error) {
        const e = error as Error

        return {
            success: false,
            message: e.message || "An unknown error occurred.",
            isPlatformAdmin: false,
            isOrgOwnerOrAdmin: false,
        }
    }
}

export const signUp = async (email: string, password: string, username: string) => {
    // Public sign-up is disabled - invite-only
    return {
        success: false,
        message: "PUBLIC_SIGNUP_DISABLED"
    }
}

/**
 * Generate a new access token with a different organization context.
 * Requires a valid current token.
 */
export const switchOrganizationToken = async (organizationId: string) => {
    try {
        const headersList = await headers();
        const authHeader = headersList.get("authorization");
        const token = extractBearerToken(authHeader);

        if (!token) {
            return { success: false, message: "No token provided" };
        }

        const payload = await verifyAccessToken(token);
        if (!payload) {
            return { success: false, message: "Invalid token" };
        }

        // Verify user exists
        const currentUser = await db.query.user.findFirst({
            where: eq(user.id, payload.sub),
        });

        if (!currentUser) {
            return { success: false, message: "User not found" };
        }

        const isPlatformAdmin = isUserAdmin(currentUser);

        // Verify access to organization
        if (!isPlatformAdmin) {
            const membership = await db.query.member.findFirst({
                where: (members, { and, eq }) =>
                    and(
                        eq(members.userId, currentUser.id),
                        eq(members.organizationId, organizationId)
                    ),
            });

            if (!membership) {
                return { success: false, message: "Not a member of this organization" };
            }

            // Generate new token with updated org
            const accessToken = await signAccessToken({
                sub: currentUser.id,
                email: currentUser.email,
                name: currentUser.name,
                orgId: organizationId,
                role: membership.role,
                isAdmin: false,
            });

            return { success: true, accessToken };
        }

        // Platform admin can switch to any org
        const org = await db.query.organization.findFirst({
            where: eq(organization.id, organizationId),
        });

        if (!org) {
            return { success: false, message: "Organization not found" };
        }

        const accessToken = await signAccessToken({
            sub: currentUser.id,
            email: currentUser.email,
            name: currentUser.name,
            orgId: organizationId,
            role: 'PLATFORM_ADMIN',
            isAdmin: true,
        });

        return { success: true, accessToken };
    } catch (error) {
        return { success: false, message: "Failed to switch organization" };
    }
}

export const getUsers = async (organizationId: string) => {
    try {
        const members = await db.query.member.findMany({
            where: eq(member.organizationId, organizationId),
        });

        const users = await db.query.user.findMany({
            where: not(inArray(user.id, members.map((member) => member.userId))),
        });

        return users;
    } catch (error) {
        console.error(error);
        return [];
    }
}

export const getUserOrganizations = async () => {
    const headersList = await headers();

    // Try to get user ID from JWT or session
    let userId: string | null = null;
    let activeOrgIdFromToken: string | null = null;
    let isAdminFromToken = false;

    // 1. Try JWT token first
    const authHeader = headersList.get("authorization");
    const token = extractBearerToken(authHeader);

    if (token) {
        const payload = await verifyAccessToken(token);
        if (payload) {
            userId = payload.sub;
            activeOrgIdFromToken = payload.orgId;
            isAdminFromToken = payload.isAdmin;
        }
    }

    // 2. Fall back to cookie-based session
    if (!userId) {
        const session = await auth.api.getSession({
            headers: headersList,
        });

        if (!session) {
            return {
                organizations: [],
                activeOrganizationId: null,
                isAdmin: false,
            };
        }

        userId = session.user.id;
        activeOrgIdFromToken = (session.session as any)?.activeOrganizationId || null;
    }

    // Get current user to check platform admin status
    const currentUser = await db.query.user.findFirst({
        where: eq(user.id, userId),
    });

    const isAdmin = isAdminFromToken || (currentUser ? isUserAdmin(currentUser) : false);

    // Platform admins can see ALL organizations
    if (isAdmin) {
        const allOrganizations = await db.query.organization.findMany({
            orderBy: (orgs, { asc }) => [asc(orgs.name)],
        });

        return {
            organizations: allOrganizations,
            activeOrganizationId: activeOrgIdFromToken || allOrganizations[0]?.id || null,
            isAdmin: true,
        };
    }

    // Regular users only see their memberships
    const memberships = await db.query.member.findMany({
        where: eq(member.userId, userId),
        with: {
            organization: true,
        },
    });

    const organizations = memberships.map((m) => m.organization);

    return {
        organizations,
        activeOrganizationId: activeOrgIdFromToken || null,
        isAdmin: false,
    };
}

export const setActiveOrganization = async (organizationId: string) => {
    "use server";

    try {
        const authSession = await auth.api.getSession({
            headers: await headers(),
        });

        if (!authSession) {
            return { success: false, message: "Unauthorized", status: 401 };
        }

        if (!organizationId) {
            return { success: false, message: "Organization ID is required", status: 400 };
        }

        // Check if user is platform admin OR a member of the organization
        const currentUser = await db.query.user.findFirst({
            where: eq(user.id, authSession.user.id),
        });

        const isAdmin = currentUser ? isUserAdmin(currentUser) : false;

        if (!isAdmin) {
            const membership = await db.query.member.findFirst({
                where: (members, { and, eq }) =>
                    and(
                        eq(members.userId, authSession.user.id),
                        eq(members.organizationId, organizationId)
                    ),
            });

            if (!membership) {
                return { success: false, message: "You are not a member of this organization", status: 403 };
            }
        }

        // Verify the organization exists
        const org = await db.query.organization.findFirst({
            where: (orgs, { eq }) => eq(orgs.id, organizationId),
        });

        if (!org) {
            return { success: false, message: "Organization not found", status: 404 };
        }

        // Update the session's activeOrganizationId
        await db
            .update(session)
            .set({ activeOrganizationId: organizationId })
            .where(eq(session.id, authSession.session.id));

        return { success: true };
    } catch (error) {
        console.error("Error setting active organization:", error);
        return { success: false, message: "Failed to set active organization", status: 500 };
    }
}

export const impersonateUser = async (userId: string) => {
    "use server";

    try {
        // Use Better Auth admin plugin API
        await auth.api.impersonateUser({
            body: { userId },
            headers: await headers(),
        });

        return { success: true };
    } catch (error) {
        console.error("Error impersonating user:", error);
        const message = error instanceof Error ? error.message : "Failed to impersonate user";
        return { success: false, message, status: 500 };
    }
}

// Types for admin pages
export interface OrganizationWithOwner {
    id: string;
    name: string;
    slug: string | null;
    logo: string | null;
    website: string | null;
    industry: string | null;
    size: string | null;
    createdAt: Date | string;
    memberCount: number;
    owner: {
        id: string;
        name: string;
        email: string;
        image: string | null;
    } | null;
}

// Admin data fetching functions
export async function getAllOrganizations(): Promise<OrganizationWithOwner[]> {
    // Get organizations with member count
    const orgs = await db
        .select({
            id: organization.id,
            name: organization.name,
            slug: organization.slug,
            logo: organization.logo,
            website: organization.website,
            industry: organization.industry,
            size: organization.size,
            createdAt: organization.createdAt,
            memberCount: sql<number>`count(distinct ${member.userId})::int`,
        })
        .from(organization)
        .leftJoin(member, eq(organization.id, member.organizationId))
        .groupBy(organization.id)
        .orderBy(desc(organization.createdAt));

    // Get owners for all organizations
    const owners = await db
        .select({
            organizationId: member.organizationId,
            userId: user.id,
            name: user.name,
            email: user.email,
            image: user.image,
        })
        .from(member)
        .innerJoin(user, eq(member.userId, user.id))
        .where(eq(member.role, 'OWNER'));

    const ownerMap = new Map(owners.map(o => [o.organizationId, {
        id: o.userId,
        name: o.name,
        email: o.email,
        image: o.image,
    }]));

    return orgs.map(org => ({
        ...org,
        owner: ownerMap.get(org.id) || null,
    }));
}

export interface AuthEventWithUser {
    id: string;
    eventType: string;
    userId: string | null;
    userName: string | null;
    userEmail: string | null;
    ipAddress: string | null;
    userAgent: string | null;
    metadata: unknown;
    createdAt: Date | string | null;
}

export async function getAuthEvents(): Promise<AuthEventWithUser[]> {
    const events = await db
        .select({
            id: authEvent.id,
            eventType: authEvent.eventType,
            userId: authEvent.userId,
            userName: user.name,
            userEmail: user.email,
            ipAddress: authEvent.ipAddress,
            userAgent: authEvent.userAgent,
            metadata: authEvent.metadata,
            createdAt: authEvent.createdAt,
        })
        .from(authEvent)
        .leftJoin(user, eq(authEvent.userId, user.id))
        .orderBy(desc(authEvent.createdAt))
        .limit(500);

    return events;
}

export async function createUser(data: {
    name: string;
    email: string;
    password?: string;
    makeAdmin?: boolean;
}): Promise<{ success: boolean; message?: string; userId?: string }> {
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
            return { success: false, message: "Only platform admins can create users" };
        }

        // Check if email already exists
        const existingUser = await db.query.user.findFirst({
            where: eq(user.email, data.email.toLowerCase()),
        });

        if (existingUser) {
            return { success: false, message: "A user with this email already exists" };
        }

        // Create user via better-auth API if password provided
        if (data.password) {
            const result = await auth.api.signUpEmail({
                body: {
                    name: data.name,
                    email: data.email.toLowerCase(),
                    password: data.password,
                },
            });

            if (!result?.user?.id) {
                return { success: false, message: "Failed to create user" };
            }

            // Update role if making admin
            if (data.makeAdmin) {
                await db
                    .update(user)
                    .set({ role: 'admin' })
                    .where(eq(user.id, result.user.id));
            }

            return { success: true, userId: result.user.id };
        }

        // Create user without password (they'll need to reset)
        const userId = crypto.randomUUID();
        await db.insert(user).values({
            id: userId,
            name: data.name,
            email: data.email.toLowerCase(),
            emailVerified: false,
            role: data.makeAdmin ? 'admin' : 'user',
        });

        return { success: true, userId };
    } catch (error) {
        console.error("Error creating user:", error);
        return { success: false, message: "Failed to create user" };
    }
}

export async function searchUsers(query: string): Promise<{ id: string; name: string; email: string; image: string | null; role: string | null }[]> {
    if (!query || query.length < 2) return [];

    const adminUserIds = process.env.ADMIN_USER_IDS?.split(',').filter(Boolean) || [];

    const users = await db.query.user.findMany({
        where: (users, { or, ilike, and, ne, notInArray }) => {
            const searchCondition = or(
                ilike(users.name, `%${query}%`),
                ilike(users.email, `%${query}%`)
            );
            // Exclude users who are already admins
            const notAdminCondition = and(
                ne(users.role, 'admin'),
                adminUserIds.length > 0 ? notInArray(users.id, adminUserIds) : undefined
            );
            return and(searchCondition, notAdminCondition);
        },
        limit: 10,
    });

    return users.map(u => ({
        id: u.id,
        name: u.name,
        email: u.email,
        image: u.image,
        role: u.role,
    }));
}

export async function promoteToAdmin(userId: string): Promise<{ success: boolean; message?: string }> {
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
            return { success: false, message: "Only platform admins can promote users" };
        }

        // Check if user exists
        const targetUser = await db.query.user.findFirst({
            where: eq(user.id, userId),
        });

        if (!targetUser) {
            return { success: false, message: "User not found" };
        }

        // Check if already an admin
        const adminUserIds = process.env.ADMIN_USER_IDS?.split(',').filter(Boolean) || [];
        if (targetUser.role === 'admin' || adminUserIds.includes(userId)) {
            return { success: false, message: "User is already an admin" };
        }

        await db
            .update(user)
            .set({ role: 'admin' })
            .where(eq(user.id, userId));

        return { success: true };
    } catch (error) {
        console.error("Error promoting user:", error);
        return { success: false, message: "Failed to promote user" };
    }
}

// Types for users page
export interface PlatformAdmin {
    id: string;
    name: string;
    email: string;
    image: string | null;
    role: string | null;
    banned: boolean | null;
    createdAt: Date | string | null;
}

export interface OrganizationOwner {
    id: string;
    name: string;
    email: string;
    image: string | null;
    createdAt: Date | string | null;
    organizationId: string;
    organizationName: string;
    organizationSlug: string | null;
}

export async function getPlatformAdmins(): Promise<PlatformAdmin[]> {
    const adminUserIds = process.env.ADMIN_USER_IDS?.split(',').filter(Boolean) || [];

    // Get users with role 'admin' or in ADMIN_USER_IDS
    const admins = await db.query.user.findMany({
        where: (users, { or, eq, inArray }) => {
            const conditions = [eq(users.role, 'admin')];
            if (adminUserIds.length > 0) {
                conditions.push(inArray(users.id, adminUserIds));
            }
            return or(...conditions);
        },
    });

    return admins.map(u => ({
        id: u.id,
        name: u.name,
        email: u.email,
        image: u.image,
        role: u.role,
        banned: u.banned,
        createdAt: u.createdAt,
    }));
}

export async function getOrganizationOwners(): Promise<OrganizationOwner[]> {
    const owners = await db
        .select({
            id: user.id,
            name: user.name,
            email: user.email,
            image: user.image,
            createdAt: user.createdAt,
            organizationId: organization.id,
            organizationName: organization.name,
            organizationSlug: organization.slug,
        })
        .from(member)
        .innerJoin(user, eq(member.userId, user.id))
        .innerJoin(organization, eq(member.organizationId, organization.id))
        .where(eq(member.role, 'OWNER'));

    return owners;
}

export async function banUser(userId: string): Promise<{ success: boolean; message?: string }> {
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
            return { success: false, message: "Only platform admins can ban users" };
        }

        // Prevent self-ban
        if (userId === authSession.user.id) {
            return { success: false, message: "You cannot ban yourself" };
        }

        await db
            .update(user)
            .set({ banned: true, banExpires: null })
            .where(eq(user.id, userId));

        return { success: true };
    } catch (error) {
        console.error("Error banning user:", error);
        return { success: false, message: "Failed to ban user" };
    }
}

export async function unbanUser(userId: string): Promise<{ success: boolean; message?: string }> {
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
            return { success: false, message: "Only platform admins can unban users" };
        }

        await db
            .update(user)
            .set({ banned: false, banExpires: null })
            .where(eq(user.id, userId));

        return { success: true };
    } catch (error) {
        console.error("Error unbanning user:", error);
        return { success: false, message: "Failed to unban user" };
    }
}

export async function setUserRole(userId: string, role: string | null): Promise<{ success: boolean; message?: string }> {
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
            return { success: false, message: "Only platform admins can change user roles" };
        }

        // Prevent self-demotion if they're the only admin
        if (userId === authSession.user.id && role !== 'admin') {
            const adminCount = await db.query.user.findMany({
                where: (users, { eq }) => eq(users.role, 'admin'),
            });
            const adminUserIds = process.env.ADMIN_USER_IDS?.split(',').filter(Boolean) || [];

            // If this is the only admin (not in env list), prevent demotion
            if (adminCount.length <= 1 && !adminUserIds.includes(userId)) {
                return { success: false, message: "Cannot demote the last platform admin" };
            }
        }

        await db
            .update(user)
            .set({ role })
            .where(eq(user.id, userId));

        return { success: true };
    } catch (error) {
        console.error("Error setting user role:", error);
        return { success: false, message: "Failed to update user role" };
    }
}

export async function createOrganization(data: {
    name: string;
    slug: string;
    ownerEmail: string;
}): Promise<{ success: boolean; message?: string; organizationId?: string }> {
    try {
        // Verify caller is platform admin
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
            return { success: false, message: "Only platform admins can create organizations" };
        }

        // Check if slug is already taken
        const existingOrg = await db.query.organization.findFirst({
            where: eq(organization.slug, data.slug),
        });

        if (existingOrg) {
            return { success: false, message: "An organization with this slug already exists" };
        }

        // Find or create the owner user
        let ownerUser = await db.query.user.findFirst({
            where: eq(user.email, data.ownerEmail),
        });

        if (!ownerUser) {
            // Create the user with a placeholder - they'll need to set password via invite
            const [newUser] = await db
                .insert(user)
                .values({
                    id: crypto.randomUUID(),
                    email: data.ownerEmail,
                    name: data.ownerEmail.split("@")[0] ?? data.ownerEmail,
                    emailVerified: false,
                })
                .returning();
            if (!newUser) {
                return { success: false, message: "Failed to create owner user" };
            }
            ownerUser = newUser;
        }

        // Create the organization
        const [newOrg] = await db
            .insert(organization)
            .values({
                id: crypto.randomUUID(),
                name: data.name,
                slug: data.slug,
            })
            .returning();

        if (!newOrg) {
            return { success: false, message: "Failed to create organization" };
        }

        // Add the owner as a member with OWNER role
        await db.insert(member).values({
            id: crypto.randomUUID(),
            userId: ownerUser.id,
            organizationId: newOrg.id,
            role: "OWNER",
        });

        return { success: true, organizationId: newOrg.id };
    } catch (error) {
        console.error("Error creating organization:", error);
        return { success: false, message: "Failed to create organization" };
    }
}

