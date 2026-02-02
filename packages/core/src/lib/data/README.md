# Data Module Documentation

This directory contains the Data system for handling unified queries across semantic (vector/KB) and structured (SQL) data sources using a SQL-Unified approach.

## Architecture Overview

The system uses **SQL as the universal query language**. The LLM generates PostgreSQL with a special `SEMANTIC_MATCH()` function for semantic search:

```
User Question → LLM → SQL with SEMANTIC_MATCH → Compiler → KB + SQL Execution → Results
```

### SEMANTIC_MATCH Syntax

```sql
SEMANTIC_MATCH(column, 'concept', threshold)
```

- `column`: Table-qualified column reference (e.g., `c.resume_text`)
- `concept`: Semantic concept to match (string literal)
- `threshold`: Similarity threshold 0.0-1.0 (optional, default 0.4)

### Example Queries

```sql
-- Find candidates with ML experience
SELECT c.* FROM candidates c
WHERE SEMANTIC_MATCH(c.resume_text, 'machine learning', 0.4)
LIMIT 100

-- Find employees in security roles
SELECT e.*, jr.title
FROM employees e
JOIN job_roles jr ON e.role_id = jr.id
WHERE SEMANTIC_MATCH(jr.title, 'security', 0.4)
LIMIT 100

-- Pure SQL (no semantic search)
SELECT * FROM invoices WHERE amount > 1000 LIMIT 100
```

## Directory Structure

```
src/lib/data/
├── core/                    # Core infrastructure
│   ├── types.ts            # Type definitions (KbCondition, UnifiedQueryResult, etc.)
│   ├── adapter.ts          # Metadata adapter for KB filtering
│   ├── sql-parser.ts       # SQL parsing and AST validation
│   ├── operator-mapper.ts  # Operator utilities for filtering
│   ├── errors.ts           # Error hierarchy
│   ├── constants.ts        # Configuration constants
│   └── rerank.ts           # Result reranking utilities
│
├── query/                   # Query execution layer
│   ├── semantic-compiler.ts # Detects SEMANTIC_MATCH, extracts predicates
│   ├── executor.ts         # Main executor (SQL + KB integration)
│   ├── sql-executor.ts     # Pure SQL execution
│   ├── kb.ts               # KB (vector) query execution
│   ├── kb-algebra.ts       # Condition normalization (normalizeNot, flattenBlocks)
│   ├── planner.ts          # SQL-Unified prompt and schema
│   └── tool.ts             # Natural language query interface
│
├── connectors/              # Connector manifest (source of truth)
│   ├── manifest.ts         # Connector definitions, auth, capabilities
│   ├── validation.ts       # Manifest-driven validation
│   └── index.ts            # Exports
│
├── sync/                    # Scheduled batch reconciliation
│   ├── handler.ts          # processSyncJob() - full/incremental sync
│   ├── worker.ts           # pgmq job consumer
│   └── embedding-update.ts # Embedding generation
│
├── cdc/                     # Event-driven changes (real-time)
│   ├── types.ts            # CdcEvent, CdcHandler, WebhookTransformer
│   ├── handler.ts          # DefaultCdcHandler, processCdcEvent()
│   ├── webhook.ts          # Webhook receivers + transformers
│   └── index.ts            # Exports
│
├── ingestion/               # Data ingestion utilities
│   ├── connectors/         # Data source connector implementations
│   │   ├── base.ts         # Abstract base connector
│   │   ├── postgres.ts     # PostgreSQL connector
│   │   ├── files.ts        # Local file upload connector
│   │   ├── google-drive.ts # Google Drive connector
│   │   ├── s3.ts           # S3/R2 connector
│   │   └── rest-api.ts     # REST API connector
│   ├── sync-config.ts      # Sync configuration
│   ├── file-ingestion.ts   # File parsing (PDF, DOCX, Excel)
│   └── auto-config.ts      # Auto-configuration from schema
│
├── context.ts              # Execution context factories
├── environment.ts          # Public API (ReadEnvironment)
├── snapshot.ts             # KB index configuration
└── index.ts                # Module exports
```

## Core Concepts

### Execution Flow

1. **Natural Language Query** arrives via `executeNaturalLanguageQuery()`
2. **LLM Planning** generates SQL with optional `SEMANTIC_MATCH()` predicates
3. **Semantic Compiler** parses SQL, extracts semantic predicates, replaces with markers
4. **KB Execution** runs vector search for each semantic predicate
5. **Marker Replacement** substitutes markers with `column = ANY(ARRAY[...])` predicates
6. **SQL Execution** runs final SQL against structured data
7. **Results** returned as `UnifiedQueryResult`

### KB Index Configuration

Semantic search requires KB indexes configured in `snapshot.ts`:

```typescript
interface KbIndexConfig {
  tableName: string;           // SQL table name
  contentFields: string[];     // Columns indexed for semantic search
  idField: string;             // Primary key field
  semantics: "row_filter" | "value_set";  // How KB results are used
  valueColumn?: string;        // For value_set mode
  joinKey: { sqlField: string; kbMetadataKey: string; } | null;
  metadataFields: string[];    // Additional metadata fields
}
```

