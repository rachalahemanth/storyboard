import {
  pgSchema,
  text,
  jsonb,
  timestamp,
  uuid,
  index,
  real,
  boolean,
  integer,
  unique,
  foreignKey,
} from "drizzle-orm/pg-core";
import { vector } from "drizzle-orm/pg-core";
import { apps } from './platform';

// Define memory schema
export const memorySchema = pgSchema("memory");

// =============================================================================
// MEMORY EXTRACTION CONFIG
// =============================================================================

/**
 * Configuration for which tables should trigger memory extraction.
 * When a row is inserted/updated in a configured table, a memory extraction
 * job is queued automatically via PostgreSQL trigger.
 */
export const memoryExtractionConfig = memorySchema.table(
  "extraction_config",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    appId: text("app_id").notNull(),
    organizationId: text("organization_id"),
    tableSchema: text("table_schema").notNull(),
    tableName: text("table_name").notNull(),
    /** Columns containing text content to extract memories from */
    contentColumns: jsonb("content_columns").$type<string[]>().notNull(),
    /** Column name for the primary key (default: 'id') */
    idColumn: text("id_column").default("id").notNull(),
    /** Entity type for extracted memories (e.g., 'candidate', 'job') */
    entityType: text("entity_type").notNull(),
    /** Minimum content length to trigger extraction */
    minContentLength: integer("min_content_length").default(50),
    enabled: boolean("enabled").default(true).notNull(),
    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [
    index("extraction_config_app_idx").using("btree", table.appId),
    index("extraction_config_table_idx").using(
      "btree",
      table.tableSchema,
      table.tableName
    ),
    unique("extraction_config_table_unique").on(table.tableSchema, table.tableName),
    foreignKey({
      columns: [table.appId],
      foreignColumns: [apps.id],
      name: "extraction_config_app_id_fk"
    }).onDelete("cascade"),
  ]
);

// =============================================================================
// MEMORIES
// =============================================================================

export const memorySourceType = memorySchema.enum("source_type", [
  "audit",
  "note",
]);

/**
 * Extracted memories (facts) learned from various sources.
 * Used for proactive context injection into AI prompts.
 */
export const memories = memorySchema.table(
  "memories",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    appId: text("app_id").notNull(),

    // What entity is this memory about?
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),

    // The learned fact
    fact: text("fact").notNull(),
    embedding: vector("embedding", { dimensions: 1536 }),

    // Optional structured triple (subject-predicate-object)
    triple: jsonb("triple").$type<{
      subject: { type: string; id?: string; name: string };
      predicate: string;
      object: { type: string; id?: string; name: string };
    }>(),

    // Provenance
    sourceType: memorySourceType("source_type").notNull(),
    auditId: text("audit_id"),
    noteId: integer("note_id"),

    // Quality
    confidence: real("confidence").default(1.0).notNull(),

    createdAt: timestamp("created_at", { mode: "string" }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { mode: "string" }).defaultNow().notNull(),
  },
  (table) => [
    index("memories_app_idx").using("btree", table.appId),
    index("memories_entity_idx").using(
      "btree",
      table.entityType,
      table.entityId
    ),
    index("memories_source_idx").using("btree", table.sourceType),
    index("memories_embedding_idx").using(
      "hnsw",
      table.embedding.op("vector_cosine_ops")
    ),
    foreignKey({
      columns: [table.appId],
      foreignColumns: [apps.id],
      name: "memories_app_id_fk"
    }).onDelete("cascade"),
  ]
);

// =============================================================================
// TYPE EXPORTS
// =============================================================================

export type MemoryExtractionConfig = typeof memoryExtractionConfig.$inferSelect;
export type NewMemoryExtractionConfig = typeof memoryExtractionConfig.$inferInsert;

export type Memory = typeof memories.$inferSelect;
export type NewMemory = typeof memories.$inferInsert;
