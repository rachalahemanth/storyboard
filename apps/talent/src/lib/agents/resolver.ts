"use server";

import { db as coreDb } from "@repo/core/db/client";
import { agents } from "@repo/core/db/schema";
import { createAgentResolver, type ResolvedAgent } from "@repo/core/ai";
import { getCurrentUserContext } from "@/actions/context";

const APP_ID = "ta";

// Create agent resolver with core db
const agentResolver = createAgentResolver(
  coreDb as unknown as Parameters<typeof createAgentResolver>[0],
  { agents }
);

/**
 * Resolve an agent by slug for the current organization
 * Falls back to base system agent if no org-specific override exists
 */
export async function resolveAgentForOrg(
  slug: string
): Promise<ResolvedAgent | null> {
  const ctx = await getCurrentUserContext();
  const organizationId = ctx?.organizationId;

  return agentResolver.resolveAgent({
    slug,
    organizationId: organizationId || undefined,
    appId: APP_ID,
  });
}

/**
 * Get the base system agent (ignores org customizations)
 * Useful for getting default instructions for comparison
 */
export async function getBaseAgent(slug: string): Promise<ResolvedAgent | null> {
  return agentResolver.getBaseAgent(slug, APP_ID);
}
