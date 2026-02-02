"use server";

import { db as coreDb } from "@repo/core/db/client";
import { agents } from "@repo/core/db/schema";
import {
  createAgentService,
  type GroupedAgents,
  type ResolvedAgent,
} from "@repo/core/ai";
import { getCurrentUserContext } from "./context";
import { revalidatePath } from "next/cache";

const APP_ID = "ta";

// Create agent service with core db
const agentService = createAgentService(coreDb as unknown as Parameters<typeof createAgentService>[0], { agents });

/**
 * Get the current organization ID or throw
 */
async function getOrganizationId(): Promise<string> {
  const ctx = await getCurrentUserContext();
  if (!ctx?.organizationId) {
    throw new Error("No organization context");
  }
  return ctx.organizationId;
}

/**
 * List all agents for the current organization, grouped by category
 */
export async function listAgents(): Promise<GroupedAgents> {
  const organizationId = await getOrganizationId();
  return agentService.listAgents(organizationId, APP_ID);
}

/**
 * Get a single agent by slug
 */
export async function getAgent(slug: string): Promise<ResolvedAgent | null> {
  const organizationId = await getOrganizationId();
  return agentService.getAgent(slug, organizationId, APP_ID);
}

/**
 * Update agent instructions (for tweakable or user agents)
 * Creates an org-specific override for system_tweakable agents
 */
export async function updateAgentInstructions(
  slug: string,
  instructions: string
): Promise<ResolvedAgent | null> {
  const organizationId = await getOrganizationId();
  const result = await agentService.updateAgentInstructions(
    slug,
    organizationId,
    instructions,
    APP_ID
  );
  revalidatePath("/settings/agents");
  revalidatePath(`/settings/agents/${slug}`);
  return result;
}

/**
 * Reset agent to default (delete org-specific override)
 */
export async function resetAgentToDefault(
  slug: string
): Promise<ResolvedAgent | null> {
  const organizationId = await getOrganizationId();
  const result = await agentService.resetAgentToDefault(
    slug,
    organizationId,
    APP_ID
  );
  revalidatePath("/settings/agents");
  revalidatePath(`/settings/agents/${slug}`);
  return result;
}

/**
 * Create a new user agent
 */
export async function createUserAgent(data: {
  name: string;
  description?: string;
  instructions?: string;
}): Promise<ResolvedAgent> {
  const organizationId = await getOrganizationId();
  const result = await agentService.createUserAgent({
    name: data.name,
    description: data.description,
    systemPrompt: data.instructions,
    organizationId,
    appId: APP_ID,
  });
  revalidatePath("/settings/agents");
  return result;
}

/**
 * Update a user agent
 */
export async function updateUserAgent(
  slug: string,
  data: {
    name?: string;
    description?: string;
    instructions?: string;
  }
): Promise<ResolvedAgent | null> {
  const organizationId = await getOrganizationId();
  const result = await agentService.updateUserAgent(slug, organizationId, APP_ID, {
    name: data.name,
    description: data.description,
    systemPrompt: data.instructions,
  });
  revalidatePath("/settings/agents");
  revalidatePath(`/settings/agents/${slug}`);
  return result;
}

/**
 * Delete a user agent
 */
export async function deleteUserAgent(slug: string): Promise<boolean> {
  const organizationId = await getOrganizationId();
  const result = await agentService.deleteUserAgent(slug, organizationId, APP_ID);
  revalidatePath("/settings/agents");
  return result;
}
