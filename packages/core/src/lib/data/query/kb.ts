/**
 * Query Execution Engine
 */

import type {
  KbCondition,
  KbConditionLeaf,
  KbQuery,
  KbResult,
} from "../core/types";
import type { KbContext } from "../context";
import { flattenBlocks, normalizeNot, invertOperator, isNegativeOperator } from "./planner";
import { kbQueryCache, embeddingCache } from "../../utils/cache";
import { SEMANTIC_THRESHOLDS } from "../core/constants";
import * as crypto from "crypto";

// ============================================
// Embedding Cache
// ============================================

/**
 * Get or compute embedding for a query text, with caching
 */
async function getOrComputeEmbedding(
  ctx: KbContext,
  applicationId: string,
  queryText: string,
): Promise<number[]> {
  // Use hash of normalized text as cache key
  const cacheKey = crypto.createHash("sha256").update(queryText).digest("hex").slice(0, 16);

  // Check cache first
  const cached = embeddingCache.get(applicationId, cacheKey);
  if (cached) {
    return cached;
  }

  // Compute embedding
  const embedding = await ctx.embedText(queryText);

  // Cache result
  embeddingCache.set(applicationId, cacheKey, embedding);

  return embedding;
}

// ============================================
// Query Cache (uses unified AppCacheManager)
// ============================================

/**
 * Generate a stable cache key for a KB query (excludes appId since that's handled by AppCacheManager)
 */
function makeKbQueryCacheKey(query: KbQuery): string {
  const keyData = {
    dsId: query.dataSourceId || "",
    condition: JSON.stringify(query.condition),
    limit: query.limit,
    offset: query.offset,
  };
  return crypto.createHash("sha256").update(JSON.stringify(keyData)).digest("hex").slice(0, 16);
}

export async function executeKbQuery(
  ctx: KbContext,
  query: KbQuery,
): Promise<KbResult[]> {
  // Check cache first (scoped by applicationId)
  const cacheKey = makeKbQueryCacheKey(query);
  const cached = kbQueryCache.get(query.applicationId, cacheKey);
  if (cached) {
    return cached;
  }

  const normalized = flattenBlocks(normalizeNot(query.condition));

  const results = await executeConditionBlock(
    ctx,
    query.applicationId,
    query.dataSourceId,
    normalized,
    { limit: query.limit ?? 50 }
  );

  const offset = query.offset ?? 0;
  const finalResults = results.slice(offset, offset + (query.limit ?? 50));

  // Cache results (scoped by applicationId)
  kbQueryCache.set(query.applicationId, cacheKey, finalResults);

  return finalResults;
}

interface ExecOptions {
  limit: number;
}

async function executeConditionBlock(
  ctx: KbContext,
  applicationId: string,
  dataSourceId: string | undefined,
  condition: KbCondition,
  opts: ExecOptions,
): Promise<KbResult[]> {
  switch (condition.kind) {
    case "LEAF":
      return executeLeaf(ctx, applicationId, dataSourceId, condition.leaf, opts);

    case "OR": {
      const resultsArrays = await Promise.all(
        condition.items.map((c) => executeConditionBlock(ctx, applicationId, dataSourceId, c, opts))
      );
      return unionById(resultsArrays.flat());
    }

    case "AND":
      return executeAndBlock(ctx, applicationId, dataSourceId, condition.items, opts);

    case "NOT":
      throw new Error("Unexpected NOT in executeConditionBlock after normalization");
  }
}

async function executeLeaf(
  ctx: KbContext,
  applicationId: string,
  dataSourceId: string | undefined,
  leaf: KbConditionLeaf,
  opts: ExecOptions,
): Promise<KbResult[]> {
  if (leaf.field.type === "CONTENT") {
    return executeContentLeaf(ctx, applicationId, dataSourceId, leaf, [], opts);
  }

  const all = await ctx.metadataAdapter.fetchAllWithMetadata(
    applicationId,
    dataSourceId,
    [leaf],
    opts.limit,
  );
  return sortAndLimit(all, opts.limit);
}

