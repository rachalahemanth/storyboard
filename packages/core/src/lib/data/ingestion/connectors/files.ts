/**
 * Files Data Source Connector
 * Reads locally uploaded files from the filesystem
 * Upload directory structure: public/uploads/data-sources/[app-id]/[datasource-id]/
 *
 * Handles both document files (PDF, DOCX) and structured data files (Excel, CSV).
 * Excel/CSV files are introspected to extract table schema.
 */

import { readdir, stat, readFile } from "fs/promises";
import { join } from "path";
import { existsSync } from "fs";
import { BaseConnector } from "./base";
import type { DataRecord, ConnectorCapabilities, FilesSchema } from "./types";

// ============================================
// Excel Parsing Types & Utilities
// ============================================

interface ExcelColumn {
  name: string;
  type: "string" | "number" | "boolean" | "date" | "unknown";
  sampleValues?: unknown[];
}

interface ExcelSheet {
  name: string;
  columns: ExcelColumn[];
  rowCount: number;
  rows: Record<string, unknown>[];
}

export interface ExcelStructure {
  sheets: ExcelSheet[];
  totalRows: number;
}

function inferColumnType(values: unknown[]): ExcelColumn["type"] {
  const nonNullValues = values.filter(v => v !== null && v !== undefined && v !== "");
  if (nonNullValues.length === 0) return "unknown";

  const types = nonNullValues.map(v => {
    if (typeof v === "number") return "number";
    if (typeof v === "boolean") return "boolean";
    if (v instanceof Date) return "date";
    if (typeof v === "string") {
      const datePattern = /^\d{4}-\d{2}-\d{2}|^\d{1,2}\/\d{1,2}\/\d{2,4}/;
      if (datePattern.test(v)) return "date";
      if (!isNaN(Number(v)) && v.trim() !== "") return "number";
    }
    return "string";
  });

  const typeCounts = types.reduce((acc, t) => {
    acc[t] = (acc[t] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const sorted = Object.entries(typeCounts).sort((a, b) => b[1] - a[1]);
  const mostCommon = sorted[0];
  if (!mostCommon) return "unknown";
  return mostCommon[0] as ExcelColumn["type"];
}

export function isExcelFile(mimeType: string, fileName: string): boolean {
  return (
    mimeType.includes("spreadsheet") ||
    mimeType.includes("excel") ||
    fileName.endsWith(".xlsx") ||
    fileName.endsWith(".xls")
  );
}

export async function parseExcelStructure(buffer: Buffer): Promise<ExcelStructure> {
  try {
    const XLSX = await import("xlsx");
    const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });

    const sheets: ExcelSheet[] = [];
    let totalRows = 0;

    for (const sheetName of workbook.SheetNames) {
      const worksheet = workbook.Sheets[sheetName];
      if (!worksheet) continue;
      const jsonData = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
        defval: null,
        raw: false,
      });

      if (jsonData.length === 0) continue;

      const firstRow = jsonData[0];
      if (!firstRow) continue;
      const columnNames = Object.keys(firstRow);
      const sampleRows = jsonData.slice(0, 100);
      const columns: ExcelColumn[] = columnNames.map(name => {
        const values = sampleRows.map(row => row[name]);
        return {
          name,
          type: inferColumnType(values),
          sampleValues: values.slice(0, 3),
        };
      });

      sheets.push({
        name: sheetName,
        columns,
        rowCount: jsonData.length,
        rows: jsonData,
      });

      totalRows += jsonData.length;
    }

    return { sheets, totalRows };
  } catch (error) {
    console.error("Failed to parse Excel:", error);
    throw new Error("Failed to parse Excel file");
  }
}

// ============================================
// Connector Types
// ============================================

interface LocalFile {
  filename: string;
  originalName?: string;
  size: number;
  mimeType: string;
  url: string;
  lastModified: Date;
  fileId: string; // Stable identifier based on filename (timestamp-random)
}

interface FileTable {
  name: string;
  sourceFile: string;
  sourceFileId: string;
  columns: Array<{ name: string; type: string; nullable?: boolean }>;
  rowCount: number;
}

// ============================================
// Files Connector
// ============================================

/**
 * Files connector for locally uploaded documents
 * Reads from public/uploads/data-sources/[applicationId]/[dataSourceId]/
 */
export class FilesConnector extends BaseConnector {
  private uploadDir: string = "";

  /**
   * Files connector is read-only
   */
  public override readonly capabilities: ConnectorCapabilities = {
    canRead: true,
    canInsert: false,
    canUpdate: false,
    canDelete: false,
    canModifySchema: false,
  };

  protected override async doConnect(): Promise<void> {
    const { applicationId, dataSourceId } = this.config.connection as {
      applicationId: string;
      dataSourceId: string;
    };

    if (!applicationId || !dataSourceId) {
      throw new Error("Files connector requires applicationId and dataSourceId");
    }

    this.uploadDir = join(
      process.cwd(),
      "public",
      "uploads",
      "data-sources",
      applicationId,
      dataSourceId
    );

    // Directory may not exist yet if no files uploaded
    if (!existsSync(this.uploadDir)) {
      // Create empty directory - not an error, just no files yet
      return;
    }
  }

  protected override async doDisconnect(): Promise<void> {
    this.uploadDir = "";
  }

