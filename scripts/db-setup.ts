#!/usr/bin/env npx tsx
/**
 * Database Setup Script
 *
 * Sets up the database with core infrastructure and app schemas.
 *
 * Usage:
 *   pnpm db:setup              # Core + all apps
 *   pnpm db:setup talent           # Core + talent only
 *   pnpm db:setup talent web       # Core + specified apps
 *   pnpm db:setup --reset      # Drop and recreate
 *   pnpm db:setup --reset talent   # Drop, recreate, setup talent
 */


import "dotenv/config";
import { execSync } from "child_process";
import { existsSync, readdirSync } from "fs";
import { join } from "path";
import { randomBytes } from "crypto";
import { hashPassword } from "better-auth/crypto";

if (!process.env.CORE_DATABASE_URL) {
  throw new Error("CORE_DATABASE_URL is not set. Check your .env file.");
}

const DATABASE_URL = process.env.CORE_DATABASE_URL;



const url = new URL(DATABASE_URL);
const dbName = url.pathname.slice(1);

const ROOT_DIR = process.cwd();
const APPS_DIR = join(ROOT_DIR, "apps");

const ADMIN_CONFIG = {
  email: process.env.SEED_ADMIN_EMAIL || "admin@azntai.com",
  password: process.env.SEED_ADMIN_PASSWORD || "passw0rd#1",
  name: process.env.SEED_ADMIN_NAME || "Platform Admin",
};

const EXCELLIGENT_CONFIG = {
  org: {
    name: "Excelligent",
    slug: "excelligent",
  },
  owner: {
    name: "Shankar",
    email: "shankar@excelligent.com",
    password: process.env.SEED_EXCELLIGENT_PASSWORD || "shankar@123",
  },
};

// Connection to 'template1' database for admin operations
function getAdminUrl(): string {
  const adminUrl = new URL(DATABASE_URL);
  adminUrl.pathname = "/template1";
  return adminUrl.toString();
}

function run(cmd: string, description: string) {
  console.log(`\n→ ${description}...`);
  try {
    execSync(cmd, { stdio: "inherit", cwd: ROOT_DIR, env: process.env });
    console.log(`✓ ${description}`);
  } catch (error) {
    console.error(`✗ ${description} failed`);
    throw error;
  }
}

async function checkDatabaseExists(): Promise<boolean> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: getAdminUrl() });
  try {
    const result = await pool.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [dbName]
    );
    return result.rows.length > 0;
  } finally {
    await pool.end();
  }
}

