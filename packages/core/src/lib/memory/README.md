# Memory System

A knowledge extraction and recall system that learns from documents and conversations.

## Overview

The memory system extracts facts and relationships from two sources:
1. **Documents** - synced from external data sources
2. **Conversations** - user interactions with the AI

These memories are then recalled at runtime to provide personalized, contextual responses.

```
┌─────────────────────────────────────────────────────────────────┐
│                         EXTRACTION                               │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│   data_sources ──► sync worker ──► data_documents               │
│                         │                                        │
│                         └──► enqueue ──┐                        │
│                                        ▼                        │
│                              ┌──────────────────┐               │
│                              │ memory_extraction │               │
│                              │      worker       │               │
│                              └────────┬─────────┘               │
│                                       │                          │
│   chat_conversations ──► orchestrator ──► enqueue                │
│   chat_messages                       │                          │
│                                       ▼                          │
│                                   memories                       │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                           RECALL                                 │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│   User Message ──► recallMemories() ──► System Prompt           │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

## Architecture

### Memories vs Documents

| | data_documents | memories |
|--|----------------|----------|
| **Contains** | Raw synced content | Extracted facts |
| **Source** | External systems | Documents + Conversations |
| **Purpose** | RAG - find relevant records | Personalization - what we know |
| **Access** | Reactive (via tool calls) | Proactive (injected into prompt) |
| **Example** | Full CRM record for John | "John prefers email over calls" |

**They are complementary, not redundant.**

- **data_documents** = "what exists in the external data"
- **memories** = "what we've learned and understood"

### Two-Layer Context Model

```
┌─────────────────────────────────────────────────────────────────┐
│                      ORCHESTRATOR                                │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  LAYER 1: PROACTIVE CONTEXT (memories)                          │
│  ──────────────────────────────────────                         │
│  Before LLM runs:                                                │
│  → recallMemories(userMessage, { applicationId })               │
│  → Inject into system prompt                                     │
│                                                                  │
│  Examples:                                                       │
│  - "John prefers email over phone"                              │
│  - "User wants approval before sending emails"                  │
│  - "Reports should include executive summary"                   │
│                                                                  │
│  This is BACKGROUND KNOWLEDGE the LLM always has.               │
│                                                                  │
│  ──────────────────────────────────────                         │
│                                                                  │
│  LAYER 2: REACTIVE DATA (data_documents via tools)              │
│  ──────────────────────────────────────                         │
│  During LLM execution:                                           │
│  → LLM decides to call tool_contact_query("John")               │
│  → Tool searches data_documents                                  │
│  → Returns: { email: "john@acme.com", phone: "..." }            │
│                                                                  │
│  This is EXPLICIT DATA the LLM requests when needed.            │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### When to Read From Where

| Question | Source | Why |
|----------|--------|-----|
| "How should I write this email?" | memories | Learned preferences/style |
| "What's John's email address?" | data_documents | Factual record lookup |
| "What does John prefer?" | memories | Extracted knowledge |
| "Show me John's full record" | data_documents | Raw data retrieval |

**Key insight**: The LLM doesn't decide whether to use memories - they're always provided as context. The LLM decides when to query documents through tool calls.

### Memories vs Conversation History

**Memories do NOT replace conversation history.** They serve different purposes:

| | Conversation History | Memories |
|--|---------------------|----------|
| **Scope** | Current session only | All time (persists across sessions) |
| **Content** | Verbatim messages | Distilled facts |
| **Purpose** | Multi-turn coherence | Long-term personalization |
| **Contains** | Tool calls, results, attachments | Extracted knowledge |
| **Answers** | "What did we just discuss?" | "What have we learned over time?" |

**Why you need both:**

```
User: "Send the same report to John"
         │
         ├── Conversation history tells you:
         │   └── "The report we built 3 messages ago with Q4 financials"
         │
         └── Memories tell you:
             └── "John prefers PDF format" (learned 2 weeks ago)
```

- Without conversation history → LLM doesn't know what "the same report" refers to
- Without memories → LLM doesn't know John's preferences from past sessions

