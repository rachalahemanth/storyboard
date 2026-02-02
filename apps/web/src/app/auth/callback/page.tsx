"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { getSessionTokens } from "@repo/core/auth/api";
import { storeTokens } from "@repo/core/auth/client";

const CALLBACK_URL_KEY = "auth_callback_url";

function CallbackHandler() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        async function handleCallback() {
            // Get callbackUrl from URL params or sessionStorage
            let callbackUrl = searchParams.get("callbackUrl");

            if (!callbackUrl && typeof window !== "undefined") {
                callbackUrl = sessionStorage.getItem(CALLBACK_URL_KEY);
            }

            // Clear stored callback
            if (typeof window !== "undefined") {
                sessionStorage.removeItem(CALLBACK_URL_KEY);
            }

            try {
                // Get JWT tokens from the current session
                const result = await getSessionTokens();

                if (!result.success || !result.accessToken || !result.refreshToken) {
                    setError(result.error || "Failed to get authentication tokens");
                    setStatus("error");
                    return;
                }

                // Store tokens locally
                storeTokens(result.accessToken, result.refreshToken);

                setStatus("success");

                // Redirect to callback URL with token, or to home
                if (callbackUrl) {
                    let targetUrl: URL;
                    try {
                        // Parse the callback URL (should be absolute now)
                        targetUrl = new URL(callbackUrl);
                    } catch {
                        // Fallback: treat as relative URL for current origin
                        targetUrl = new URL(callbackUrl, window.location.origin);
                    }

                    targetUrl.searchParams.set("token", result.accessToken);
                    window.location.href = targetUrl.toString();
                } else {
                    router.push("/");
                }
            } catch (err) {
                console.error("Auth callback error:", err);
                setError("An unexpected error occurred");
                setStatus("error");
            }
        }

        handleCallback();
    }, [searchParams, router]);

    return (
        <div className="min-h-screen flex items-center justify-center bg-background">
            <div className="text-center">
                {status === "loading" && (
                    <>
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4" />
                        <p className="text-muted-foreground">Completing sign in...</p>
                    </>
                )}
                {status === "success" && (
                    <>
                        <div className="text-green-500 text-2xl mb-4">✓</div>
                        <p className="text-muted-foreground">Redirecting...</p>
                    </>
                )}
                {status === "error" && (
                    <>
                        <div className="text-red-500 text-2xl mb-4">✗</div>
                        <p className="text-red-500 mb-4">{error}</p>
                        <a href="/auth/sign-in" className="text-primary underline">
                            Try signing in again
                        </a>
                    </>
                )}
            </div>
        </div>
    );
}

export default function AuthCallbackPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center bg-background">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
            </div>
        }>
            <CallbackHandler />
        </Suspense>
    );
}
