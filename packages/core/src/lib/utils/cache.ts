/**
 * Unified Cache Utility
 * Supports TTL, namespacing, and organization-level isolation
 */

interface CacheEntry<V> {
  value: V;
  timestamp: number;
  expiresAt?: number;
}

export interface CacheOptions {
  ttl?: number; // Time to live in milliseconds (optional)
  namespace?: string; // Optional namespace for cache isolation
}

export class Cache<K = string, V = any> {
  private store = new Map<string, CacheEntry<V>>();
  private ttl?: number;
  private namespace: string;

  constructor(options: CacheOptions = {}) {
    this.ttl = options.ttl;
    this.namespace = options.namespace || 'default';
  }

  /**
   * Get value from cache
   * Returns undefined if not found or expired
   */
  get(key: K): V | undefined {
    const cacheKey = this.makeKey(key);
    const entry = this.store.get(cacheKey);

    if (!entry) return undefined;

    // Check if expired
    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.store.delete(cacheKey);
      return undefined;
    }

    return entry.value;
  }

  /**
   * Set value in cache
   * Optionally override TTL for this specific entry
   */
  set(key: K, value: V, ttl?: number): void {
    const cacheKey = this.makeKey(key);
    const effectiveTtl = ttl ?? this.ttl;
    const timestamp = Date.now();

    const entry: CacheEntry<V> = {
      value,
      timestamp,
      expiresAt: effectiveTtl ? timestamp + effectiveTtl : undefined,
    };

    this.store.set(cacheKey, entry);
  }

  /**
   * Check if key exists and is not expired
   */
  has(key: K): boolean {
    return this.get(key) !== undefined;
  }

  /**
   * Delete a specific key
   */
  delete(key: K): boolean {
    const cacheKey = this.makeKey(key);
    return this.store.delete(cacheKey);
  }

  /**
   * Clear all entries in this cache instance
   */
  clear(): void {
    this.store.clear();
  }

  /**
   * Clear entries matching a pattern
   */
  clearMatching(pattern: string | RegExp): number {
    let count = 0;
    const regex = typeof pattern === 'string' ? new RegExp(pattern) : pattern;

    for (const key of this.store.keys()) {
      if (regex.test(key)) {
        this.store.delete(key);
        count++;
      }
    }

    return count;
  }

  /**
   * Get cache size
   */
  size(): number {
    return this.store.size;
  }

  /**
   * Get cache stats
   */
  stats(): { size: number; namespace: string; ttl?: number } {
    return {
      size: this.store.size,
      namespace: this.namespace,
      ttl: this.ttl,
    };
  }

  /**
   * Cleanup expired entries
   */
  cleanup(): number {
    let count = 0;
    const now = Date.now();

    for (const [key, entry] of this.store.entries()) {
      if (entry.expiresAt && now > entry.expiresAt) {
        this.store.delete(key);
        count++;
      }
    }

    return count;
  }

  /**
   * Create namespaced cache key
   */
  private makeKey(key: K): string {
    const keyStr = typeof key === 'string' ? key : JSON.stringify(key);
    return `${this.namespace}:${keyStr}`;
  }
}

// ============================================
// Application-Aware Cache Manager
// ============================================

export interface AppCacheStats {
  size: number;
  namespace: string;
  ttl?: number;
}

export class AppCacheManager<V = any> {
  private caches = new Map<string, Cache<string, V>>();
  private options: CacheOptions;
  readonly name: string;

  constructor(name: string, options: CacheOptions = {}) {
    this.name = name;
    this.options = { ...options, namespace: name };
  }

  /** Get or create cache for an application */
  forApp(applicationId: string): Cache<string, V> {
    if (!this.caches.has(applicationId)) {
      this.caches.set(
        applicationId,
        new Cache<string, V>({
          ...this.options,
          namespace: `${this.name}:${applicationId}`,
        })
      );
    }
    return this.caches.get(applicationId)!;
  }

