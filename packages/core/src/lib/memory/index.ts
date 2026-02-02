/**
 * Memory Module
 *
 * Trigger-based memory extraction system that learns from:
 * - Audit records (table changes via PostgreSQL triggers)
 * - Activity notes (recruiter inputs)
 *
 * ## Recall (reading memories)
 *   - recallMemories(query, options) - Semantic search over memories
 *   - recallEntityMemories(entityType, entityId, options) - Get memories for specific entity
 *   - formatMemoriesForPrompt(memories) - Format for system prompt injection
 *
 * ## Trigger-based extraction (automatic)
 *   Memory extraction is triggered automatically via PostgreSQL triggers when:
 *   - Configured tables (via memory.extraction_config) are modified
 *   - Activity notes are created
 *   Configure using configureMemoryExtraction() or configureTAMemoryExtraction()
 *
 * ## Processing
 *   Memory extraction is handled by the main background worker (src/lib/worker/runner.ts).
 *   Jobs are processed from the QUEUES.MEMORY_EXTRACTION queue.
 */

// Recall - the read side
export {
  recallMemories,
  recallEntityMemories,
  formatMemoriesForPrompt,
  type RecallOptions,
  type RecalledMemory,
} from "./recall";

// Queue operations - use centralized queue module
export {
  QUEUES,
  enqueueMemoryExtraction,
  type MemoryExtractionMessage,
  type MemorySource,
} from "../../lib/queue";

// Configuration - for setting up trigger-based extraction
export {
  configureMemoryExtraction,
  disableMemoryExtraction,
  listMemoryExtractionConfigs,
  configureTAMemoryExtraction,
} from "./config";

// Handler (for testing or direct use)
export { processMemoryExtraction } from "./handler";

// Extractor (for testing or direct use)
export {
  extractMemories,
  type ExtractedMemory,
  type ExtractedProcess,
  type ExtractionResult,
} from "./extractor";
