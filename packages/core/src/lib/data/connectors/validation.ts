/**
 * Manifest-Driven Configuration Validation
 * Validates data source configurations against the connector manifest
 */

import { ValidationError } from "../../data/core/errors";
import { CONNECTOR_MANIFEST, getConnector, type ConnectionField } from "./manifest";

/**
 * Validate a data source configuration against the manifest
 */
export function validateDataSourceConfig(config: {
  type: string;
  name: string;
  connection: Record<string, unknown>;
  options?: {
    batchSize?: number;
    rateLimit?: number;
    timeout?: number;
  };
}): void {
  // Validate basic structure
  if (!config) {
    throw new ValidationError("Data source config is required");
  }

  if (!config.type) {
    throw new ValidationError("Data source type is required", { config });
  }

  if (!config.name) {
    throw new ValidationError("Data source name is required", { config });
  }

  if (!config.connection || typeof config.connection !== "object") {
    throw new ValidationError("Data source connection config is required", { config });
  }

  // Get connector from manifest
  const connector = getConnector(config.type);
  if (!connector) {
    throw new ValidationError(`Unknown connector type: ${config.type}`, { type: config.type });
  }

  // Check if connector is implemented
  if (connector.status === "planned" || connector.status === "deprecated") {
    throw new ValidationError(
      `Connector "${connector.name}" is not available (status: ${connector.status})`,
      { type: config.type, status: connector.status }
    );
  }

  // Validate connection fields against manifest
  validateConnectionFields(config.type, config.connection, connector.auth);

  // Validate options against manifest limits
  if (config.options) {
    validateOptions(config.options, connector.limits);
  }
}

/**
 * Validate connection fields against auth config
 */
function validateConnectionFields(
  type: string,
  connection: Record<string, unknown>,
  auth: typeof CONNECTOR_MANIFEST[string]["auth"]
): void {
  const fields = getAuthFields(auth);
  const errors: string[] = [];

  for (const field of fields) {
    const value = connection[field.key];

    // Check required fields
    if (field.required && (value === undefined || value === null || value === "")) {
      errors.push(`Missing required field: ${field.label}`);
      continue;
    }

    // Skip validation for empty optional fields
    if (value === undefined || value === null || value === "") {
      continue;
    }

    // Type-specific validation
    validateFieldValue(field, value, errors);
  }

  if (errors.length > 0) {
    throw new ValidationError(
      `${type} configuration invalid: ${errors.join(", ")}`,
      { type, errors, connection }
    );
  }
}

/**
 * Get all fields from auth config
 */
function getAuthFields(auth: typeof CONNECTOR_MANIFEST[string]["auth"]): ConnectionField[] {
  switch (auth.type) {
    case "credentials":
      return auth.fields;
    case "oauth2":
      return auth.additionalFields || [];
    case "api_key":
      return auth.additionalFields || [];
    case "none":
      return auth.fields || [];
    default:
      return [];
  }
}

/**
 * Validate a single field value
 */
