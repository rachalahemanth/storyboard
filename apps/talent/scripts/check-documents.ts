#!/usr/bin/env tsx
/**
 * Check documents table and compare searchDirect vs searchSemantic
 */

import "dotenv/config";
import pg from "pg";
import { searchSemantic } from "@repo/core/search";
import { searchDirect } from "@repo/core/search";

const pool = new pg.Pool({ connectionString: process.env.CORE_DATABASE_URL });

async function main() {
  // Check documents table
  console.log("=== Documents in data.documents ===\n");
  const docCounts = await pool.query(`
    SELECT COUNT(*) as total, metadata->>'tableName' as table_name
    FROM data.documents
    GROUP BY metadata->>'tableName'
  `);
  console.table(docCounts.rows);

  // Check if embeddings exist
  console.log("\n=== Embeddings status ===\n");
  const embeddingStatus = await pool.query(`
    SELECT
      metadata->>'tableName' as table_name,
      COUNT(*) as total,
      COUNT(embedding) as with_embedding
    FROM data.documents
    GROUP BY metadata->>'tableName'
  `);
  console.table(embeddingStatus.rows);

  // Get organization ID from data_sources
  console.log("\n=== Data Sources ===\n");
  const dataSources = await pool.query(`
    SELECT id, organization_id, name FROM data.data_sources
  `);
  console.table(dataSources.rows);

  const organizationId = dataSources.rows[0]?.organization_id;
  console.log(`\nUsing organizationId: ${organizationId}\n`);

  // Test searchDirect
  console.log("=== Testing searchDirect ===\n");
  const { db: drizzleDb } = await import("@/db/client");

  console.log("Searching for 'Python engineer' in candidates...");
  const directResults = await searchDirect(
    drizzleDb,
    "Python engineer",
    "ta.candidates",
    { limit: 5 }
  );
  console.log(`Found ${directResults.length} results:`);
  for (const r of directResults) {
    console.log(`  - ID: ${r.record.id}, Score: ${r.score.toFixed(3)}`);
  }

  // Test searchSemantic with actual org ID
  console.log("\n=== Testing searchSemantic ===\n");
  console.log("Searching for 'Python engineer' in candidates...");
  const semanticResults = await searchSemantic(
    "Python engineer",
    "ta.candidates",
    organizationId,
    { limit: 5 }
  );
  console.log(`Found ${semanticResults.length} results:`);
  for (const r of semanticResults) {
    console.log(`  - ID: ${r.record.id}, Score: ${r.score.toFixed(3)}`);
  }

  await pool.end();
}

main().catch(console.error);
