import { eq, and, isNull } from "drizzle-orm";
import { nanoid } from "nanoid";
import type {
  AgentListItem,
  GroupedAgents,
  CreateUserAgentInput,
  UpdateAgentInput,
  ResolvedAgent,
} from "./types";
import type { agents as agentsTable, AgentCategory } from "../../../db/schema/agents";
import { agentCache } from "../../utils/cache";

/**
 * Generate cache key for agent resolution
 */
function makeCacheKey(slug: string, organizationId: string | undefined): string {
  return `${slug}:${organizationId || "base"}`;
}

/**
 * Invalidate cache for a specific agent
 */
function invalidateAgentCache(appId: string, slug: string, organizationId?: string): void {
  const cacheKey = makeCacheKey(slug, organizationId);
  agentCache.delete(appId, cacheKey);

  // If invalidating an org-specific agent, also invalidate the base cache key
  // in case the org override was deleted and we need to fall back to base
  if (organizationId) {
    const baseCacheKey = makeCacheKey(slug, undefined);
    agentCache.delete(appId, baseCacheKey);
  }
}

type AgentRow = typeof agentsTable.$inferSelect;
type NewAgentRow = typeof agentsTable.$inferInsert;

interface DbClient {
  query: {
    agents: {
      findFirst: (options: {
        where: ReturnType<typeof eq> | ReturnType<typeof and>;
      }) => Promise<AgentRow | undefined>;
      findMany: (options: {
        where?: ReturnType<typeof eq> | ReturnType<typeof and>;
        orderBy?: unknown;
      }) => Promise<AgentRow[]>;
    };
  };
  insert: (table: typeof agentsTable) => {
    values: (values: NewAgentRow) => {
      returning: () => Promise<AgentRow[]>;
    };
  };
  update: (table: typeof agentsTable) => {
    set: (values: Partial<AgentRow>) => {
      where: (condition: ReturnType<typeof eq> | ReturnType<typeof and>) => {
        returning: () => Promise<AgentRow[]>;
      };
    };
  };
  delete: (table: typeof agentsTable) => {
    where: (condition: ReturnType<typeof eq> | ReturnType<typeof and>) => Promise<unknown>;
  };
}

/**
 * Create the agent service with injected database client
 */
