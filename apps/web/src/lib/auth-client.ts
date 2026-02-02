import { createAppAuthClient } from "@repo/core/auth/client";

// Server-side uses internal URL, client-side uses public URL
const getAuthBaseURL = () => {
    if (typeof window === "undefined") {
        // Server-side: use internal URL (same container)
        return process.env.INTERNAL_AUTH_URL || "http://localhost:3000";
    }
    // Client-side: use public URL
    return process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
};

export const authClient = createAppAuthClient({
    baseURL: getAuthBaseURL(),
    basePath: "/api/auth",
});

export const {
    signIn,
    signOut,
    signUp,
    useSession,
    organization,
    admin,
} = authClient;
