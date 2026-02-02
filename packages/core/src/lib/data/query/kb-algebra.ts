/**
 * KB Algebra Utilities
 *
 * Condition normalization for KB queries - pushes NOT inward
 * and flattens nested AND/OR blocks.
 */

import type { KbCondition, KbConditionLeaf, KbOperator } from "../core/types";
import { invertKbOperator } from "../core/operator-mapper";

// ============================================
// Operator Helpers
// ============================================

/**
 * Check if an operator is negative
 */
export function isNegativeOperator(op: KbOperator): boolean {
  return op === "SEMANTIC_NOT" || op === "NOT_EQUALS" || op === "NOT_LIKE" || op === "NOT_IN";
}

/**
 * Invert a leaf condition's operator
 */
export function invertOperator(leaf: KbConditionLeaf): KbConditionLeaf {
  return {
    ...leaf,
    operator: invertKbOperator(leaf.operator),
  };
}

// ============================================
// Condition Normalization
// ============================================

/**
 * Normalize NOT conditions by pushing them into leaves
 * Uses De Morgan's laws: NOT(A AND B) = NOT(A) OR NOT(B)
 */
export function normalizeNot(cond: KbCondition): KbCondition {
  switch (cond.kind) {
    case "LEAF":
      return cond;

    case "NOT": {
      const inner = cond.condition;
      switch (inner.kind) {
        case "LEAF":
          return {
            kind: "LEAF",
            leaf: invertOperator(inner.leaf),
          };
        case "NOT":
          return normalizeNot(inner.condition);
        case "AND":
          return normalizeNot({
            kind: "OR",
            items: inner.items.map((i) => ({ kind: "NOT", condition: i })),
          });
        case "OR":
          return normalizeNot({
            kind: "AND",
            items: inner.items.map((i) => ({ kind: "NOT", condition: i })),
          });
      }
      break;
    }

    case "AND":
      return { kind: "AND", items: cond.items.map(normalizeNot) };

    case "OR":
      return { kind: "OR", items: cond.items.map(normalizeNot) };
  }
}

/**
 * Flatten nested AND/OR blocks
 * AND(AND(a, b), c) → AND(a, b, c)
 */
export function flattenBlocks(cond: KbCondition): KbCondition {
  switch (cond.kind) {
    case "LEAF":
    case "NOT":
      return cond;

    case "AND": {
      const items: KbCondition[] = [];
      for (const c of cond.items) {
        const flat = flattenBlocks(c);
        if (flat.kind === "AND") {
          items.push(...flat.items);
        } else {
          items.push(flat);
        }
      }
      const first = items[0];
      return items.length === 1 && first ? first : { kind: "AND", items };
    }

    case "OR": {
      const items: KbCondition[] = [];
      for (const c of cond.items) {
        const flat = flattenBlocks(c);
        if (flat.kind === "OR") {
          items.push(...flat.items);
        } else {
          items.push(flat);
        }
      }
      const first = items[0];
      return items.length === 1 && first ? first : { kind: "OR", items };
    }
  }
}
