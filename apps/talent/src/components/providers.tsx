"use client";

import { AuthUIProvider } from "@daveyplate/better-auth-ui";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useCallback, createContext, useContext } from "react";
import { authClient, clearTokens } from "@/lib/auth-client";
import { useAuthTokens, handleAuthCallback } from "@repo/core/auth/use-auth-tokens";
import { getSessionTokens, refreshTokens } from "@repo/core/auth/api";

const AUTH_BASE_URL = process.env.NEXT_PUBLIC_AUTH_URL || "http://localhost:3000";

// Context to share token fetching across components
const AuthTokenContext = createContext<{
    fetchTokens: () => Promise<boolean>;
    signOut: () => void;
} | null>(null);

export const useAuthToken = () => {
    const ctx = useContext(AuthTokenContext);
    if (!ctx) throw new Error("useAuthToken must be used within Providers");
    return ctx;
};

function AuthTokenManager({
    children,
    onSessionChange,
}: {
    children: React.ReactNode;
    onSessionChange?: () => void;
}) {
    const { fetchTokens, signOut, isAuthenticated } = useAuthTokens({
        getSessionTokens,
        refreshTokens,
        autoFetch: true,
    });

    // Handle token from URL (cross-app navigation)
    useEffect(() => {
        const hadToken = handleAuthCallback();
        if (hadToken) {
            // Token was in URL, trigger refresh
            onSessionChange?.();
        }
    }, [onSessionChange]);

    const handleSignOut = useCallback(() => {
        clearTokens();
        signOut();
    }, [signOut]);

    return (
        <AuthTokenContext.Provider value={{ fetchTokens, signOut: handleSignOut }}>
            {children}
        </AuthTokenContext.Provider>
    );
}

export function Providers({ children }: { children: React.ReactNode }) {
    const router = useRouter();

    const handleSessionChange = useCallback(() => {
        router.refresh();
    }, [router]);

    return (
        <AuthUIProvider
            authClient={authClient}
            navigate={(path) => router.push(path)}
            replace={(path) => router.replace(path)}
            Link={Link}
            onSessionChange={handleSessionChange}
            viewPaths={{
                SIGN_IN: `${AUTH_BASE_URL}/auth/sign-in`,
                SIGN_UP: `${AUTH_BASE_URL}/auth/sign-up`,
                FORGOT_PASSWORD: `${AUTH_BASE_URL}/auth/forgot-password`,
                RESET_PASSWORD: `${AUTH_BASE_URL}/auth/reset-password`,
            }}
        >
            <AuthTokenManager onSessionChange={handleSessionChange}>
                {children}
            </AuthTokenManager>
        </AuthUIProvider>
    );
}
