/**
 * Configuration Validation Service
 * Delegates to manifest-driven validation
 */

// Re-export manifest-driven validation
export { validateDataSourceConfig, validateIngestionMapping } from "../../../data/connectors/validation";
