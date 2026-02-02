#!/usr/bin/env tsx
/**
 * Quick test for searchSemantic function
 */

import "dotenv/config";
import { searchSemantic } from "@repo/core/search";

async function main() {
  console.log("Testing searchSemantic...\n");

  const applicationId = "test-app";

  // Test 1: Search candidates
  console.log("1. Searching candidates for 'Python engineer'...");
  try {
    const candidates = await searchSemantic(
      "Python engineer with machine learning experience",
      "ta.candidates",
      applicationId,
      { limit: 5 }
    );
    console.log(`   Found ${candidates.length} results:`);
    for (const r of candidates) {
      console.log(`   - ID: ${r.record.id}, Score: ${r.score.toFixed(3)}`);
    }
  } catch (error) {
    console.error("   Error:", error);
  }

  console.log("");

  // Test 2: Search jobs
  console.log("2. Searching jobs for 'DevOps Kubernetes'...");
  try {
    const jobs = await searchSemantic(
      "DevOps engineer with Kubernetes experience",
      "ta.job_requisitions",
      applicationId,
      { limit: 5 }
    );
    console.log(`   Found ${jobs.length} results:`);
    for (const r of jobs) {
      console.log(`   - ID: ${r.record.id}, Score: ${r.score.toFixed(3)}`);
    }
  } catch (error) {
    console.error("   Error:", error);
  }

  console.log("\nDone.");
}

main().catch(console.error);
