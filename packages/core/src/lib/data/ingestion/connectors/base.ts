/**
 * Base Data Source Connector
 * Provides common functionality for all connector implementations
 */

import { ConnectorConnectionError } from "../../core/errors";
import type { DataSourceConfig, DataSourceConnector, DataRecord, DataSourceSchema, ConnectorCapabilities } from "./types";

/**
 * Abstract base class for all data source connectors
 * Handles common patterns like connection state, error handling, and logging
 */
export abstract class BaseConnector implements DataSourceConnector {
  protected config: DataSourceConfig;
  protected connected: boolean = false;

  /**
   * Default capabilities - read-only
   * Subclasses can override to enable write operations
   */
  public readonly capabilities: ConnectorCapabilities = {
    canRead: true,
    canInsert: false,
    canUpdate: false,
    canDelete: false,
    canModifySchema: false,
  };

  constructor(config: DataSourceConfig) {
    this.config = config;
  }

  /**
   * Get connector name for logging
   */
  protected get name(): string {
    return this.config.name || this.constructor.name;
  }

  /**
   * Establish connection to the data source
   * Subclasses should override doConnect() instead
   */
  async connect(): Promise<void> {
    if (this.connected) {
      return;
    }

    try {
      await this.doConnect();
      this.connected = true;
    } catch (error) {
      throw new ConnectorConnectionError(this.name, error as Error);
    }
  }

  /**
   * Disconnect from the data source
   * Subclasses should override doDisconnect() instead
   */
  async disconnect(): Promise<void> {
    if (!this.connected) {
      return;
    }

    try {
      await this.doDisconnect();
      this.connected = false;
    } catch (_error) {
      // Ignore disconnect errors - connection may already be closed
    }
  }

  /**
   * Execute query with automatic connection management
   */
  async query(query: string | object): Promise<DataRecord[]> {
    await this.ensureConnected();
    return this.doQuery(query);
  }

  /**
   * Get count with automatic connection management
   */
  async count(): Promise<number> {
    if (!this.doCount) {
      // Default implementation - query all and count
      const records = await this.query("");
      return records.length;
    }
    await this.ensureConnected();
    return this.doCount();
  }

  /**
   * Introspect schema with automatic connection management
   */
  async introspect(): Promise<DataSourceSchema> {
    if (!this.doIntrospect) {
      throw new Error(`${this.constructor.name} does not support introspection`);
    }
    await this.ensureConnected();
    return this.doIntrospect();
  }

  /**
   * Execute structured query (optional, for connectors that support it)
   */
  async executeStructured?(query: any): Promise<Record<string, unknown>[]>;

  /**
   * Ensure connector is connected before executing operations
   */
  protected async ensureConnected(): Promise<void> {
    if (!this.connected) {
      await this.connect();
    }
  }

  /**
   * Validate connection state and throw if not connected
   */
  protected validateConnection(): void {
    if (!this.connected) {
      throw new ConnectorConnectionError(this.name, new Error("Not connected"));
    }
  }

  /**
   * Execute an operation with automatic connection/disconnection
   * Useful for one-off operations
   */
  protected async withConnection<T>(fn: () => Promise<T>): Promise<T> {
    const wasConnected = this.connected;
    try {
      await this.ensureConnected();
      return await fn();
    } finally {
      if (!wasConnected) {
        await this.disconnect();
      }
    }
  }

  // ============================================
  // Abstract methods to be implemented by subclasses
  // ============================================

  /**
   * Perform actual connection logic
   * Override this instead of connect()
   */
  protected abstract doConnect(): Promise<void>;

  /**
   * Perform actual disconnection logic
   * Override this instead of disconnect()
   */
  protected abstract doDisconnect(): Promise<void>;

  /**
   * Perform actual query logic
   * Override this instead of query()
   */
  protected abstract doQuery(query: string | object): Promise<DataRecord[]>;

  /**
   * Perform actual count logic (optional)
   */
  protected doCount?(): Promise<number>;

  /**
   * Perform actual introspection logic (optional)
   */
  protected doIntrospect?(): Promise<DataSourceSchema>;
}