  /** Get value from app cache */
  get(applicationId: string, key: string): V | undefined {
    return this.forApp(applicationId).get(key);
  }

  /** Set value in app cache */
  set(applicationId: string, key: string, value: V, ttl?: number): void {
    this.forApp(applicationId).set(key, value, ttl);
  }

  /** Check if key exists in app cache */
  has(applicationId: string, key: string): boolean {
    return this.forApp(applicationId).has(key);
  }

  /** Delete key from app cache */
  delete(applicationId: string, key: string): boolean {
    return this.forApp(applicationId).delete(key);
  }

  /** Clear all entries for an application */
  clearApp(applicationId: string): void {
    const cache = this.caches.get(applicationId);
    if (cache) {
      cache.clear();
    }
  }

  /** Delete cache instance for an application (frees memory) */
  deleteApp(applicationId: string): boolean {
    return this.caches.delete(applicationId);
  }

  /** Clear all application caches */
  clearAll(): void {
    for (const cache of this.caches.values()) {
      cache.clear();
    }
  }

  /** Get stats for an application */
  statsForApp(applicationId: string): AppCacheStats | null {
    const cache = this.caches.get(applicationId);
    return cache ? cache.stats() : null;
  }

  /** Get stats for all applications */
  statsAll(): Record<string, AppCacheStats> {
    const stats: Record<string, AppCacheStats> = {};
    for (const [appId, cache] of this.caches.entries()) {
      stats[appId] = cache.stats();
    }
    return stats;
  }

  /** Cleanup expired entries across all app caches */
  cleanupAll(): number {
    let total = 0;
    for (const cache of this.caches.values()) {
      total += cache.cleanup();
    }
    return total;
  }

  /** Get number of application caches */
  appCount(): number {
    return this.caches.size;
  }

  /** Get list of cached application IDs */
  appIds(): string[] {
    return Array.from(this.caches.keys());
  }
}

// ============================================
// Organization-Aware Cache Manager (Legacy)
// ============================================

export class OrgCacheManager<K = string, V = any> {
  private caches = new Map<string, Cache<K, V>>();
  private options: CacheOptions;

  constructor(options: CacheOptions = {}) {
    this.options = options;
  }

  /**
   * Get cache instance for a specific organization
   * Creates new instance if it doesn't exist
   */
  getOrgCache(organizationId: string): Cache<K, V> {
    if (!this.caches.has(organizationId)) {
      this.caches.set(
        organizationId,
        new Cache<K, V>({
          ...this.options,
          namespace: `${this.options.namespace || 'default'}:${organizationId}`,
        })
      );
    }
    return this.caches.get(organizationId)!;
  }

  /**
   * Clear cache for a specific organization
   */
  clearOrg(organizationId: string): void {
    const cache = this.caches.get(organizationId);
    if (cache) {
      cache.clear();
      console.log(`[CacheManager] Cleared cache for org: ${organizationId}`);
    }
  }

  /**
   * Delete cache instance for an organization (frees memory)
   */
  deleteOrg(organizationId: string): boolean {
    const deleted = this.caches.delete(organizationId);
    if (deleted) {
      console.log(`[CacheManager] Deleted cache instance for org: ${organizationId}`);
    }
    return deleted;
  }

  /**
   * Clear all organization caches
   */
  clearAll(): void {
    for (const cache of this.caches.values()) {
      cache.clear();
    }
    console.log(`[CacheManager] Cleared all caches (${this.caches.size} orgs)`);
  }

  /**
   * Get stats for a specific organization
   */
  statsForOrg(organizationId: string): { size: number; namespace: string; ttl?: number } | null {
    const cache = this.caches.get(organizationId);
    return cache ? cache.stats() : null;
  }

  /**
   * Get stats for all organizations
   */
  statsAll(): Record<string, { size: number; namespace: string; ttl?: number }> {
    const stats: Record<string, any> = {};
    for (const [orgId, cache] of this.caches.entries()) {
      stats[orgId] = cache.stats();
    }
    return stats;
  }

