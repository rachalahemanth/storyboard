/**
 * Serialization Utilities for Data Sync
 *
 * Converts structured data to human-readable text for embedding.
 * Also provides helpers for building document metadata.
 */

// ============================================
// Lookup Metadata Helpers
// ============================================

export interface LookupMeta {
  columnRefs: string[];
  valueField?: string;
}

/**
 * Build lookup metadata map from syncConfig's lookupRelationships.
 * Maps table names to their columnRefs (columns that reference them via FK).
 */
export function buildLookupMetaMap(syncConfig: any): Record<string, LookupMeta> {
  const lookupMetaMap: Record<string, LookupMeta> = {};
  const fullSchema = syncConfig?.fullSchema as any;
  const lookupRelationships = fullSchema?.lookupRelationships;

  if (lookupRelationships) {
    for (const rel of lookupRelationships) {
      if (!lookupMetaMap[rel.lookupSource]) {
        lookupMetaMap[rel.lookupSource] = { columnRefs: [], valueField: rel.valueField };
      }
      lookupMetaMap[rel.lookupSource].columnRefs.push(rel.column);
      if (rel.valueField && !lookupMetaMap[rel.lookupSource].valueField) {
        lookupMetaMap[rel.lookupSource].valueField = rel.valueField;
      }
    }
  }

  return lookupMetaMap;
}

/**
 * Build document metadata with columnRefs if this table is referenced by FKs.
 */
export function buildDocumentMetadata(
  tableName: string,
  recordId: string,
  lookupMetaMap: Record<string, LookupMeta>
): Record<string, unknown> {
  const metadata: Record<string, unknown> = {
    tableName,
    recordId,
  };

  const lookupMeta = lookupMetaMap[tableName];
  if (lookupMeta && lookupMeta.columnRefs.length > 0) {
    metadata.columnRefs = lookupMeta.columnRefs;
    if (lookupMeta.valueField) {
      metadata.valueField = lookupMeta.valueField;
    }
  }

  return metadata;
}

// ============================================
// Content Serialization
// ============================================

/**
 * Serialize a record to human-readable text for embedding.
 * Converts JSON structures to natural language that embeds semantically.
 *
 * Examples:
 * - skills: [{"name":"Python","years":6}] → "Skills: Python (6 years)"
 * - {"amount":150000,"currency":"USD"} → "$150,000 USD"
 */
export function serializeForEmbedding(
  data: Record<string, unknown>,
  contentFields?: string[]
): string {
  const parts: string[] = [];

  // If contentFields specified, only serialize those fields
  const fieldsToSerialize = contentFields?.length
    ? Object.entries(data).filter(([key]) => contentFields.includes(key))
    : Object.entries(data);

  for (const [key, value] of fieldsToSerialize) {
    if (value === null || value === undefined) continue;

    const serialized = serializeValue(key, value);
    if (serialized) {
      parts.push(serialized);
    }
  }

  return parts.join("\n");
}

/**
 * Serialize a single value to human-readable text
 */
function serializeValue(key: string, value: unknown): string {
  // Skip internal/system fields
  if (key === "id" || key.endsWith("_id") || key.endsWith("_at")) {
    return "";
  }

  const label = formatLabel(key);

  // Handle primitives
  if (typeof value === "string") {
    return value.trim() ? `${label}: ${value}` : "";
  }
  if (typeof value === "number") {
    return `${label}: ${value}`;
  }
  if (typeof value === "boolean") {
    return `${label}: ${value ? "Yes" : "No"}`;
  }

  // Handle arrays (like skills, experience, education)
  if (Array.isArray(value)) {
    return serializeArray(label, key, value);
  }

  // Handle objects (like expected_salary, nested data)
  if (typeof value === "object" && value !== null) {
    return serializeObject(label, key, value as Record<string, unknown>);
  }

  return "";
}

/**
 * Serialize an array to human-readable text
 */
function serializeArray(label: string, _key: string, arr: unknown[]): string {
  if (arr.length === 0) return "";

  // Check if it's an array of objects with 'name' field (common pattern for skills, tags)
  if (typeof arr[0] === "object" && arr[0] !== null && "name" in arr[0]) {
    const items = arr.map((item: any) => {
      const name = item.name;
      const details: string[] = [];

      if (item.years) details.push(`${item.years} years`);
      if (item.proficiency) details.push(item.proficiency);
      if (item.level) details.push(item.level);

      return details.length ? `${name} (${details.join(", ")})` : name;
    });
    return `${label}: ${items.join(", ")}`;
  }

  // Check if it's an array of objects with common fields (experience, education)
  if (typeof arr[0] === "object" && arr[0] !== null) {
    const items = arr.map((item: any) => {
      if (item.title && item.company) {
        // Experience format
        const period = item.start ? `${item.start}${item.end ? `-${item.end}` : "-present"}` : "";
        return `${item.title} at ${item.company}${period ? ` (${period})` : ""}`;
      }
      if (item.degree && item.institution) {
        // Education format
        return `${item.degree} in ${item.field || ""}${item.institution ? ` from ${item.institution}` : ""}${item.year ? ` (${item.year})` : ""}`.replace(/\s+/g, " ");
      }
      if (item.name && item.issuer) {
        // Certification format
        return `${item.name} from ${item.issuer}`;
      }
      // Fallback: stringify
      return JSON.stringify(item);
    });
    return `${label}: ${items.join("; ")}`;
  }

  // Array of primitives
  return `${label}: ${arr.join(", ")}`;
}

/**
 * Serialize an object to human-readable text
 */
function serializeObject(label: string, key: string, obj: Record<string, unknown>): string {
  // Handle salary/money objects
  // Note: Dollar signs ($) are stripped to avoid issues with SQL parameter placeholders
  if ("amount" in obj && "currency" in obj) {
    const amount = Number(obj.amount).toLocaleString();
    return `${label}: ${amount} ${obj.currency}`;
  }

  // Handle objects with a single meaningful value
  if (Object.keys(obj).length === 1) {
    const [, v] = Object.entries(obj)[0];
    return serializeValue(key, v);
  }

  // Fallback: key-value pairs
  const pairs = Object.entries(obj)
    .filter(([, v]) => v !== null && v !== undefined)
    .map(([k, v]) => `${formatLabel(k)}: ${typeof v === "object" ? JSON.stringify(v) : v}`)
    .join(", ");

  return pairs ? `${label}: ${pairs}` : "";
}

/**
 * Convert snake_case or camelCase to Title Case
 */
function formatLabel(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