**Context management strategy:**

```
Short conversations (< 20 messages):
  → Full history verbatim
  → + Relevant memories

Long conversations (> 20 messages):
  → Summary of older messages (use conversation_summaries)
  → + Recent N messages verbatim
  → + Relevant memories

New session (no history):
  → Memories carry forward from previous sessions
  → Provides continuity across conversations
```

The `conversation_summaries` table and `summarizeConversation()` function enable compressing long conversations while preserving context.

## Data Model

### memories table

```typescript
{
  id: uuid,
  applicationId: string,

  // What entity is this about?
  entityType: string,        // "user", "contact", "company", "process"
  entityId: string,          // Reference to the entity

  // The learned fact
  fact: string,              // "Prefers communication via email"
  embedding: vector(1536),   // For semantic recall

  // Optional structured relationship
  triple: {
    subject: { type, id?, name },
    predicate: string,       // "works_at", "prefers", "manages"
    object: { type, id?, name }
  },

  // Provenance
  sourceType: string,        // "document" | "conversation"
  documentId?: uuid,         // If learned from document sync
  conversationId?: string,   // If learned from conversation

  confidence: float,
  createdAt: timestamp,
  updatedAt: timestamp,
}
```

### conversation_summaries table

```typescript
{
  id: uuid,
  conversationId: string,
  applicationId: string,
  summary: string,
  messageRange: {
    fromMessageId: string,
    toMessageId: string,
    messageCount: number,
  },
  createdAt: timestamp,
}
```

## Features

### 1. Memory Extraction

Extracts three types of knowledge:

**Entity Facts**
- Facts about people, companies, projects
- Structured as semantic triples when relationships are clear
- Examples: "John works at Acme Corp", "User prefers dark mode"

**Process Memory**
- Workflows, procedures, business rules
- Steps and triggers
- Examples: "Approval workflow requires manager sign-off", "Reports go to finance first"

**Conversation Summaries**
- Compressed summaries of long conversations
- Key points and open items
- Used for context window management

### 2. Deduplication

Before storing new memories:
- Generate embedding for the fact
- Check similarity against existing memories for same entity
- Skip if similarity > 0.92 (configurable threshold)
- Prevents duplicate facts from accumulating

### 3. Semantic Recall

Query memories by semantic similarity:
```typescript
const memories = await recallMemories("email to John about project", {
  applicationId,
  entityTypes: ["contact", "user", "process"],
  limit: 10,
  minScore: 0.5,
});
```

Returns memories ranked by relevance to the query.

## File Structure

```
src/lib/memory/
├── README.md         # This document
├── index.ts          # Public exports
├── queue.ts          # pgmq queue operations
├── extractor.ts      # LLM extraction + summarization
├── handler.ts        # Process jobs with deduplication
├── worker.ts         # Background polling worker
└── recall.ts         # Semantic search for memories

src/db/schema/
└── memory.ts         # Database schema
```

## API Reference

### Recall (Reading Memories)

```typescript
import {
  recallMemories,
  recallEntityMemories,
  formatMemoriesForPrompt
} from "@/lib/memory";

// Semantic search across all memories
const memories = await recallMemories(query, {
  applicationId: string,
  entityTypes?: string[],    // Filter by entity type
  entityIds?: string[],      // Filter by specific entities
  limit?: number,            // Default: 10
  minScore?: number,         // Default: 0.5
});

// Get memories for a specific entity
const entityMemories = await recallEntityMemories(
  "contact",                 // entityType
  "john-123",               // entityId
  { applicationId, query?, limit? }
);

// Format for system prompt injection
const promptSection = formatMemoriesForPrompt(memories);
```

### Extraction (Writing Memories)

```typescript
import {
  enqueueDocumentMemory,
  enqueueConversationMemory
} from "@/lib/memory";

// Trigger extraction from a synced document
await enqueueDocumentMemory(
  documentId,
  applicationId,
  organizationId
);

// Trigger extraction from conversation messages
await enqueueConversationMemory(
  conversationId,
  messageIds,          // Array of message IDs to process
  applicationId,
  organizationId
);
```

