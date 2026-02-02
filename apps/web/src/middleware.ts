import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const PUBLIC_PATHS = [
  "/auth",
  "/api/auth",
  "/_next",
  "/favicon.ico",
];

// Internal service URLs
const TALENT_SERVICE_URL = process.env.TALENT_SERVICE_URL || "http://localhost:3001";
const ADMIN_SERVICE_URL = process.env.ADMIN_SERVICE_URL || "http://localhost:3002";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Rewrite Talent app requests (including static files)
  if (pathname.startsWith("/talent")) {
    // Streaming endpoints are handled by local route handlers (not rewritten)
    // This avoids buffering issues with NextResponse.rewrite()
    const STREAMING_ENDPOINTS = ["/talent/api/ai/command"];
    if (STREAMING_ENDPOINTS.some(ep => pathname.startsWith(ep))) {
      return NextResponse.next();
    }

    // Static files don't need auth check
    const isStaticFile = pathname.startsWith("/talent/_next");

    if (!isStaticFile) {
      // Check for session cookie for non-static routes
      const sessionCookie =
        request.cookies.get("better-auth.session_token") ||
        request.cookies.get("__Secure-better-auth.session_token");

      if (!sessionCookie) {
        const signInUrl = new URL("/auth/sign-in", request.url);
        signInUrl.searchParams.set("callbackUrl", pathname);
        return NextResponse.redirect(signInUrl);
      }
    }

    const url = new URL(pathname + request.nextUrl.search, TALENT_SERVICE_URL);
    return NextResponse.rewrite(url);
  }

  // Rewrite Admin app requests (including static files)
  if (pathname.startsWith("/admin")) {
    const isStaticFile = pathname.startsWith("/admin/_next");

    if (!isStaticFile) {
      const sessionCookie =
        request.cookies.get("better-auth.session_token") ||
        request.cookies.get("__Secure-better-auth.session_token");

      if (!sessionCookie) {
        const signInUrl = new URL("/auth/sign-in", request.url);
        signInUrl.searchParams.set("callbackUrl", pathname);
        return NextResponse.redirect(signInUrl);
      }
    }

    const url = new URL(pathname + request.nextUrl.search, ADMIN_SERVICE_URL);
    return NextResponse.rewrite(url);
  }

  // Allow public paths
  if (PUBLIC_PATHS.some(path => pathname.startsWith(path))) {
    return NextResponse.next();
  }

  // Allow static files for web app
  if (pathname.includes(".")) {
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};