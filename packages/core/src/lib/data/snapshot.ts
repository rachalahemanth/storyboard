/**
 * Data Source Snapshot
 *
 * The single source of truth for data source state.
 * Only this module queries the data_sources table.
 */

import { db } from "../../db/client";
import { dataSources } from "../../db/schema";
import { eq } from "drizzle-orm";
import { snapshotCache as appSnapshotCache } from "../../lib/utils/cache";
import type { LookupRelationship } from "./ingestion/connectors/types";

// ============================================
// Types
// ============================================

export interface TableSchema {
  name: string;
  description?: string;
  columns: Array<{ name: string; type: string; nullable?: boolean; description?: string }>;
  foreignKeys?: Array<{
    column: string;
    referencedTable: string;
    referencedColumn: string;
  }>;
}

export interface ConnectorSpec {
  id: string;
  type: string;
  name: string;
  connection: Record<string, unknown>;
}

/**
 * Semantic index kind - determines how KB results are used
 *
 * - row_filter: KB returns entity IDs → filter rows by ID
 *   Example: "candidates with machine learning experience"
 *   SQL becomes: WHERE candidates.id = ANY(:kb_ids)
 *
 * - value_set: KB returns column values → filter by value discovery
 *   Example: "security-related roles" → returns ["CISO", "Security Analyst"]
 *   SQL becomes: WHERE job_roles.title = ANY(:kb_values)
 */
export type SemanticIndexKind = "row_filter" | "value_set";

/**
 * KB index config - derived from syncConfig.tables (DatabaseTableConfig)
 * Tells the planner exactly what's indexed in KB for semantic search
 *
 * This is the capability contract that enables informed planning decisions:
 * - contentFields: which text columns are embedded (semantic search targets)
 * - semantics: how KB results should be used (row_filter vs value_set)
 * - joinKey: explicit mapping for hybrid operations (SQL field ↔ KB metadata key)
 * - metadataFields: what's filterable in KB
 */
export interface KbIndexConfig {
  tableName: string;
  contentFields: string[];    // Columns embedded for semantic search (can be multiple)
  idField: string;            // Primary key field name
  semantics: SemanticIndexKind; // How to use KB results: row_filter (by ID) or value_set (by value)
  valueColumn?: string;       // For value_set: which column's value to return
  joinKey: {                  // Explicit join key mapping
    sqlField: string;         // Column name in SQL results
    kbMetadataKey: string;    // Metadata key in KB (e.g., "recordId")
  } | null;
  metadataFields: string[];   // Columns available as KB filters
}

export interface DataSourceSnapshot {
  applicationId: string;

  // Derived from syncConfig.fullSchema
  tables: Record<string, TableSchema>;

  // KB index config - derived from syncConfig.tables
  kbIndexes: KbIndexConfig[];

  // Lookup relationships - from connector's lookupRelationships
  // Used by SEMANTIC_RESOLVE to map user concepts to actual values
  lookupRelationships: LookupRelationship[];

  // For connector instantiation
  connectorSpecs: Record<string, ConnectorSpec>;

  // tableName → connectorId
  sourceMap: Record<string, string>;

  // For cache invalidation
  snapshotVersion: string;
}

// ============================================
// Cache (uses unified AppCacheManager)
// ============================================

const SNAPSHOT_KEY = "snapshot";

export function invalidateSnapshot(applicationId: string): void {
  appSnapshotCache.clearApp(applicationId);
}

// ============================================
// Resolver (THE ONLY DB CALL)
// ============================================

export async function resolveDataSourceSnapshot(
  applicationId: string
): Promise<DataSourceSnapshot> {
  // Check cache (TTL handled by AppCacheManager)
  const cached = appSnapshotCache.get(applicationId, SNAPSHOT_KEY);
  if (cached) {
    return cached;
  }

  // Single DB query
  const sources = await db
    .select()
    .from(dataSources)
    .where(eq(dataSources.appId, applicationId));

  // Derive tables from syncConfig.fullSchema
  const tables: Record<string, TableSchema> = {};
  const kbIndexes: KbIndexConfig[] = [];
  const lookupRelationships: LookupRelationship[] = [];
  const connectorSpecs: Record<string, ConnectorSpec> = {};
  const sourceMap: Record<string, string> = {};

  for (const source of sources) {
    if (source.status !== "active") continue;

    // Build connector spec
    connectorSpecs[source.id] = {
      id: source.id,
      type: source.type,
      name: source.name,
      connection: source.config as Record<string, unknown>,
    };

    const syncConfig = source.config as any;

    // Extract tables from fullSchema
    if (syncConfig?.fullSchema?.tables) {
      for (const table of syncConfig.fullSchema.tables) {
        const tableName = table.name;
        tables[tableName] = {
          name: tableName,
          description: table.description || `From ${source.name}`,
          columns: table.columns || [],
          foreignKeys: table.foreignKeys || [],
        };
        sourceMap[tableName] = source.id;
      }
    }

    // Extract lookup relationships from connector (standardized contract)
    if (syncConfig?.fullSchema?.lookupRelationships) {
      for (const rel of syncConfig.fullSchema.lookupRelationships) {
        lookupRelationships.push(rel);
      }
    }

    // Extract KB index config from syncConfig.tables (DatabaseTableConfig)
    if (syncConfig?.tables && Array.isArray(syncConfig.tables)) {
      for (const tableConfig of syncConfig.tables) {
        // Determine semantics: value_set if explicitly configured, otherwise row_filter (default)
        const semantics: SemanticIndexKind = tableConfig.semantics || "row_filter";

        kbIndexes.push({
          tableName: tableConfig.tableName,
          contentFields: tableConfig.contentFields || [],
          idField: tableConfig.idField,
          semantics,
          valueColumn: tableConfig.valueColumn,
          // Build explicit join key mapping - uses recordId as the KB metadata key
          joinKey: tableConfig.idField
            ? { sqlField: tableConfig.idField, kbMetadataKey: "recordId" }
            : null,
          metadataFields: tableConfig.metadataFields || [],
        });
      }
    }
  }

  // Compute version for cache invalidation
  const maxUpdatedAt = sources.reduce((max, s) =>
    s.updatedAt > max ? s.updatedAt : max,
    ''
  );
  const snapshotVersion = `${applicationId}:${maxUpdatedAt}`;

  const snapshot: DataSourceSnapshot = {
    applicationId,
    tables,
    kbIndexes,
    lookupRelationships,
    connectorSpecs,
    sourceMap,
    snapshotVersion,
  };

  // Cache it (TTL handled by AppCacheManager)
  appSnapshotCache.set(applicationId, SNAPSHOT_KEY, snapshot);

  return snapshot;
}
