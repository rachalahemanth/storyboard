import { z } from "zod/v4";
import type { ModelId } from "../../utils/models";

/**
 * Agent category determines editability and scope
 */
export type AgentCategory = "system_readonly" | "system_tweakable" | "user";

/**
 * Base agent definition (used for seeding)
 */
export interface AgentDefinition {
  slug: string;
  name: string;
  description?: string;
  category: AgentCategory;
  appId: string;  // Required - app identifier (e.g., "wellness", "talent", "crm", "vpms")

  // AI Configuration
  model?: ModelId;
  temperature?: number;
  systemPrompt?: string;
  outputSchema?: z.ZodType;
  toolIds?: string[];
  maxSteps?: number;
  functionId?: string;
}

/**
 * Resolved agent with all config (from DB or definition)
 *
 * ID Format:
 * - System agents: "{appId}:{slug}" (e.g., "talent:resume-extractor")
 * - Org agents: "{orgId}:{appId}:{slug}" (e.g., "org_abc:talent:resume-extractor")
 */
export interface ResolvedAgent {
  id: string;
  slug: string;  // extracted from id for convenience
  name: string;
  description: string | null;
  category: AgentCategory;
  appId: string | null;
  organizationId: string | null;
  baseAgentId: string | null;

  // AI Configuration
  model: ModelId | null;
  temperature: number | null;
  systemPrompt: string | null;
  outputSchema: unknown | null;
  toolIds: string[] | null;
  maxSteps: number | null;
  functionId: string | null;

  version: string | null;
  isActive: boolean;

  // Metadata
  isCustomized: boolean;  // true if org has customized this agent
  baseSystemPrompt: string | null;  // original prompt if customized
}

/**
 * Options for resolving an agent
 */
export interface ResolveAgentOptions {
  slug: string;
  organizationId?: string;
  appId: string;  // Required - app identifier
}

/**
 * Options for creating a user agent
 */
export interface CreateUserAgentInput {
  name: string;
  description?: string;
  systemPrompt?: string;
  organizationId: string;
  appId: string;  // Required - app identifier
}

/**
 * Options for updating an agent
 */
export interface UpdateAgentInput {
  name?: string;
  description?: string;
  systemPrompt?: string;
  isActive?: boolean;
}

/**
 * Agent list item (summary view)
 */
export interface AgentListItem {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  category: AgentCategory;
  isActive: boolean;
  isCustomized: boolean;
}

/**
 * Grouped agents for UI display
 */
export interface GroupedAgents {
  readonly: AgentListItem[];
  tweakable: AgentListItem[];
  user: AgentListItem[];
}
