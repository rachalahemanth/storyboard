/**
 * Memory Extraction
 *
 * Uses LLM to extract facts and relationships from content.
 * Works with both document content and conversation messages.
 */

import { generateObject } from "ai";
import { z } from "zod";
import { getModelInstance } from "../../lib/utils/models";

// ============================================================
// TYPES
// ============================================================

export interface ExtractionInput {
  content: string;
  contentType: "document" | "conversation";
  /** Additional context about the content source */
  context?: {
    documentName?: string;
    collectionName?: string;
    conversationTitle?: string;
  };
}

export interface ExtractedMemory {
  /** The entity this fact is about */
  entityType: string;
  entityId: string | null;
  entityName: string;
  /** The learned fact */
  fact: string;
  /** Optional structured triple */
  triple?: {
    subject: { type: string; id?: string; name: string };
    predicate: string;
    object: { type: string; id?: string; name: string };
  };
  /** Confidence score 0-1 */
  confidence: number;
}

export interface ExtractedProcess {
  /** Name of the workflow/procedure */
  name: string;
  /** Description of what the process does */
  description: string;
  /** Steps or rules in the process */
  steps: string[];
  /** When this process applies */
  trigger?: string;
  /** Confidence score 0-1 */
  confidence: number;
}

export interface ExtractionResult {
  memories: ExtractedMemory[];
  processes: ExtractedProcess[];
  summary?: string;
}

// ============================================================
// SCHEMAS
// ============================================================

const extractedMemorySchema = z.object({
  entityType: z
    .string()
    .describe("Type of entity: person, company, product, project, etc."),
  entityId: z
    .string()
    .nullable()
    .describe("ID if known from the content, null otherwise"),
  entityName: z.string().describe("Name of the entity"),
  fact: z.string().describe("A single, atomic fact about the entity"),
  triple: z
    .object({
      subject: z.object({
        type: z.string(),
        id: z.string().optional(),
        name: z.string(),
      }),
      predicate: z.string().describe("Relationship: works_at, prefers, owns, manages, etc."),
      object: z.object({
        type: z.string(),
        id: z.string().optional(),
        name: z.string(),
      }),
    })
    .optional()
    .describe("Structured subject-predicate-object relationship"),
  confidence: z
    .number()
    .min(0)
    .max(1)
    .describe("Confidence in this fact (0-1)"),
});

const extractedProcessSchema = z.object({
  name: z.string().describe("Name of the workflow or procedure"),
  description: z.string().describe("What this process accomplishes"),
  steps: z.array(z.string()).describe("Ordered steps or rules in the process"),
  trigger: z
    .string()
    .optional()
    .describe("When/how this process is triggered"),
  confidence: z
    .number()
    .min(0)
    .max(1)
    .describe("Confidence in this process (0-1)"),
});

const extractionResultSchema = z.object({
  memories: z.array(extractedMemorySchema),
  processes: z
    .array(extractedProcessSchema)
    .describe("Workflows, procedures, or repeated patterns"),
  summary: z
    .string()
    .optional()
    .describe("Brief summary of the content (2-3 sentences)"),
});

// ============================================================
// EXTRACTION PROMPTS
// ============================================================

const DOCUMENT_EXTRACTION_SYSTEM = `You are a knowledge extraction system. Your job is to extract factual information about entities AND workflows/processes from documents.

## Guidelines for Facts
- Extract facts about people, companies, products, projects, and other named entities
- Each fact should be atomic (one piece of information)
- Include structured triples when relationships are clear
- Assign confidence based on how explicit the information is
- Do NOT extract opinions, speculation, or vague statements

## Guidelines for Processes
- Extract workflows, procedures, SOPs, or business rules
- Capture the steps/sequence when described
- Note triggers (what initiates the process)
- Examples: "Approval workflow", "Onboarding process", "Escalation procedure"

## Entity Types
Common types: person, company, organization, product, project, location, event, concept

## Triple Predicates
Common predicates: works_at, manages, owns, created, located_in, part_of, reports_to, founded, acquired, partners_with

## Output
Extract 0-20 facts and 0-5 processes depending on content richness. Quality over quantity.`;

