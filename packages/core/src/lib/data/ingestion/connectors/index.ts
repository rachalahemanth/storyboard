/**
 * Data Source Connectors
 *
 * Note: 3rd party integrations (Google Drive, S3, REST APIs) are handled via Nango.
 * This module only contains local connectors.
 */

// Base connector
export { BaseConnector } from "./base";

// Connector implementations
export { PostgresConnector } from "./postgres";
export { FilesConnector } from "./files";

// Validation
export { validateDataSourceConfig, validateIngestionMapping } from "./validation";

// Types (canonical definitions)
export type {
  DataSourceType,
  ConnectorCategory,
  DataSourceConfig,
  DataSourceConnector,
  DataRecord,
  DataSourceSchema,
  DatabaseSchema,
  FilesSchema,
  IngestionMapping,
  BatchIngestionResult,
  ConnectorCapabilities,
} from "./types";

export { CONNECTOR_TYPES, CONNECTOR_CATEGORIES } from "./types";