function validateFieldValue(field: ConnectionField, value: unknown, errors: string[]): void {
  switch (field.type) {
    case "string":
    case "secret":
      if (typeof value !== "string") {
        errors.push(`${field.label} must be a string`);
        return;
      }
      if ("minLength" in field && field.minLength && value.length < field.minLength) {
        errors.push(`${field.label} must be at least ${field.minLength} characters`);
      }
      if ("maxLength" in field && field.maxLength && value.length > field.maxLength) {
        errors.push(`${field.label} must be at most ${field.maxLength} characters`);
      }
      if ("pattern" in field && field.pattern) {
        const regex = new RegExp(field.pattern);
        if (!regex.test(value)) {
          errors.push(`${field.label} format is invalid`);
        }
      }
      break;

    case "number":
      const num = typeof value === "string" ? parseFloat(value) : value;
      if (typeof num !== "number" || isNaN(num)) {
        errors.push(`${field.label} must be a number`);
        return;
      }
      if ("min" in field && field.min !== undefined && num < field.min) {
        errors.push(`${field.label} must be at least ${field.min}`);
      }
      if ("max" in field && field.max !== undefined && num > field.max) {
        errors.push(`${field.label} must be at most ${field.max}`);
      }
      break;

    case "boolean":
      if (typeof value !== "boolean" && value !== "true" && value !== "false") {
        errors.push(`${field.label} must be a boolean`);
      }
      break;

    case "url":
      if (typeof value !== "string") {
        errors.push(`${field.label} must be a string`);
        return;
      }
      try {
        const url = new URL(value);
        if ("protocols" in field && field.protocols && field.protocols.length > 0) {
          const protocol = url.protocol.replace(":", "");
          if (!field.protocols.includes(protocol)) {
            errors.push(`${field.label} must use one of: ${field.protocols.join(", ")}`);
          }
        }
      } catch {
        errors.push(`${field.label} must be a valid URL`);
      }
      break;

    case "select":
      if (typeof value !== "string") {
        errors.push(`${field.label} must be a string`);
        return;
      }
      const validOptions = field.options.map(o => o.value);
      if (!validOptions.includes(value)) {
        errors.push(`${field.label} must be one of: ${validOptions.join(", ")}`);
      }
      break;

    case "multiselect":
      // Handle both array and comma-separated string formats
      let multiValues: string[];
      if (Array.isArray(value)) {
        multiValues = value;
      } else if (typeof value === "string") {
        // Parse comma-separated string (from form input)
        multiValues = value.split(",").map(v => v.trim()).filter(v => v.length > 0);
      } else {
        errors.push(`${field.label} must be an array or comma-separated string`);
        return;
      }
      const validMultiOptions = field.options.map(o => o.value);
      for (const v of multiValues) {
        if (!validMultiOptions.includes(v)) {
          errors.push(`${field.label} contains invalid option: ${v}`);
        }
      }
      break;

    case "json":
      if (typeof value === "string") {
        try {
          JSON.parse(value);
        } catch {
          errors.push(`${field.label} must be valid JSON`);
        }
      } else if (typeof value !== "object") {
        errors.push(`${field.label} must be a JSON object or string`);
      }
      break;
  }
}

/**
 * Validate options against manifest limits
 */
function validateOptions(
  options: { batchSize?: number; rateLimit?: number; timeout?: number },
  limits: typeof CONNECTOR_MANIFEST[string]["limits"]
): void {
  if (options.batchSize !== undefined) {
    if (typeof options.batchSize !== "number" || options.batchSize < 1) {
      throw new ValidationError("batchSize must be a positive number", {
        batchSize: options.batchSize,
      });
    }
    if (limits.maxBatchSize && options.batchSize > limits.maxBatchSize) {
      throw new ValidationError(`batchSize too large (max: ${limits.maxBatchSize})`, {
        batchSize: options.batchSize,
        max: limits.maxBatchSize,
      });
    }
  }

  if (options.rateLimit !== undefined) {
    if (typeof options.rateLimit !== "number" || options.rateLimit < 1) {
      throw new ValidationError("rateLimit must be a positive number", {
        rateLimit: options.rateLimit,
      });
    }
  }

  if (options.timeout !== undefined) {
    if (typeof options.timeout !== "number" || options.timeout < 1) {
      throw new ValidationError("timeout must be a positive number", {
        timeout: options.timeout,
      });
    }
    if (limits.maxTimeout && options.timeout > limits.maxTimeout) {
      throw new ValidationError(`timeout too large (max: ${limits.maxTimeout}ms)`, {
        timeout: options.timeout,
        max: limits.maxTimeout,
      });
    }
  }
}

/**
 * Validate ingestion mapping configuration
 */
export function validateIngestionMapping(mapping: {
  contentFields?: string[];
  idField?: string;
  metadataFields?: string[];
}): void {
  if (!mapping) {
    throw new ValidationError("Ingestion mapping is required");
  }

  if (!mapping.contentFields || !Array.isArray(mapping.contentFields)) {
    throw new ValidationError("Ingestion mapping requires contentFields array", { mapping });
  }

  if (mapping.contentFields.length === 0) {
    throw new ValidationError("Ingestion mapping contentFields cannot be empty", { mapping });
  }

  if (!mapping.idField || typeof mapping.idField !== "string") {
    throw new ValidationError("Ingestion mapping requires idField string", { mapping });
  }

  if (mapping.metadataFields && !Array.isArray(mapping.metadataFields)) {
    throw new ValidationError("Ingestion mapping metadataFields must be an array", { mapping });
  }
}