  /**
   * Query uploaded files
   * @param query - Can be:
   *   - string: Glob pattern to filter files (not implemented yet)
   *   - object: { maxResults?: number }
   */
  protected override async doQuery(query: string | object): Promise<DataRecord[]> {
    if (!existsSync(this.uploadDir)) {
      return [];
    }

    let maxResults = 100;

    if (typeof query === "object" && query !== null) {
      const params = query as { maxResults?: number };
      maxResults = params.maxResults || 100;
    }

    const files = await this.listFiles();
    const limited = files.slice(0, maxResults);

    return limited.map((file) => this.fileToDataRecord(file));
  }

  /**
   * List all files in the upload directory
   */
  private async listFiles(): Promise<LocalFile[]> {
    if (!existsSync(this.uploadDir)) {
      return [];
    }

    const filenames = await readdir(this.uploadDir);
    const files: LocalFile[] = [];

    for (const filename of filenames) {
      const filepath = join(this.uploadDir, filename);
      const fileStat = await stat(filepath);

      if (fileStat.isFile()) {
        const ext = filename.split(".").pop()?.toLowerCase();
        const mimeType = this.getMimeType(ext);

        // Extract fileId from our naming convention: timestamp-random.ext
        // This serves as a stable identifier for tracking
        const fileId = filename.replace(/\.[^.]+$/, ""); // Remove extension

        const { applicationId, dataSourceId } = this.config.connection as {
          applicationId: string;
          dataSourceId: string;
        };

        files.push({
          filename,
          fileId,
          size: fileStat.size,
          mimeType,
          url: `/uploads/data-sources/${applicationId}/${dataSourceId}/${filename}`,
          lastModified: fileStat.mtime,
        });
      }
    }

    return files;
  }

  /**
   * Check if file is a structured data file (Excel or CSV)
   */
  private isStructuredDataFile(mimeType: string, filename: string): boolean {
    return (
      isExcelFile(mimeType, filename) ||
      mimeType.includes("csv") ||
      filename.endsWith(".csv")
    );
  }

  /**
   * Parse structured data files and extract table schemas
   */
  private async extractTables(files: LocalFile[]): Promise<FileTable[]> {
    const tables: FileTable[] = [];

    for (const file of files) {
      if (!this.isStructuredDataFile(file.mimeType, file.filename)) {
        continue;
      }

      const filepath = join(this.uploadDir, file.filename);

      try {
        if (isExcelFile(file.mimeType, file.filename)) {
          // Parse Excel file
          const buffer = await readFile(filepath);
          const structure = await parseExcelStructure(buffer);

          for (const sheet of structure.sheets) {
            tables.push({
              name: sheet.name,
              sourceFile: file.filename,
              sourceFileId: file.fileId,
              columns: sheet.columns.map((c) => ({
                name: c.name,
                type: c.type,
                nullable: true,
              })),
              rowCount: sheet.rowCount,
            });
          }
        } else if (file.mimeType.includes("csv") || file.filename.endsWith(".csv")) {
          // Parse CSV file
          const buffer = await readFile(filepath);
          const content = buffer.toString("utf-8");
          const lines = content.split("\n").filter((l) => l.trim());

          const firstLine = lines[0];
          if (firstLine) {
            const headers = firstLine.split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
            const tableName = file.filename.replace(/\.csv$/i, "");

            tables.push({
              name: tableName,
              sourceFile: file.filename,
              sourceFileId: file.fileId,
              columns: headers.map((h) => ({
                name: h,
                type: "string", // CSV columns default to string
                nullable: true,
              })),
              rowCount: lines.length - 1, // Exclude header row
            });
          }
        }
      } catch (error) {
        console.error(`Failed to parse structured file ${file.filename}:`, error);
        // Continue with other files
      }
    }

    return tables;
  }

  /**
   * Convert local file to DataRecord
   */
  private fileToDataRecord(file: LocalFile): DataRecord {
    return {
      id: file.filename,
      data: {
        filename: file.filename,
        originalName: file.originalName || file.filename,
        size: file.size,
        mimeType: file.mimeType,
        url: file.url,
        lastModified: file.lastModified.toISOString(),
        fileId: file.fileId,
      },
      metadata: {
        source: "files",
        fileId: file.fileId,
        mimeType: file.mimeType,
        isFolder: false,
      },
    };
  }

  /**
   * Get MIME type from file extension
   */
  private getMimeType(ext?: string): string {
    if (!ext) return "application/octet-stream";

    const mimeTypes: Record<string, string> = {
      // Documents
      pdf: "application/pdf",
      doc: "application/msword",
      docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      xls: "application/vnd.ms-excel",
      xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      ppt: "application/vnd.ms-powerpoint",
      pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      // Text
      txt: "text/plain",
      csv: "text/csv",
      json: "application/json",
      xml: "application/xml",
      md: "text/markdown",
      // Images
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      png: "image/png",
      gif: "image/gif",
      webp: "image/webp",
      svg: "image/svg+xml",
    };

    return mimeTypes[ext] || "application/octet-stream";
  }

  /**
   * Introspect to get file listing and table schemas from Excel/CSV
   */
  protected override async doIntrospect(): Promise<FilesSchema> {
    const files = await this.listFiles();
    const tables = await this.extractTables(files);

    return {
      type: "files",
      uploadDir: this.uploadDir,
      files: files.map((f) => ({
        filename: f.filename,
        originalName: f.originalName,
        size: f.size,
        mimeType: f.mimeType,
        url: f.url,
        fileId: f.fileId,
      })),
      tables: tables.length > 0 ? tables : undefined,
      totalCount: files.length,
    };
  }

  protected override async doCount(): Promise<number> {
    const files = await this.listFiles();
    return files.length;
  }
}
