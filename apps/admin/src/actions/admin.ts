"use server";

import { db } from "@repo/core";
import {
  organization,
  member,
  user,
  apps,
  subscriptions,
} from "@repo/core";
import { eq, desc, sql, and, count } from "drizzle-orm";

// Dashboard stats
export async function getDashboardStats() {
  const [orgCount] = await db
    .select({ count: count() })
    .from(organization);

  const [userCount] = await db
    .select({ count: count() })
    .from(user);

  const [appCount] = await db
    .select({ count: count() })
    .from(apps);

  const [activeSubCount] = await db
    .select({ count: count() })
    .from(subscriptions)
    .where(eq(subscriptions.status, 'active'));

  return {
    organizations: orgCount?.count ?? 0,
    users: userCount?.count ?? 0,
    apps: appCount?.count ?? 0,
    activeSubscriptions: activeSubCount?.count ?? 0,
  };
}

// Organizations
export async function getOrganizations() {
  const orgs = await db
    .select({
      id: organization.id,
      name: organization.name,
      slug: organization.slug,
      createdAt: organization.createdAt,
      memberCount: sql<number>`count(distinct ${member.userId})::int`,
    })
    .from(organization)
    .leftJoin(member, eq(organization.id, member.organizationId))
    .groupBy(organization.id)
    .orderBy(desc(organization.createdAt));

  return orgs;
}

export async function getOrganizationById(id: string) {
  const org = await db.query.organization.findFirst({
    where: eq(organization.id, id),
  });

  if (!org) return null;

  // Get members
  const members = await db
    .select({
      id: member.id,
      role: member.role,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
    })
    .from(member)
    .innerJoin(user, eq(member.userId, user.id))
    .where(eq(member.organizationId, id));

  // Get subscriptions (apps.id is the slug)
  const subs = await db
    .select({
      id: subscriptions.id,
      status: subscriptions.status,
      appId: apps.id,
      appName: apps.name,
      startsAt: subscriptions.startsAt,
      expiresAt: subscriptions.expiresAt,
    })
    .from(subscriptions)
    .innerJoin(apps, eq(subscriptions.appId, apps.id))
    .where(eq(subscriptions.organizationId, id));

  return {
    ...org,
    members,
    subscriptions: subs,
  };
}

// Apps
export async function getApps() {
  const allApps = await db
    .select({
      id: apps.id,  // id IS the slug
      name: apps.name,
      description: apps.description,
      isActive: apps.isActive,
      createdAt: apps.createdAt,
      subscriptionCount: sql<number>`count(case when ${subscriptions.status} = 'active' then 1 end)::int`,
    })
    .from(apps)
    .leftJoin(subscriptions, eq(apps.id, subscriptions.appId))
    .groupBy(apps.id)
    .orderBy(desc(apps.createdAt));

  return allApps;
}

export async function createApp(data: {
  id: string;  // id is the slug
  name: string;
  description?: string;
}) {
  const existing = await db.query.apps.findFirst({
    where: eq(apps.id, data.id),
  });

  if (existing) {
    return { success: false, message: "App with this id already exists" };
  }

  await db.insert(apps).values({
    id: data.id,
    name: data.name,
    description: data.description || null,
  });

  return { success: true };
}

export async function toggleAppActive(appId: string, isActive: boolean) {
  await db
    .update(apps)
    .set({ isActive, updatedAt: new Date().toISOString() })
    .where(eq(apps.id, appId));

  return { success: true };
}

// Subscriptions
export async function getSubscriptions() {
  const subs = await db
    .select({
      id: subscriptions.id,
      status: subscriptions.status,
      startsAt: subscriptions.startsAt,
      expiresAt: subscriptions.expiresAt,
      createdAt: subscriptions.createdAt,
      organizationId: organization.id,
      organizationName: organization.name,
      appId: apps.id,
      appName: apps.name,
    })
    .from(subscriptions)
    .innerJoin(organization, eq(subscriptions.organizationId, organization.id))
    .innerJoin(apps, eq(subscriptions.appId, apps.id))
    .orderBy(desc(subscriptions.createdAt));

  return subs;
}

export async function grantAccess(organizationId: string, appId: string) {
  const app = await db.query.apps.findFirst({
    where: eq(apps.id, appId),
  });

  if (!app) {
    return { success: false, message: "App not found" };
  }

  const existing = await db.query.subscriptions.findFirst({
    where: and(
      eq(subscriptions.organizationId, organizationId),
      eq(subscriptions.appId, app.id)
    ),
  });

  if (existing) {
    if (existing.status === 'active') {
      return { success: false, message: "Organization already has access" };
    }
    // Reactivate
    await db
      .update(subscriptions)
      .set({ status: 'active', updatedAt: new Date().toISOString() })
      .where(eq(subscriptions.id, existing.id));
  } else {
    await db.insert(subscriptions).values({
      id: crypto.randomUUID(),
      organizationId,
      appId: app.id,
      status: 'active',
    });
  }

  return { success: true };
}

export async function revokeAccess(subscriptionId: string) {
  await db
    .update(subscriptions)
    .set({ status: 'canceled', updatedAt: new Date().toISOString() })
    .where(eq(subscriptions.id, subscriptionId));

  return { success: true };
}

// Users
export async function getUsers() {
  const users = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      banned: user.banned,
      createdAt: user.createdAt,
      organizationCount: sql<number>`count(distinct ${member.organizationId})::int`,
    })
    .from(user)
    .leftJoin(member, eq(user.id, member.userId))
    .groupBy(user.id)
    .orderBy(desc(user.createdAt));

  return users;
}