async function dropDatabase(): Promise<void> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: getAdminUrl() });
  try {
    // Terminate connections
    await pool.query(`
      SELECT pg_terminate_backend(pid)
      FROM pg_stat_activity
      WHERE datname = $1 AND pid <> pg_backend_pid()
    `, [dbName]);

    // Drop database
    await pool.query(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`);
  } finally {
    await pool.end();
  }
}

async function createDatabase(): Promise<void> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: getAdminUrl() });
  try {
    await pool.query(`CREATE DATABASE "${dbName}"`);
  } finally {
    await pool.end();
  }
}

function getAvailableApps(): string[] {
  if (!existsSync(APPS_DIR)) return [];
  return readdirSync(APPS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .filter((d) => existsSync(join(APPS_DIR, d.name, "package.json")))
    .map((d) => d.name);
}

function appHasDrizzle(appName: string): boolean {
  return existsSync(join(APPS_DIR, appName, "drizzle.config.ts"));
}

async function initSchemas() {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: DATABASE_URL });

  try {
    console.log("\n→ Initializing extensions and schemas...");

    await pool.query(`CREATE EXTENSION IF NOT EXISTS pgmq;`);
    console.log("  ✓ pgmq extension");

    await pool.query(`CREATE EXTENSION IF NOT EXISTS vector;`);
    console.log("  ✓ vector extension");

    await pool.query(`CREATE SCHEMA IF NOT EXISTS auth;`);
    console.log("  ✓ auth schema");

    await pool.query(`CREATE SCHEMA IF NOT EXISTS data;`);
    console.log("  ✓ data schema");

    await pool.query(`CREATE SCHEMA IF NOT EXISTS platform;`);
    console.log("  ✓ platform schema");

    await pool.query(`CREATE SCHEMA IF NOT EXISTS talent;`);
    console.log("  ✓ talent schema");

    await pool.query(`CREATE SCHEMA IF NOT EXISTS activity;`);
    console.log("  ✓ activity schema");

    await pool.query(`CREATE SCHEMA IF NOT EXISTS memory;`);
    console.log("  ✓ memory schema");

    await pool.query(`CREATE SCHEMA IF NOT EXISTS scheduling;`);
    console.log("  ✓ scheduling schema");

    await pool.query(`CREATE SCHEMA IF NOT EXISTS integrations;`);
    console.log("  ✓ integrations schema");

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
    console.log(`  ✓ pgmq queues (${queues.length})`);

    // Create pgmq.events table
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
    console.log("  ✓ pgmq.events table");

    // Create pgmq.emit() function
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
    console.log("  ✓ pgmq.emit() function");

    console.log("✓ Extensions and schemas initialized");
    await pool.end();
  } catch (error) {
    await pool.end();
    throw error;
  }
}

async function installEmbeddingSyncTriggers() {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: DATABASE_URL });

  try {
    // Trigger function that queues embedding updates
    await pool.query(`
      CREATE OR REPLACE FUNCTION data.queue_embedding_update()
      RETURNS TRIGGER AS $$
      DECLARE
        row_id TEXT;
        data_source_id UUID;
        org_id TEXT;
        full_table_name TEXT;
        id_column TEXT;
      BEGIN
        full_table_name := TG_TABLE_SCHEMA || '.' || TG_TABLE_NAME;

        SELECT id, organization_id, COALESCE(config->>'idColumn', 'id')
        INTO data_source_id, org_id, id_column
        FROM data.data_sources
        WHERE config->>'tableName' = full_table_name
          AND status = 'active'
        LIMIT 1;

        IF data_source_id IS NULL THEN
          IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
        END IF;

        IF TG_OP = 'DELETE' THEN
          EXECUTE format('SELECT ($1).%I::TEXT', id_column) INTO row_id USING OLD;
        ELSE
          EXECUTE format('SELECT ($1).%I::TEXT', id_column) INTO row_id USING NEW;
        END IF;

        PERFORM pgmq.send(
          'embedding_updates',
          jsonb_build_object(
            'dataSourceId', data_source_id,
            'organizationId', org_id,
            'tableName', full_table_name,
            'rowIds', jsonb_build_array(row_id),
            'operation', LOWER(TG_OP),
            'triggeredAt', NOW()
          )
        );

        IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
      END;
      $$ LANGUAGE plpgsql;
    `);
    console.log("  ✓ data.queue_embedding_update()");

    // Helper to enable embedding sync on a table
    await pool.query(`
      CREATE OR REPLACE FUNCTION data.enable_embedding_sync(schema_name TEXT, table_name TEXT)
      RETURNS VOID AS $$
      DECLARE
        trigger_name TEXT;
      BEGIN
        trigger_name := table_name || '_embedding_sync_trigger';
        EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I.%I', trigger_name, schema_name, table_name);
        EXECUTE format(
          'CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON %I.%I
           FOR EACH ROW EXECUTE FUNCTION data.queue_embedding_update()',
          trigger_name, schema_name, table_name
        );
      END;
      $$ LANGUAGE plpgsql;
    `);
    console.log("  ✓ data.enable_embedding_sync()");

    // Helper to disable embedding sync
    await pool.query(`
      CREATE OR REPLACE FUNCTION data.disable_embedding_sync(schema_name TEXT, table_name TEXT)
      RETURNS VOID AS $$
      DECLARE
        trigger_name TEXT;
      BEGIN
        trigger_name := table_name || '_embedding_sync_trigger';
        EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I.%I', trigger_name, schema_name, table_name);
      END;
      $$ LANGUAGE plpgsql;
    `);
    console.log("  ✓ data.disable_embedding_sync()");

    // Helper to list tables with embedding sync
    await pool.query(`
      CREATE OR REPLACE FUNCTION data.list_embedding_sync_tables()
      RETURNS TABLE(schema_name TEXT, table_name TEXT, trigger_name TEXT) AS $$
      BEGIN
        RETURN QUERY
        SELECT n.nspname::TEXT, c.relname::TEXT, t.tgname::TEXT
        FROM pg_trigger t
        JOIN pg_class c ON t.tgrelid = c.oid
        JOIN pg_namespace n ON c.relnamespace = n.oid
        WHERE t.tgname LIKE '%_embedding_sync_trigger' AND NOT t.tgisinternal
        ORDER BY n.nspname, c.relname;
      END;
      $$ LANGUAGE plpgsql;
    `);
    console.log("  ✓ data.list_embedding_sync_tables()");

  } finally {
    await pool.end();
  }
}

async function enableAuditTrackingForTalentTables(): Promise<void> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: DATABASE_URL });

  const talentTables = [
    "talent.people",
    "talent.candidates",
    "talent.job_requisitions",
    "talent.applications",
    "talent.interviews",
    "talent.evaluations",
    "talent.offers",
    "talent.background_checks",
    "talent.hris_onboarding",
    "talent.job_board_posts",
  ];

  try {
    for (const table of talentTables) {
      try {
        await pool.query(`SELECT audit.enable_tracking('${table}'::regclass)`);
        console.log(`  ✓ ${table}`);
      } catch (err: any) {
        // Table might not exist yet if schema hasn't been pushed
        if (err.code === "42P01") {
          console.log(`  - ${table} (table not found, skipping)`);
        } else {
          throw err;
        }
      }
    }
  } finally {
    await pool.end();
  }
}

async function installAuditInfrastructure(): Promise<void> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: DATABASE_URL });

  try {
    // Create audit schema
    await pool.query(`CREATE SCHEMA IF NOT EXISTS audit;`);
    console.log("  ✓ audit schema");

    // Enable UUID extension
    await pool.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp";`);

    // Create audit table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS audit.record_version (
        id              BIGSERIAL PRIMARY KEY,
        record_id       UUID,
        old_record_id   UUID,
        op              VARCHAR(8) NOT NULL,
        ts              TIMESTAMPTZ NOT NULL DEFAULT now(),
        table_oid       OID NOT NULL,
        table_schema    NAME NOT NULL,
        table_name      NAME NOT NULL,
        record          JSONB,
        old_record      JSONB,
        user_id         TEXT,
        user_name       TEXT,
        organization_id TEXT
      );
    `);
    console.log("  ✓ audit.record_version table");

    // Create indexes
    await pool.query(`
      CREATE INDEX IF NOT EXISTS record_version_ts_idx
        ON audit.record_version USING BRIN (ts);
      CREATE INDEX IF NOT EXISTS record_version_table_oid_idx
        ON audit.record_version USING BTREE (table_oid);
      CREATE INDEX IF NOT EXISTS record_version_record_id_idx
        ON audit.record_version USING BTREE (record_id)
        WHERE record_id IS NOT NULL;
      CREATE INDEX IF NOT EXISTS record_version_old_record_id_idx
        ON audit.record_version USING BTREE (old_record_id)
        WHERE old_record_id IS NOT NULL;
      CREATE INDEX IF NOT EXISTS record_version_user_id_idx
        ON audit.record_version USING BTREE (user_id)
        WHERE user_id IS NOT NULL;
      CREATE INDEX IF NOT EXISTS record_version_org_id_idx
        ON audit.record_version USING BTREE (organization_id)
        WHERE organization_id IS NOT NULL;
    `);
    console.log("  ✓ audit indexes");

    // Primary key columns helper
    await pool.query(`
      CREATE OR REPLACE FUNCTION audit.primary_key_columns(entity_oid OID)
      RETURNS TEXT[]
      STABLE SECURITY DEFINER LANGUAGE sql AS $$
        SELECT COALESCE(
          array_agg(pa.attname::text ORDER BY pa.attnum),
          ARRAY[]::TEXT[]
        )
        FROM pg_index pi
        JOIN pg_attribute pa ON pa.attrelid = pi.indrelid AND pa.attnum = ANY(pi.indkey)
        WHERE pi.indrelid = entity_oid AND pi.indisprimary
      $$;
    `);
    console.log("  ✓ audit.primary_key_columns()");

    // Record ID generator
    await pool.query(`
      CREATE OR REPLACE FUNCTION audit.to_record_id(entity_oid OID, pkey_cols TEXT[], rec JSONB)
      RETURNS UUID STABLE LANGUAGE sql AS $$
        SELECT CASE
          WHEN rec IS NULL THEN NULL
          WHEN pkey_cols = ARRAY[]::TEXT[] THEN uuid_generate_v4()
          ELSE uuid_generate_v5(
            'fd62bc3d-8d6e-43c2-919c-802ba3762271'::uuid,
            entity_oid::text || '/' || (
              SELECT string_agg(rec ->> col, '/' ORDER BY col) FROM unnest(pkey_cols) AS col
            )
          )
        END
      $$;
    `);
    console.log("  ✓ audit.to_record_id()");

    // Main audit trigger function
    await pool.query(`
      CREATE OR REPLACE FUNCTION audit.insert_update_delete_trigger()
      RETURNS TRIGGER SECURITY DEFINER LANGUAGE plpgsql AS $$
      DECLARE
        pkey_cols TEXT[] := audit.primary_key_columns(TG_RELID);
        record_jsonb JSONB := CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE to_jsonb(NEW) END;
        record_id UUID := audit.to_record_id(TG_RELID, pkey_cols, record_jsonb);
        old_record_jsonb JSONB := CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE to_jsonb(OLD) END;
        old_record_id UUID := audit.to_record_id(TG_RELID, pkey_cols, old_record_jsonb);
      BEGIN
        INSERT INTO audit.record_version (
          record_id, old_record_id, op, table_oid, table_schema, table_name,
          record, old_record, user_id, user_name, organization_id
        ) VALUES (
          record_id, old_record_id, TG_OP, TG_RELID, TG_TABLE_SCHEMA, TG_TABLE_NAME,
          record_jsonb, old_record_jsonb,
          current_setting('audit.user_id', true),
          current_setting('audit.user_name', true),
          current_setting('audit.organization_id', true)
        );
        RETURN COALESCE(NEW, OLD);
      END;
      $$;
    `);
    console.log("  ✓ audit.insert_update_delete_trigger()");

    // Enable tracking helper
    await pool.query(`
      CREATE OR REPLACE FUNCTION audit.enable_tracking(target_table REGCLASS)
      RETURNS VOID VOLATILE SECURITY DEFINER LANGUAGE plpgsql AS $$
      DECLARE
        trigger_name TEXT := 'audit_i_u_d';
        pkey_cols TEXT[] := audit.primary_key_columns(target_table::oid);
      BEGIN
        IF pkey_cols = ARRAY[]::TEXT[] THEN
          RAISE EXCEPTION 'Table % does not have a primary key', target_table;
        END IF;
        IF EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = target_table AND tgname = trigger_name) THEN
          RETURN;
        END IF;
        EXECUTE format(
          'CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON %s FOR EACH ROW EXECUTE FUNCTION audit.insert_update_delete_trigger()',
          trigger_name, target_table
        );
      END;
      $$;
    `);
    console.log("  ✓ audit.enable_tracking()");

    // Disable tracking helper
    await pool.query(`
      CREATE OR REPLACE FUNCTION audit.disable_tracking(target_table REGCLASS)
      RETURNS VOID VOLATILE SECURITY DEFINER LANGUAGE plpgsql AS $$
      BEGIN
        EXECUTE format('DROP TRIGGER IF EXISTS audit_i_u_d ON %s', target_table);
      END;
      $$;
    `);
    console.log("  ✓ audit.disable_tracking()");

    // Query helper: get record history
    await pool.query(`
      CREATE OR REPLACE FUNCTION audit.get_record_history(
        p_table_schema NAME, p_table_name NAME, p_record_id UUID, p_limit INT DEFAULT 100
      )
      RETURNS TABLE (
        id BIGINT, op VARCHAR(8), ts TIMESTAMPTZ, record JSONB, old_record JSONB, user_id TEXT, user_name TEXT
      ) LANGUAGE sql STABLE AS $$
        SELECT rv.id, rv.op, rv.ts, rv.record, rv.old_record, rv.user_id, rv.user_name
        FROM audit.record_version rv
        WHERE rv.table_schema = p_table_schema AND rv.table_name = p_table_name
          AND (rv.record_id = p_record_id OR rv.old_record_id = p_record_id)
        ORDER BY rv.ts DESC LIMIT p_limit;
      $$;
    `);
    console.log("  ✓ audit.get_record_history()");

    // Query helper: get org activity
    await pool.query(`
      CREATE OR REPLACE FUNCTION audit.get_org_activity(
        p_organization_id TEXT, p_limit INT DEFAULT 100, p_table_schema NAME DEFAULT NULL, p_table_name NAME DEFAULT NULL
      )
      RETURNS TABLE (
        id BIGINT, op VARCHAR(8), ts TIMESTAMPTZ, table_schema NAME, table_name NAME,
        record JSONB, old_record JSONB, user_id TEXT, user_name TEXT
      ) LANGUAGE sql STABLE AS $$
        SELECT rv.id, rv.op, rv.ts, rv.table_schema, rv.table_name, rv.record, rv.old_record, rv.user_id, rv.user_name
        FROM audit.record_version rv
        WHERE rv.organization_id = p_organization_id
          AND (p_table_schema IS NULL OR rv.table_schema = p_table_schema)
          AND (p_table_name IS NULL OR rv.table_name = p_table_name)
        ORDER BY rv.ts DESC LIMIT p_limit;
      $$;
    `);
    console.log("  ✓ audit.get_org_activity()");

    console.log("✓ Audit infrastructure installed");

  } finally {
    await pool.end();
  }
}

async function installMemoryExtractionTriggers(): Promise<void> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: DATABASE_URL });

  try {
    // Main trigger function that queues memory extraction jobs
    await pool.query(`
      CREATE OR REPLACE FUNCTION memory.queue_extraction()
      RETURNS TRIGGER AS $$
      DECLARE
        config RECORD;
        content_text TEXT;
        col_name TEXT;
        col_value TEXT;
        row_id TEXT;
        content_length INT;
      BEGIN
        -- Only process INSERT and UPDATE
        IF TG_OP = 'DELETE' THEN
          RETURN OLD;
        END IF;

        -- Check if memory extraction is enabled for this table
        SELECT *
        INTO config
        FROM memory.extraction_config
        WHERE table_schema = TG_TABLE_SCHEMA
          AND table_name = TG_TABLE_NAME
          AND enabled = true
        LIMIT 1;

        IF config IS NULL THEN
          RETURN NEW;
        END IF;

        -- Get the row ID
        EXECUTE format('SELECT ($1).%I::TEXT', config.id_column) INTO row_id USING NEW;

        -- Build content from configured columns
        content_text := '';
        FOR col_name IN SELECT jsonb_array_elements_text(config.content_columns::jsonb)
        LOOP
          EXECUTE format('SELECT ($1).%I::TEXT', col_name) INTO col_value USING NEW;
          IF col_value IS NOT NULL THEN
            content_text := content_text || col_value || ' ';
          END IF;
        END LOOP;

        -- Check minimum content length
        content_length := length(trim(content_text));
        IF content_length < COALESCE(config.min_content_length, 50) THEN
          RETURN NEW;
        END IF;

        -- Queue memory extraction job
        PERFORM pgmq.send(
          'memory_extraction',
          jsonb_build_object(
            'source', jsonb_build_object(
              'type', 'audit',
              'tableSchema', TG_TABLE_SCHEMA,
              'tableName', TG_TABLE_NAME,
              'rowId', row_id,
              'operation', TG_OP
            ),
            'appId', config.app_id,
            'organizationId', COALESCE(
              config.organization_id,
              current_setting('audit.organization_id', true)
            ),
            'entityType', config.entity_type,
            'entityId', row_id,
            'content', content_text,
            'triggeredAt', NOW()
          )
        );

        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);
    console.log("  ✓ memory.queue_extraction()");

    // Helper to enable memory extraction on a table
    await pool.query(`
      CREATE OR REPLACE FUNCTION memory.enable_extraction(
        schema_name TEXT,
        table_name TEXT
      )
      RETURNS VOID AS $$
      DECLARE
        trigger_name TEXT;
      BEGIN
        trigger_name := table_name || '_memory_extraction_trigger';
        EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I.%I', trigger_name, schema_name, table_name);
        EXECUTE format(
          'CREATE TRIGGER %I AFTER INSERT OR UPDATE ON %I.%I
           FOR EACH ROW EXECUTE FUNCTION memory.queue_extraction()',
          trigger_name, schema_name, table_name
        );
      END;
      $$ LANGUAGE plpgsql;
    `);
    console.log("  ✓ memory.enable_extraction()");

    // Helper to disable memory extraction on a table
    await pool.query(`
      CREATE OR REPLACE FUNCTION memory.disable_extraction(
        schema_name TEXT,
        table_name TEXT
      )
      RETURNS VOID AS $$
      DECLARE
        trigger_name TEXT;
      BEGIN
        trigger_name := table_name || '_memory_extraction_trigger';
        EXECUTE format('DROP TRIGGER IF EXISTS %I ON %I.%I', trigger_name, schema_name, table_name);
      END;
      $$ LANGUAGE plpgsql;
    `);
    console.log("  ✓ memory.disable_extraction()");

    // Helper to list tables with memory extraction enabled
    await pool.query(`
      CREATE OR REPLACE FUNCTION memory.list_extraction_tables()
      RETURNS TABLE(schema_name TEXT, table_name TEXT, trigger_name TEXT) AS $$
      BEGIN
        RETURN QUERY
        SELECT n.nspname::TEXT, c.relname::TEXT, t.tgname::TEXT
        FROM pg_trigger t
        JOIN pg_class c ON t.tgrelid = c.oid
        JOIN pg_namespace n ON c.relnamespace = n.oid
        WHERE t.tgname LIKE '%_memory_extraction_trigger' AND NOT t.tgisinternal
        ORDER BY n.nspname, c.relname;
      END;
      $$ LANGUAGE plpgsql;
    `);
    console.log("  ✓ memory.list_extraction_tables()");

    // Trigger for activity.notes to extract memories from notes
    await pool.query(`
      CREATE OR REPLACE FUNCTION memory.queue_note_extraction()
      RETURNS TRIGGER AS $$
      DECLARE
        config RECORD;
        v_app_id TEXT;
      BEGIN
        IF TG_OP = 'DELETE' THEN
          RETURN OLD;
        END IF;

        -- Prefer the app_id from the note itself
        v_app_id := NEW.app_id;

        -- Fallback to looking it up from extraction_config if not present (backward compatibility)
        IF v_app_id IS NULL THEN
          SELECT config.app_id
          INTO v_app_id
          FROM memory.extraction_config config
          WHERE config.table_schema = NEW.entity_schema
            AND config.table_name = NEW.entity_table
            AND config.enabled = true
          LIMIT 1;
        END IF;

        IF v_app_id IS NULL THEN
          RETURN NEW;
        END IF;

        -- Skip if content is too short
        IF length(trim(NEW.content)) < 50 THEN
          RETURN NEW;
        END IF;

        -- Queue memory extraction
        PERFORM pgmq.send(
          'memory_extraction',
          jsonb_build_object(
            'source', jsonb_build_object(
              'type', 'note',
              'noteId', NEW.id,
              'entitySchema', NEW.entity_schema,
              'entityTable', NEW.entity_table,
              'entityId', NEW.entity_id
            ),
            'appId', v_app_id,
            'organizationId', NEW.organization_id,
            'entityType', NEW.entity_table,
            'entityId', NEW.entity_id,
            'content', NEW.content,
            'triggeredAt', NOW()
          )
        );

        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);
    console.log("  ✓ memory.queue_note_extraction()");

    console.log("✓ Memory extraction triggers installed");

  } finally {
    await pool.end();
  }
}

async function enableMemoryExtractionTriggers(): Promise<void> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: DATABASE_URL });

  try {
    // Enable trigger on activity.notes
    try {
      await pool.query(`
        DROP TRIGGER IF EXISTS notes_memory_extraction_trigger ON activity.notes;
        CREATE TRIGGER notes_memory_extraction_trigger
          AFTER INSERT OR UPDATE ON activity.notes
          FOR EACH ROW EXECUTE FUNCTION memory.queue_note_extraction();
      `);
      console.log("  ✓ activity.notes");
    } catch (err: any) {
      if (err.code === "42P01") {
        console.log("  - activity.notes (table not found, skipping)");
      } else {
        throw err;
      }
    }

  } finally {
    await pool.end();
  }
}

async function seedApps(): Promise<void> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: DATABASE_URL });

  const APP_DEFINITIONS = [
    { id: "wellness", name: "Intelligent Wellness Platform", description: "AI-powered wellness platform combining physical fitness, mental health, and voice-based assistance" },
    { id: "learning", name: "Cognitive AI Learning System", description: "AI tutor with personalized learning plans and adaptive intelligence" },
    { id: "roommates", name: "Vibe-Based Roommate Matching", description: "AI-driven roommate matching using behavioral data and situational reasoning" },
    { id: "storyboard", name: "AI Comic Generator", description: "AI system that converts scripts into comic-style visual panels" },
    { id: "talent", name: "Talent Acquisition", description: "AI-powered recruiting and talent management platform" },
    { id: "crm", name: "CRM & Support Management", description: "AI-driven customer relationship and support management system" },
    { id: "vpms", name: "Veterinary Clinical Assistant", description: "AI veterinary clinical documentation assistant" },
  ];

  try {
    for (const app of APP_DEFINITIONS) {
      const existing = await pool.query(
        `SELECT id FROM platform.apps WHERE id = $1`,
        [app.id]
      );

      if (existing.rows.length > 0) {
        console.log(`  ✓ App "${app.id}" exists`);
      } else {
        await pool.query(
          `INSERT INTO platform.apps (id, name, description, is_active, created_at, updated_at)
           VALUES ($1, $2, $3, true, NOW(), NOW())`,
          [app.id, app.name, app.description]
        );
        console.log(`  ✓ Created app "${app.id}"`);
      }
    }
  } finally {
    await pool.end();
  }
}

async function seedPlatformAdmin(): Promise<void> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: DATABASE_URL });

  try {
    // Check if admin already exists
    const existing = await pool.query(
      `SELECT id FROM auth."user" WHERE email = $1`,
      [ADMIN_CONFIG.email]
    );

    if (existing.rows.length > 0) {
      console.log(`  ✓ Platform admin exists`);
      console.log(`    Email:    ${ADMIN_CONFIG.email}`);
      console.log(`    Password: ${ADMIN_CONFIG.password}`);
      return;
    }

    const userId = `admin_${randomBytes(8).toString("hex")}`;
    const accountId = `acc_${randomBytes(8).toString("hex")}`;
    const hashedPassword = await hashPassword(ADMIN_CONFIG.password);

    // Create user
    await pool.query(`
      INSERT INTO auth."user" (id, name, email, "emailVerified", role, "createdAt", "updatedAt")
      VALUES ($1, $2, $3, true, 'admin', NOW(), NOW())
    `, [userId, ADMIN_CONFIG.name, ADMIN_CONFIG.email]);

    // Create account with password
    await pool.query(`
      INSERT INTO auth.account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
      VALUES ($1, $2, 'credential', $3, $4, NOW(), NOW())
    `, [accountId, userId, userId, hashedPassword]);

    console.log(`  ✓ Platform admin created`);
    console.log(`    Email:    ${ADMIN_CONFIG.email}`);
    console.log(`    Password: ${ADMIN_CONFIG.password}`);
    console.log(`    Role:     admin`);

  } finally {
    await pool.end();
  }
}

async function seedExcelligentOrganization(): Promise<void> {
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: DATABASE_URL });

  try {
    // Check if organization already exists
    const existingOrg = await pool.query(
      `SELECT id FROM auth.organization WHERE slug = $1`,
      [EXCELLIGENT_CONFIG.org.slug]
    );

    if (existingOrg.rows.length > 0) {
      console.log(`  ✓ Excelligent organization exists`);
      console.log(`    Owner: ${EXCELLIGENT_CONFIG.owner.email}`);
      console.log(`    Password: ${EXCELLIGENT_CONFIG.owner.password}`);
      return;
    }

    const orgId = `org_${randomBytes(8).toString("hex")}`;
    const userId = `user_${randomBytes(8).toString("hex")}`;
    const accountId = `acc_${randomBytes(8).toString("hex")}`;
    const memberId = `mem_${randomBytes(8).toString("hex")}`;
    const subscriptionId = `sub_${randomBytes(8).toString("hex")}`;
    const hashedPassword = await hashPassword(EXCELLIGENT_CONFIG.owner.password);

    // Create organization
    await pool.query(`
      INSERT INTO auth.organization (id, name, slug, created_at, updated_at)
      VALUES ($1, $2, $3, NOW(), NOW())
    `, [orgId, EXCELLIGENT_CONFIG.org.name, EXCELLIGENT_CONFIG.org.slug]);

    // Create owner user
    await pool.query(`
      INSERT INTO auth."user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
      VALUES ($1, $2, $3, true, NOW(), NOW())
    `, [userId, EXCELLIGENT_CONFIG.owner.name, EXCELLIGENT_CONFIG.owner.email]);

    // Create account with password
    await pool.query(`
      INSERT INTO auth.account (id, "accountId", "providerId", "userId", password, "createdAt", "updatedAt")
      VALUES ($1, $2, 'credential', $3, $4, NOW(), NOW())
    `, [accountId, userId, userId, hashedPassword]);

    // Create organization membership as OWNER
    await pool.query(`
      INSERT INTO auth.member (id, organization_id, user_id, role, created_at)
      VALUES ($1, $2, $3, 'OWNER', NOW())
    `, [memberId, orgId, userId]);

    // Grant Talent app access
    await pool.query(`
      INSERT INTO platform.subscriptions (id, organization_id, app_id, status, created_at, updated_at)
      VALUES ($1, $2, 'talent', 'active', NOW(), NOW())
    `, [subscriptionId, orgId]);

    console.log(`  ✓ Excelligent organization created`);
    console.log(`    Owner: ${EXCELLIGENT_CONFIG.owner.email}`);
    console.log(`    Password: ${EXCELLIGENT_CONFIG.owner.password}`);

  } finally {
    await pool.end();
  }
}

async function main() {
  const args = process.argv.slice(2);
  const reset = args.includes("--reset");
  const appArgs = args.filter((a) => !a.startsWith("--"));

  const availableApps = getAvailableApps();
  const targetApps = appArgs.length > 0 ? appArgs : availableApps;

  // Validate app names
  for (const app of targetApps) {
    if (!availableApps.includes(app)) {
      console.error(`Error: Unknown app "${app}". Available: ${availableApps.join(", ")}`);
      process.exit(1);
    }
  }

  const appsWithDrizzle = targetApps.filter(appHasDrizzle);

  console.log("═══════════════════════════════════════════");
  console.log("           DATABASE SETUP");
  if (reset) console.log("           ⚠ RESET MODE ⚠");
  console.log("═══════════════════════════════════════════");
  console.log(`Database: ${dbName}`);
  console.log(`Host: ${url.host}`);
  console.log(`Apps: ${targetApps.join(", ") || "(none)"}`);

  // Step 1: Create/reset database
  console.log("\n[1/13] Database...");
  const exists = await checkDatabaseExists();
  if (exists) {
    if (reset) {
      console.log(`→ Dropping database ${dbName}...`);
      await dropDatabase();
      console.log(`→ Creating database ${dbName}...`);
      await createDatabase();
      console.log(`✓ Database recreated`);
    } else {
      console.log(`✓ Database exists`);
    }
  } else {
    console.log(`→ Creating database ${dbName}...`);
    await createDatabase();
    console.log(`✓ Database created`);
  }

  // Step 2: Initialize extensions and schemas
  console.log("\n[2/13] Extensions & schemas...");
  await initSchemas();

  // Step 3: Push core schema
  console.log("\n[3/13] Core schema...");
  run("pnpm --filter @repo/core db:push", "Push @repo/core");

  // Step 4: Seed apps
  console.log("\n[4/13] Apps...");
  await seedApps();

  // Step 5: Seed platform admin
  console.log("\n[5/13] Platform admin...");
  await seedPlatformAdmin();

  // Step 6: Seed Excelligent organization
  console.log("\n[6/13] Excelligent organization...");
  await seedExcelligentOrganization();

  // Step 7: Install embedding sync triggers
  console.log("\n[7/13] Embedding sync triggers...");
  await installEmbeddingSyncTriggers();

  // Step 8: Install audit infrastructure
  console.log("\n[8/13] Audit infrastructure...");
  await installAuditInfrastructure();

  // Step 9: Install memory extraction triggers
  console.log("\n[9/13] Memory extraction triggers...");
  await installMemoryExtractionTriggers();

  // Step 10: Push app schemas
  console.log("\n[10/13] App schemas...");
  if (appsWithDrizzle.length === 0) {
    console.log("  (no apps with drizzle config)");
  } else {
    for (const app of appsWithDrizzle) {
      run(`pnpm --filter @repo/${app} db:push`, `Push @repo/${app}`);
    }
  }

  // Step 11: Enable audit tracking on Talent tables
  if (targetApps.includes("talent")) {
    console.log("\n[11/13] Enable audit tracking on Talent tables...");
    await enableAuditTrackingForTalentTables();
    console.log("✓ Audit tracking enabled");
  } else {
    console.log("\n[11/13] Audit tracking (skipped - talent not in target apps)");
  }

  // Step 12: Enable memory extraction triggers
  if (targetApps.includes("talent")) {
    console.log("\n[12/13] Enable memory extraction triggers...");
    await enableMemoryExtractionTriggers();
    console.log("✓ Memory extraction triggers enabled");
  } else {
    console.log("\n[12/13] Memory extraction triggers (skipped - talent not in target apps)");
  }

  // Step 13: Seed agents
  if (targetApps.includes("talent")) {
    console.log("\n[13/13] Seed agents...");
    run("pnpm --filter @repo/talent db:seed-agents", "Seed Talent agents");
  } else {
    console.log("\n[13/13] Seed agents (skipped - talent not in target apps)");
  }

  console.log("\n═══════════════════════════════════════════");
  console.log("           SETUP COMPLETE");
  console.log("═══════════════════════════════════════════");
  console.log("\nPlatform Admin:");
  console.log(`  Email:    ${ADMIN_CONFIG.email}`);
  console.log(`  Password: ${ADMIN_CONFIG.password}`);
  console.log("\nExcelligent Organization:");
  console.log(`  Owner:    ${EXCELLIGENT_CONFIG.owner.email}`);
  console.log(`  Password: ${EXCELLIGENT_CONFIG.owner.password}`);
  console.log("\nNext steps:");
  if (appsWithDrizzle.includes("talent")) {
    console.log("  pnpm --filter @repo/talent db:seed  # Seed demo data (optional)");
  }
  console.log("  pnpm dev                        # Start apps\n");
}

main().catch((error) => {
  console.error("\nSetup failed:", error.message);
  process.exit(1);
});
