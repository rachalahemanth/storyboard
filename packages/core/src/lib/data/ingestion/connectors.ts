/**
 * Data Source Connectors
 *
 * Re-exports connector implementations and utilities.
 * The manifest (source of truth) is at @/lib/data/connectors.
 *
 * NOTE: This module contains server-only code (Node.js dependencies).
 * For client-safe imports, use @/lib/data/connectors directly.
 */

// Re-export everything from the modular connector implementation
export * from "./connectors/";

// Re-export factory (server-only) and transform from the manifest module
export { createConnector } from "../../data/connectors/server";
export { transformRecordToText, extractRecordMetadata } from "../../data/connectors/transform";
