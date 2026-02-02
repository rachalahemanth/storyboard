import { writeFile, unlink, mkdir } from "fs/promises";
import { join } from "path";
import { tmpdir } from "os";
import { randomUUID } from "crypto";

export interface UploadedFileInfo {
  path: string;
  name: string;
  size: number;
  type: string;
}

/**
 * Save an uploaded file to a temporary location
 * @param file - The File object from FormData
 * @returns Object with temp file path and original name
 */
export async function saveUploadedFile(file: File): Promise<UploadedFileInfo> {
  const bytes = await file.arrayBuffer();
  const buffer = Buffer.from(bytes);

  // Create temp directory if needed
  const tempDir = join(tmpdir(), "azntai-uploads");
  await mkdir(tempDir, { recursive: true });

  // Generate unique filename preserving extension
  const ext = file.name.split(".").pop() || "";
  const uniqueName = `${randomUUID()}.${ext}`;
  const filePath = join(tempDir, uniqueName);

  await writeFile(filePath, buffer);

  return {
    path: filePath,
    name: file.name,
    size: file.size,
    type: file.type,
  };
}

/**
 * Save a buffer to a temporary file
 * @param buffer - The file buffer
 * @param filename - Original filename (used for extension)
 * @returns Object with temp file path and original name
 */
export async function saveBufferToTemp(
  buffer: Buffer,
  filename: string
): Promise<UploadedFileInfo> {
  const tempDir = join(tmpdir(), "azntai-uploads");
  await mkdir(tempDir, { recursive: true });

  const ext = filename.split(".").pop() || "";
  const uniqueName = `${randomUUID()}.${ext}`;
  const filePath = join(tempDir, uniqueName);

  await writeFile(filePath, buffer);

  return {
    path: filePath,
    name: filename,
    size: buffer.length,
    type: getMimeType(ext),
  };
}

/**
 * Clean up a temporary file
 * @param path - Path to the temp file
 */
export async function cleanupTempFile(path: string): Promise<void> {
  try {
    await unlink(path);
  } catch {
    // Ignore errors - file may already be deleted
  }
}

/**
 * Get MIME type from file extension
 */
function getMimeType(ext: string): string {
  const mimeTypes: Record<string, string> = {
    pdf: "application/pdf",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    txt: "text/plain",
    rtf: "application/rtf",
    html: "text/html",
    htm: "text/html",
    md: "text/markdown",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    xls: "application/vnd.ms-excel",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ppt: "application/vnd.ms-powerpoint",
  };
  return mimeTypes[ext.toLowerCase()] || "application/octet-stream";
}
