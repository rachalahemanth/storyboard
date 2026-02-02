"use server";

import { generateText as aiGenerateText, streamText as aiStreamText, Output, type Tool } from "ai";
import { z } from "zod/v4";
import { getModelInstance, type ModelId } from "../utils/models";

type ToolSet = Record<string, Tool>;

// ============================================================
// TYPES
// ============================================================

export interface GenerateTextOptions<TSchema extends z.ZodType = z.ZodType> {
  /** Model ID to use */
  model?: ModelId;
  /** System prompt */
  system?: string;
  /** User prompt */
  prompt?: string;
  /** Temperature (0-2) */
  temperature?: number;
  /** Telemetry function ID for tracing */
  functionId?: string;
  /** Additional telemetry metadata */
  metadata?: Record<string, string | number | boolean | string[]>;
  /** Output schema for structured output */
  output?: TSchema;
}

export interface StreamTextOptions {
  /** Model ID to use */
  model?: ModelId;
  /** System prompt */
  system?: string;
  /** User prompt (for single-turn) */
  prompt?: string;
  /** Messages array (for multi-turn chat) */
  messages?: Array<{ role: "user" | "assistant" | "system"; content: string }>;
  /** Temperature (0-2) */
  temperature?: number;
  /** Tools the model can use */
  tools?: ToolSet;
  /** Stop condition for tool execution steps (use stepCountIs from 'ai') */
  stopWhen?: unknown;
  /** Telemetry function ID for tracing */
  functionId?: string;
  /** Additional telemetry metadata */
  metadata?: Record<string, string | number | boolean | string[]>;
}

// ============================================================
// SERVER ACTIONS
// ============================================================

/**
 * Server action wrapper for AI SDK's generateText
 *
 * @example
 * ```ts
 * // Plain text output
 * const result = await generateText({
 *   prompt: "Explain quantum computing in simple terms",
 *   model: "llama-3.3-70b-versatile",
 * });
 * console.log(result.text);
 *
 * // Structured output with schema
 * const result = await generateText({
 *   prompt: "Extract the person's name and age",
 *   output: z.object({ name: z.string(), age: z.number() }),
 * });
 * console.log(result.object); // { name: "John", age: 30 }
 * ```
 */
export async function generateText<TSchema extends z.ZodType>(
  options: GenerateTextOptions<TSchema>
): Promise<
  TSchema extends z.ZodType
    ? { text: string; object: z.infer<TSchema>; finishReason: string; usage: unknown }
    : { text: string; finishReason: string; usage: unknown }
> {
  const {
    model = "openai/gpt-oss-120b",
    system,
    prompt,
    temperature,
    functionId,
    metadata,
    output,
  } = options;

  const modelInstance = getModelInstance(model);

  // @ts-expect-error - AI SDK types incorrectly require messages when prompt is valid
  const result = await aiGenerateText({
    model: modelInstance,
    system,
    prompt,
    temperature,
    output: output ? Output.object({ schema: output }) : undefined,
    experimental_telemetry: functionId
      ? {
          isEnabled: true,
          functionId,
          recordInputs: true,
          recordOutputs: true,
          metadata,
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
 * Server action wrapper for AI SDK's streamText
 *
 * Returns a StreamTextResult that can be consumed by the client.
 *
 * @example
 * ```ts
 * const result = await streamText({
 *   prompt: "Write a poem about the ocean",
 *   model: "gpt-4o-mini",
 * });
 *
 * // In an API route:
 * return result.toDataStreamResponse();
 * ```
 */
export async function streamText(options: StreamTextOptions) {
  const {
    model = "openai/gpt-oss-120b",
    system,
    prompt,
    messages,
    temperature,
    tools,
    stopWhen,
    functionId,
    metadata,
  } = options;

  const modelInstance = getModelInstance(model);

  const result = aiStreamText({
    model: modelInstance,
    system,
    // Use messages for chat, prompt for single-turn
    ...(messages ? { messages } : { prompt }),
    temperature,
    tools,
    ...(stopWhen ? { stopWhen } : {}),
    experimental_telemetry: functionId
      ? {
          isEnabled: true,
          functionId,
          recordInputs: true,
          recordOutputs: true,
          metadata,
        }
      : undefined,
  } as Parameters<typeof aiStreamText>[0]);

  return result;
}
