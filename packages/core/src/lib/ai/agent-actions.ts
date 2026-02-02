"use server";

import { generateText as aiGenerateText, Output } from "ai";
import { z } from "zod/v4";
import { getModelInstance, type ModelId } from "../utils/models";
import type { ResolvedAgent } from "./agents/types";

/**
 * Options for generating text with an agent
 */
export interface GenerateWithAgentOptions<TSchema extends z.ZodType = z.ZodType> {
  /** The resolved agent configuration */
  agent: ResolvedAgent;
  /** User prompt to send */
  prompt: string;
  /** Output schema for structured output (overrides agent's outputSchema) */
  output?: TSchema;
  /** Additional metadata for telemetry */
  metadata?: Record<string, string | number | boolean | string[]>;
}

/**
 * Generate text using an agent's configuration
 *
 * This function uses the agent's model, temperature, and system prompt
 * while allowing the caller to provide the user prompt and optional output schema.
 *
 * @example
 * ```ts
 * const agent = await resolveAgent({ slug: "resume-extractor", organizationId });
 * const result = await generateWithAgent({
 *   agent,
 *   prompt: `Extract from this resume:\n${resumeText}`,
 *   output: candidateSchema,
 * });
 * ```
 */
export async function generateWithAgent<TSchema extends z.ZodType>(
  options: GenerateWithAgentOptions<TSchema>
): Promise<
  TSchema extends z.ZodType
    ? { text: string; object: z.infer<TSchema>; finishReason: string; usage: unknown }
    : { text: string; finishReason: string; usage: unknown }
> {
  const { agent, prompt, output, metadata } = options;

  // Get model from agent config or use default
  const model = (agent.model as ModelId) || "openai/gpt-oss-20b";
  const modelInstance = getModelInstance(model);

  // Build telemetry metadata
  const telemetryMetadata = {
    ...metadata,
    agentId: agent.id,
    agentSlug: agent.slug,
    agentCategory: agent.category,
    isCustomized: agent.isCustomized.toString(),
  };

  const result = await aiGenerateText({
    model: modelInstance,
    system: agent.systemPrompt ?? undefined,
    prompt,
    temperature: agent.temperature ?? undefined,
    output: output ? Output.object({ schema: output }) : undefined,
    experimental_telemetry: agent.functionId
      ? {
          isEnabled: true,
          functionId: agent.functionId,
          recordInputs: true,
          recordOutputs: true,
          metadata: telemetryMetadata,
        }
      : undefined,
  });

  // @ts-expect-error - output returns object
  return {
    text: result.text,
    object: result.output,
    finishReason: result.finishReason,
    usage: result.usage,
  };
}

/**
 * Get the effective system prompt for an agent, optionally with context
 *
 * Useful for Ask AI or other scenarios where you need to augment the agent's
 * base prompt with additional context.
 */
export async function getAgentSystemPrompt(
  agent: ResolvedAgent,
  additionalContext?: string
): Promise<string> {
  const basePrompt = agent.systemPrompt || "";

  if (!additionalContext) {
    return basePrompt;
  }

  return `${basePrompt}\n\n## ADDITIONAL CONTEXT\n\n${additionalContext}`;
}
