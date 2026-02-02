/**
 * LLM-Powered Metadata Extraction
 * Extracts structured metadata from document content
 */

import { z } from "zod";
import { logger } from "../../utils/logger";
import type { MetadataEnvelope } from "./file-ingestion";

// ============================================
// Metadata Extraction Schema
// ============================================

export const metadataEnvelopeSchema: z.ZodType<MetadataEnvelope> = z.object({
  entityType: z.string(),
  subjectId: z.string().optional(),
  title: z.string().optional(),
  tags: z.array(z.string()).optional(),
  skills: z.array(z.string()).optional(),
  stage: z.string().optional(),
  createdAt: z.string().optional(),
  properties: z.record(z.string(), z.unknown()).optional(),
});

// ============================================
// System Prompt
// ============================================

export const METADATA_EXTRACTOR_SYSTEM_PROMPT = `
You are the Metadata Extractor Agent for the Data system.

Your job:
- Read a document's text content and context information.
- Extract a concise, strongly-typed metadata envelope describing the document.

You MUST respond with a single JSON object with the following shape:

{
  "entityType": "string describing the type of entity",
  "subjectId": "optional stable identifier for the subject",
  "title": "optional human-readable title",
  "tags": ["optional", "tags", "topics", "categories"],
  "skills": ["optional list of skills, technologies, or capabilities mentioned"],
  "stage": "optional stage or status information",
  "createdAt": "optional ISO-8601 date string if you can infer it",
  "properties": {
    "anyAdditionalProperty": "value"
  }
}

Guidelines:

entityType:
  - A string describing what this document represents
  - Examples: "person", "product", "policy", "procedure", "meeting", "email", "note", "report", "specification"
  - Use the most specific type that fits the content
  - Use "generic" if the type is unclear

subjectId:
  - If the context provides a clear identifier (ID, key, reference number), use it
  - Otherwise, leave it null or omit

title:
  - Extract or infer a concise title for the document
  - If unclear, infer from content or use filename

tags:
  - Use short, machine-friendly tokens
  - Extract relevant topics, categories, or keywords
  - Limit to 5-10 most important tags

skills:
  - Extract capabilities, technologies, skills, or tools mentioned in the content
  - This field can be used for any type of capability or competency
  - Use standardized names when possible

stage:
  - Extract status or stage information if present
  - Examples: "draft", "review", "approved", "active", "archived", "deprecated"
  - Omit if not applicable

createdAt:
  - If you can infer a clear date (from headers or context), use ISO-8601 format
  - Otherwise omit it

properties:
  - Store any additional structured data that doesn't fit standard fields
  - Be creative - extract any useful structured information

Output requirements:
- Output ONLY the JSON object
- Do NOT include commentary, markdown, or explanations
- Ensure valid JSON syntax
`.trim();

// ============================================
// User Prompt Builder
// ============================================

export function buildMetadataExtractionPrompt(
  text: string,
  context: Record<string, unknown>
): string {
  const lines: string[] = [];

  lines.push("CONTEXT:");
  lines.push(JSON.stringify(context, null, 2));
  lines.push("");
  lines.push("DOCUMENT TEXT:");
  lines.push("---");
  // Limit text to first 5000 characters to avoid token limits
  lines.push(text.substring(0, 5000));
  if (text.length > 5000) {
    lines.push("...(truncated)");
  }
  lines.push("---");
  lines.push("");
  lines.push("Extract metadata envelope:");

  return lines.join("\n");
}

// ============================================
// Metadata Extractor Function Type
// ============================================

export interface MetadataExtractorFn {
  (args: {
    text: string;
    context: Record<string, unknown>;
  }): Promise<MetadataEnvelope>;
}

/**
 * Extract metadata using an LLM
 * Integrate this with your AI SDK
 */
export async function extractMetadataWithLLM(
  text: string,
  context: Record<string, unknown>,
  llmCall: (system: string, user: string) => Promise<string>
): Promise<MetadataEnvelope> {
  const userPrompt = buildMetadataExtractionPrompt(text, context);

  try {
    const response = await llmCall(METADATA_EXTRACTOR_SYSTEM_PROMPT, userPrompt);

    // Parse and validate response
    const parsed = JSON.parse(response);
    const validated = metadataEnvelopeSchema.parse(parsed);

    return validated;
  } catch (error) {
    logger.error("MetadataExtractor", "Failed to extract metadata", { error, fileName: context.fileName });

    // Return default metadata on failure
    return {
      entityType: "generic",
      title: context.fileName as string || "Unknown",
      properties: {
        extractionError: String(error),
      },
    };
  }
}

// ============================================
// Example Domain-Specific Extractors
// ============================================

/**
 * Generic rule-based metadata extractor
 * Can be used as a fallback when LLM is unavailable
 */
export function extractGenericMetadata(
  text: string,
  context: Record<string, unknown>
): MetadataEnvelope {
  // Extract basic metadata
  const wordCount = text.split(/\s+/).length;
  const lineCount = text.split(/\n/).length;

  return {
    entityType: context.sourceType as string || "generic",
    subjectId: context.sourceId as string,
    title: context.fileName as string || context.title as string || "Document",
    properties: {
      wordCount,
      lineCount,
      extractedAt: new Date().toISOString(),
    },
  };
}

/**
 * Example: Keyword-based skill extraction
 * Replace with domain-specific logic for your use case
 */
export function extractKeywords(
  text: string,
  keywords: string[]
): string[] {
  const found: string[] = [];
  const lowerText = text.toLowerCase();

  for (const keyword of keywords) {
    if (lowerText.includes(keyword.toLowerCase())) {
      found.push(keyword);
    }
  }

  return found;
}

/**
 * Example: Extract tags from common patterns
 */
export function extractTags(text: string): string[] {
  const tags = new Set<string>();

  // Extract hashtags
  const hashtags = text.match(/#[\w]+/g);
  if (hashtags) {
    hashtags.forEach(tag => tags.add(tag.substring(1).toLowerCase()));
  }

  // Extract @mentions as potential tags
  const mentions = text.match(/@[\w]+/g);
  if (mentions) {
    mentions.forEach(mention => tags.add(mention.substring(1).toLowerCase()));
  }

  return Array.from(tags);
}