async function executeAndBlock(
  ctx: KbContext,
  applicationId: string,
  dataSourceId: string | undefined,
  items: KbCondition[],
  opts: ExecOptions,
): Promise<KbResult[]> {
  const leaves: KbConditionLeaf[] = [];
  const nested: KbCondition[] = [];

  for (const c of items) {
    if (c.kind === "LEAF") leaves.push(c.leaf);
    else nested.push(c);
  }

  const contentPos: KbConditionLeaf[] = [];
  const contentNeg: KbConditionLeaf[] = [];
  const metaLeaves: KbConditionLeaf[] = [];

  for (const leaf of leaves) {
    if (leaf.field.type === "CONTENT") {
      if (isNegativeOperator(leaf.operator)) contentNeg.push(leaf);
      else contentPos.push(leaf);
    } else {
      metaLeaves.push(leaf);
    }
  }

  let candidateResults: KbResult[] = [];

  if (contentPos.length === 0) {
    candidateResults = await ctx.metadataAdapter.fetchAllWithMetadata(
      applicationId,
      dataSourceId,
      metaLeaves,
      opts.limit * 3,
    );
  } else {
    const perPos = await Promise.all(
      contentPos.map((leaf) =>
        executeContentLeaf(ctx, applicationId, dataSourceId, leaf, metaLeaves, {
          limit: opts.limit * 3,
        })
      )
    );
    candidateResults = intersectById(perPos);
  }

  if (candidateResults.length === 0) {
    return [];
  }

  if (contentNeg.length > 0) {
    const negIdsToExclude = new Set<string>();

    for (const leaf of contentNeg) {
      const inverted = invertOperator(leaf);
      const negSample = await executeContentLeaf(
        ctx,
        applicationId,
        dataSourceId,
        inverted,
        [],
        { limit: 100 }
      );

      // Use strictest threshold for negative matches (exclude high-confidence matches)
      const strictestThreshold = SEMANTIC_THRESHOLDS[0] ?? 0.6;
      for (const r of negSample) {
        if (r.score >= strictestThreshold) {
          negIdsToExclude.add(r.id);
        }
      }
    }

    candidateResults = candidateResults.filter((r) => !negIdsToExclude.has(r.id));
  }

  if (nested.length > 0 && candidateResults.length > 0) {
    const baseIdSet = new Set(candidateResults.map((r) => r.id));
    const nestedResults: KbResult[][] = [];

    for (const n of nested) {
      const res = await executeConditionBlock(ctx, applicationId, dataSourceId, n, opts);
      nestedResults.push(res.filter((r) => baseIdSet.has(r.id)));
    }

    candidateResults = intersectById([candidateResults, ...nestedResults]);
  }

  const finalMetaFiltered = await ctx.metadataAdapter.filterByMetadata(
    applicationId,
    dataSourceId,
    candidateResults,
    metaLeaves,
  );

  return sortAndLimit(finalMetaFiltered, opts.limit);
}

async function executeContentLeaf(
  ctx: KbContext,
  applicationId: string,
  dataSourceId: string | undefined,
  leaf: KbConditionLeaf,
  metaLeaves: KbConditionLeaf[],
  opts: ExecOptions,
): Promise<KbResult[]> {
  const queryText = normalizeContentQueryText(leaf);
  const embedding = await getOrComputeEmbedding(ctx, applicationId, queryText);

  // Apply metadata filters (e.g., tableName) directly in the vector search
  // This ensures we only search within the relevant table/collection
  const raw = await ctx.vectorStore.search({
    applicationId,
    dataSourceId,
    embedding,
    limit: opts.limit,
    metadataFilters: metaLeaves,
  });

  // Adaptive threshold: start strict, relax only if zero results
  let filteredByScore: KbResult[] = [];
  for (const threshold of SEMANTIC_THRESHOLDS) {
    filteredByScore = raw.filter((r) => {
      if (leaf.operator === "SEMANTIC_MATCH" || leaf.operator === "SEMANTIC_NOT") {
        return r.score >= threshold;
      }
      return true;
    });

    if (filteredByScore.length > 0) {
      break;
    }
  }

  // Metadata filters already applied in vector search, so skip redundant filtering
  return sortAndLimit(filteredByScore, opts.limit);
}

function normalizeContentQueryText(leaf: KbConditionLeaf): string {
  const val = leaf.value;
  let text: string;
  if (typeof val === "string") {
    text = val;
  } else if (Array.isArray(val)) {
    text = val.join(" ");
  } else {
    text = String(val);
  }
  // Lowercase for consistent embedding matching
  return text.toLowerCase();
}

function unionById(results: KbResult[]): KbResult[] {
  const byId = new Map<string, KbResult>();

  for (const r of results) {
    const existing = byId.get(r.id);
    if (!existing || r.score > existing.score) {
      byId.set(r.id, r);
    }
  }

  return Array.from(byId.values());
}

function intersectById(groups: KbResult[][]): KbResult[] {
  if (groups.length === 0) return [];

  const first = groups[0];
  if (!first) return [];

  if (groups.length === 1) return first;

  const rest = groups.slice(1);
  const ids = new Set(first.map((r) => r.id));

  for (const g of rest) {
    const gIds = new Set(g.map((r) => r.id));
    for (const id of Array.from(ids)) {
      if (!gIds.has(id)) {
        ids.delete(id);
      }
    }
  }

  const allById = new Map<string, KbResult>();
  for (const group of groups) {
    for (const r of group) {
      const existing = allById.get(r.id);
      if (!existing || r.score > existing.score) {
        allById.set(r.id, r);
      }
    }
  }

  return Array.from(ids).map((id) => allById.get(id)!);
}

function sortAndLimit(results: KbResult[], limit: number): KbResult[] {
  return [...results].sort((a, b) => b.score - a.score).slice(0, limit);
}

// ============================================
// Cache Management
// ============================================

/**
 * Clear KB query cache for an application
 * Call this when knowledge base data changes (new embeddings, deletions, etc.)
 */
export function clearKbQueryCache(applicationId?: string): void {
  if (applicationId) {
    kbQueryCache.clearApp(applicationId);
  } else {
    kbQueryCache.clearAll();
  }
}

/**
 * Get KB cache stats for debugging
 */
export function getKbQueryCacheStats() {
  return {
    appCount: kbQueryCache.appCount(),
    apps: kbQueryCache.statsAll(),
  };
}
