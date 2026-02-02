/**
 * Content Versioning and Diff Detection
 * Tracks changes to ingested content using content hashing
 */

import { createHash } from "crypto";

// ============================================
// Content Hashing
// ============================================

/**
 * Compute a stable SHA-256 hash for content
 * Used to detect content changes and avoid re-processing
 */
export function computeContentHash(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

/**
 * Compute hash for a chunk of text
 * Recommended to store in kb_chunks.metadata.chunkHash
 */
export function computeChunkHash(text: string): string {
  return computeContentHash(text);
}

// ============================================
// Version Information
// ============================================

export interface ContentVersion {
  /**
   * SHA-256 hash of the content
   */
  hash: string;
  /**
   * Timestamp when this version was created
   */
  timestamp: string;
  /**
   * Optional version label (v1, v2, etc.)
   */
  version?: string;
  /**
   * Size in bytes
   */
  size: number;
}

/**
 * Create version info for content
 */
export function createContentVersion(content: string, version?: string): ContentVersion {
  return {
    hash: computeContentHash(content),
    timestamp: new Date().toISOString(),
    version,
    size: Buffer.byteLength(content, "utf8"),
  };
}

// ============================================
// Diff Detection
// ============================================

export interface ChunkDiffResult {
  /**
   * Chunks present in both old and new (unchanged)
   */
  unchanged: string[];
  /**
   * Chunks only in new version (added)
   */
  added: string[];
  /**
   * Chunks only in old version (removed)
   */
  removed: string[];
}

/**
 * Compare two sets of chunk hashes to detect changes
 */
export function diffChunkHashes(oldHashes: string[], newHashes: string[]): ChunkDiffResult {
  const oldSet = new Set(oldHashes);
  const newSet = new Set(newHashes);

  const unchanged: string[] = [];
  const added: string[] = [];
  const removed: string[] = [];

  // Find unchanged and added
  for (const hash of newSet) {
    if (oldSet.has(hash)) {
      unchanged.push(hash);
    } else {
      added.push(hash);
    }
  }

  // Find removed
  for (const hash of oldSet) {
    if (!newSet.has(hash)) {
      removed.push(hash);
    }
  }

  return { unchanged, added, removed };
}

/**
 * Check if content has changed by comparing hashes
 */
export function hasContentChanged(oldHash: string, newHash: string): boolean {
  return oldHash !== newHash;
}

// ============================================
// Change Detection
// ============================================

export interface ContentChange {
  type: "created" | "updated" | "unchanged" | "deleted";
  oldHash?: string;
  newHash?: string;
  timestamp: string;
}

/**
 * Detect change type between old and new content
 */
export function detectContentChange(
  oldContent: string | null,
  newContent: string | null
): ContentChange {
  const timestamp = new Date().toISOString();

  // Content created
  if (!oldContent && newContent) {
    return {
      type: "created",
      newHash: computeContentHash(newContent),
      timestamp,
    };
  }

  // Content deleted
  if (oldContent && !newContent) {
    return {
      type: "deleted",
      oldHash: computeContentHash(oldContent),
      timestamp,
    };
  }

  // Content unchanged
  if (!oldContent && !newContent) {
    return {
      type: "unchanged",
      timestamp,
    };
  }

  // Content potentially updated
  const oldHash = computeContentHash(oldContent!);
  const newHash = computeContentHash(newContent!);

  if (oldHash === newHash) {
    return {
      type: "unchanged",
      oldHash,
      newHash,
      timestamp,
    };
  }

  return {
    type: "updated",
    oldHash,
    newHash,
    timestamp,
  };
}

// ============================================
// Version History
// ============================================

export interface VersionHistoryEntry {
  version: string;
  hash: string;
  timestamp: string;
  size: number;
  metadata?: Record<string, unknown>;
}

/**
 * Manage version history for a document
 */
export class VersionHistory {
  private versions: VersionHistoryEntry[] = [];

  /**
   * Add a new version to history
   */
  addVersion(content: string, metadata?: Record<string, unknown>): void {
    const version = `v${this.versions.length + 1}`;
    const hash = computeContentHash(content);
    const timestamp = new Date().toISOString();
    const size = Buffer.byteLength(content, "utf8");

    this.versions.push({
      version,
      hash,
      timestamp,
      size,
      metadata,
    });
  }

  /**
   * Get latest version
   */
  getLatest(): VersionHistoryEntry | null {
    return this.versions.length > 0 ? this.versions[this.versions.length - 1] : null;
  }

  /**
   * Get version by number
   */
  getVersion(versionNumber: number): VersionHistoryEntry | null {
    return this.versions[versionNumber - 1] ?? null;
  }

  /**
   * Get all versions
   */
  getAllVersions(): VersionHistoryEntry[] {
    return [...this.versions];
  }

  /**
   * Check if content has changed since last version
   */
  hasChanged(content: string): boolean {
    const latest = this.getLatest();
    if (!latest) return true;

    const newHash = computeContentHash(content);
    return newHash !== latest.hash;
  }

  /**
   * Get version count
   */
  getVersionCount(): number {
    return this.versions.length;
  }

  /**
   * Export history as JSON
   */
  toJSON(): VersionHistoryEntry[] {
    return this.getAllVersions();
  }

  /**
   * Import history from JSON
   */
  static fromJSON(data: VersionHistoryEntry[]): VersionHistory {
    const history = new VersionHistory();
    history.versions = [...data];
    return history;
  }
}

// ============================================
// Deduplication
// ============================================

/**
 * Remove duplicate chunks based on content hash
 */
export function deduplicateChunks<T extends { text: string }>(chunks: T[]): T[] {
  const seen = new Set<string>();
  const deduplicated: T[] = [];

  for (const chunk of chunks) {
    const hash = computeChunkHash(chunk.text);
    if (!seen.has(hash)) {
      seen.add(hash);
      deduplicated.push(chunk);
    }
  }

  return deduplicated;
}

/**
 * Group chunks by content similarity
 * Returns map of hash -> chunks with that hash
 */
export function groupChunksByHash<T extends { text: string }>(chunks: T[]): Map<string, T[]> {
  const groups = new Map<string, T[]>();

  for (const chunk of chunks) {
    const hash = computeChunkHash(chunk.text);
    const group = groups.get(hash) ?? [];
    group.push(chunk);
    groups.set(hash, group);
  }

  return groups;
}
