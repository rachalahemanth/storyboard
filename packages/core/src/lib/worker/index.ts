/**
 * Background Worker
 *
 * Unified queue processor for all background jobs.
 * Uses pgmq with visibility timeout for distributed safety.
 */

export { startWorker, type WorkerConfig } from "./runner";
export { processEmbeddingUpdate, setEmbeddingProvider, type EmbeddingProvider } from "./embedding-handler";