### Worker

```typescript
import { startMemoryWorker } from "@/lib/memory";

// Start the background worker
await startMemoryWorker({
  batchSize: 10,
  pollIntervalMs: 2000,
  maxConcurrent: 3,
  vtSeconds: 120,
});
```

### Direct Extraction (Testing)

```typescript
import {
  extractMemories,
  summarizeConversation
} from "@/lib/memory";

// Extract from content directly
const { memories, processes, summary } = await extractMemories({
  content: "...",
  contentType: "document" | "conversation",
  context: { documentName?, conversationTitle? },
});

// Summarize a conversation
const { summary, keyPoints, openItems } = await summarizeConversation(
  messages,
  existingSummary?  // For incremental updates
);
```

---

## Wiring Guide

### 1. Database Setup

Add the queue to `scripts/00-init-schemas.ts`:

```sql
PERFORM pgmq.create('memory_extraction');
```

Run migration for the schema:

```bash
pnpm drizzle-kit generate
pnpm drizzle-kit migrate
```

### 2. Package.json Scripts

Add to `package.json`:

```json
{
  "scripts": {
    "memory-worker": "tsx scripts/memory-worker.ts",
    "memory-worker:dev": "tsx --watch scripts/memory-worker.ts"
  }
}
```

### 3. Sync Handler Integration

In `src/lib/data/sync/handler.ts`, trigger memory extraction after documents are created:

```typescript
import { enqueueDocumentMemory } from "@/lib/memory";

// Inside processSyncJob(), after documents are created:
async function syncTableSource(...) {
  // ... existing document creation logic ...

  // After inserting documents:
  for (const doc of insertedDocs) {
    await enqueueDocumentMemory(
      doc.id,
      applicationId,
      organizationId
    );
  }
}
```

### 4. Orchestrator Integration

#### 4a. Update PromptContext type

In `src/lib/ai/orchestrator/prompts.ts`:

```typescript
import type { RecalledMemory } from "@/lib/memory";

export interface PromptContext {
  application: { name: string; description?: string };
  agents: Agent[];
  domainTools: DomainToolInfo[];
  additionalInstructions?: string;
  memories?: RecalledMemory[];  // ADD THIS
}
```

#### 4b. Add memory section to prompt builder

In `src/lib/ai/orchestrator/prompts.ts`:

```typescript
import { formatMemoriesForPrompt, type RecalledMemory } from "@/lib/memory";

export function buildSystemPrompt(ctx: PromptContext): string {
  const sections = [
    behavioralContract(),
    memoryContext(ctx.memories),  // ADD THIS
    decisionGuidance(ctx.agents, ctx.domainTools),
    applicationContext(ctx.application, ctx.additionalInstructions),
  ];
  return sections.filter(Boolean).join("\n\n---\n\n");
}

// ADD THIS FUNCTION
function memoryContext(memories?: RecalledMemory[]): string {
  if (!memories?.length) return "";

  return `# What You Know

Relevant context from previous interactions:

${formatMemoriesForPrompt(memories)}

Use this to personalize your responses. Don't mention that you "remember" things - just use the knowledge naturally.`;
}
```

#### 4c. Recall memories in orchestrator

In `src/lib/ai/orchestrator/index.ts`:

```typescript
import {
  recallMemories,
  enqueueConversationMemory
} from "@/lib/memory";

