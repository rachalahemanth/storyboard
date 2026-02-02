#!/usr/bin/env tsx
/**
 * Agent Seed Script
 *
 * Seeds the TA agent definitions into the database.
 * This is idempotent - safe to run multiple times.
 *
 * Usage:
 *   pnpm db:seed-agents
 */

import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { eq, and, isNull } from "drizzle-orm";
import { agents } from "@repo/core/db/schema";
import { taAgentDefinitions } from "../src/lib/agents/definitions";

const { Pool } = pg;

const DATABASE_URL = process.env.CORE_DATABASE_URL!;
const pool = new Pool({ connectionString: DATABASE_URL });
const db = drizzle(pool, { schema: { agents } });

interface SeedResult {
  created: string[];
  updated: string[];
  unchanged: string[];
}

async function seedAgents(): Promise<SeedResult> {
  const result: SeedResult = {
    created: [],
    updated: [],
    unchanged: [],
  };

  for (const definition of taAgentDefinitions) {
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
      const needsUpdate =
        existing.name !== definition.name ||
        existing.description !== (definition.description ?? null) ||
        existing.category !== definition.category ||
        existing.appId !== (definition.appId ?? null) ||
        existing.model !== (definition.model ?? null) ||
        existing.temperature !== (definition.temperature ?? null) ||
        existing.systemPrompt !== (definition.systemPrompt ?? null) ||
        existing.maxSteps !== (definition.maxSteps ?? null) ||
        existing.functionId !== (definition.functionId ?? null) ||
        JSON.stringify(existing.toolIds) !== JSON.stringify(definition.toolIds ?? null);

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
            toolIds: definition.toolIds ?? null,
            maxSteps: definition.maxSteps ?? null,
            functionId: definition.functionId ?? null,
            updatedAt: new Date().toISOString(),
          })
          .where(eq(agents.id, existing.id));

        result.updated.push(definition.slug);
      } else {
        result.unchanged.push(definition.slug);
      }
    } else {
      // Create new agent (id is auto-generated uuid)
      await db.insert(agents).values({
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
        toolIds: definition.toolIds ?? null,
        maxSteps: definition.maxSteps ?? null,
        functionId: definition.functionId ?? null,
        isActive: true,
      });

      result.created.push(definition.slug);
    }
  }

  return result;
}

async function main() {
  console.log("═══════════════════════════════════════════");
  console.log("           SEED TA AGENTS");
  console.log("═══════════════════════════════════════════\n");

  try {
    const result = await seedAgents();

    if (result.created.length > 0) {
      console.log(`✓ Created ${result.created.length} agents:`);
      result.created.forEach((slug) => console.log(`    - ${slug}`));
    }

    if (result.updated.length > 0) {
      console.log(`✓ Updated ${result.updated.length} agents:`);
      result.updated.forEach((slug) => console.log(`    - ${slug}`));
    }

    if (result.unchanged.length > 0) {
      console.log(`○ Unchanged: ${result.unchanged.length} agents`);
    }

    console.log("\n═══════════════════════════════════════════");
    console.log("           SEED COMPLETE");
    console.log("═══════════════════════════════════════════\n");
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("\nSeed failed:", error.message);
  process.exit(1);
});