**Semantics modes:**
- `row_filter`: KB returns entity IDs → filter rows by ID
- `value_set`: KB returns column values → filter by discovered values

## Quick Start

### Executing a Natural Language Query

```typescript
import { executeNaturalLanguageQuery } from "@/lib/data";

const result = await executeNaturalLanguageQuery(
  {
    question: "Find candidates with machine learning experience",
    applicationId: "app_123",
    dataSourceId: "ds_456",  // optional
  },
  env,   // ReadEnvironment
  model  // AI model
);

console.log(result.rows);      // StructuredResult[]
console.log(result.sql);       // Generated SQL
console.log(result.rationale); // Query explanation
```

### Direct SQL Execution

```typescript
import { executeSemanticSQL } from "@/lib/data/query/executor";

const result = await executeSemanticSQL(ctx, `
  SELECT c.* FROM candidates c
  WHERE SEMANTIC_MATCH(c.resume_text, 'distributed systems', 0.5)
    AND c.status = 'active'
  LIMIT 50
`);
```

### Pure SQL (No Semantic Search)

```typescript
import { executeSQLQuery } from "@/lib/data/query/sql-executor";

const rows = await executeSQLQuery(ctx, `
  SELECT * FROM invoices
  WHERE amount > 1000
  ORDER BY created_at DESC
  LIMIT 100
`);
```

## Key Components

### Semantic Compiler (`query/semantic-compiler.ts`)

Parses SQL to detect `SEMANTIC_MATCH()` calls and extracts them as predicates:

```typescript
const compiled = compileSemanticSQL(sql, kbIndexes);
// compiled.markersSql = "SELECT * FROM candidates WHERE __SEMANTIC_1__"
// compiled.semanticPredicates[0] = { concept: "machine learning", threshold: 0.4, ... }
// compiled.strategy = "semantic" | "sql_only"
```

### Executor (`query/executor.ts`)

Orchestrates KB queries and SQL execution:

```typescript
const result = await executeSemanticSQL(ctx, sql);
// 1. Compile SQL → extract semantic predicates
// 2. Execute KB queries for each predicate
// 3. Replace markers with actual predicates
// 4. Execute final SQL
```

### KB Algebra (`query/kb-algebra.ts`)

Normalizes KB conditions using De Morgan's laws:

```typescript
import { normalizeNot, flattenBlocks } from "@/lib/data/query/kb-algebra";

const normalized = flattenBlocks(normalizeNot(condition));
// NOT(A AND B) → NOT(A) OR NOT(B)
// AND(AND(a, b), c) → AND(a, b, c)
```

### Planner (`query/planner.ts`)

SQL-Unified prompt template for LLM query generation:

```typescript
import { SQL_UNIFIED_PLANNER_PROMPT, sqlUnifiedPlanSchema } from "@/lib/data/query/planner";

// Use with AI SDK structured output
const plan = await generateObject({
  model,
  schema: sqlUnifiedPlanSchema,
  prompt: SQL_UNIFIED_PLANNER_PROMPT.replace("{schema}", schema)...
});
```

## Configuration

### PostgreSQL Data Source

```typescript
const config: DataSourceConfig = {
  type: "postgres",
  name: "remote-db",
  connection: {
    host: "db.example.com",
    port: 5432,
    database: "app_db",
    user: "readonly",
    password: process.env.DB_PASSWORD
  }
};
```

### Adding Semantic Indexes

```typescript
const kbIndexes: KbIndexConfig[] = [
  {
    tableName: "candidates",
    contentFields: ["resume_text", "cover_letter"],
    idField: "id",
    semantics: "row_filter",
    joinKey: { sqlField: "id", kbMetadataKey: "recordId" },
    metadataFields: ["status", "location"]
  },
  {
    tableName: "job_roles",
    contentFields: ["title", "description"],
    idField: "id",
    semantics: "value_set",
    valueColumn: "title",
    joinKey: null,
    metadataFields: []
  }
];
```

## Error Handling

All operations throw `KnowledgeError` subclasses:

- **ValidationError**: Invalid SQL, missing columns, security violations
- **QueryExecutionError**: SQL execution failures, timeouts
- **ConnectorConnectionError**: Connection failures
- **DataSourceConfigError**: Configuration issues

```typescript
try {
  await executeSemanticSQL(ctx, sql);
} catch (error) {
  if (error instanceof ValidationError) {
    console.error("Invalid query:", error.message, error.context);
  }
}
```

## Performance Tips

1. **Threshold Tuning**: Higher thresholds (0.5-0.7) reduce KB result counts
2. **LIMIT Clauses**: Always include LIMIT to cap result sets
3. **Indexed Columns Only**: SEMANTIC_MATCH only works on configured contentFields
4. **Connection Pooling**: Connectors maintain persistent connections
5. **KB Result Cap**: Max 500 KB results per predicate (configurable)

## Testing

Key areas to test:
1. Semantic compiler parsing and marker replacement
2. KB query execution with various conditions
3. SQL execution with external connectors
4. Natural language query end-to-end flow
5. Error handling for invalid queries
6. Threshold sensitivity for semantic matches
