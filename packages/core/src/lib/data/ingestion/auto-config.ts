/**
 * Auto-Configuration using LLM
 * Automatically suggest sync configurations based on data source structure
 */

import { generateObject } from "ai";
import z from "zod/v4";
import { getModelInstance } from "../../utils/models";
import type { DatabaseSchema, ApiSchema, CsvSchema } from "./connectors";
import type { SyncConfig } from "./sync-config";
import {
  DATABASE_AUTO_CONFIG_SYSTEM,
  API_AUTO_CONFIG_SYSTEM,
  CSV_AUTO_CONFIG_SYSTEM,
} from "../../prompts";

// Zod schemas for validation
const databaseTableConfigSchema = z.object({
  tableName: z.string(),
  contentFields: z.array(z.string()), // Multiple text fields to embed together
  idField: z.string(),
  metadataFields: z.array(z.string()),
  whereClause: z.string().optional(),
});

const apiEndpointConfigSchema = z.object({
  path: z.string(),
  method: z.enum(["GET", "POST"]),
  contentPath: z.string(),
  idPath: z.string(),
  metadataPaths: z.record(z.string(), z.string()),
});

const csvColumnConfigSchema = z.object({
  contentColumn: z.string(),
  idColumn: z.string(),
  metadataColumns: z.array(z.string()),
});

const syncConfigSchema = z.object({
  tables: z.array(databaseTableConfigSchema).optional(),
  endpoints: z.array(apiEndpointConfigSchema).optional(),
  columns: csvColumnConfigSchema.optional(),
  rationale: z.string(),
});

/**
 * Generate sync configuration for a database
 */
export async function autoConfigureDatabase(
  schema: DatabaseSchema
): Promise<SyncConfig & { rationale: string }> {
  const userPrompt = `Database Schema:
${JSON.stringify(schema, null, 2)}

Analyze this schema and suggest sync configuration.`;

  const model = getModelInstance('gpt-oss-120b');

  const { object } = await generateObject({
    model,
    system: DATABASE_AUTO_CONFIG_SYSTEM,
    prompt: userPrompt,
    schema: syncConfigSchema,
    temperature: 0.1,
    experimental_telemetry: {
      isEnabled: true,
      functionId: "auto-config-database",
      recordInputs: true,
      recordOutputs: true,
    },
  });

  return object as SyncConfig & { rationale: string };
}

/**
 * Generate sync configuration for an API
 */
export async function autoConfigureApi(
  schema: ApiSchema
): Promise<SyncConfig & { rationale: string }> {
  const userPrompt = `API Response Structure:
${JSON.stringify(schema, null, 2)}

Analyze this API structure and suggest sync configuration.`;

  const model = getModelInstance('gpt-oss-120b');

  const { object } = await generateObject({
    model,
    system: API_AUTO_CONFIG_SYSTEM,
    prompt: userPrompt,
    schema: syncConfigSchema,
    temperature: 0.1,
    experimental_telemetry: {
      isEnabled: true,
      functionId: "auto-config-api",
      recordInputs: true,
      recordOutputs: true,
    },
  });

  return object as SyncConfig & { rationale: string };
}

/**
 * Generate sync configuration for CSV
 */
export async function autoConfigureCsv(
  schema: CsvSchema
): Promise<SyncConfig & { rationale: string }> {
  const userPrompt = `CSV Structure:
Headers: ${schema.headers.join(", ")}
Column Types: ${JSON.stringify(schema.columnTypes, null, 2)}
Sample Rows:
${JSON.stringify(schema.sampleRows, null, 2)}

Analyze this CSV structure and suggest sync configuration.`;

  const model = getModelInstance('gpt-oss-120b');

  const { object } = await generateObject({
    model,
    system: CSV_AUTO_CONFIG_SYSTEM,
    prompt: userPrompt,
    schema: syncConfigSchema,
    temperature: 0.1,
    experimental_telemetry: {
      isEnabled: true,
      functionId: "auto-config-csv",
      recordInputs: true,
      recordOutputs: true,
    },
  });

  return object as SyncConfig & { rationale: string };
}

/**
 * Auto-configure based on data source type
 */
export async function autoConfigureDataSource(
  schema: DatabaseSchema | ApiSchema | CsvSchema,
  sourceType: string
): Promise<SyncConfig & { rationale: string }> {
  if ("tables" in schema) {
    return autoConfigureDatabase(schema as DatabaseSchema);
  } else if ("sampleResponse" in schema) {
    return autoConfigureApi(schema as ApiSchema);
  } else if ("headers" in schema) {
    return autoConfigureCsv(schema as CsvSchema);
  } else {
    throw new Error(`Unsupported data source type: ${sourceType}`);
  }
}
