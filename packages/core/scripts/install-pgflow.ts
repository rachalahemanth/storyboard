#!/usr/bin/env npx tsx
/**
 * Install pgflow runtime and realtime functions
 *
 * Sets up:
 * - pgflow schema and all SQL functions
 * - realtime schema and event broadcasting
 *
 * Usage: Called from app scripts after dotenv is loaded
 *   import { installPgflow } from '@core/scripts/install-pgflow'
 *   await installPgflow(process.env.DATABASE_URL)
 */

import { readFileSync, readdirSync } from "fs";
import { join } from "path";
import { Pool } from "pg";

const colors = {
  reset: "\x1b[0m",
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  gray: "\x1b[90m",
};

export async function installPgflow(databaseUrl: string) {
  const pool = new Pool({ connectionString: databaseUrl });

  console.log(
    `${colors.blue}[install-pgflow] Installing pgflow runtime...${colors.reset}`
  );

  try {
    // Create realtime schema first (pgflow functions depend on it)
    await pool.query(`CREATE SCHEMA IF NOT EXISTS realtime;`);
    console.log(`${colors.green}✓ realtime schema ready${colors.reset}`);

    // Create realtime.events table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS realtime.events (
        id SERIAL PRIMARY KEY,
        topic TEXT NOT NULL,
        event TEXT NOT NULL,
        payload JSONB NOT NULL,
        created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_realtime_events_topic ON realtime.events(topic);
      CREATE INDEX IF NOT EXISTS idx_realtime_events_created_at ON realtime.events(created_at);
    `);
    console.log(`${colors.green}✓ realtime.events table ready${colors.reset}`);

    // Create realtime.send() function for event broadcasting
    await pool.query(`
      CREATE OR REPLACE FUNCTION realtime.send(
        payload jsonb,
        event text,
        topic text,
        private boolean DEFAULT false
      ) RETURNS void AS $$
      DECLARE
        event_id integer;
      BEGIN
        INSERT INTO realtime.events (topic, event, payload)
        VALUES (topic, event, payload)
        RETURNING id INTO event_id;

        PERFORM pg_notify('realtime_events', json_build_object(
          'id', event_id,
          'topic', topic,
          'event', event
        )::text);
      END;
      $$ LANGUAGE plpgsql;
    `);
    console.log(
      `${colors.green}✓ realtime.send() function ready${colors.reset}`
    );

    // Install pgflow SQL files
    const pgflowDir = join(__dirname, "pgflow");
    const files = readdirSync(pgflowDir)
      .filter((file) => file.endsWith(".sql"))
      .sort();

    if (files.length === 0) {
      throw new Error(`No SQL files found in ${pgflowDir}`);
    }

    console.log(
      `${colors.gray}Found ${files.length} pgflow SQL files${colors.reset}`
    );

    for (const file of files) {
      const filePath = join(pgflowDir, file);
      const sql = readFileSync(filePath, "utf-8");
      await pool.query(sql);
      console.log(`${colors.green}✓ ${file}${colors.reset}`);
    }

    console.log(
      `${colors.green}✓ pgflow installation complete!${colors.reset}`
    );
    await pool.end();
  } catch (error) {
    console.error(`${colors.red}✗ pgflow installation failed${colors.reset}`);
    if (error instanceof Error) {
      console.error(`${colors.red}${error.message}${colors.reset}`);
    }
    await pool.end();
    throw error;
  }
}

// Run directly if called as script
if (require.main === module) {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error(
      `${colors.red}✗ DATABASE_URL environment variable is not set${colors.reset}`
    );
    process.exit(1);
  }
  installPgflow(databaseUrl).catch(() => process.exit(1));
}
