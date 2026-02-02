/**
 * Data Source Connectors - Client Safe Exports
 *
 * This module exports client-safe utilities (manifest, types, validation).
 * For server-only exports (createConnector, implementations), use ./server.
 */

// Manifest - the single source of truth
export {
  CONNECTOR_MANIFEST,
  getConnector,
  getImplementedConnectors,
  getConnectorsByCategory,
  supportsSyncStrategy,
  getRequiredAuthFields,
  validateConnectionConfig,
} from "./manifest";

export type {
  ConnectorId,
  ConnectorManifestEntry,
  ConnectionField,
  AuthConfig,
  Capabilities,
  SyncConfig,
  OperationalLimits,
  SchemaOutput,
  ConnectorStatus,
  ConnectorCategory,
} from "./manifest";

// Validation (client-safe - doesn't import implementations)
export { validateDataSourceConfig, validateIngestionMapping } from "./validation";

// Transform utilities (client-safe)
export { transformRecordToText, extractRecordMetadata, serializeRecord } from "./transform";

// Derived types for backwards compatibility
import { CONNECTOR_MANIFEST } from "./manifest";

/** All connector type IDs */
export type DataSourceType = keyof typeof CONNECTOR_MANIFEST;

/** Connector list for UI (derived from manifest) */
export const CONNECTOR_TYPES = Object.values(CONNECTOR_MANIFEST).map((c) => ({
  id: c.id as DataSourceType,
  name: c.name,
  description: c.description,
  category: c.category,
  implemented: c.status === "stable" || c.status === "beta",
  status: c.status,
}));

/** Category list for UI */
export const CONNECTOR_CATEGORIES = [
  { id: "databases" as const, name: "Databases", description: "Enterprise databases and data warehouses" },
  { id: "files" as const, name: "Files & Documents", description: "File uploads, cloud storage, and document management systems" },
  { id: "saas" as const, name: "SaaS APIs", description: "Third-party SaaS applications" },
] as const;
