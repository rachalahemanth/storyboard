/**
 * Data Module Error Types
 * Consistent error handling across all components
 */

/**
 * Base error for all knowledge-related errors
 */
export class KnowledgeError extends Error {
  constructor(
    message: string,
    public code: string,
    public context?: Record<string, unknown>
  ) {
    super(message);
    this.name = "KnowledgeError";
  }

  toJSON() {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      context: this.context,
    };
  }
}

/**
 * Database/Query execution error
 */
export class QueryExecutionError extends KnowledgeError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, "QUERY_EXECUTION_FAILED", context);
    this.name = "QueryExecutionError";
  }
}

/**
 * Connector connection error
 */
export class ConnectorConnectionError extends KnowledgeError {
  constructor(connectorName: string, originalError: Error) {
    super(
      `Failed to connect to connector: ${connectorName} - ${originalError.message}`,
      "CONNECTOR_CONNECTION_FAILED",
      { connector: connectorName, originalError: originalError.message }
    );
    this.name = "ConnectorConnectionError";
  }
}

/**
 * Data source configuration error
 */
export class DataSourceConfigError extends KnowledgeError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, "DATA_SOURCE_CONFIG_ERROR", context);
    this.name = "DataSourceConfigError";
  }
}

/**
 * Ingestion error
 */
export class IngestionError extends KnowledgeError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, "INGESTION_ERROR", context);
    this.name = "IngestionError";
  }
}

/**
 * Schema discovery error
 */
export class SchemaDiscoveryError extends KnowledgeError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, "SCHEMA_DISCOVERY_FAILED", context);
    this.name = "SchemaDiscoveryError";
  }
}

/**
 * Validation error
 */
export class ValidationError extends KnowledgeError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, "VALIDATION_ERROR", context);
    this.name = "ValidationError";
  }
}

/**
 * Type guard: check if error is a KnowledgeError
 */
export function isKnowledgeError(error: unknown): error is KnowledgeError {
  return error instanceof KnowledgeError;
}

/**
 * Error handler: convert any error to KnowledgeError
 */
export function handleError(error: unknown, defaultCode: string, context?: Record<string, unknown>): KnowledgeError {
  if (isKnowledgeError(error)) {
    return error;
  }

  if (error instanceof Error) {
    return new KnowledgeError(error.message, defaultCode, {
      ...context,
      originalError: error.message,
    });
  }

  return new KnowledgeError(String(error), defaultCode, context);
}
