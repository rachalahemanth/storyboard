#!/usr/bin/env npx tsx
/**
 * Initialize database schemas and extensions
 *
 * Sets up:
 * - pgmq extension and queues
 * - pgvector extension
 * - data schema for documents
 *
 * Usage: Called from app scripts after dotenv is loaded
 */

import { Pool } from "pg";

export async function initSchemas(databaseUrl: string) {
  const pool = new Pool({ connectionString: databaseUrl });

  try {
    console.log("[init-schemas] Initializing database schemas and extensions...");

    // Create pgmq extension for message queues
    await pool.query(`CREATE EXTENSION IF NOT EXISTS pgmq;`);
    console.log("✓ pgmq extension ready");

    // Create pgvector extension for embeddings
    await pool.query(`CREATE EXTENSION IF NOT EXISTS vector;`);
    console.log("✓ vector extension ready");

    // Create auth schema for authentication
    await pool.query(`CREATE SCHEMA IF NOT EXISTS auth;`);
    console.log("✓ auth schema ready");

    // Create data schema for documents
    await pool.query(`CREATE SCHEMA IF NOT EXISTS data;`);
    console.log("✓ data schema ready");

    // Create pgmq queues
    const queues = [
      "ai_continuations",
      "sync_jobs",
      "embedding_updates",
      "tool_executions",
      "memory_extraction",
      "notification_delivery",
    ];

    for (const queue of queues) {
      await pool.query(`
        DO $$ BEGIN
          PERFORM pgmq.create('${queue}');
        EXCEPTION WHEN duplicate_table THEN NULL;
        END $$;
      `);
    }
    console.log(`✓ pgmq queues created (${queues.join(", ")})`);

    // Create pgmq.events table for event broadcasting
    await pool.query(`
      CREATE TABLE IF NOT EXISTS pgmq.events (
        id SERIAL PRIMARY KEY,
        topic TEXT NOT NULL,
        event TEXT NOT NULL,
        payload JSONB NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_pgmq_events_topic ON pgmq.events(topic);
      CREATE INDEX IF NOT EXISTS idx_pgmq_events_created_at ON pgmq.events(created_at);
    `);
    console.log("✓ pgmq.events table created");

    // Create pgmq.emit() function for event broadcasting
    await pool.query(`
      CREATE OR REPLACE FUNCTION pgmq.emit(
        payload jsonb,
        event text,
        topic text
      ) RETURNS void AS $$
      DECLARE
        event_id integer;
      BEGIN
        INSERT INTO pgmq.events (topic, event, payload)
        VALUES (topic, event, payload)
        RETURNING id INTO event_id;

        PERFORM pg_notify('pgmq_events', json_build_object(
          'id', event_id,
          'topic', topic,
          'event', event
        )::text);
      END;
      $$ LANGUAGE plpgsql;
    `);
    console.log("✓ pgmq.emit() function created");

    console.log("✓ Database schemas initialized successfully");
    await pool.end();
  } catch (error) {
    console.error("Error initializing schemas:", error);
    await pool.end();
    throw error;
  }
}
