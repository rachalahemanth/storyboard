/**
 * Connector Factory
 *
 * Creates connector instances from configuration.
 * Uses manifest for validation and status checking.
 */

import { getConnector } from "./manifest";
import { validateDataSourceConfig } from "./validation";
import type { DataSourceConfig, DataSourceConnector } from "../../data/ingestion/connectors/types";

// Import connector implementations
import {
  PostgresConnector,
  FilesConnector,
} from "../../data/ingestion/connectors";

/**
 * Create a connector instance from configuration.
 * Validates config against manifest and returns the appropriate connector type.
 */
export function createConnector(config: DataSourceConfig): DataSourceConnector {
  // Validate configuration against manifest
  validateDataSourceConfig(config);

  // Check manifest for implementation status
  const manifest = getConnector(config.type);
  if (!manifest) {
    throw new Error(`Unknown connector type: ${config.type}`);
  }

  if (manifest.status === "planned" || manifest.status === "deprecated") {
    throw new Error(
      `Connector "${manifest.name}" is not available (status: ${manifest.status}). ` +
      `Implemented connectors: postgres, files, google-drive, s3, rest-api`
    );
  }

  // Create connector based on type
  switch (config.type) {
    case "postgres":
      return new PostgresConnector(config);

    case "files":
      return new FilesConnector(config);

    case "google-drive":
    case "s3":
    case "rest-api":
      throw new Error(`Connector "${config.type}" is not yet implemented`);

    default:
      // This shouldn't happen if manifest is correct
      throw new Error(`No implementation for connector type: ${config.type}`);
  }
}
