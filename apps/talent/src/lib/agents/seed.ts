import { db } from "@repo/core/db/client";
import { agents } from "@repo/core/db/schema";
import { seedAgents, type SeedResult } from "@repo/core/ai";
import { taAgentDefinitions } from "./definitions";

/**
 * Seed all TA agents into the database
 *
 * This function is idempotent - it can be run multiple times safely.
 * It will create new agents and update existing ones with changed config.
 */
export async function seedTaAgents(): Promise<SeedResult> {
  console.log("Seeding TA agents...");

  const result = await seedAgents(
    db as unknown as Parameters<typeof seedAgents>[0],
    { agents },
    taAgentDefinitions
  );

  console.log("Seed complete:");
  console.log(`  Created: ${result.created.length} agents`);
  if (result.created.length > 0) {
    result.created.forEach((slug) => console.log(`    - ${slug}`));
  }

  console.log(`  Updated: ${result.updated.length} agents`);
  if (result.updated.length > 0) {
    result.updated.forEach((slug) => console.log(`    - ${slug}`));
  }

  console.log(`  Unchanged: ${result.unchanged.length} agents`);

  return result;
}

// Allow running directly with ts-node or similar
if (require.main === module) {
  seedTaAgents()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exit(1);
    });
}
