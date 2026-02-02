/**
 * Sync Configuration Types
 * Defines what and how to sync from data sources
 */

export interface DatabaseTableConfig {
  tableName: string;
  contentFields: string[];        // Columns to embed together for semantic search
  idField: string;                // Unique identifier column
  metadataFields: string[];       // Columns to include as metadata
  whereClause?: string;           // Optional SQL WHERE clause
  joinClauses?: string[];         // Optional JOIN clauses
}

export interface ApiEndpointConfig {
  path: string;
  method: "GET" | "POST";
  contentPath: string;            // JSON path to content (e.g., "data.description")
  idPath: string;                 // JSON path to ID (e.g., "data.id")
  metadataPaths: Record<string, string>;  // e.g., { "author": "data.author.name" }
  paginationConfig?: {
    type: "offset" | "cursor" | "page";
    paramName: string;
    startValue: string | number;
  };
}

export interface CsvColumnConfig {
  contentColumn: string;
  idColumn: string;
  metadataColumns: string[];
}

export type SyncConfig = {
  // For database sources
  tables?: DatabaseTableConfig[];

  // For API sources
  endpoints?: ApiEndpointConfig[];

  // For CSV sources
  columns?: CsvColumnConfig;

  // Common options
  batchSize?: number;
  scheduleEnabled?: boolean;
  scheduleInterval?: string;  // cron expression
};

export const defaultSyncConfig: Partial<SyncConfig> = {
  batchSize: 100,
  scheduleEnabled: false,
};
