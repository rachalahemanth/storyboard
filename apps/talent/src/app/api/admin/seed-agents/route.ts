import { NextResponse } from "next/server";
import { db } from "@repo/core/db/client";
import { agents } from "@repo/core/db/schema";
import { seedAgents } from "@repo/core/ai";
import { taAgentDefinitions } from "@/lib/agents/definitions";
import { withAdminAuth } from "@repo/core/platform/api";

/**
 * POST /api/admin/seed-agents
 *
 * Seeds the TA agent definitions into the database.
 * This endpoint is idempotent and can be called multiple times.
 * Requires platform admin authentication.
 */
export const POST = withAdminAuth(async () => {
  try {
    const result = await seedAgents(
      db as unknown as Parameters<typeof seedAgents>[0],
      { agents },
      taAgentDefinitions
    );

    return NextResponse.json({
      success: true,
      result: {
        created: result.created,
        updated: result.updated,
        unchanged: result.unchanged,
      },
    });
  } catch (error) {
    console.error("Failed to seed agents:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
});

/**
 * GET /api/admin/seed-agents
 *
 * Returns the list of agent definitions that would be seeded.
 * Requires platform admin authentication.
 */
export const GET = withAdminAuth(async () => {
  return NextResponse.json({
    agents: taAgentDefinitions.map((def) => ({
      slug: def.slug,
      name: def.name,
      category: def.category,
      description: def.description,
    })),
  });
});
