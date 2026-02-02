import { tool, type Tool as CoreTool } from "ai";
import { z } from "zod";

/**
 * Tool definition type
 */
export type ToolDef<TParams extends z.ZodType = z.ZodType> = {
  description: string;
  inputSchema: TParams;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  execute: (params: z.infer<TParams>) => Promise<any>;
};

/**
 * Creates a single AI SDK tool
 *
 * @example
 * ```ts
 * const searchTool = createTool({
 *   description: "Search candidates by skills or experience",
 *   inputSchema: z.object({
 *     query: z.string().describe("Search query"),
 *     limit: z.number().optional().default(10),
 *   }),
 *   execute: async ({ query, limit }) => searchCandidates(query, limit),
 * });
 * ```
 */
export function createTool<TParams extends z.ZodType>(
  config: ToolDef<TParams>
): CoreTool {
  return tool({
    description: config.description,
    inputSchema: config.inputSchema as z.ZodType,
    execute: config.execute as (params: unknown) => Promise<unknown>,
  }) as CoreTool;
}

/**
 * Creates multiple tools from a record of definitions
 *
 * @example
 * ```ts
 * const tools = createTools({
 *   searchCandidates: {
 *     description: "Search candidates by query",
 *     inputSchema: z.object({ query: z.string(), limit: z.number().optional() }),
 *     execute: async ({ query, limit }) => searchCandidates(query, limit),
 *   },
 *   searchJobs: {
 *     description: "Search job requisitions",
 *     inputSchema: z.object({ query: z.string(), limit: z.number().optional() }),
 *     execute: async ({ query, limit }) => searchJobs(query, limit),
 *   },
 * });
 * ```
 */
export function createTools<T extends Record<string, ToolDef>>(
  definitions: T
): Record<keyof T, CoreTool> {
  const tools = {} as Record<keyof T, CoreTool>;

  for (const [name, def] of Object.entries(definitions)) {
    tools[name as keyof T] = createTool(def);
  }

  return tools;
}

export { tool, z };
