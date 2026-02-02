/**
 * Ingestion Layer Exports
 *
 * For real-time event-driven ingestion, use @/lib/data/cdc
 * For scheduled batch sync, use @/lib/data/sync
 */

// File ingestion and routing
export * from "./file-ingestion";

// Metadata extraction
export * from "./metadata-extractor";

// Content versioning
export * from "./versioning";

// Sync configuration
export * from "./sync-config";

// Data source connectors
export * from "./connectors";

// Cache utilities (for invalidation when data sources change)
export { clearDataSourceCache } from "../../utils/cache";

// Auto-configuration
export * from "./auto-config";
