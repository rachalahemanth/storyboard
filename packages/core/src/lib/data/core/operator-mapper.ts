/**
 * Operator Mapping Utilities
 * Centralizes operator handling across SQL and in-memory filtering
 * Eliminates duplication between adapter.ts and connectors.ts
 */

import type { KbOperator } from "./types";

/**
 * Evaluate a filter operator in JavaScript
 * Used for in-memory metadata filtering
 */
export function evaluateOperator(
  operator: string,
  actualValue: unknown,
  expectedValue: unknown
): boolean {
  switch (operator) {
    case "EQUALS":
      return actualValue === expectedValue;
    case "NOT_EQUALS":
      return actualValue !== expectedValue;
    case "IN":
      return Array.isArray(expectedValue) && expectedValue.includes(actualValue);
    case "NOT_IN":
      return Array.isArray(expectedValue) && !expectedValue.includes(actualValue);
    case "LIKE":
      return (
        typeof actualValue === "string" &&
        typeof expectedValue === "string" &&
        actualValue.toLowerCase().includes(expectedValue.toLowerCase())
      );
    case "NOT_LIKE":
      return (
        typeof actualValue === "string" &&
        typeof expectedValue === "string" &&
        !actualValue.toLowerCase().includes(expectedValue.toLowerCase())
      );
    case "GT":
      return typeof actualValue === "number" && typeof expectedValue === "number" && actualValue > expectedValue;
    case "GTE":
      return typeof actualValue === "number" && typeof expectedValue === "number" && actualValue >= expectedValue;
    case "LT":
      return typeof actualValue === "number" && typeof expectedValue === "number" && actualValue < expectedValue;
    case "LTE":
      return typeof actualValue === "number" && typeof expectedValue === "number" && actualValue <= expectedValue;
    case "CONTAINS":
      // Check if array actualValue contains expectedValue
      return Array.isArray(actualValue) && actualValue.includes(expectedValue);
    default:
      return false;
  }
}

/**
 * Check if an operator is numeric (requires numeric operands)
 */
export function isNumericOperator(operator: string): boolean {
  return ["GT", "GTE", "LT", "LTE", "BETWEEN"].includes(operator);
}

/**
 * Check if an operator is text-based
 */
export function isTextOperator(operator: string): boolean {
  return ["LIKE", "NOT_LIKE"].includes(operator);
}

/**
 * Check if an operator is collection-based
 */
export function isCollectionOperator(operator: string): boolean {
  return ["IN", "NOT_IN"].includes(operator);
}

/**
 * Get the inverse of an operator
 * Used for NOT normalization in KB queries
 */
export function invertKbOperator(operator: KbOperator): KbOperator {
  switch (operator) {
    case "EQUALS":
      return "NOT_EQUALS";
    case "NOT_EQUALS":
      return "EQUALS";
    case "LIKE":
      return "NOT_LIKE";
    case "NOT_LIKE":
      return "LIKE";
    case "SEMANTIC_MATCH":
      return "SEMANTIC_NOT";
    case "SEMANTIC_NOT":
      return "SEMANTIC_MATCH";
    case "IN":
      return "NOT_IN";
    case "NOT_IN":
      return "IN";
    case "GT":
      return "LTE";
    case "GTE":
      return "LT";
    case "LT":
      return "GTE";
    case "LTE":
      return "GT";
    default:
      return operator;
  }
}

/**
 * Get a human-readable description of an operator
 */
export function describeOperator(operator: string): string {
  const descriptions: Record<string, string> = {
    EQ: "equals",
    NEQ: "not equals",
    GT: "greater than",
    GTE: "greater than or equal",
    LT: "less than",
    LTE: "less than or equal",
    IN: "in list",
    NOT_IN: "not in list",
    LIKE: "contains",
    NOT_LIKE: "does not contain",
    IS_NULL: "is null",
    IS_NOT_NULL: "is not null",
    BETWEEN: "between",
    EQUALS: "equals",
    NOT_EQUALS: "not equals",
    SEMANTIC_MATCH: "semantically matches",
    SEMANTIC_NOT: "does not semantically match",
    CONTAINS: "array contains",
  };

  return descriptions[operator] || operator;
}
