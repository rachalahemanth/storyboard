/**
 * Data Source Sync Handler
 *
 * Scheduled batch reconciliation for data sources.
 * Processes sync_jobs from pgmq to perform full or incremental syncs.
 *
 * Use Sync when:
 * - Initial data load / setup
 * - Scheduled batch updates (cron)
 * - Full reconciliation needed
 * - Source doesn't support real-time events
 * - Manual "re-sync" triggered by user
 *
 * Use CDC (not Sync) when:
 * - Source supports webhooks/events
 * - Need immediate data freshness
 * - Changes are granular single records
 *
 * Key behaviors:
 * - Batch: Processes all records at once
 * - Reconciliation: Deletes stale, upserts current
 * - Scheduled: Triggered by cron or manual action
 * - State: Tracks lastSyncAt timestamp
 */

import { db } from "../../../db/client";
import { dataSources } from "../../../db/schema";
import { dataDocuments } from "../../../db/schema/data";
import { eq, and, isNull, sql } from "drizzle-orm";
import type { SyncJobMessage } from "../../queue";
import { logger } from "../../utils/logger";
import { invalidateSnapshot } from "../../data/snapshot";
import { clearNlQueryPlanCache } from "../../data/query/tool";
import { invalidateToolUniverseCache } from "../../ai/tools/universe";

/**
 * Emit sync progress event via pgmq.emit()
 */
async function emitProgress(
  dataSourceId: string,
  stage: string,
  current: number,
  total: number,
  message?: string
): Promise<void> {
  const topic = `datasource:${dataSourceId}`;
  const payload = { dataSourceId, stage, current, total, message };

  await db.execute(sql`
    SELECT pgmq.emit(
      ${JSON.stringify(payload)}::jsonb,
      'sync_progress',
      ${topic}
    )
  `);
}

/**
 * Process a sync job
 */
export async function processSyncJob(job: SyncJobMessage): Promise<void> {
  const { dataSourceId, organizationId, userId, action } = job;

  try {
    // Emit start event
    await emitProgress(dataSourceId, "configuring", 0, 100, "Starting sync...");

    // Update status to syncing
    await db
      .update(dataSources)
      .set({ lastSyncStatus: action === "resync" ? "syncing" : "configuring" })
      .where(eq(dataSources.id, dataSourceId));

    // Get data source
    const [source] = await db
      .select()
      .from(dataSources)
      .where(
        and(
          eq(dataSources.id, dataSourceId),
          eq(dataSources.organizationId, organizationId)
        )
      )
      .limit(1);

    if (!source) {
      logger.error("Sync", "Data source not found", { dataSourceId });
      return;
    }

    // Create connector
    const { createConnector } = await import("@/lib/data/ingestion/connectors");

    // Build connection config - for "files" type, inject applicationId and dataSourceId
    const connectionConfig = source.type === "files"
      ? {
          ...source.connection as any,
          applicationId: source.applicationId,
          dataSourceId: source.id,
        }
      : source.connection as any;

    const connector = createConnector({
      type: source.type as any,
      name: source.name,
      connection: connectionConfig,
    });

    // Introspect and auto-configure
    let syncConfig = source.syncConfig as any;

    if (!syncConfig || action === "resync") {
      if (connector.introspect) {
        await connector.connect();
        const schema = await connector.introspect();
        await connector.disconnect();

        // File-based sources don't need LLM auto-config
        if (source.type === "files" || source.type === "google-drive" || source.type === "s3") {
          syncConfig = {
            fullSchema: schema,
            type: source.type,
          };
        } else {
          // Generate sync config using LLM for database/API sources
          const { autoConfigureDataSource: autoConfig } = await import(
            "@/lib/data/ingestion/auto-config"
          );

          const llmConfig = await autoConfig(schema as any, source.type as any);

          syncConfig = {
            fullSchema: schema,
            ...llmConfig,
          };
        }

        // Save config
        await db
          .update(dataSources)
          .set({
            syncConfig: syncConfig,
            lastSyncStatus: "syncing",
          })
          .where(eq(dataSources.id, dataSourceId));
      }
    } else {
      await db
        .update(dataSources)
        .set({ lastSyncStatus: "syncing" })
        .where(eq(dataSources.id, dataSourceId));
    }

    // Clear existing documents before sync
    await db
      .delete(dataDocuments)
      .where(
        and(
          eq(dataDocuments.dataSourceId, source.id),
          eq(dataDocuments.organizationId, organizationId)
        )
      );

    // Sync data based on syncConfig
    if (syncConfig) {
      await syncDataSource(source, syncConfig, organizationId, userId, connector, dataSourceId);
    }

    // Generate entity tools for database sources (not file-based sources)
    const hasFullSchema = !!syncConfig?.fullSchema?.tables;
    if (hasFullSchema && source.type !== "files" && source.type !== "google-drive" && source.type !== "s3") {
      await emitProgress(dataSourceId, "generating_tools", 0, 100, "Generating entity tools...");
      await generateEntityTools(source, syncConfig, userId);
    }

    // Invalidate caches after successful sync
    invalidateSnapshot(source.applicationId);
    clearNlQueryPlanCache(source.applicationId);
    invalidateToolUniverseCache(source.applicationId);

    // Emit completion
    await emitProgress(dataSourceId, "complete", 100, 100, "Sync completed");

    // Update status to success
    await db
      .update(dataSources)
      .set({
        lastSyncStatus: "success",
        lastSyncAt: new Date().toISOString(),
      })
      .where(eq(dataSources.id, dataSourceId));
  } catch (error) {
    logger.error("Sync", "Failed to sync data source", { dataSourceId, error });

    // Update status to failed
    await db
      .update(dataSources)
      .set({ lastSyncStatus: "failed" })
      .where(eq(dataSources.id, dataSourceId))
      .catch(() => {});

    throw error; // Re-throw to trigger retry
  }
}