export async function orchestrate(input: OrchestratorInput): Promise<OrchestratorOutput> {
  // ... existing setup (steps 1-4) ...

  // 5. Recall relevant memories (NEW)
  const relevantMemories = await recallMemories(input.userMessage, {
    applicationId: input.applicationId,
    limit: 10,
  });

  // 6. Build system prompt with memories
  const promptContext: PromptContext = {
    application: appInfo,
    agents,
    domainTools,
    additionalInstructions: input.additionalInstructions,
    memories: relevantMemories,  // ADD THIS
  };
  const systemPrompt = buildSystemPrompt(promptContext);

  // ... rest of orchestrator ...

  // In onFinish callback, after saving message:
  onFinish: async ({ responseMessage }) => {
    // ... existing save logic ...

    // Enqueue memory extraction (NEW)
    if (responseMessage?.id && input.incomingMessage?.id) {
      await enqueueConversationMemory(
        input.conversationId,
        [input.incomingMessage.id, responseMessage.id],
        input.applicationId,
        input.userContext?.organizationId || ""
      );
    }
  }
}
```

### 5. Start the Worker

Run alongside your existing worker:

```bash
# In one terminal
pnpm worker

# In another terminal
pnpm memory-worker
```

Or combine in `start:all`:

```json
{
  "start:all": "pnpm worker & pnpm memory-worker & pnpm start"
}
```

---

## Configuration

### Environment Variables

```bash
# Memory worker settings
MEMORY_WORKER_BATCH_SIZE=10       # Messages per poll
MEMORY_WORKER_POLL_MS=2000        # Poll interval (ms)
MEMORY_WORKER_MAX_CONCURRENT=3    # Parallel job limit
MEMORY_WORKER_VT_SECONDS=120      # Visibility timeout
```

### Deduplication Threshold

In `src/lib/memory/handler.ts`:

```typescript
const DEDUP_SIMILARITY_THRESHOLD = 0.92;  // 0-1, higher = stricter
```

### Recall Defaults

In `src/lib/memory/recall.ts`:

```typescript
const DEFAULT_LIMIT = 10;
const DEFAULT_MIN_SCORE = 0.5;
```

---

## How It Works at Runtime

### Example: "Send an email to John about the project update"

```
1. USER MESSAGE RECEIVED
   └─► "Send an email to John about the project update"

2. MEMORY RECALL (proactive)
   └─► recallMemories("Send an email to John about the project update")
   └─► Returns:
       - "John prefers brief, bullet-point emails"
       - "John is the CTO at Acme Corp"
       - "Project updates should include timeline and blockers"
       - "User wants to review emails before sending"

3. SYSTEM PROMPT BUILT
   └─► Behavioral rules
   └─► Memory context (from step 2)
   └─► Tool guidance
   └─► Application context

4. LLM EXECUTION
   └─► LLM sees memories in context
   └─► LLM calls tool_contact_query("John") to get email address
   └─► Tool searches data_documents, returns john@acme.com
   └─► LLM calls sys_email_propose (because memory says user wants review)
   └─► LLM formats email as brief bullets (because memory says John prefers that)

5. RESPONSE SAVED
   └─► Assistant message saved to chat_messages

6. MEMORY EXTRACTION ENQUEUED
   └─► enqueueConversationMemory(conversationId, [userMsgId, assistantMsgId])
   └─► Worker will process later
   └─► Might learn: "User sends weekly project updates to John"
```

---

## Comparison with Memori

| Capability | Memori | Our Implementation |
|------------|--------|-------------------|
| Extract facts from documents | ✅ | ✅ |
| Extract facts from conversations | ✅ | ✅ |
| Semantic triples (knowledge graph) | ✅ | ✅ |
| Vector embeddings for recall | ✅ | ✅ |
| Async worker processing | ✅ | ✅ (pgmq) |
| Conversation summaries | ✅ | ✅ |
| Process/workflow memory | ✅ | ✅ |
| Semantic recall | ✅ | ✅ |
| Deduplication | ✅ | ✅ |
| External API augmentation | ✅ | ❌ (local LLM) |
| Batched DB writes | ✅ | ❌ (direct inserts) |

---

## Future Enhancements

1. **Memory decay** - Reduce confidence over time for stale facts
2. **Conflict resolution** - Handle contradictory facts
3. **User feedback** - Allow users to correct/delete memories
4. **Memory UI** - Admin interface to view/manage memories
5. **Cross-app memories** - Share memories across applications (org-level)
6. **Batched writes** - Queue inserts for efficiency at scale