  /**
   * Cleanup expired entries across all org caches
   */
  cleanupAll(): number {
    let total = 0;
    for (const cache of this.caches.values()) {
      total += cache.cleanup();
    }
    return total;
  }

  /**
   * Get number of organization caches
   */
  orgCount(): number {
    return this.caches.size;
  }
}

// ============================================
// App-Scoped Cache Managers
// ============================================

// Use globalThis to persist caches across Next.js hot reloads in development
const globalForCache = globalThis as unknown as {
  __appCaches?: {
    agents: AppCacheManager<any>;
    domainTools: AppCacheManager<any[]>;
    snapshots: AppCacheManager<any>;
    kbQueries: AppCacheManager<any[]>;
    nlQueryPlans: AppCacheManager<any>;
    embeddings: AppCacheManager<number[]>;
  };
};

function getOrCreateCaches() {
  if (!globalForCache.__appCaches) {
    globalForCache.__appCaches = {
      agents: new AppCacheManager<any>('agents', { ttl: 10 * 60 * 1000 }),
      domainTools: new AppCacheManager<any[]>('domain-tools', { ttl: 15 * 60 * 1000 }),
      snapshots: new AppCacheManager<any>('snapshots', { ttl: 5 * 60 * 1000 }),
      kbQueries: new AppCacheManager<any[]>('kb-queries', { ttl: 5 * 60 * 1000 }),
      nlQueryPlans: new AppCacheManager<any>('nl-query-plans', { ttl: 10 * 60 * 1000 }),
      embeddings: new AppCacheManager<number[]>('embeddings', { ttl: 15 * 60 * 1000 }),
    };
  }
  return globalForCache.__appCaches;
}

const caches = getOrCreateCaches();

/** Agent configs per application (10 min TTL) */
export const agentCache = caches.agents;

/** Domain tools per application (15 min TTL) */
export const domainToolsCache = caches.domainTools;

/** Data source snapshots per application (5 min TTL) */
export const snapshotCache = caches.snapshots;

/** KB query results per application (5 min TTL) */
export const kbQueryCache = caches.kbQueries;

/** NL query plans per application (10 min TTL) */
export const nlQueryPlanCache = caches.nlQueryPlans;

/** Embedding vectors per application (15 min TTL) */
export const embeddingCache = caches.embeddings;

// Registry of all app caches for admin UI
export const appCaches = caches;

export type AppCacheType = 'agents' | 'domainTools' | 'snapshots' | 'kbQueries' | 'nlQueryPlans' | 'embeddings';

// ============================================
// App Cache Helper Functions
// ============================================

/** Clear all caches for an application */
export function clearAppCaches(applicationId: string): void {
  for (const cache of Object.values(appCaches)) {
    cache.clearApp(applicationId);
  }
}

/** Clear a specific cache type for an application */
export function clearAppCache(applicationId: string, cacheType: AppCacheType): void {
  appCaches[cacheType].clearApp(applicationId);
}

/** Clear all caches globally */
export function clearAllCaches(): void {
  for (const cache of Object.values(appCaches)) {
    cache.clearAll();
  }
}

/** Get stats for all app caches */
export function getAppCacheStats(): Record<AppCacheType, {
  appCount: number;
  apps: Record<string, AppCacheStats>;
}> {
  const stats: any = {};
  for (const [name, cache] of Object.entries(appCaches)) {
    stats[name] = {
      appCount: cache.appCount(),
      apps: cache.statsAll(),
    };
  }
  return stats;
}

/** Get stats for a specific application across all caches */
export function getAppStats(applicationId: string): Record<AppCacheType, AppCacheStats | null> {
  const stats: any = {};
  for (const [name, cache] of Object.entries(appCaches)) {
    stats[name] = cache.statsForApp(applicationId);
  }
  return stats;
}

