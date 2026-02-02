/**
 * Data Sync Module
 *
 * Background worker for syncing data sources:
 * - Databases (Postgres, MySQL, etc.)
 * - Files (Google Drive, S3)
 * - APIs (REST, GraphQL)
 *
 * Also handles embedding updates triggered by data mutations.
 */

export { startWorker } from "./worker";
export { processSyncJob } from "./handler";
export { processEmbeddingUpdate } from "./embedding-update";
export {
  serializeForEmbedding,
  buildLookupMetaMap,
  buildDocumentMetadata,
  type LookupMeta,
} from "./serialize";
