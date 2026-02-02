import { eq, and, isNull } from "drizzle-orm";
import type { AgentDefinition } from "./types";
import type { agents as agentsTable } from "../../../db/schema/agents";
import { agentCache } from "../../utils/cache";

type AgentRow = typeof agentsTable.$inferSelect;
type NewAgentRow = typeof agentsTable.$inferInsert;

interface DbClient {
  query: {
    agents: {
      findFirst: (options: {
        where: ReturnType<typeof eq> | ReturnType<typeof and>;
      }) => Promise<AgentRow | undefined>;
    };
  };
  insert: (table: typeof agentsTable) => {
    values: (values: NewAgentRow) => {
      returning: () => Promise<AgentRow[]>;
    };
  };
  update: (table: typeof agentsTable) => {
    set: (values: Partial<AgentRow>) => {
      where: (condition: ReturnType<typeof eq>) => {
        returning: () => Promise<AgentRow[]>;
      };
    };
  };
}

export interface SeedResult {
  created: string[];
  updated: string[];
  unchanged: string[];
}

/**
 * Seed agents from code definitions into the database
 *
 * This function handles upsert logic:
 * - Creates new agents if they don't exist
 * - Updates existing agents with new config (preserving org customizations)
 * - Only updates base system agents (organizationId is null)
 */
export async function seedAgents(
  db: DbClient,
  schema: { agents: typeof agentsTable },
  definitions: AgentDefinition[]
): Promise<SeedResult> {
  const { agents } = schema;
  const result: SeedResult = {
    created: [],
    updated: [],
    unchanged: [],
  };

  for (const definition of definitions) {
    if (!definition.appId) {
      throw new Error(`Agent definition "${definition.slug}" is missing appId`);
    }

    // Check if base agent exists by (appId, slug, organizationId=null)
    const existing = await db.query.agents.findFirst({
      where: and(
        eq(agents.slug, definition.slug),
        eq(agents.appId, definition.appId),
        isNull(agents.organizationId)
      ),
    });

    if (existing) {
      // Check if update is needed
      const needsUpdate = hasChanges(existing, definition);

      if (needsUpdate) {
        await db
          .update(agents)
          .set({
            name: definition.name,
            description: definition.description ?? null,
            category: definition.category,
            appId: definition.appId ?? null,
            model: definition.model ?? null,
            temperature: definition.temperature ?? null,
            systemPrompt: definition.systemPrompt ?? null,
            outputSchema: definition.outputSchema ? JSON.parse(JSON.stringify(definition.outputSchema)) : null,
            toolIds: definition.toolIds ?? null,
            maxSteps: definition.maxSteps ?? null,
            functionId: definition.functionId ?? null,
            updatedAt: new Date().toISOString(),
          })
          .where(eq(agents.id, existing.id))
          .returning();

        // Invalidate cache for this agent (base agent updated)
        agentCache.delete(definition.appId, `${definition.slug}:base`);
        result.updated.push(definition.slug);
      } else {
        result.unchanged.push(definition.slug);
      }
    } else {
      // Create new agent (id is auto-generated uuid)
      await db
        .insert(agents)
        .values({
          slug: definition.slug,
          name: definition.name,
          description: definition.description ?? null,
          category: definition.category,
          appId: definition.appId,
          organizationId: null, // Base system agent
          baseAgentId: null,
          model: definition.model ?? null,
          temperature: definition.temperature ?? null,
          systemPrompt: definition.systemPrompt ?? null,
          outputSchema: definition.outputSchema ? JSON.parse(JSON.stringify(definition.outputSchema)) : null,
          toolIds: definition.toolIds ?? null,
          maxSteps: definition.maxSteps ?? null,
          functionId: definition.functionId ?? null,
          isActive: true,
        })
        .returning();

      // Invalidate cache for this agent (new base agent)
      agentCache.delete(definition.appId, `${definition.slug}:base`);
      result.created.push(definition.slug);
    }
  }

  return result;
}

/**
 * Check if definition has changes from existing agent
 */
function hasChanges(existing: AgentRow, definition: AgentDefinition): boolean {
  return (
    existing.name !== definition.name ||
    existing.description !== (definition.description ?? null) ||
    existing.category !== definition.category ||
    existing.appId !== (definition.appId ?? null) ||
    existing.model !== (definition.model ?? null) ||
    existing.temperature !== (definition.temperature ?? null) ||
    existing.systemPrompt !== (definition.systemPrompt ?? null) ||
    existing.maxSteps !== (definition.maxSteps ?? null) ||
    existing.functionId !== (definition.functionId ?? null) ||
    JSON.stringify(existing.toolIds) !== JSON.stringify(definition.toolIds ?? null)
  );
}
