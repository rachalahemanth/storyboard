import { NextResponse } from "next/server";
import { getCurrentUser } from "../auth/actions";

// =============================================================================
// TYPES
// =============================================================================

export interface AuthContext {
  user: {
    id: string;
    name: string;
    email: string;
  };
  organizationId: string;
  userId: string;
  isAdmin: boolean;
  role: string;
}

export interface AdminAuthContext extends AuthContext {
  isAdmin: true;
}

type AuthHandler<T extends AuthContext = AuthContext> = (
  request: Request,
  context: T
) => Promise<Response>;

// =============================================================================
// API ROUTE WRAPPERS
// =============================================================================

/**
 * Wrap an API route handler with authentication.
 * Returns 401 if not authenticated or no organization context.
 *
 * @example
 * ```ts
 * // app/api/data/route.ts
 * import { withAuth } from "@repo/core/platform/api";
 *
 * export const POST = withAuth(async (request, { organizationId, user }) => {
 *   // Already authenticated, org context available
 *   const data = await request.json();
 *   return NextResponse.json({ success: true });
 * });
 * ```
 */
export function withAuth(handler: AuthHandler): (request: Request) => Promise<Response> {
  return async (request: Request) => {
    try {
      const userContext = await getCurrentUser();

      if (!userContext?.currentUser) {
        return NextResponse.json(
          { error: "Unauthorized - authentication required" },
          { status: 401 }
        );
      }

      if (!userContext.organizationId) {
        return NextResponse.json(
          { error: "Unauthorized - no organization context" },
          { status: 401 }
        );
      }

      const authContext: AuthContext = {
        user: {
          id: userContext.currentUser.id,
          name: userContext.currentUser.name,
          email: userContext.currentUser.email,
        },
        organizationId: userContext.organizationId,
        userId: userContext.currentUser.id,
        isAdmin: userContext.isAdmin,
        role: userContext.role,
      };

      return handler(request, authContext);
    } catch (error) {
      console.error("Auth error in API route:", error);
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }
  };
}

/**
 * Wrap an API route handler with platform admin authentication.
 * Returns 401 if not authenticated, 403 if not a platform admin.
 *
 * @example
 * ```ts
 * // app/api/admin/users/route.ts
 * import { withAdminAuth } from "@repo/core/platform/api";
 *
 * export const POST = withAdminAuth(async (request, { user }) => {
 *   // Only platform admins can reach here
 *   return NextResponse.json({ success: true });
 * });
 * ```
 */
export function withAdminAuth(
  handler: AuthHandler<AdminAuthContext>
): (request: Request) => Promise<Response> {
  return async (request: Request) => {
    try {
      const userContext = await getCurrentUser();

      if (!userContext?.currentUser) {
        return NextResponse.json(
          { error: "Unauthorized - authentication required" },
          { status: 401 }
        );
      }

      if (!userContext.isAdmin) {
        return NextResponse.json(
          { error: "Forbidden - platform admin required" },
          { status: 403 }
        );
      }

      const authContext: AdminAuthContext = {
        user: {
          id: userContext.currentUser.id,
          name: userContext.currentUser.name,
          email: userContext.currentUser.email,
        },
        organizationId: userContext.organizationId || "",
        userId: userContext.currentUser.id,
        isAdmin: true,
        role: "PLATFORM_ADMIN",
      };

      return handler(request, authContext);
    } catch (error) {
      console.error("Auth error in admin API route:", error);
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }
  };
}

/**
 * Wrap an API route handler with optional authentication.
 * Provides auth context if available, null otherwise.
 *
 * @example
 * ```ts
 * // app/api/public/route.ts
 * import { withOptionalAuth } from "@repo/core/platform/api";
 *
 * export const GET = withOptionalAuth(async (request, authContext) => {
 *   if (authContext) {
 *     // User is logged in
 *     return NextResponse.json({ user: authContext.user });
 *   }
 *   // Public access
 *   return NextResponse.json({ guest: true });
 * });
 * ```
 */
export function withOptionalAuth(
  handler: (request: Request, context: AuthContext | null) => Promise<Response>
): (request: Request) => Promise<Response> {
  return async (request: Request) => {
    try {
      const userContext = await getCurrentUser();

      if (!userContext?.currentUser || !userContext.organizationId) {
        return handler(request, null);
      }

      const authContext: AuthContext = {
        user: {
          id: userContext.currentUser.id,
          name: userContext.currentUser.name,
          email: userContext.currentUser.email,
        },
        organizationId: userContext.organizationId,
        userId: userContext.currentUser.id,
        isAdmin: userContext.isAdmin,
        role: userContext.role,
      };

      return handler(request, authContext);
    } catch {
      // Auth failed, continue as unauthenticated
      return handler(request, null);
    }
  };
}
