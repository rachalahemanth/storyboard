/**
 * Memory Extraction Configuration
 *
 * Helpers for configuring which tables should trigger memory extraction.
 */

import { db } from "../../db/client";
import { sql, eq, and } from "drizzle-orm";
import { memoryExtractionConfig, type NewMemoryExtractionConfig } from "../../db/schema/memory";
import { logger } from "../utils/logger";

// ============================================================
// CONFIGURATION MANAGEMENT
// ============================================================

/**
 * Configure a table for automatic memory extraction.
 * This adds a config entry and enables the trigger.
 */
export async function configureMemoryExtraction(
  config: Omit<NewMemoryExtractionConfig, "id" | "createdAt" | "updatedAt">
): Promise<void> {
  const { tableSchema, tableName, applicationId } = config;

  // Upsert config
  await db
    .insert(memoryExtractionConfig)
    .values(config)
    .onConflictDoUpdate({
      target: [memoryExtractionConfig.tableSchema, memoryExtractionConfig.tableName],
      set: {
        contentColumns: config.contentColumns,
        entityType: config.entityType,
        applicationId: config.applicationId,
        organizationId: config.organizationId,
        idColumn: config.idColumn,
        minContentLength: config.minContentLength,
        enabled: config.enabled ?? true,
        updatedAt: sql`NOW()`,
      },
    });

  // Enable trigger on the table
  await db.execute(sql`
    SELECT memory.enable_extraction(${tableSchema}::text, ${tableName}::text)
  `);

  logger.info("MemoryConfig", "Memory extraction configured", {
    tableSchema,
    tableName,
    entityType: config.entityType,
    contentColumns: config.contentColumns,
  });
}

/**
 * Disable memory extraction for a table.
 */
export async function disableMemoryExtraction(
  tableSchema: string,
  tableName: string
): Promise<void> {
  // Update config to disabled
  await db
    .update(memoryExtractionConfig)
    .set({ enabled: false, updatedAt: sql`NOW()` })
    .where(
      and(
        eq(memoryExtractionConfig.tableSchema, tableSchema),
        eq(memoryExtractionConfig.tableName, tableName)
      )
    );

  // Disable trigger
  await db.execute(sql`
    SELECT memory.disable_extraction(${tableSchema}::text, ${tableName}::text)
  `);

  logger.info("MemoryConfig", "Memory extraction disabled", {
    tableSchema,
    tableName,
  });
}

/**
 * List all tables configured for memory extraction.
 */
export async function listMemoryExtractionConfigs(): Promise<
  Array<{
    tableSchema: string;
    tableName: string;
    entityType: string;
    contentColumns: string[];
    enabled: boolean;
  }>
> {
  const configs = await db
    .select({
      tableSchema: memoryExtractionConfig.tableSchema,
      tableName: memoryExtractionConfig.tableName,
      entityType: memoryExtractionConfig.entityType,
      contentColumns: memoryExtractionConfig.contentColumns,
      enabled: memoryExtractionConfig.enabled,
    })
    .from(memoryExtractionConfig);

  return configs.map((c) => ({
    ...c,
    contentColumns: c.contentColumns as string[],
  }));
}

// ============================================================
// TA APP CONFIGURATION
// ============================================================

/**
 * Configure default memory extraction for the TA app.
 * Call this during app initialization or as part of setup.
 */
export async function configureTAMemoryExtraction(
  applicationId: string,
  organizationId?: string
): Promise<void> {
  const configs: Array<Omit<NewMemoryExtractionConfig, "id" | "createdAt" | "updatedAt">> = [
    {
      applicationId,
      organizationId,
      tableSchema: "ta",
      tableName: "candidates",
      contentColumns: ["resume_text"],
      idColumn: "candidate_id",
      entityType: "candidate",
      minContentLength: 100,
      enabled: true,
    },
    {
      applicationId,
      organizationId,
      tableSchema: "ta",
      tableName: "job_requisitions",
      contentColumns: ["job_text"],
      idColumn: "job_req_id",
      entityType: "job",
      minContentLength: 100,
      enabled: true,
    },
  ];

  for (const config of configs) {
    try {
      await configureMemoryExtraction(config);
    } catch (error) {
      // Table might not exist yet
      logger.warn("MemoryConfig", "Failed to configure table", {
        tableSchema: config.tableSchema,
        tableName: config.tableName,
        error: String(error),
      });
    }
  }

  logger.info("MemoryConfig", "TA memory extraction configured", {
    applicationId,
    tables: configs.map((c) => `${c.tableSchema}.${c.tableName}`),
  });
}
