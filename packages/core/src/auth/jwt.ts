import { SignJWT, jwtVerify } from "jose";

// =============================================================================
// TYPES
// =============================================================================

export interface AuthTokenPayload {
  /** User ID */
  sub: string;
  /** User email */
  email: string;
  /** User display name */
  name: string;
  /** Active organization ID (null if platform admin without org) */
  orgId: string | null;
  /** User's role in the organization or PLATFORM_ADMIN */
  role: string;
  /** Whether user is a platform admin */
  isAdmin: boolean;
  /** Token issued at (set automatically) */
  iat?: number;
  /** Token expiration (set automatically) */
  exp?: number;
}

export interface RefreshTokenPayload {
  /** User ID */
  sub: string;
  /** Token type identifier */
  type: "refresh";
  /** Token issued at */
  iat?: number;
  /** Token expiration */
  exp?: number;
}

// =============================================================================
// CONFIG
// =============================================================================

const getSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is required");
  }
  return new TextEncoder().encode(secret);
};

const ACCESS_TOKEN_EXPIRY = "1d"; // Short-lived access token
const REFRESH_TOKEN_EXPIRY = "7d"; // Longer-lived refresh token

// =============================================================================
// TOKEN GENERATION
// =============================================================================

/**
 * Generate an access token with user and organization context.
 * This token is used for API authentication.
 */
export async function signAccessToken(
  payload: Omit<AuthTokenPayload, "iat" | "exp">
): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(ACCESS_TOKEN_EXPIRY)
    .sign(getSecret());
}

/**
 * Generate a refresh token for obtaining new access tokens.
 */
export async function signRefreshToken(userId: string): Promise<string> {
  return new SignJWT({ sub: userId, type: "refresh" as const })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(REFRESH_TOKEN_EXPIRY)
    .sign(getSecret());
}

/**
 * Generate both access and refresh tokens.
 */
export async function signTokenPair(
  payload: Omit<AuthTokenPayload, "iat" | "exp">
): Promise<{ accessToken: string; refreshToken: string }> {
  const [accessToken, refreshToken] = await Promise.all([
    signAccessToken(payload),
    signRefreshToken(payload.sub),
  ]);
  return { accessToken, refreshToken };
}

// =============================================================================
// TOKEN VERIFICATION
// =============================================================================

/**
 * Verify and decode an access token.
 * Returns the payload if valid, null if invalid or expired.
 */
export async function verifyAccessToken(
  token: string
): Promise<AuthTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    // Validate required fields
    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string" ||
      typeof payload.role !== "string" ||
      typeof payload.isAdmin !== "boolean"
    ) {
      return null;
    }
    return {
      sub: payload.sub,
      email: payload.email as string,
      name: payload.name as string,
      orgId: (payload.orgId as string | null) ?? null,
      role: payload.role as string,
      isAdmin: payload.isAdmin as boolean,
      iat: payload.iat,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

/**
 * Verify and decode a refresh token.
 * Returns the user ID if valid, null if invalid or expired.
 */
export async function verifyRefreshToken(
  token: string
): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (payload.type !== "refresh" || typeof payload.sub !== "string") {
      return null;
    }
    return payload.sub;
  } catch {
    return null;
  }
}

// =============================================================================
// UTILITIES
// =============================================================================

/**
 * Decode a token without verifying it.
 * Useful for reading payload before verification (e.g., to check expiry).
 * WARNING: Do not trust the payload without verification!
 */
export function decodeToken(token: string): AuthTokenPayload | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const payload = JSON.parse(atob(parts[1]!));
    return payload as AuthTokenPayload;
  } catch {
    return null;
  }
}

/**
 * Check if a token is expired (without full verification).
 */
export function isTokenExpired(token: string): boolean {
  const payload = decodeToken(token);
  if (!payload?.exp) return true;
  return Date.now() >= payload.exp * 1000;
}

/**
 * Extract token from Authorization header.
 * Supports "Bearer <token>" format.
 */
export function extractBearerToken(authHeader: string | null): string | null {
  if (!authHeader?.startsWith("Bearer ")) return null;
  return authHeader.slice(7);
}
