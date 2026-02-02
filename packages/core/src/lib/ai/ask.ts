import { streamText, type StreamTextOptions } from "./actions";
import { stepCountIs } from "ai";

export interface AskHandlerConfig {
  /** Tools available to the AI */
  tools?: Record<string, unknown>;
  /** System prompt for the AI */
  systemPrompt: string;
  /** Model to use (defaults to openai/gpt-oss-120b) */
  model?: StreamTextOptions["model"];
  /** Temperature for generation (defaults to 0.3) */
  temperature?: number;
  /** Maximum tool call steps (defaults to 3) */
  maxSteps?: number;
  /** Function ID for telemetry */
  functionId?: string;
}

interface ChatMessage {
  role: "user" | "assistant" | "system";
  content?: string;
  parts?: Array<{ type: string; text?: string }>;
}

export interface AskRequestBody {
  /** Messages from useChat (new format with parts) */
  messages?: ChatMessage[];
  /** Single prompt (legacy) */
  prompt?: string;
  /** Single query (legacy alias for prompt) */
  query?: string;
  /** Additional context */
  context?: Record<string, unknown>;
}

/**
 * Extract text content from a chat message (handles both old and new formats)
 */
function getMessageContent(msg: ChatMessage): string {
  if (msg.content) return msg.content;
  if (msg.parts) {
    return msg.parts
      .filter((p) => p.type === "text" && p.text)
      .map((p) => p.text!)
      .join("");
  }
  return "";
}

/**
 * Creates a POST handler for Ask AI endpoints.
 * Supports conversation history via messages array.
 *
 * @example
 * ```ts
 * import { createAskHandler } from "@repo/core/ai";
 *
 * const tools = createTools({ ... });
 *
 * export const POST = createAskHandler({
 *   tools,
 *   systemPrompt: "You are an AI assistant for...",
 * });
 * ```
 */
export function createAskHandler(config: AskHandlerConfig) {
  const {
    tools,
    systemPrompt,
    model = "openai/gpt-oss-120b",
    temperature = 0.3,
    maxSteps = 3,
    functionId = "ask-ai-stream",
  } = config;

  return async function POST(req: Request): Promise<Response> {
    try {
      const body = (await req.json()) as AskRequestBody;

      const messages = body.messages;
      const singlePrompt = body.prompt || body.query;
      const context = body.context;

      if (!messages?.length && !singlePrompt) {
        return new Response(JSON.stringify({ error: "Messages or query required" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }

      const fullSystemPrompt = context
        ? `${systemPrompt}\n\nAdditional context: ${JSON.stringify(context)}`
        : systemPrompt;

      // Build the request
      const streamOptions: StreamTextOptions = {
        model,
        system: fullSystemPrompt,
        tools: tools as StreamTextOptions["tools"],
        stopWhen: stepCountIs(maxSteps),
        temperature,
        functionId,
      };

      if (messages?.length) {
        // Convert chat messages to the format expected by streamText
        streamOptions.messages = messages
          .filter((m) => m.role === "user" || m.role === "assistant")
          .map((m) => ({
            role: m.role as "user" | "assistant",
            content: getMessageContent(m),
          }));
      } else {
        // Single prompt mode
        streamOptions.prompt = singlePrompt;
      }

      const result = await streamText(streamOptions);

      // Return UI message stream response for useChat
      return result.toUIMessageStreamResponse();
    } catch (error) {
      console.error("AI command stream error:", error);
      return new Response(
        JSON.stringify({ error: "Failed to process AI request" }),
        {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }
      );
    }
  };
}