/** Cleanup expired entries across all caches */
export function cleanupAllCaches(): number {
  let total = 0;
  for (const cache of Object.values(appCaches)) {
    total += cache.cleanupAll();
  }
  return total;
}

// ============================================
// Legacy Org-Scoped Cache Managers (deprecated)
// ============================================

/** @deprecated Use agentCache instead */
export const agentCacheManager = new OrgCacheManager({
  ttl: 10 * 60 * 1000,
  namespace: 'agents',
});

/** @deprecated Use kbQueryCache instead */
export const knowledgeCacheManager = new OrgCacheManager({
  namespace: 'knowledge-queries',
});

/** @deprecated Use snapshotCache instead */
export const dataSourceCacheManager = new OrgCacheManager({
  ttl: 5 * 60 * 1000,
  namespace: 'data-sources',
});

// Legacy helper functions (deprecated)
/** @deprecated Use agentCache.forApp() instead */
export function getAgentCache(organizationId: string): Cache<string, any> {
  return agentCacheManager.getOrgCache(organizationId);
}

/** @deprecated Use kbQueryCache.forApp() instead */
export function getKnowledgeCache(organizationId: string): Cache<string, any> {
  return knowledgeCacheManager.getOrgCache(organizationId);
}

/** @deprecated Use snapshotCache.forApp() instead */
export function getDataSourceCache(organizationId: string): Cache<string, any> {
  return dataSourceCacheManager.getOrgCache(organizationId);
}

/** @deprecated Use agentCache.clearApp() instead */
export function clearAgentCache(organizationId: string): void {
  agentCacheManager.clearOrg(organizationId);
}

/** @deprecated Use kbQueryCache.clearApp() instead */
export function clearKnowledgeCache(organizationId: string): void {
  knowledgeCacheManager.clearOrg(organizationId);
}

/** @deprecated Use snapshotCache.clearApp() instead */
export function clearDataSourceCache(organizationId: string): void {
  dataSourceCacheManager.clearOrg(organizationId);
}

/** @deprecated Use getAppCacheStats() instead */
export function getAllCacheStats(): {
  agents: Record<string, any>;
  knowledge: Record<string, any>;
  dataSources: Record<string, any>;
} {
  return {
    agents: agentCacheManager.statsAll(),
    knowledge: knowledgeCacheManager.statsAll(),
    dataSources: dataSourceCacheManager.statsAll(),
  };
}

// ============================================
// Cache Factory
// ============================================

/**
 * Create a cache with a specific serializer for complex keys
 */
export function createCache<K, V>(
  options: CacheOptions & { serializer?: (key: K) => string } = {}
): Cache<K, V> {
  return new Cache<K, V>(options);
}

/**
 * Create an organization-aware cache manager
 */
export function createOrgCacheManager<K = string, V = any>(
  options: CacheOptions = {}
): OrgCacheManager<K, V> {
  return new OrgCacheManager<K, V>(options);
}

/**
 * Generic cache factory for common use cases
 */
export const CacheFactory = {
  /**
   * Create a short-lived cache (1 minute)
   */
  shortLived: <K, V>(namespace: string) =>
    new Cache<K, V>({ ttl: 60 * 1000, namespace }),

  /**
   * Create a medium-lived cache (10 minutes)
   */
  mediumLived: <K, V>(namespace: string) =>
    new Cache<K, V>({ ttl: 10 * 60 * 1000, namespace }),

  /**
   * Create a long-lived cache (1 hour)
   */
  longLived: <K, V>(namespace: string) =>
    new Cache<K, V>({ ttl: 60 * 60 * 1000, namespace }),

  /**
   * Create a permanent cache (no TTL)
   */
  permanent: <K, V>(namespace: string) =>
    new Cache<K, V>({ namespace }),

  /**
   * Create org-aware cache manager
   */
  orgAware: <K, V>(options: CacheOptions) =>
    new OrgCacheManager<K, V>(options),
};
