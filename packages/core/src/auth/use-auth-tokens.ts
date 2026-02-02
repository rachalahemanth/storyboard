"use client";

import { useEffect, useCallback, useState } from "react";
import {
    storeTokens,
    getAccessToken,
    getRefreshToken,
    clearTokens,
    updateAccessToken,
    handleAuthCallback,
    buildAuthUrl,
} from "./client";
import { isTokenExpired, decodeToken, type AuthTokenPayload } from "./jwt";

// Server actions - imported dynamically to avoid bundling server code
type GetSessionTokensResult = {
    success: boolean;
    accessToken?: string;
    refreshToken?: string;
    error?: string;
    user?: { id: string; email: string; name: string };
    organizationId?: string | null;
    role?: string;
    isAdmin?: boolean;
};

type RefreshTokensResult = {
    success: boolean;
    accessToken?: string;
    error?: string;
};

interface UseAuthTokensOptions {
    /**
     * Server action to get tokens from session.
     * Import this from @repo/core/auth/api
     */
    getSessionTokens: () => Promise<GetSessionTokensResult>;

    /**
     * Server action to refresh tokens.
     * Import this from @repo/core/auth/api
     */
    refreshTokens: (refreshToken: string) => Promise<RefreshTokensResult>;

    /**
     * Called when tokens are successfully initialized or refreshed.
     */
    onTokensReady?: (payload: AuthTokenPayload) => void;

    /**
     * Called when authentication fails (no session, invalid tokens).
     */
    onAuthError?: (error: string) => void;

    /**
     * Automatically fetch tokens on mount if not present.
     * Default: true
     */
    autoFetch?: boolean;
}

interface UseAuthTokensReturn {
    /**
     * Whether tokens are being loaded/refreshed.
     */
    isLoading: boolean;

    /**
     * Whether the user is authenticated (has valid tokens).
     */
    isAuthenticated: boolean;

    /**
     * Decoded token payload (user info, org, role).
     */
    payload: AuthTokenPayload | null;

    /**
     * Fetch tokens from the current session.
     * Call this after successful sign-in.
     */
    fetchTokens: () => Promise<boolean>;

    /**
     * Refresh the access token using the stored refresh token.
     */
    refreshAccessToken: () => Promise<boolean>;

    /**
     * Clear all tokens (sign out).
     */
    signOut: () => void;

    /**
     * Build a URL with the auth token for cross-app navigation.
     */
    buildCrossAppUrl: (targetUrl: string) => string;

    /**
     * Get the current access token.
     */
    getToken: () => string | null;
}

/**
 * React hook for managing JWT authentication tokens.
 *
 * @example
 * ```tsx
 * import { useAuthTokens } from "@repo/core/auth/use-auth-tokens";
 * import { getSessionTokens, refreshTokens } from "@repo/core/auth/api";
 *
 * function App() {
 *   const { isAuthenticated, payload, fetchTokens, signOut } = useAuthTokens({
 *     getSessionTokens,
 *     refreshTokens,
 *   });
 *
 *   // After Better Auth sign-in succeeds:
 *   useEffect(() => {
 *     if (sessionChanged) {
 *       fetchTokens();
 *     }
 *   }, [sessionChanged]);
 *
 *   // Navigate to another app:
 *   const goToAdmin = () => {
 *     window.location.href = buildCrossAppUrl("http://localhost:3001/dashboard");
 *   };
 * }
 * ```
 */
export function useAuthTokens(options: UseAuthTokensOptions): UseAuthTokensReturn {
    const { getSessionTokens, refreshTokens, onTokensReady, onAuthError, autoFetch = true } = options;

    const [isLoading, setIsLoading] = useState(true);
    const [payload, setPayload] = useState<AuthTokenPayload | null>(null);

    // Check for token in URL (cross-app navigation)
    useEffect(() => {
        const tokenFromUrl = handleAuthCallback();
        if (tokenFromUrl) {
            // Token was extracted from URL and stored
            const token = getAccessToken();
            if (token) {
                const decoded = decodeToken(token);
                if (decoded && !isTokenExpired(token)) {
                    setPayload(decoded);
                    setIsLoading(false);
                    onTokensReady?.(decoded);
                    return;
                }
            }
        }
    }, [onTokensReady]);

    // Initialize: check for existing valid tokens
    useEffect(() => {
        const token = getAccessToken();
        if (token && !isTokenExpired(token)) {
            const decoded = decodeToken(token);
            if (decoded) {
                setPayload(decoded);
                setIsLoading(false);
                return;
            }
        }

        // Try refresh token
        const refresh = getRefreshToken();
        if (refresh && !isTokenExpired(refresh)) {
            refreshTokens(refresh).then((result) => {
                if (result.success && result.accessToken) {
                    updateAccessToken(result.accessToken);
                    const decoded = decodeToken(result.accessToken);
                    if (decoded) {
                        setPayload(decoded);
                        onTokensReady?.(decoded);
                    }
                } else if (autoFetch) {
                    // Try fetching from session
                    fetchTokensInternal();
                } else {
                    setIsLoading(false);
                }
            });
            return;
        }

        // No valid tokens, try fetching from session
        if (autoFetch) {
            fetchTokensInternal();
        } else {
            setIsLoading(false);
        }
    }, []);

    const fetchTokensInternal = useCallback(async (): Promise<boolean> => {
        setIsLoading(true);
        try {
            const result = await getSessionTokens();
            if (result.success && result.accessToken && result.refreshToken) {
                storeTokens(result.accessToken, result.refreshToken);
                const decoded = decodeToken(result.accessToken);
                if (decoded) {
                    setPayload(decoded);
                    onTokensReady?.(decoded);
                    return true;
                }
            } else {
                onAuthError?.(result.error || "Failed to get tokens");
            }
        } catch (error) {
            onAuthError?.("Failed to fetch tokens");
        } finally {
            setIsLoading(false);
        }
        return false;
    }, [getSessionTokens, onTokensReady, onAuthError]);

    const refreshAccessTokenFn = useCallback(async (): Promise<boolean> => {
        const refresh = getRefreshToken();
        if (!refresh) {
            onAuthError?.("No refresh token");
            return false;
        }

        try {
            const result = await refreshTokens(refresh);
            if (result.success && result.accessToken) {
                updateAccessToken(result.accessToken);
                const decoded = decodeToken(result.accessToken);
                if (decoded) {
                    setPayload(decoded);
                    onTokensReady?.(decoded);
                    return true;
                }
            } else {
                onAuthError?.(result.error || "Failed to refresh token");
            }
        } catch (error) {
            onAuthError?.("Failed to refresh token");
        }
        return false;
    }, [refreshTokens, onTokensReady, onAuthError]);

    const signOut = useCallback(() => {
        clearTokens();
        setPayload(null);
    }, []);

    const buildCrossAppUrl = useCallback((targetUrl: string): string => {
        return buildAuthUrl(targetUrl);
    }, []);

    const getToken = useCallback((): string | null => {
        return getAccessToken();
    }, []);

    return {
        isLoading,
        isAuthenticated: !!payload,
        payload,
        fetchTokens: fetchTokensInternal,
        refreshAccessToken: refreshAccessTokenFn,
        signOut,
        buildCrossAppUrl,
        getToken,
    };
}

// Re-export client utilities for convenience
export { handleAuthCallback, buildAuthUrl, getAccessToken, clearTokens } from "./client";
