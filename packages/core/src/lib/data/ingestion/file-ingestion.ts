/**
 * Document Ingestion System
 *
 * Ingestion-specific utilities for processing files into the KB.
 * File parsing utilities have moved to @/lib/files.
 */

import { logger } from "../../utils/logger";
import type { KbContext } from "../context";

// Re-export file parsing utilities from their new home
export {
  type FileParseInput as FileIngestionInput,
  type ExcelColumn,
  type ExcelSheet,
  type ExcelStructure,
  extractTextFromFile,
  parseExcelStructure,
  isExcelFile,
  isCsvFile,
  isPdfFile,
  isDocxFile,
  isFileTypeSupported,
  SUPPORTED_FILE_TYPES,
} from "../../files";

// ============================================
// Source Types and Routing
// ============================================

export type IngestionSourceType = string;

export const CommonSourceTypes = {
  DOCUMENT: "document",
  EMAIL: "email",
  NOTE: "note",
  TRANSCRIPT: "transcript",
  POLICY: "policy",
  PROCEDURE: "procedure",
  GENERIC: "generic",
} as const;

export type IngestionStrategy = "upsert" | "replace" | "append";

export interface IngestionInput {
  organizationId: string;
  sourceType: IngestionSourceType;
  sourceId?: string;
  collectionId?: string;
  mimeType?: string;
  text?: string;
  fileBuffer?: Buffer;
  fileName?: string;
  metadata?: Record<string, unknown>;
}

export interface IngestionRouteDecision {
  collectionId: string;
  organizationId: string;
  normalizedMetadata: Record<string, unknown>;
  strategy: IngestionStrategy;
}

export interface IngestionResult {
  content: string;
  metadata: Record<string, unknown>;
  embedding?: number[];
}

export interface MetadataEnvelope {
  entityType: string;
  subjectId?: string;
  title?: string;
  tags?: string[];
  skills?: string[];
  stage?: string;
  createdAt?: string;
  properties?: Record<string, unknown>;
}

// ============================================
// Ingestion Functions
// ============================================

/**
 * Ingest a file: extract text and generate embedding
 */
export async function ingestFile(
  input: { fileBuffer: Buffer; fileName: string; mimeType: string },
  ctx?: KbContext
): Promise<IngestionResult> {
  const { extractTextFromFile } = await import("@/lib/files");
  const { fileName } = input;

  const content = await extractTextFromFile(input);

  if (!content || content.trim().length === 0) {
    throw new Error(`No text content extracted from ${fileName}`);
  }

  let embedding: number[] | undefined;
  if (ctx?.embedText) {
    embedding = await ctx.embedText(content);
  }

  const metadata: Record<string, unknown> = {
    extractedAt: new Date().toISOString(),
    contentLength: content.length,
    extractionMethod: "document-level",
  };

  return { content, metadata, embedding };
}

/**
 * Ingest plain text: just generate embedding
 */
export async function ingestText(
  text: string,
  ctx?: KbContext
): Promise<IngestionResult> {
  let embedding: number[] | undefined;
  if (ctx?.embedText) {
    embedding = await ctx.embedText(text);
  }

  const metadata: Record<string, unknown> = {
    extractedAt: new Date().toISOString(),
    contentLength: text.length,
    extractionMethod: "text-only",
  };

  return { content: text, metadata, embedding };
}

// ============================================
// Email Extraction
// ============================================

export interface EmailLike {
  subject?: string;
  text?: string;
  html?: string;
  from?: string;
  to?: string | string[];
  cc?: string | string[];
  sentAt?: string;
}

export async function extractTextFromEmail(email: EmailLike): Promise<string> {
  const { extractTextFromHTML } = await import("@/lib/files");
  const body = email.text ?? (email.html ? await extractTextFromHTML(Buffer.from(email.html, "utf-8")) : "");
  const full = [email.subject, body].filter(Boolean).join("\n\n");
  return full.trim();
}

// ============================================
// Ingestion Router
// ============================================

export interface IngestionRouterConfig {
  collectionMap?: Record<string, string>;
  strategyMap?: Record<string, IngestionStrategy>;
  defaultStrategy?: IngestionStrategy;
}

export class IngestionRouter {
  private collectionMap: Record<string, string>;
  private strategyMap: Record<string, IngestionStrategy>;
  private defaultStrategy: IngestionStrategy;

  constructor(config: IngestionRouterConfig = {}) {
    this.collectionMap = config.collectionMap ?? {};
    this.strategyMap = config.strategyMap ?? {};
    this.defaultStrategy = config.defaultStrategy ?? "upsert";
  }

  route(input: IngestionInput): IngestionRouteDecision {
    const collectionId = input.collectionId ?? this.inferCollectionId(input.sourceType);
    const strategy = this.inferStrategy(input.sourceType);

    const normalizedMetadata: Record<string, unknown> = {
      ...(input.metadata ?? {}),
      organizationId: input.organizationId,
      sourceType: input.sourceType,
      sourceId: input.sourceId ?? null,
      mimeType: input.mimeType ?? null,
    };

    return {
      collectionId,
      organizationId: input.organizationId,
      normalizedMetadata,
      strategy,
    };
  }

  private inferCollectionId(sourceType: IngestionSourceType): string {
    const custom = this.collectionMap[sourceType];
    if (custom) return custom;
    return sourceType.replace(/_/g, "-");
  }

  private inferStrategy(sourceType: IngestionSourceType): IngestionStrategy {
    const custom = this.strategyMap[sourceType];
    if (custom) return custom;
    return this.defaultStrategy;
  }

  setCollectionMapping(sourceType: string, collectionId: string): void {
    this.collectionMap[sourceType] = collectionId;
  }

  setStrategyMapping(sourceType: string, strategy: IngestionStrategy): void {
    this.strategyMap[sourceType] = strategy;
  }

  getCollectionMapping(): Record<string, string> {
    return { ...this.collectionMap };
  }

  getStrategyMapping(): Record<string, IngestionStrategy> {
    return { ...this.strategyMap };
  }
}

export const defaultIngestionRouter = new IngestionRouter();
