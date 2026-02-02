import { createGroq } from "@ai-sdk/groq";

const groq = createGroq();

export type ModelId =
  | "llama-3.1-8b-instant"
  | "llama-3.3-70b-versatile"
  | "meta-llama/llama-guard-4-12b"
  | "openai/gpt-oss-20b"
  | "openai/gpt-oss-120b";

// Audio transcription models (whisper-large-v3, whisper-large-v3-turbo)
export type WhisperModelId = "whisper-large-v3" | "whisper-large-v3-turbo";

/**
 * Get a model instance for use with AI SDK functions
 */
export function getModelInstance(modelId: ModelId = "openai/gpt-oss-120b") {
  return groq(modelId);
}

export const DEFAULT_MODEL: ModelId = "openai/gpt-oss-120b";