const CONVERSATION_EXTRACTION_SYSTEM = `You are a knowledge extraction system. Your job is to extract factual information AND user workflows learned during conversations.

## Guidelines for Facts
- Extract facts that were explicitly stated or strongly implied
- Focus on facts about the user, their organization, contacts, and preferences
- Each fact should be atomic (one piece of information)
- Assign higher confidence to explicitly stated facts
- Assign lower confidence to implied or inferred facts

## Guidelines for Processes
- Extract user's preferred workflows and procedures
- Note how the user wants things done ("always do X before Y")
- Capture business rules and approval flows mentioned
- Examples: "User wants email approval before sending", "Reports should include executive summary"

## Entity Types
Common types: user, contact, company, project, preference

## What to Extract
- User preferences (communication style, tools, formats)
- Information about people mentioned (roles, relationships)
- Business context (company details, team structure)
- Project/task information
- Decisions made or agreed upon
- How the user wants things done (processes)

## What NOT to Extract
- Temporary states ("I'm working on X right now")
- Trivial facts without lasting value
- Information the AI provided (only extract what the human revealed)

## Summary
Always include a 2-3 sentence summary capturing the key points of the conversation.

## Output
Extract 0-10 facts and 0-3 processes per conversation segment.`;

// ============================================================
// MAIN EXTRACTION FUNCTION
// ============================================================

/**
 * Extract memories from content using LLM
 */
export async function extractMemories(
  input: ExtractionInput
): Promise<ExtractionResult> {
  const { content, contentType, context } = input;

  // Skip if content is too short
  if (!content || content.trim().length < 50) {
    return { memories: [], processes: [] };
  }

  // Truncate very long content
  const truncatedContent = content.substring(0, 12000);

  const systemPrompt =
    contentType === "document"
      ? DOCUMENT_EXTRACTION_SYSTEM
      : CONVERSATION_EXTRACTION_SYSTEM;

  const contextInfo = context
    ? `\n\n## Context\n${JSON.stringify(context, null, 2)}`
    : "";

  try {
    const result = await generateObject({
      model: getModelInstance("openai/gpt-oss-120b"),
      schema: extractionResultSchema,
      system: systemPrompt,
      prompt: `Extract facts and relationships from the following ${contentType}:${contextInfo}

## Content
${truncatedContent}`,
      experimental_telemetry: {
        isEnabled: true,
        functionId: "memory-extraction",
        recordInputs: true,
        recordOutputs: true,
        metadata: {
          contentType,
        },
      },
    });

    return result.object;
  } catch (error) {
    console.error("[extractMemories] Extraction failed:", error);
    return { memories: [], processes: [] };
  }
}

/**
 * Extract memories from a batch of content items
 * Used for processing multiple messages in a conversation
 */
export async function extractMemoriesFromBatch(
  items: Array<{ role: string; content: string }>,
  context?: ExtractionInput["context"]
): Promise<ExtractionResult> {
  // Format conversation for extraction
  const conversationText = items
    .map((item) => `[${item.role}]: ${item.content}`)
    .join("\n\n");

  return extractMemories({
    content: conversationText,
    contentType: "conversation",
    context,
  });
}

// ============================================================
// CONVERSATION SUMMARIZATION
// ============================================================

const summarizationSchema = z.object({
  summary: z.string().describe("Concise summary of the conversation (2-4 sentences)"),
  keyPoints: z.array(z.string()).describe("Main topics or decisions (3-5 points)"),
  openItems: z.array(z.string()).optional().describe("Unresolved questions or pending actions"),
});

export interface ConversationSummaryResult {
  summary: string;
  keyPoints: string[];
  openItems?: string[];
}

/**
 * Generate a summary of a conversation
 * Used for compressing long conversation history
 */
export async function summarizeConversation(
  messages: Array<{ role: string; content: string }>,
  existingSummary?: string
): Promise<ConversationSummaryResult> {
  if (messages.length === 0) {
    return { summary: "", keyPoints: [] };
  }

  const conversationText = messages
    .map((m) => `[${m.role}]: ${m.content}`)
    .join("\n\n");

  const existingContext = existingSummary
    ? `\n\n## Previous Summary\n${existingSummary}`
    : "";

  try {
    const result = await generateObject({
      model: getModelInstance("openai/gpt-oss-120b"),
      schema: summarizationSchema,
      system: `You are a conversation summarizer. Create concise summaries that preserve key information.

## Guidelines
- Capture the main topics discussed
- Note any decisions or agreements made
- Highlight unresolved questions or pending actions
- Be concise but comprehensive
- If there's a previous summary, incorporate it and focus on new information`,
      prompt: `Summarize the following conversation:${existingContext}

## Conversation
${conversationText.substring(0, 15000)}`,
      experimental_telemetry: {
        isEnabled: true,
        functionId: "conversation-summarization",
        recordInputs: true,
        recordOutputs: true,
      },
    });

    return result.object;
  } catch (error) {
    console.error("[summarizeConversation] Summarization failed:", error);
    return { summary: "", keyPoints: [] };
  }
}
