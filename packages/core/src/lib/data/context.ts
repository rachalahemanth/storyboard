/**
 * Context Factories
 *
 * Pure derivation and instantiation functions.
 * No DB queries - all data comes from Snapshot.
 */

import { db } from "../../db/client";
import { openai } from "@ai-sdk/openai";
import { embedMany } from "ai";
import { PgvectorDocumentStore, DrizzleMetadataAdapter } from "./core/adapter";
import { createConnector } from "./ingestion/connectors";
import type { DataSourceSnapshot, TableSchema, ConnectorSpec, KbIndexConfig } from "./snapshot";
import type { DataSourceConnector, LookupRelationship } from "./ingestion/connectors/types";

// ============================================
// Types
// ============================================

export interface PlannerContext {
  applicationId: string;
  tables: Record<string, TableSchema>;
  kbIndexes: KbIndexConfig[];
  lookupRelationships: LookupRelationship[];
}

export interface StructuredContext {
  db: typeof db;
  connectors: Record<string, DataSourceConnector>;
  sourceMap: Record<string, string>;
  userId?: string;
}

export interface KbContext {
  vectorStore: PgvectorDocumentStore;
  metadataAdapter: DrizzleMetadataAdapter;
  embedText: (input: string) => Promise<number[]>;
}

// ============================================
// Derivation Functions (pure, no I/O)
// ============================================

/**
 * Derive planner context from snapshot
 * Used to build LLM prompts with schema information
 */
export function derivePlannerContext(snapshot: DataSourceSnapshot): PlannerContext {
  return {
    applicationId: snapshot.applicationId,
    tables: snapshot.tables,
    kbIndexes: snapshot.kbIndexes,
    lookupRelationships: snapshot.lookupRelationships,
  };
}

// ============================================
// Instantiation Functions (creates runtime objects)
// ============================================

/**
 * Instantiate connectors from specs
 * Creates connector instances but does not connect them
 */
export function instantiateConnectors(
  specs: Record<string, ConnectorSpec>
): Record<string, DataSourceConnector> {
  const connectors: Record<string, DataSourceConnector> = {};

  for (const [id, spec] of Object.entries(specs)) {
    connectors[id] = createConnector({
      type: spec.type as any,
      name: spec.name,
      connection: spec.connection,
    });
  }

  return connectors;
}

/**
 * Instantiate KB context
 * Creates vector store and embedding function
 */
export function instantiateKbContext(): KbContext {
  const vectorStore = new PgvectorDocumentStore();
  const metadataAdapter = new DrizzleMetadataAdapter();

  const embedText = async (input: string): Promise<number[]> => {
    const { embeddings } = await embedMany({
      model: openai.embedding("text-embedding-3-small"),
      values: [input],
      experimental_telemetry: {
        isEnabled: true,
        functionId: "kb-embed-text",
        recordInputs: false,
        recordOutputs: false,
      },
    });
    const embedding = embeddings[0];
    if (!embedding) throw new Error("Failed to generate embedding");
    return Array.from(embedding);
  };

  return { vectorStore, metadataAdapter, embedText };
}

// ============================================
// Instantiation Functions (structured context)
// ============================================

/**
 * Instantiate structured context from snapshot
 * Creates connector instances for query execution
 */
export function instantiateStructuredContext(
  snapshot: DataSourceSnapshot,
  options?: { userId?: string }
): StructuredContext {
  return {
    db,
    connectors: instantiateConnectors(snapshot.connectorSpecs),
    sourceMap: snapshot.sourceMap,
    userId: options?.userId,
  };
}