/**
 * Sync data from a data source using its config
 */
async function syncDataSource(
  source: any,
  syncConfig: any,
  organizationId: string,
  userId: string,
  connector: any,
  dataSourceId: string
): Promise<void> {
  // Handle file-based sources (Files, Google Drive, S3)
  if (source.type === "files" || source.type === "google-drive" || source.type === "s3") {
    await syncFileSource(source, organizationId, userId, connector, dataSourceId);
  } else if (syncConfig.tables && Array.isArray(syncConfig.tables)) {
    // For database/API sources with tables
    await syncTableSource(source, syncConfig, organizationId, userId, connector, dataSourceId);
  }

  // Generate embeddings for synced documents
  await generateEmbeddings(source.id, organizationId, dataSourceId);
}

/**
 * Sync file-based sources (Files, Google Drive, S3)
 * Handles both document files and structured data files (Excel, CSV)
 */
async function syncFileSource(
  source: any,
  organizationId: string,
  userId: string,
  connector: any,
  dataSourceId: string
): Promise<void> {
  const { readFile } = await import("fs/promises");
  const { join } = await import("path");
  const { existsSync } = await import("fs");
  const {
    isExcelFile,
    parseExcelStructure,
    extractTextFromFile,
    isFileTypeSupported,
  } = await import("@/lib/files");

  await connector.connect();
  const records = await connector.query({ maxKeys: 100, maxResults: 100 });

  // Get current file IDs from the sync
  const currentFileIds = new Set<string>(
    records.map((r: any) => r.metadata?.fileId || r.data?.fileId).filter(Boolean) as string[]
  );

  // Clean up documents from files that no longer exist
  await cleanupRemovedFiles(source.id, organizationId, currentFileIds);

  const total = records.length;
  let processedCount = 0;

  for (let i = 0; i < records.length; i++) {
    const record = records[i];
    const fileData = record.data as any;
    const fileId = fileData.fileId || record.id;
    const filename = fileData.filename || fileData.name || `file_${record.id}`;
    const mimeType = fileData.mimeType || record.metadata?.mimeType || "";
    const url = fileData.url || "";

    // For local files, construct the filepath
    let filepath: string | null = null;
    if (source.type === "files") {
      const { applicationId, dataSourceId: dsId } = source.connection || {};
      if (applicationId && dsId) {
        filepath = join(
          process.cwd(),
          "public",
          "uploads",
          "data-sources",
          applicationId,
          dsId,
          filename
        );
      }
    }

    try {
      // Check if this is a structured data file (Excel/CSV)
      if (filepath && existsSync(filepath) && isExcelFile(mimeType, filename)) {
        // Handle Excel as structured data - create row documents
        const buffer = await readFile(filepath);
        const structure = await parseExcelStructure(buffer);

        for (const sheet of structure.sheets) {
          const collection = sheet.name;

          // Delete existing rows from this file's sheet before re-syncing
          await db.delete(dataDocuments).where(
            and(
              eq(dataDocuments.dataSourceId, source.id),
              eq(dataDocuments.organizationId, organizationId),
              sql`metadata->>'sourceFileId' = ${fileId}`,
              sql`metadata->>'sheetName' = ${sheet.name}`
            )
          );

          // Insert each row as a document
          for (let rowIdx = 0; rowIdx < sheet.rows.length; rowIdx++) {
            const row = sheet.rows[rowIdx];
            const rowContent = sheet.columns
              .map((c) => `${c.name}: ${row[c.name] ?? ""}`)
              .join(", ");

            await db.insert(dataDocuments).values({
              dataSourceId: source.id,
              collection,
              organizationId,
              appId: source.appId,
              name: `${sheet.name}_row_${rowIdx + 1}`,
              content: rowContent,
              fileUrl: url,
              fileType: "xlsx",
              metadata: {
                sourceFile: filename,
                sourceFileId: fileId,
                sheetName: sheet.name,
                rowIndex: rowIdx + 1,
                rowData: row,
                sourceType: source.type,
              },
              createdBy: userId,
            });
          }

          processedCount += sheet.rows.length;
        }

        await emitProgress(
          dataSourceId,
          "syncing",
          i + 1,
          total,
          `Processed Excel: ${filename} (${structure.totalRows} rows)`
        );
      } else if (filepath && existsSync(filepath) && (mimeType.includes("csv") || filename.endsWith(".csv"))) {
        // Handle CSV as structured data
        const buffer = await readFile(filepath);
        const content = buffer.toString("utf-8");
        const lines = content.split("\n").filter((l) => l.trim());

        if (lines.length > 0) {
          const headers = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
          const tableName = filename.replace(/\.csv$/i, "");

          // Delete existing rows from this CSV before re-syncing
          await db.delete(dataDocuments).where(
            and(
              eq(dataDocuments.dataSourceId, source.id),
              eq(dataDocuments.organizationId, organizationId),
              sql`metadata->>'sourceFileId' = ${fileId}`
            )
          );

          // Insert each row as a document
          for (let rowIdx = 1; rowIdx < lines.length; rowIdx++) {
            const values = lines[rowIdx].split(",").map((v) => v.trim().replace(/^"|"$/g, ""));
            const rowData: Record<string, string> = {};
            headers.forEach((h, idx) => {
              rowData[h] = values[idx] || "";
            });

            const rowContent = headers
              .map((h, idx) => `${h}: ${values[idx] ?? ""}`)
              .join(", ");

            await db.insert(dataDocuments).values({
              dataSourceId: source.id,
              collection: tableName,
              organizationId,
              appId: source.appId,
              name: `${tableName}_row_${rowIdx}`,
              content: rowContent,
              fileUrl: url,
              fileType: "csv",
              metadata: {
                sourceFile: filename,
                sourceFileId: fileId,
                rowIndex: rowIdx,
                rowData,
                sourceType: source.type,
              },
              createdBy: userId,
            });
          }

          processedCount += lines.length - 1;
          await emitProgress(
            dataSourceId,
            "syncing",
            i + 1,
            total,
            `Processed CSV: ${filename} (${lines.length - 1} rows)`
          );
        }
      } else {
        // Handle as document file - extract text content
        let textContent: string;

        if (filepath && existsSync(filepath) && isFileTypeSupported(mimeType, filename)) {
          const buffer = await readFile(filepath);
          textContent = await extractTextFromFile({
            fileBuffer: buffer,
            fileName: filename,
            mimeType,
          });
        } else {
          // Fall back to metadata only
          textContent = JSON.stringify(fileData);
        }

        // Delete existing document for this file before re-syncing
        await db.delete(dataDocuments).where(
          and(
            eq(dataDocuments.dataSourceId, source.id),
            eq(dataDocuments.organizationId, organizationId),
            sql`metadata->>'sourceFileId' = ${fileId}`
          )
        );

        await db.insert(dataDocuments).values({
          dataSourceId: source.id,
          collection: "files",
          organizationId,
          appId: source.appId,
          name: filename,
          content: textContent,
          fileUrl: url,
          fileType: filename.split(".").pop() || "unknown",
          fileSize: String(fileData.size || 0),
          metadata: {
            sourceFile: filename,
            sourceFileId: fileId,
            mimeType,
            sourceType: source.type,
          },
          createdBy: userId,
        });

        processedCount++;
        await emitProgress(
          dataSourceId,
          "syncing",
          i + 1,
          total,
          `Processed file: ${filename}`
        );
      }
    } catch (error) {
      console.error(`[Sync] Error processing file ${filename}:`, error);
      // Continue with other files
    }
  }

  await connector.disconnect();
}

