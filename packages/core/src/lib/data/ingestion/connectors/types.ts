/**
 * Data Source Connector Types
 *
 * Note: 3rd party integrations are handled via Nango.
 * This module only contains types for local connectors (postgres, files).
 */

// ============================================
// Re-export from Manifest (Single Source of Truth)
// ============================================

export type { DataSourceType, ConnectorCategory } from "../../connectors";
export { CONNECTOR_TYPES, CONNECTOR_CATEGORIES } from "../../connectors";

// ============================================
// Lookup Relationships (Connector-Agnostic)
// ============================================

/**
 * Describes a lookup relationship where a column's values
 * can be resolved via semantic search against a lookup source.
 */
export interface LookupRelationship {
  /** The column that references lookup values (e.g., "job_requisitions.status") */
  column: string;
  /** The lookup source containing valid values (e.g., "enum_status", "/api/statuses") */
  lookupSource: string;
  /** Optional: the field in the lookup source that contains the value to use */
  valueField?: string;
}

/**
 * Base schema fields that all schema types can include.
 */
export interface BaseSchemaFields {
  lookupRelationships?: LookupRelationship[];
}

// ============================================
// Runtime Types
// ============================================

import type { DataSourceType } from "../../connectors";

export interface DataSourceConfig {
  type: DataSourceType;
  name: string;
  connection: Record<string, unknown>;
  options?: {
    batchSize?: number;
    rateLimit?: number;
    timeout?: number;
  };
}

/**
 * Connector Capabilities
 */
export interface ConnectorCapabilities {
  canRead: boolean;
  canInsert: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  canModifySchema: boolean;
}

export interface DataRecord {
  id: string;
  data: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

export interface IngestionMapping {
  contentFields: string[];
  idField: string;
  metadataFields?: string[];
  template?: string;
}

export interface DataSourceConnector {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  query(query: string | object): Promise<DataRecord[]>;
  count?(): Promise<number>;
  introspect?(): Promise<DataSourceSchema>;
  readonly capabilities: ConnectorCapabilities;
}

// ============================================
// Schema Types
// ============================================

export interface DatabaseSchema extends BaseSchemaFields {
  tables: Array<{
    name: string;
    rowCount?: number;
    columns: Array<{
      name: string;
      type: string;
      nullable: boolean;
      isGenerated?: boolean;
      isPrimaryKey?: boolean;
      isForeignKey?: boolean;
      referencedTable?: string;
      enumValues?: string[];
    }>;
    foreignKeys?: Array<{
      column: string;
      referencedTable: string;
      referencedColumn: string;
    }>;
  }>;
}

export interface FilesSchema {
  type: "files";
  uploadDir: string;
  files: Array<{
    filename: string;
    originalName?: string;
    size?: number;
    mimeType?: string;
    url: string;
    fileId: string;
  }>;
  tables?: Array<{
    name: string;
    sourceFile: string;
    sourceFileId: string;
    columns: Array<{
      name: string;
      type: string;
      nullable?: boolean;
    }>;
    rowCount: number;
  }>;
  totalCount: number;
}

export type DataSourceSchema = DatabaseSchema | FilesSchema;

export interface BatchIngestionResult {
  totalRecords: number;
  successCount: number;
  failureCount: number;
  errors: Array<{ recordId: string; error: string }>;
  syncMetadata: {
    startedAt: string;
    completedAt: string;
    duration: number;
  };
}
