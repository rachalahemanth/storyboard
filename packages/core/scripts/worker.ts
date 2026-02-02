#!/usr/bin/env npx tsx
/**
 * Background Worker Entry Point
 *
 * Usage:
 *   pnpm worker
 *   WORKER_MAX_CONCURRENT=3 pnpm worker
 */

import "dotenv/config";
import { startWorker } from "../src/lib/worker/index.js";

const config = {
  maxConcurrent: parseInt(process.env.WORKER_MAX_CONCURRENT ?? "5"),
  batchSize: parseInt(process.env.WORKER_BATCH_SIZE ?? "10"),
  pollIntervalMs: parseInt(process.env.WORKER_POLL_INTERVAL_MS ?? "1000"),
};

console.log("[Worker] Starting with config:", config);

startWorker(config).catch((error) => {
  console.error("[Worker] Fatal error:", error);
  process.exit(1);
});