/**
 * Clean up documents from files that have been removed
 */
async function cleanupRemovedFiles(
  dataSourceId: string,
  organizationId: string,
  currentFileIds: Set<string>
): Promise<void> {
  if (currentFileIds.size === 0) return;

  // Get all unique sourceFileIds currently in documents
  const existingDocs = await db
    .select({ metadata: dataDocuments.metadata })
    .from(dataDocuments)
    .where(
      and(
        eq(dataDocuments.dataSourceId, dataSourceId),
        eq(dataDocuments.organizationId, organizationId)
      )
    );

  const existingFileIds = new Set<string>();
  for (const doc of existingDocs) {
    const fileId = (doc.metadata as any)?.sourceFileId;
    if (fileId) existingFileIds.add(fileId);
  }

  // Find file IDs that exist in documents but not in current files
  const removedFileIds: string[] = [];
  for (const fileId of existingFileIds) {
    if (!currentFileIds.has(fileId)) {
      removedFileIds.push(fileId);
    }
  }

  // Delete documents for removed files
  for (const fileId of removedFileIds) {
    await db.delete(dataDocuments).where(
      and(
        eq(dataDocuments.dataSourceId, dataSourceId),
        eq(dataDocuments.organizationId, organizationId),
        sql`metadata->>'sourceFileId' = ${fileId}`
      )
    );
    console.log(`[Sync] Cleaned up documents for removed file: ${fileId}`);
  }
}

