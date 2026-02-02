import { createAuthMiddleware } from "@repo/core/auth/middleware";

// Apps are served via proxy at localhost:3000/admin/*
const PROXY_BASE = process.env.NEXT_PUBLIC_AUTH_URL || "http://localhost:3000";

// Full admin role check happens in the dashboard layout
export const middleware = createAuthMiddleware({
    authBaseUrl: PROXY_BASE,
    appBaseUrl: PROXY_BASE,
    pathPrefix: "/admin", // Proxy path prefix
    publicPaths: ["/api/", "/auth/"],
});

export const config = {
    matcher: [
        "/((?!_next/static|_next/image|favicon.ico|.*\\..*$).*)",
    ],
};
