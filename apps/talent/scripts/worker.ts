#!/usr/bin/env npx tsx
/**
 * TA Worker - starts core worker with app's environment
 */

import "dotenv/config";
import { startWorker, setEmbeddingProvider } from "@repo/core/worker";
import { embed } from "ai";
import { openai } from "@ai-sdk/openai";

// Configure embedding provider using OpenAI
setEmbeddingProvider({
  async embed(text: string): Promise<number[]> {
    const { embedding } = await embed({
      model: openai.embedding("text-embedding-3-small"),
      value: text.toLowerCase().trim().slice(0, 8000),
    });
    return embedding;
  },
  async embedBatch(texts: string[]): Promise<number[][]> {
    // Process in parallel with concurrency limit
    const results = await Promise.all(
      texts.map(async (text) => {
        const { embedding } = await embed({
          model: openai.embedding("text-embedding-3-small"),
          value: text.toLowerCase().trim().slice(0, 8000),
        });
        return embedding;
      })
    );
    return results;
  },
});

const config = {
  maxConcurrent: parseInt(process.env.WORKER_MAX_CONCURRENT ?? "5"),
  batchSize: parseInt(process.env.WORKER_BATCH_SIZE ?? "10"),
  pollIntervalMs: parseInt(process.env.WORKER_POLL_INTERVAL_MS ?? "1000"),
  logger: {
    info: () => {},
    warn: console.warn,
    error: console.error,
  },
};

console.log("[TA Worker] Starting with config:", config);

startWorker(config).catch((error) => {
  console.error("[TA Worker] Fatal error:", error);
  process.exit(1);
});