/**
 * Sync table-based sources (databases, APIs)
 */
async function syncTableSource(
  source: any,
  syncConfig: any,
  organizationId: string,
  userId: string,
  connector: any,
  dataSourceId: string
): Promise<void> {
  const { serializeForEmbedding, buildLookupMetaMap, buildDocumentMetadata } = await import("./serialize");

  const lookupMetaMap = buildLookupMetaMap(syncConfig);

  await connector.connect();

  const totalTables = syncConfig.tables.length;
  let tableIndex = 0;

  for (const tableConfig of syncConfig.tables) {
    const collection = tableConfig.tableName;

    // Emit table progress
    await emitProgress(
      dataSourceId,
      "syncing",
      tableIndex,
      totalTables,
      `Syncing table: ${collection} (${tableIndex + 1}/${totalTables})`
    );

    // Build query based on connector type
    let query: any;
    if (source.type === "postgres" || source.type === "mysql" || source.type === "sqlserver") {
      query = `SELECT * FROM ${collection} LIMIT 100`;
    } else if (source.type === "rest-api" || source.type === "graphql") {
      query = { endpoint: tableConfig.endpoint || tableConfig.path || collection };
    } else {
      query = collection;
    }

    try {
      const records = await connector.query(query);

      // Use configured idField to extract the actual record ID from data
      const idField = tableConfig.idField || 'id';

      for (const record of records) {
        // Get the actual ID from the row data, fallback to synthetic record.id
        const recordId = record.data?.[idField]?.toString() || record.id;

        const content = serializeForEmbedding(record.data, tableConfig.contentFields);

        const metadata: Record<string, unknown> = {
          ...(record.metadata || {}),
          ...buildDocumentMetadata(collection, recordId, lookupMetaMap),
        };

        await db.insert(dataDocuments).values({
          dataSourceId: source.id,
          collection,
          organizationId,
          appId: source.appId,
          name: `${collection}_${recordId}`,
          content,
          metadata,
          createdBy: userId,
        });
      }
    } catch (err) {
      logger.error("Sync", `Failed to sync table`, { table: collection, error: err });
    }

    tableIndex++;
  }

  await connector.disconnect();
}

/**
 * Generate embeddings for documents
 */
async function generateEmbeddings(
  dataSourceId: string,
  _organizationId: string,
  emitDataSourceId: string
): Promise<void> {
  await emitProgress(emitDataSourceId, "embedding", 0, 100, "Generating embeddings...");

  const docsWithoutEmbeddings = await db
    .select({ id: dataDocuments.id, content: dataDocuments.content })
    .from(dataDocuments)
    .where(
      and(
        eq(dataDocuments.dataSourceId, dataSourceId),
        isNull(dataDocuments.embedding)
      )
    );

  if (docsWithoutEmbeddings.length === 0) {
    return;
  }

  const validDocs = docsWithoutEmbeddings.filter(d => d.content !== null);
  if (validDocs.length === 0) {
    return;
  }

  const { instantiateKbContext } = await import("@/lib/data/context");
  const kbCtx = instantiateKbContext();

  const total = validDocs.length;
  for (let i = 0; i < validDocs.length; i++) {
    const doc = validDocs[i];
    try {
      const textToEmbed = doc.content!.substring(0, 8000).toLowerCase();
      const embedding = await kbCtx.embedText(textToEmbed);
      await db.update(dataDocuments)
        .set({ embedding })
        .where(eq(dataDocuments.id, doc.id));

      // Emit progress every 5 docs or on last
      if ((i + 1) % 5 === 0 || i === total - 1) {
        await emitProgress(
          emitDataSourceId,
          "embedding",
          i + 1,
          total,
          `Generating embeddings: ${i + 1}/${total}`
        );
      }
    } catch (err) {
      logger.error("Sync", "Failed to embed document", { docId: doc.id, error: err });
    }
  }
}

