import { db } from "../db/client";
import {
  user,
  session,
  account,
  verification,
  organization as organizationTable,
  member,
  invitation,
  organizationRole,
  authEvent,
} from "../db/schema/auth";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";

import OrganizationInvitationEmail from "@repo/ui/components/emails/organization-invitation";
import ForgotPasswordEmail from "@repo/ui/components/emails/reset-password";
import VerifyEmail from "@repo/ui/components/emails/verify-email";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { organization, admin as adminPlugin } from "better-auth/plugins";
import nodemailer from "nodemailer";
import { render } from "@react-email/render";
import { ac, admin, member as memberRole, owner } from "./permissions";

// Configure Gmail SMTP transporter (lazy initialization)
const getTransporter = () => {
    return nodemailer.createTransport({
        service: "gmail",
        auth: {
            user: process.env.GMAIL_USER,
            pass: process.env.GMAIL_APP_PASSWORD,
        },
    });
};

const appUrl = process.env.BETTER_AUTH_BASE_URL || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

// Helper function to log auth events
export async function logAuthEvent(
    eventType: string,
    userId: string | null,
    metadata?: Record<string, unknown>,
    ipAddress?: string | null,
    userAgent?: string | null
) {
    try {
        await db.insert(authEvent).values({
            id: nanoid(),
            eventType,
            userId,
            ipAddress: ipAddress || null,
            userAgent: userAgent || null,
            metadata: metadata || null,
        });
    } catch (error) {
        console.error('Failed to log auth event:', error);
    }
}

export const auth = betterAuth({
    baseURL: appUrl,
    trustedOrigins: process.env.TRUSTED_ORIGINS?.split(',').map(origin => origin.trim()) || [
        "http://localhost:3000",
        "http://localhost:3001",
        "http://localhost:3002",
    ],
    emailVerification: {
        sendVerificationEmail: async ({ user, url }) => {
            const html = await render(VerifyEmail({ username: user.name, verifyUrl: url }));
            const transporter = getTransporter();
            await transporter.sendMail({
                from: process.env.GMAIL_USER,
                to: user.email,
                subject: "Verify your email",
                html,
            });
        },
        sendOnSignUp: false,
    },
    emailAndPassword: {
        enabled: true,
        sendResetPassword: async ({ user, url }) => {
            const html = await render(ForgotPasswordEmail({ username: user.name, resetUrl: url, userEmail: user.email }));
            const transporter = getTransporter();
            await transporter.sendMail({
                from: process.env.GMAIL_USER,
                to: user.email,
                subject: "Reset your password",
                html,
            });
        },
        requireEmailVerification: false,
        // Disable public sign-up - invite-only
        autoSignIn: false,
    },
    // advanced: {
    //     // Disable public registration
    //     disableSignUp: true,
    // },
    databaseHooks: {
        session: {
            create: {
                before: async (session) => {
                    try {
                        // Check if user is platform admin (role === 'admin' or in adminUserIds)
                        const [currentUser] = await db
                            .select()
                            .from(user)
                            .where(eq(user.id, session.userId))
                            .limit(1);

                        const adminUserIds = process.env.ADMIN_USER_IDS?.split(',').filter(Boolean) || [];
                        const isAdmin = currentUser?.role === 'admin' || adminUserIds.includes(session.userId);

                        // Platform admins don't need organization membership
                        if (isAdmin) {
                            // Get the first organization to set as default (using core API)
                            const [firstOrg] = await db
                                .select()
                                .from(organizationTable)
                                .orderBy(organizationTable.name)
                                .limit(1);

                            return {
                                data: {
                                    ...session,
                                    activeOrganizationId: firstOrg?.id || null,
                                }
                            };
                        }

                        // Get user's organization membership (using core API)
                        const [membership] = await db
                            .select()
                            .from(member)
                            .where(eq(member.userId, session.userId))
                            .limit(1);

                        // Allow users without membership to log in (they can accept invitations)
                        return {
                            data: {
                                ...session,
                                activeOrganizationId: membership?.organizationId || null,
                            }
                        }
                    } catch (error) {
                        console.error('Session creation error:', error)
                        throw error;
                    }
                },
                after: async (session) => {
                    // Log sign-in event
                    await logAuthEvent(
                        'sign_in',
                        session.userId,
                        { sessionId: session.id },
                        session.ipAddress,
                        session.userAgent
                    );
                }
            },
            delete: {
                after: async (session) => {
                    // Log sign-out event
                    await logAuthEvent(
                        'sign_out',
                        session.userId,
                        { sessionId: session.id },
                        session.ipAddress,
                        session.userAgent
                    );
                }
            }
        },
    },
    database: drizzleAdapter(db, {
        provider: "pg",
        schema: {
            user,
            session,
            account,
            verification,
            organization: organizationTable,
            member,
            invitation,
            organizationRole,
        },
    }),
    plugins: [
        adminPlugin({
            adminUserIds: process.env.ADMIN_USER_IDS?.split(',').filter(Boolean) || [],
        }),
        organization({
            ac,
            dynamicAccessControl: {
                enabled: true,
                maximumRolesPerOrganization: 5,
            },
            async sendInvitationEmail(data) {
                const inviteLink = `${appUrl}/accept-invitation/${data.id}`

                const html = await render(OrganizationInvitationEmail({
                    email: data.email,
                    invitedByUsername: data.inviter.user.name,
                    invitedByEmail: data.inviter.user.email,
                    teamName: data.organization.name,
                    inviteLink
                }));

                const transporter = getTransporter();
                await transporter.sendMail({
                    from: process.env.GMAIL_USER,
                    to: data.email,
                    subject: "You've been invited to join our organization",
                    html,
                });
            },
            roles: {
                // Default system roles (uppercase to match DB enum)
                OWNER: owner,
                ADMIN: admin,
                MEMBER: memberRole,
            }
        }),
        nextCookies()
    ],
    session: {
        expiresIn: 7 * 24 * 60 * 60, // 7 days total session duration
        updateAge: 60 * 60, // Refresh session every hour of activity
        cookieCache: {
            enabled: true,
            maxAge: 5 * 60, // 5 minute cookie cache
        },
    },
    advanced: {
        // Set cookie domain to work across subdomains (e.g., ".azntai.com")
        cookiePrefix: "better-auth",
        ...(process.env.AUTH_COOKIE_DOMAIN && {
            cookies: {
                sessionToken: {
                    attributes: {
                        domain: process.env.AUTH_COOKIE_DOMAIN,
                    },
                },
            },
        }),
    },
});

// Re-export JWT utilities for convenience
export {
    signAccessToken,
    signRefreshToken,
    signTokenPair,
    verifyAccessToken,
    verifyRefreshToken,
    extractBearerToken,
    decodeToken,
    isTokenExpired,
    type AuthTokenPayload,
} from "./jwt";

// Re-export middleware
export { createAuthMiddleware, authMiddleware } from "./middleware";
