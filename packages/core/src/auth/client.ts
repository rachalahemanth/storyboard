import { organizationClient, adminClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export type AuthClientConfig = {
    baseURL: string;
    basePath?: string;
};

// =============================================================================
// TOKEN STORAGE (Client-side only)
// =============================================================================

const ACCESS_TOKEN_KEY = "auth_access_token";
const REFRESH_TOKEN_KEY = "auth_refresh_token";

/**
 * Store authentication tokens in localStorage.
 * Call this after successful sign-in.
 */
export function storeTokens(accessToken: string, refreshToken: string): void {
    if (typeof window === "undefined") return;
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

/**
 * Get the stored access token.
 */
export function getAccessToken(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(ACCESS_TOKEN_KEY);
}

/**
 * Get the stored refresh token.
 */
export function getRefreshToken(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(REFRESH_TOKEN_KEY);
}

/**
 * Clear stored tokens (for sign-out).
 */
export function clearTokens(): void {
    if (typeof window === "undefined") return;
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
}

/**
 * Update just the access token (after refresh or org switch).
 */
export function updateAccessToken(accessToken: string): void {
    if (typeof window === "undefined") return;
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
}

// =============================================================================
// AUTH FETCH
// =============================================================================

/**
 * Fetch wrapper that automatically includes the auth token.
 * Use this for all authenticated API calls.
 */
export async function authFetch(
    url: string,
    options: RequestInit = {}
): Promise<Response> {
    const token = getAccessToken();

    const headers = new Headers(options.headers);
    if (token) {
        headers.set("Authorization", `Bearer ${token}`);
    }

    return fetch(url, {
        ...options,
        headers,
    });
}

/**
 * Build a URL with the auth token as a query parameter.
 * Use this for cross-app navigation.
 *
 * @example
 * window.location.href = buildAuthUrl("http://localhost:3001/dashboard");
 */
export function buildAuthUrl(targetUrl: string): string {
    const token = getAccessToken();
    if (!token) return targetUrl;

    const url = new URL(targetUrl);
    url.searchParams.set("token", token);
    return url.toString();
}

/**
 * Extract and store token from URL (for cross-app auth).
 * Call this in your app's layout or auth callback page.
 * Returns true if a token was found and stored.
 */
export function handleAuthCallback(): boolean {
    if (typeof window === "undefined") return false;

    const url = new URL(window.location.href);
    const token = url.searchParams.get("token");

    if (token) {
        // Store the token
        localStorage.setItem(ACCESS_TOKEN_KEY, token);

        // Clean up URL
        url.searchParams.delete("token");
        window.history.replaceState({}, "", url.toString());

        return true;
    }

    return false;
}

// =============================================================================
// BETTER AUTH CLIENT (for backwards compatibility)
// =============================================================================

/**
 * Create an auth client configured for a specific app
 * Each app should call this with its own baseURL and basePath
 *
 * @example
 * // In apps/admin/src/lib/auth-client.ts
 * export const authClient = createAppAuthClient({
 *   baseURL: "http://localhost:3002",
 *   basePath: "/admin/api/auth"
 * });
 */
export function createAppAuthClient(config: AuthClientConfig) {
    return createAuthClient({
        baseURL: config.baseURL,
        basePath: config.basePath,
        plugins: [
            adminClient(),
            organizationClient({
                dynamicAccessControl: {
                    enabled: true,
                },
            })
        ]
    });
}

// Default client for backwards compatibility (uses env var)
export const authClient = createAuthClient({
    baseURL: process.env.BETTER_AUTH_URL || "",
    plugins: [
        adminClient(),
        organizationClient({
            dynamicAccessControl: {
                enabled: true,
            },
        })
    ]
});