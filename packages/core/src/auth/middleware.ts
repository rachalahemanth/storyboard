import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export interface AuthMiddlewareConfig {
    /**
     * Base URL for the auth service (sign-in page)
     * @default process.env.NEXT_PUBLIC_AUTH_URL || "http://localhost:3000"
     */
    authBaseUrl?: string;

    /**
     * Base URL for this app (used for constructing callback URLs)
     * @default uses request origin
     */
    appBaseUrl?: string;

    /**
     * Path prefix for this app (for proxy setups).
     * E.g., "/ta" if app is served at localhost:3000/ta/*
     * @default ""
     */
    pathPrefix?: string;

    /**
     * Paths that don't require authentication
     * @default ["/api/", "/auth/"]
     */
    publicPaths?: string[];

    /**
     * Cookie name for Better Auth session
     * @default "better-auth.session_token"
     */
    sessionCookieName?: string;

    /**
     * Path to redirect to after sign-in
     * Uses the original URL as callbackUrl
     */
    signInPath?: string;
}

const defaultConfig = {
    authBaseUrl: process.env.NEXT_PUBLIC_AUTH_URL || "http://localhost:3000",
    appBaseUrl: undefined as string | undefined, // Will use request origin if not set
    pathPrefix: "", // For proxy setups, e.g., "/ta"
    publicPaths: ["/api/", "/auth/"],
    sessionCookieName: "better-auth.session_token",
    signInPath: "/auth/sign-in",
};

/**
 * Create an auth middleware for Next.js apps.
 * Checks for JWT token (in URL or header) or session cookie.
 *
 * @example
 * ```ts
 * // middleware.ts
 * import { createAuthMiddleware } from "@repo/core/auth/middleware";
 *
 * export const middleware = createAuthMiddleware({
 *     authBaseUrl: "http://localhost:3000",
 *     publicPaths: ["/api/public", "/health"],
 * });
 *
 * export const config = {
 *     matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*$).*)"],
 * };
 * ```
 */
export function createAuthMiddleware(config: AuthMiddlewareConfig = {}) {
    const mergedConfig = { ...defaultConfig, ...config };
    const {
        authBaseUrl,
        appBaseUrl,
        pathPrefix,
        publicPaths,
        sessionCookieName,
        signInPath,
    } = mergedConfig;

    return function middleware(request: NextRequest): NextResponse {
        const { pathname } = request.nextUrl;

        // Allow public paths
        if (publicPaths.some(path => pathname.startsWith(path))) {
            return NextResponse.next();
        }

        // Check for JWT token in URL (cross-app navigation)
        const tokenFromUrl = request.nextUrl.searchParams.get("token");
        if (tokenFromUrl) {
            // Token in URL - let the client-side handleAuthCallback() store it
            return NextResponse.next();
        }

        // Check for JWT token in Authorization header (API calls)
        const authHeader = request.headers.get("authorization");
        if (authHeader?.startsWith("Bearer ")) {
            return NextResponse.next();
        }

        // Check for session cookie (Better Auth fallback)
        const sessionCookie = request.cookies.get(sessionCookieName) || request.cookies.get("__Secure-better-auth.session_token");
        if (sessionCookie) {
            return NextResponse.next();
        }

        // No auth found - redirect to sign in
        const signInUrl = new URL(signInPath, authBaseUrl);

        // Construct full callback URL
        // Use appBaseUrl if provided, otherwise extract from request
        const baseUrl = appBaseUrl || `${request.nextUrl.protocol}//${request.nextUrl.host}`;

        // Add path prefix for proxy setups (e.g., /ta, /admin)
        const fullPath = pathPrefix
            ? `${pathPrefix}${request.nextUrl.pathname}${request.nextUrl.search}`
            : `${request.nextUrl.pathname}${request.nextUrl.search}`;

        const callbackUrl = new URL(fullPath, baseUrl);
        signInUrl.searchParams.set("callbackUrl", callbackUrl.toString());

        return NextResponse.redirect(signInUrl);
    };
}

/**
 * Default auth middleware with standard configuration.
 * Use createAuthMiddleware() for custom configuration.
 */
export const authMiddleware = createAuthMiddleware();
