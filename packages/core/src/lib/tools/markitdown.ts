import { MarkItDown } from "markitdown-ts";

export interface ExtractedDocument {
  /** Extracted text content (markdown formatted) */
  text: string;
  /** Document title if available */
  title?: string | null;
  /** Original filename if available */
  filename?: string;
}

// Singleton instance
const markitdown = new MarkItDown();

/**
 * Normalize extracted text for proper markdown rendering
 * - Normalizes line endings (CRLF -> LF)
 * - Preserves paragraph breaks (double newlines)
 * - Converts single newlines within paragraphs to spaces
 * - Preserves list items and headers
 * - Cleans up excessive whitespace
 */
function normalizeText(text: string): string {
  return text
    // Normalize line endings
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    // Protect markdown elements (headers, lists, code blocks)
    .replace(/^(#{1,6}\s)/gm, "@@HEADER@@$1")
    .replace(/^(\s*[-*+]\s)/gm, "@@LIST@@$1")
    .replace(/^(\s*\d+\.\s)/gm, "@@OLIST@@$1")
    .replace(/^(```)/gm, "@@CODE@@$1")
    // Normalize multiple newlines to double newline (paragraph break)
    .replace(/\n{3,}/g, "\n\n")
    // Convert single newlines to spaces (except before protected elements)
    .replace(/\n(?!@@|$|\n)/g, " ")
    // Restore paragraph breaks
    .replace(/\n\n/g, "\n\n")
    // Restore protected elements with proper newlines
    .replace(/@@HEADER@@/g, "\n")
    .replace(/@@LIST@@/g, "\n")
    .replace(/@@OLIST@@/g, "\n")
    .replace(/@@CODE@@/g, "\n")
    // Clean up multiple spaces
    .replace(/ {2,}/g, " ")
    // Trim lines
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    // Final cleanup
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Extract text content from a file using markitdown-ts
 * Supports: PDF, DOCX, XLSX, PPTX, HTML, and more
 *
 * @param filePath - Path to the file to extract text from
 * @returns Extracted text content
 */
export async function extractTextFromFile(
  filePath: string
): Promise<ExtractedDocument> {
  const result = await markitdown.convert(filePath);

  if (!result) {
    throw new Error(`Failed to extract text from file: ${filePath}`);
  }

  const rawText = result.markdown || result.text_content;

  return {
    text: normalizeText(rawText),
    title: result.title,
    filename: filePath.split("/").pop(),
  };
}

/**
 * Extract text content from a buffer
 *
 * @param buffer - File buffer
 * @param fileExtension - File extension (e.g., "pdf", "docx")
 * @returns Extracted text content
 */
export async function extractTextFromBuffer(
  buffer: Buffer,
  fileExtension: string
): Promise<ExtractedDocument> {
  const result = await markitdown.convertBuffer(buffer, {
    file_extension: fileExtension.startsWith(".") ? fileExtension : `.${fileExtension}`,
  });

  if (!result) {
    throw new Error(`Failed to extract text from buffer`);
  }

  const rawText = result.markdown || result.text_content;

  return {
    text: normalizeText(rawText),
    title: result.title,
  };
}

/**
 * Check if a file type is supported by markitdown
 */
export function isSupportedFileType(filename: string): boolean {
  const ext = filename.split(".").pop()?.toLowerCase() || "";
  const supportedExtensions = [
    // Documents
    "pdf",
    "docx",
    "doc",
    "rtf",
    "txt",
    "md",
    // Spreadsheets
    "xlsx",
    "xls",
    "csv",
    // Presentations
    "pptx",
    "ppt",
    // Web
    "html",
    "htm",
    // Images (OCR)
    "png",
    "jpg",
    "jpeg",
    "gif",
    "webp",
    // Other
    "json",
    "xml",
  ];
  return supportedExtensions.includes(ext);
}

/**
 * Get supported file extensions for file input accept attribute
 */
export function getSupportedExtensions(): string[] {
  return [".pdf", ".doc", ".docx", ".txt", ".rtf", ".md", ".html"];
}

/**
 * Get accept string for file input
 */
export function getAcceptString(): string {
  return ".pdf,.doc,.docx,.txt,.rtf,.md,.html";
}