/**
 * Generate entity tools (query, form, upsert, delete) for synced tables
 */
async function generateEntityTools(
  source: any,
  syncConfig: any,
  userId: string
): Promise<void> {
  const { compileEntityTools } = await import("@/lib/ai/tools/generation");
  const { tools: toolsTable } = await import("@/db/schema/actions");
  const { forms: formsTable } = await import("@/db/schema/ai");
  const { toTitleCase } = await import("@/lib/utils/string");

  const fullSchema = syncConfig.fullSchema;
  if (!fullSchema?.tables) {
    return;
  }

  // Get entity names from tables to sync
  const entityNames = syncConfig.tables?.map((t: any) => t.tableName) || [];
  if (entityNames.length === 0) {
    return;
  }

  // Compile entity tools deterministically from schema
  const entitySchemas = fullSchema.tables.map((t: any) => ({
    name: t.name,
    columns: t.columns,
  }));

  const { tools: compiledTools, forms: compiledForms } = compileEntityTools(entityNames, entitySchemas);

  // Insert forms into ai_forms table
  for (const form of compiledForms) {
    await db
      .insert(formsTable)
      .values({
        id: form.id,
        name: form.name,
        description: form.description,
        definition: form.definition,
        applicationId: source.applicationId,
        createdBy: userId,
        isActive: true,
      })
      .onConflictDoUpdate({
        target: [formsTable.applicationId, formsTable.id],
        set: {
          name: form.name,
          description: form.description,
          definition: form.definition,
          updatedAt: new Date().toISOString(),
        },
      });
  }

  // Insert tools into ai_tools table
  const toolsToEnable: string[] = [];
  for (const tool of compiledTools) {
    const toolId = `tool_${tool.key}`;

    await db
      .insert(toolsTable)
      .values({
        id: toolId,
        entity: tool.entity,
        description: tool.description,
        inputSchema: tool.inputSchema,
        config: null,
        applicationId: source.applicationId,
        createdBy: userId,
      })
      .onConflictDoUpdate({
        target: [toolsTable.applicationId, toolsTable.id],
        set: {
          entity: tool.entity,
          description: tool.description,
          inputSchema: tool.inputSchema,
          updatedAt: new Date().toISOString(),
        },
      });

    toolsToEnable.push(toolId);
  }

  // Enable all created entity tools by default
  const { applicationTools } = await import("@/db/schema/actions");
  if (toolsToEnable.length > 0) {
    await db
      .insert(applicationTools)
      .values(
        toolsToEnable.map(toolId => ({
          applicationId: source.applicationId,
          toolId,
          toolType: "entity" as const,
        }))
      )
      .onConflictDoNothing();
  }

  // Cleanup: Remove stale entity tools for entities from THIS data source only
  // Each entity belongs to one data source, so we scope cleanup to current source's entities
  const { toSnakeCase } = await import("@/lib/utils/string");
  const currentSourceEntities = new Set(entityNames.map((e: string) => toSnakeCase(e)));
  const newToolIds = new Set(toolsToEnable); // Only actual tools, not _form entries

  // Get existing entity tools that belong to entities from this data source
  // Entity tools have no workflowSlug (only workflow/domain tools have one)
  const existingTools = await db
    .select({ id: toolsTable.id, entity: toolsTable.entity })
    .from(toolsTable)
    .where(
      and(
        eq(toolsTable.applicationId, source.applicationId),
        isNull(toolsTable.workflowSlug)
      )
    );

  // Only consider tools for entities that belong to this data source
  const toolsToDelete = existingTools
    .filter(t => t.entity && currentSourceEntities.has(t.entity) && !newToolIds.has(t.id))
    .map(t => t.id);

  if (toolsToDelete.length > 0) {
    // Delete orphaned forms first (foreign key relationship)
    for (const toolId of toolsToDelete) {
      await db.delete(formsTable).where(
        and(
          eq(formsTable.id, toolId),
          eq(formsTable.applicationId, source.applicationId)
        )
      );
    }

    // Delete orphaned tools
    for (const toolId of toolsToDelete) {
      await db.delete(toolsTable).where(
        and(
          eq(toolsTable.id, toolId),
          eq(toolsTable.applicationId, source.applicationId)
        )
      );
    }

  }
}
