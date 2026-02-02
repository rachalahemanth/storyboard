"use client";

import { AuthUIProvider } from "@daveyplate/better-auth-ui";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useCallback, Suspense } from "react";
import { Toaster } from "sonner";
import { authClient } from "@/lib/auth-client";
import { useAuthTokens, handleAuthCallback } from "@repo/core/auth/use-auth-tokens";
import { getSessionTokens, refreshTokens } from "@repo/core/auth/api";

const CALLBACK_URL_KEY = "auth_callback_url";

function AuthTokenManager({ children }: { children: React.ReactNode }) {
    const { fetchTokens } = useAuthTokens({
        getSessionTokens,
        refreshTokens,
        autoFetch: true,
    });

    // Handle token from URL (cross-app navigation)
    useEffect(() => {
        handleAuthCallback();
    }, []);

    // Store callbackUrl in sessionStorage when on auth pages
    useEffect(() => {
        if (typeof window !== "undefined") {
            const url = new URL(window.location.href);
            const callbackUrl = url.searchParams.get("callbackUrl");
            if (callbackUrl) {
                sessionStorage.setItem(CALLBACK_URL_KEY, callbackUrl);
            }
        }
    }, []);

    return <>{children}</>;
}

function ProvidersInner({ children }: { children: React.ReactNode }) {
    const router = useRouter();

    const handleNavigate = useCallback((path: string) => {
        router.push(path);
    }, [router]);

    const handleSessionChange = useCallback(() => {
        // After sign-in, redirect to callback page
        if (typeof window !== "undefined") {
            // Get callbackUrl from sessionStorage or URL
            const storedCallback = sessionStorage.getItem(CALLBACK_URL_KEY);
            const urlCallback = new URL(window.location.href).searchParams.get("callbackUrl");
            const callbackUrl = storedCallback || urlCallback;

            if (callbackUrl) {
                // Redirect to callback page with the stored URL
                window.location.href = `/auth/callback?callbackUrl=${encodeURIComponent(callbackUrl)}`;
                return;
            }
        }
        router.refresh();
    }, [router]);

    return (
        <AuthUIProvider
            authClient={authClient}
            navigate={handleNavigate}
            replace={(path) => router.replace(path)}
            Link={Link}
            onSessionChange={handleSessionChange}
            signUp={false}
            viewPaths={{
                SIGN_IN: "/auth/sign-in",
                SIGN_UP: "/auth/sign-up",
                FORGOT_PASSWORD: "/auth/forgot-password",
                RESET_PASSWORD: "/auth/reset-password",
                CALLBACK: "/",
            }}
        >
            <AuthTokenManager>
                {children}
            </AuthTokenManager>
            <Toaster position="top-right" richColors />
        </AuthUIProvider>
    );
}

export function Providers({ children }: { children: React.ReactNode }) {
    return (
        <Suspense fallback={null}>
            <ProvidersInner>{children}</ProvidersInner>
        </Suspense>
    );
}
