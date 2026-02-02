import { eq, and, isNull } from "drizzle-orm";
import type { ResolvedAgent, ResolveAgentOptions } from "./types";
import type { agents as agentsTable } from "../../../db/schema/agents";
import { agentCache } from "../../utils/cache";

type AgentRow = typeof agentsTable.$inferSelect;

/**
 * Generate cache key for agent resolution
 */
function makeCacheKey(slug: string, organizationId: string | undefined): string {
  return `${slug}:${organizationId || "base"}`;
}

/**
 * Create the agent resolver with injected database client
 */
export function createAgentResolver(db: {
  query: {
    agents: {
      findFirst: (options: {
        where: ReturnType<typeof eq> | ReturnType<typeof and>;
      }) => Promise<AgentRow | undefined>;
    };
  };
}, schema: { agents: typeof agentsTable }) {
  const { agents } = schema;

  /**
   * Resolve an agent by slug, applying org-specific overrides if available
   *
   * Resolution order:
   * 1. Org-specific override (if organizationId provided)
   * 2. Base system agent (organizationId is null)
   *
   * Results are cached for 10 minutes per app/slug/org combination
   */
  async function resolveAgent(options: ResolveAgentOptions): Promise<ResolvedAgent | null> {
    const { slug, organizationId, appId } = options;

    if (!appId) {
      throw new Error("appId is required");
    }

    const cacheKey = makeCacheKey(slug, organizationId);

    // Check cache first
    const cached = agentCache.get(appId, cacheKey) as ResolvedAgent | null | undefined;
    if (cached !== undefined) {
      return cached;
    }

    // If organizationId is provided, first look for org-specific override
    if (organizationId) {
      const orgAgent = await db.query.agents.findFirst({
        where: and(
          eq(agents.slug, slug),
          eq(agents.appId, appId),
          eq(agents.organizationId, organizationId)
        ),
      });

      if (orgAgent) {
        // Get the base agent to get original prompt
        const baseAgent = orgAgent.baseAgentId
          ? await db.query.agents.findFirst({
              where: eq(agents.id, orgAgent.baseAgentId),
            })
          : null;

        const resolved = toResolvedAgent(orgAgent, {
          isCustomized: true,
          baseSystemPrompt: baseAgent?.systemPrompt ?? null,
        });

        agentCache.set(appId, cacheKey, resolved);
        return resolved;
      }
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
      // Cache the null result to avoid repeated DB queries for non-existent agents
      agentCache.set(appId, cacheKey, null);
      return null;
    }

    const resolved = toResolvedAgent(baseAgent, {
      isCustomized: false,
      baseSystemPrompt: null,
    });

    agentCache.set(appId, cacheKey, resolved);
    return resolved;
  }

  /**
   * Get the base system agent for a given slug (ignoring org overrides)
   */
  async function getBaseAgent(slug: string, appId: string): Promise<ResolvedAgent | null> {
    const cacheKey = makeCacheKey(slug, undefined);

    // Check cache first
    const cached = agentCache.get(appId, cacheKey) as ResolvedAgent | null | undefined;
    if (cached !== undefined) {
      return cached;
    }

    const baseAgent = await db.query.agents.findFirst({
      where: and(
        eq(agents.slug, slug),
        eq(agents.appId, appId),
        isNull(agents.organizationId)
      ),
    });

    if (!baseAgent) {
      agentCache.set(appId, cacheKey, null);
      return null;
    }

    const resolved = toResolvedAgent(baseAgent, {
      isCustomized: false,
      baseSystemPrompt: null,
    });

    agentCache.set(appId, cacheKey, resolved);
    return resolved;
  }

  /**
   * Invalidate cache for a specific agent
   */
  function invalidateAgent(appId: string, slug: string, organizationId?: string): void {
    const cacheKey = makeCacheKey(slug, organizationId);
    agentCache.delete(appId, cacheKey);

    // If invalidating an org-specific agent, also invalidate the base cache key
    // in case the org override was deleted and we need to fall back to base
    if (organizationId) {
      const baseCacheKey = makeCacheKey(slug, undefined);
      agentCache.delete(appId, baseCacheKey);
    }
  }

  /**
   * Invalidate all cached agents for an app
   */
  function invalidateAllAgents(appId: string): void {
    agentCache.clearApp(appId);
  }

  return {
    resolveAgent,
    getBaseAgent,
    invalidateAgent,
    invalidateAllAgents,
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

export type AgentResolver = ReturnType<typeof createAgentResolver>;