export function createAgentService(db: DbClient, schema: { agents: typeof agentsTable }) {
  const { agents } = schema;

  /**
   * List all agents for an organization, grouped by category
   */
  async function listAgents(organizationId: string, appId: string): Promise<GroupedAgents> {
    // Get all base system agents for this app
    const baseAgents = await db.query.agents.findMany({
      where: and(
        isNull(agents.organizationId),
        eq(agents.appId, appId)
      ),
    });

    // Get all org-specific agents (both overrides and user-created)
    const orgAgents = await db.query.agents.findMany({
      where: and(
        eq(agents.organizationId, organizationId),
        eq(agents.appId, appId)
      ),
    });

    // Create a map of org overrides by slug
    const orgOverridesBySlug = new Map<string, AgentRow>();
    const userAgents: AgentRow[] = [];

    for (const agent of orgAgents) {
      if (agent.category === "user") {
        userAgents.push(agent);
      } else {
        orgOverridesBySlug.set(agent.slug, agent);
      }
    }

    // Build the grouped result
    const grouped: GroupedAgents = {
      readonly: [],
      tweakable: [],
      user: [],
    };

    // Process base system agents
    for (const base of baseAgents) {
      const override = orgOverridesBySlug.get(base.slug);
      const agent = override || base;
      const isCustomized = !!override;

      const listItem: AgentListItem = {
        id: agent.id,
        slug: agent.slug,
        name: agent.name,
        description: agent.description,
        category: agent.category,
        isActive: agent.isActive,
        isCustomized,
      };

      if (base.category === "system_readonly") {
        grouped.readonly.push(listItem);
      } else if (base.category === "system_tweakable") {
        grouped.tweakable.push(listItem);
      }
    }

    // Add user agents
    for (const agent of userAgents) {
      grouped.user.push({
        id: agent.id,
        slug: agent.slug,
        name: agent.name,
        description: agent.description,
        category: agent.category,
        isActive: agent.isActive,
        isCustomized: false,
      });
    }

    return grouped;
  }

  /**
   * Get a single agent by slug with org-specific resolution
   */
  async function getAgent(
    slug: string,
    organizationId: string,
    appId: string
  ): Promise<ResolvedAgent | null> {
    // First check for org-specific override
    const orgAgent = await db.query.agents.findFirst({
      where: and(
        eq(agents.slug, slug),
        eq(agents.appId, appId),
        eq(agents.organizationId, organizationId)
      ),
    });

    if (orgAgent) {
      const baseAgent = orgAgent.baseAgentId
        ? await db.query.agents.findFirst({
            where: eq(agents.id, orgAgent.baseAgentId),
          })
        : null;

      return toResolvedAgent(orgAgent, {
        isCustomized: true,
        baseSystemPrompt: baseAgent?.systemPrompt ?? null,
      });
    }

    // Fall back to base system agent
    const baseAgent = await db.query.agents.findFirst({
      where: and(
        eq(agents.slug, slug),
        eq(agents.appId, appId),
        isNull(agents.organizationId)
      ),
    });

    if (!baseAgent) {
      return null;
    }

    return toResolvedAgent(baseAgent, {
      isCustomized: false,
      baseSystemPrompt: null,
    });
  }

  /**
   * Update agent instructions (for tweakable/user agents)
   * Creates an org-specific override for system_tweakable agents
   */
  async function updateAgentInstructions(
    slug: string,
    organizationId: string,
    instructions: string,
    appId: string
  ): Promise<ResolvedAgent | null> {
    // Check if org-specific agent exists
    const orgAgent = await db.query.agents.findFirst({
      where: and(
        eq(agents.slug, slug),
        eq(agents.appId, appId),
        eq(agents.organizationId, organizationId)
      ),
    });

    if (orgAgent) {
      // Update existing org agent
      const [updated] = await db
        .update(agents)
        .set({
          systemPrompt: instructions,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(agents.id, orgAgent.id))
        .returning();

      const baseAgent = orgAgent.baseAgentId
        ? await db.query.agents.findFirst({
            where: eq(agents.id, orgAgent.baseAgentId),
          })
        : null;

      // Invalidate cache for this agent
      invalidateAgentCache(appId, slug, organizationId);

      return toResolvedAgent(updated!, {
        isCustomized: true,
        baseSystemPrompt: baseAgent?.systemPrompt ?? null,
      });
    }

    // Get base agent to create override
    const baseAgent = await db.query.agents.findFirst({
      where: and(
        eq(agents.slug, slug),
        eq(agents.appId, appId),
        isNull(agents.organizationId)
      ),
    });

    if (!baseAgent) {
      return null;
    }

    // Can only customize tweakable or user agents
    if (baseAgent.category === "system_readonly") {
      throw new Error("Cannot customize a read-only agent");
    }

    // Create org-specific override
    const [created] = await db
      .insert(agents)
      .values({
        slug: baseAgent.slug,
        name: baseAgent.name,
        description: baseAgent.description,
        category: baseAgent.category,
        appId,
        organizationId,
        baseAgentId: baseAgent.id,
        model: baseAgent.model,
        temperature: baseAgent.temperature,
        systemPrompt: instructions,
        outputSchema: baseAgent.outputSchema,
        toolIds: baseAgent.toolIds,
        maxSteps: baseAgent.maxSteps,
        functionId: baseAgent.functionId,
        version: baseAgent.version,
        isActive: true,
      })
      .returning();

    // Invalidate cache for this agent
    invalidateAgentCache(appId, slug, organizationId);

    return toResolvedAgent(created!, {
      isCustomized: true,
      baseSystemPrompt: baseAgent.systemPrompt,
    });
  }

  /**
   * Reset agent to default (delete org-specific override)
   */
  async function resetAgentToDefault(
    slug: string,
    organizationId: string,
    appId: string
  ): Promise<ResolvedAgent | null> {
    // Find and delete org-specific override
    const orgAgent = await db.query.agents.findFirst({
      where: and(
        eq(agents.slug, slug),
        eq(agents.appId, appId),
        eq(agents.organizationId, organizationId)
      ),
    });

    if (orgAgent && orgAgent.baseAgentId) {
      await db.delete(agents).where(eq(agents.id, orgAgent.id));
      // Invalidate cache for this agent
      invalidateAgentCache(appId, slug, organizationId);
    }

    // Return base agent
    const baseAgent = await db.query.agents.findFirst({
      where: and(
        eq(agents.slug, slug),
        eq(agents.appId, appId),
        isNull(agents.organizationId)
      ),
    });

    if (!baseAgent) {
      return null;
    }

    return toResolvedAgent(baseAgent, {
      isCustomized: false,
      baseSystemPrompt: null,
    });
  }

  /**
   * Create a new user agent
   */
  async function createUserAgent(input: CreateUserAgentInput): Promise<ResolvedAgent> {
    if (!input.appId) {
      throw new Error("appId is required");
    }

    // Generate a unique slug for user agents
    const slug = `user-${nanoid(8)}`;

    const [created] = await db
      .insert(agents)
      .values({
        slug,
        name: input.name,
        description: input.description ?? null,
        category: "user" as AgentCategory,
        appId: input.appId,
        organizationId: input.organizationId,
        baseAgentId: null,
        systemPrompt: input.systemPrompt ?? null,
        isActive: true,
      })
      .returning();

    // Invalidate cache for this new agent
    invalidateAgentCache(input.appId, slug, input.organizationId);

    return toResolvedAgent(created!, {
      isCustomized: false,
      baseSystemPrompt: null,
    });
  }

  /**
   * Update a user agent
   */
  async function updateUserAgent(
    slug: string,
    organizationId: string,
    appId: string,
    input: UpdateAgentInput
  ): Promise<ResolvedAgent | null> {
    const agent = await db.query.agents.findFirst({
      where: and(
        eq(agents.slug, slug),
        eq(agents.appId, appId),
        eq(agents.organizationId, organizationId),
        eq(agents.category, "user")
      ),
    });

    if (!agent) {
      return null;
    }

    const [updated] = await db
      .update(agents)
      .set({
        ...input,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(agents.id, agent.id))
      .returning();

    // Invalidate cache for this agent
    invalidateAgentCache(appId, slug, organizationId);

    return toResolvedAgent(updated!, {
      isCustomized: false,
      baseSystemPrompt: null,
    });
  }

  /**
   * Delete a user agent
   */
  async function deleteUserAgent(
    slug: string,
    organizationId: string,
    appId: string
  ): Promise<boolean> {
    const agent = await db.query.agents.findFirst({
      where: and(
        eq(agents.slug, slug),
        eq(agents.appId, appId),
        eq(agents.organizationId, organizationId),
        eq(agents.category, "user")
      ),
    });

    if (!agent) {
      return false;
    }

    await db.delete(agents).where(eq(agents.id, agent.id));

    // Invalidate cache for this agent
    invalidateAgentCache(appId, slug, organizationId);

    return true;
  }

  return {
    listAgents,
    getAgent,
    updateAgentInstructions,
    resetAgentToDefault,
    createUserAgent,
    updateUserAgent,
    deleteUserAgent,
  };
}

/**
 * Convert database row to ResolvedAgent type
 */
function toResolvedAgent(
  row: AgentRow,
  meta: { isCustomized: boolean; baseSystemPrompt: string | null }
): ResolvedAgent {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    category: row.category,
    appId: row.appId,
    organizationId: row.organizationId,
    baseAgentId: row.baseAgentId,
    model: row.model as ResolvedAgent["model"],
    temperature: row.temperature,
    systemPrompt: row.systemPrompt,
    outputSchema: row.outputSchema,
    toolIds: row.toolIds,
    maxSteps: row.maxSteps,
    functionId: row.functionId,
    version: row.version,
    isActive: row.isActive,
    isCustomized: meta.isCustomized,
    baseSystemPrompt: meta.baseSystemPrompt,
  };
}

export type AgentService = ReturnType<typeof createAgentService>;
