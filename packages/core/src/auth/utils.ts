/**
 * Check if a user is a platform admin
 * A user is considered admin if:
 * 1. Their role is 'admin'
 * 2. Their user ID is in the ADMIN_USER_IDS environment variable
 */
export function isUserAdmin(user: { id: string; role?: string | null }): boolean {
  if (user.role === "admin") {
    return true;
  }

  const adminUserIds = process.env.ADMIN_USER_IDS?.split(",").filter(Boolean) || [];
  return adminUserIds.includes(user.id);
}
