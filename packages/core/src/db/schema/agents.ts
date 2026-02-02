import { pgSchema, text, boolean, timestamp, real, integer, jsonb, unique, foreignKey, index, uuid } from "drizzle-orm/pg-core"
import { organization } from './auth';
import { apps } from './platform';

// Use platform schema for agents
export { platformSchema } from './platform';
import { platformSchema } from './platform';

// Agent categories
export const agentCategory = platformSchema.enum("agent_category", [
  "system_readonly",   // Platform-wide, not editable
  "system_tweakable",  // Per-org customizable instructions
  "user",              // Per-org user-created agents
]);

/**
 * Agents table
 *
 * Uses generated UUID for id, with slug for human-readable identification.
 * Uniqueness is enforced by (appId, organizationId, slug) constraint.
 */
export const agents = platformSchema.table("agents", {
  id: uuid("id").defaultRandom().primaryKey().notNull(),
  slug: text().notNull(),                    // Human-readable: "resume-extractor"
  name: text().notNull(),
  description: text(),
  category: agentCategory().notNull(),
  appId: text("app_id").notNull(),           // App: "wellness", "learning", "roommates", "storyboard", "talent", "crm", "vpms"
  organizationId: text("organization_id"),   // null for system agents
  baseAgentId: uuid("base_agent_id"),        // Points to system agent for overrides

  // AI Config (hidden from UI)
  model: text(),
  temperature: real(),
  systemPrompt: text("system_prompt"),  // "Instructions" in UI
  outputSchema: jsonb("output_schema"),
  toolIds: jsonb("tool_ids").$type<string[]>(),
  maxSteps: integer("max_steps"),
  functionId: text("function_id"),

  version: text().default("1.0.0"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
  // Foreign keys
  foreignKey({
    columns: [table.organizationId],
    foreignColumns: [organization.id],
    name: "agents_organization_id_fk"
  }).onDelete("cascade"),
  foreignKey({
    columns: [table.appId],
    foreignColumns: [apps.id],
    name: "agents_app_id_fk"
  }).onDelete("cascade"),
  foreignKey({
    columns: [table.baseAgentId],
    foreignColumns: [table.id],
    name: "agents_base_agent_id_fk"
  }).onDelete("set null"),
  // Indexes
  index("agents_slug_idx").using("btree", table.slug.asc().nullsLast().op("text_ops")),
  index("agents_category_idx").using("btree", table.category.asc().nullsLast()),
  index("agents_organization_id_idx").using("btree", table.organizationId.asc().nullsLast().op("text_ops")),
  index("agents_app_id_idx").using("btree", table.appId.asc().nullsLast().op("text_ops")),
  index("agents_base_agent_id_idx").using("btree", table.baseAgentId.asc().nullsLast()),
  // Unique constraint: (org, app, slug) must be unique
  unique("agents_org_app_slug_unique").on(table.organizationId, table.appId, table.slug),
]);

// Type exports
export type Agent = typeof agents.$inferSelect;
export type NewAgent = typeof agents.$inferInsert;
export type AgentCategory = typeof agentCategory.enumValues[number];

// Category constants for type safety
export const AGENT_CATEGORIES = ['system_readonly', 'system_tweakable', 'user'] as const;
