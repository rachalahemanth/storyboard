import { pgSchema, foreignKey, text, jsonb, timestamp, uuid, index, integer } from "drizzle-orm/pg-core"
import { vector } from "drizzle-orm/pg-core"
import { organization, user } from './auth';
import { apps } from './platform';

// Define data schema for documents and search
export const dataSchema = pgSchema("data");

export const dataSourceType = dataSchema.enum("data_source_type", ['file_upload', 'database', 'manual', 'api'])
export const dataSourceStatus = dataSchema.enum("data_source_status", ['active', 'paused', 'error'])

// Data Sources - tracks where documents originate
export const dataSources = dataSchema.table("data_sources", {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    organizationId: text("organization_id").notNull(),
    appId: text("app_id").notNull(),
    name: text().notNull(), // "Resume Uploads", "Job Descriptions", etc.
    type: dataSourceType().notNull(),
    config: jsonb(), // Future: connection settings, sync config
    status: dataSourceStatus().default('active').notNull(),
    lastSyncAt: timestamp("last_sync_at", { mode: 'string' }),
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
    index("data_sources_organization_id_idx").using("btree", table.organizationId.asc().nullsLast().op("text_ops")),
    index("data_sources_app_id_idx").using("btree", table.appId.asc().nullsLast().op("text_ops")),
    index("data_sources_type_idx").using("btree", table.type.asc().nullsLast()),
    foreignKey({
        columns: [table.organizationId],
        foreignColumns: [organization.id],
        name: "data_sources_organization_id_fk"
    }).onDelete("cascade"),
    foreignKey({
        columns: [table.appId],
        foreignColumns: [apps.id],
        name: "data_sources_app_id_fk"
    }).onDelete("cascade"),
    foreignKey({
        columns: [table.createdBy],
        foreignColumns: [user.id],
        name: "data_sources_created_by_user_id_fk"
    }),
]);

// Documents - core searchable content with vector embeddings
export const documents = dataSchema.table("documents", {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    dataSourceId: uuid("data_source_id").notNull(), // Which source this document came from
    organizationId: text("organization_id").notNull(),
    appId: text("app_id").notNull(),
    collection: text().notNull(), // Logical grouping: table name, folder path, API endpoint, etc.
    name: text().notNull(),
    content: text(), // Optional - for text content or extracted text from files
    fileUrl: text("file_url"), // Optional - URL/path to uploaded file
    fileType: text("file_type"), // e.g., 'pdf', 'image', 'csv', 'text'
    fileSize: integer("file_size"), // File size in bytes
    metadata: jsonb(), // Structured metadata (tableName, recordId, etc.)
    embedding: vector({ dimensions: 1536 }), // Vector embedding for semantic search
    parentDocumentId: uuid("parent_document_id"), // null for standalone, set for chunks
    createdBy: text("created_by").notNull(),
    createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
    index("documents_data_source_id_idx").using("btree", table.dataSourceId.asc().nullsLast()),
    index("documents_collection_idx").using("btree", table.collection.asc().nullsLast().op("text_ops")),
    index("documents_organization_id_idx").using("btree", table.organizationId.asc().nullsLast().op("text_ops")),
    index("documents_app_id_idx").using("btree", table.appId.asc().nullsLast().op("text_ops")),
    index("documents_created_by_idx").using("btree", table.createdBy.asc().nullsLast().op("text_ops")),
    index("documents_parent_document_id_idx").using("btree", table.parentDocumentId.asc().nullsLast()),
    // HNSW index for fast vector similarity search
    index("documents_embedding_idx").using("hnsw", table.embedding.op("vector_cosine_ops")),
    foreignKey({
        columns: [table.dataSourceId],
        foreignColumns: [dataSources.id],
        name: "documents_data_source_id_fk"
    }).onDelete("cascade"),
    foreignKey({
        columns: [table.organizationId],
        foreignColumns: [organization.id],
        name: "documents_organization_id_fk"
    }).onDelete("cascade"),
    foreignKey({
        columns: [table.appId],
        foreignColumns: [apps.id],
        name: "documents_app_id_fk"
    }).onDelete("cascade"),
    foreignKey({
        columns: [table.createdBy],
        foreignColumns: [user.id],
        name: "documents_created_by_user_id_fk"
    }),
    foreignKey({
        columns: [table.parentDocumentId],
        foreignColumns: [table.id],
        name: "documents_parent_document_id_fk"
    }).onDelete("cascade"),
]);

// =========================
// TOOL EXECUTION JOBS
// =========================

export const toolExecutionStatus = dataSchema.enum("tool_execution_status", ['queued', 'running', 'completed', 'failed'])

// Background tool execution jobs
export const toolExecutionJobs = dataSchema.table("tool_execution_jobs", {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    tool: text().notNull(), // Tool identifier (e.g., "extract_file", "generate_embedding")
    params: jsonb().notNull(), // Tool-specific parameters
    status: toolExecutionStatus().default('queued').notNull(),
    result: jsonb(), // Tool execution result
    error: text(), // Error message if failed
    // Context
    entityType: text("entity_type"), // e.g., "candidate", "document"
    entityId: text("entity_id"), // ID of the entity this job relates to
    // Timestamps
    createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
    index("tool_execution_jobs_status_idx").using("btree", table.status.asc().nullsLast()),
    index("tool_execution_jobs_tool_idx").using("btree", table.tool.asc().nullsLast().op("text_ops")),
    index("tool_execution_jobs_entity_idx").using("btree", table.entityType.asc().nullsLast(), table.entityId.asc().nullsLast()),
]);

// Alias for backwards compatibility with imports expecting dataDocuments
export { documents as dataDocuments };

// Type exports
export type DataSource = typeof dataSources.$inferSelect;
export type NewDataSource = typeof dataSources.$inferInsert;
export type Document = typeof documents.$inferSelect;
export type NewDocument = typeof documents.$inferInsert;
export type ToolExecutionJob = typeof toolExecutionJobs.$inferSelect;
export type NewToolExecutionJob = typeof toolExecutionJobs.$inferInsert;
