# AATM Studio - Complete Architecture Documentation

> **Comprehensive codebase audit documenting all functionality, user journeys, and technical implementation.**

---

## Table of Contents

1. [System Overview](#system-overview)
2. [Technology Stack](#technology-stack)
3. [Database Schema](#database-schema)
4. [User Journey & Screens](#user-journey--screens)
5. [Core Subsystems](#core-subsystems)
6. [API Reference](#api-reference)
7. [Tripwires & Optimization Opportunities](#tripwires--optimization-opportunities)

---

## System Overview

**AATM Studio** (Atam Studio) is an AI-powered content generation platform designed to create "transformational experiences" through a multi-agent assembly line approach. The system allows users to:

1. Define a **Context** (current state, target state, constraints)
2. Generate a **Strategy** (AI-designed blueprint with multiple blocks)
3. **Audit** the prompt stack before execution
4. **Execute** parallel AI generation across multiple variations
5. **Review** and select the best variation
6. **Export** the final content as Markdown or JSON

### Core Philosophy

The platform uses a "Mission Control" metaphor where:
- **Sessions** = Missions
- **Agents** = Specialized AI personas with attached knowledge
- **Blocks** = Steps in the transformational journey
- **Variations** = Parallel drafts (A, B, C) for comparison

---

## Technology Stack

| Layer | Technology | Purpose |
|-------|------------|---------|
| **Frontend** | Next.js 16 (App Router) | React-based UI with server components |
| **UI Components** | shadcn/ui + Radix | Accessible, customizable component library |
| **Styling** | TailwindCSS | Utility-first CSS framework |
| **Backend** | Convex | Real-time serverless database & functions |
| **AI Provider** | Google Gemini | Text generation & embeddings |
| **Vector Search** | Convex Vector Index | Semantic similarity search (768-dim embeddings) |
| **State Management** | Zustand | Lightweight client-side state |
| **Animations** | Framer Motion | React animation library |

---

## Database Schema

The database consists of **12 tables** defined in `/convex/schema.ts`:

### Core Tables

#### 1. `sessions`
The central entity representing a user's content generation session.

| Field | Type | Description |
|-------|------|-------------|
| `title` | string? | Session name |
| `userId` | string | User identifier (currently hardcoded "demo_user") |
| `status` | string | Lifecycle: `INITIALIZED` → `PLANNING` → `ASSEMBLING` → `COMPLETED` |
| `jobStatus` | string? | Current execution status message |
| `orchestratorAgentId` | Id<agents>? | The "Director" agent for this session |
| `masterGoal` | string? | The strategy/manifesto for the session |
| `globalContext` | object | User's context (arena, energy, profile, physics, constraints) |
| `created_at` | number | Unix timestamp |

**Indexes:** `by_user_status`, `by_user_created`

#### 2. `scriptBlocks`
Individual content blocks within a session.

| Field | Type | Description |
|-------|------|-------------|
| `sessionId` | Id<sessions> | Parent session |
| `agentId` | Id<agents>? | Specific agent for this block |
| `name` | string? | Block title (e.g., "The Mirror") |
| `expectedOutcome` | string? | Goal for this block |
| `orderIndex` | number | Position in sequence (0, 1, 2...) |
| `variationId` | string? | Variation label ("A", "B", "C") |
| `variationLabel` | string? | Human-readable label |
| `customDirective` | string | Instructions for AI |
| `generatedText` | string? | AI output |
| `reasoning` | string? | AI's explanation |
| `status` | string | `PENDING` | `RUNNING` | `COMPLETED` | `FAILED` |
| `isLocked` | boolean | Prevent regeneration |
| `rating` | string? | User feedback |
| `feedback` | string? | User notes |

**Indexes:** `by_session`

#### 3. `agents`
AI personas with specific knowledge and capabilities.

| Field | Type | Description |
|-------|------|-------------|
| `name` | string | Agent name (e.g., "The Diagnostician") |
| `role` | string | Agent role description |
| `model` | string? | Gemini model (default: "gemini-1.5-flash-8b") |
| `system_prompt` | string | Agent personality/instructions |
| `file_ids` | Id<files>[] | Attached knowledge sources |

**Indexes:** `by_role`

#### 4. `files`
Uploaded documents for RAG (Retrieval-Augmented Generation).

| Field | Type | Description |
|-------|------|-------------|
| `name` | string | Filename |
| `storageId` | string? | Convex storage ID |
| `gemini_uri` | string | Google Cloud file URI |
| `mime_type` | string | File type |
| `size` | number | File size in bytes |
| `ingestionStatus` | string? | `pending` | `processing` | `completed` | `failed` |
| `ingestionProgress` | number? | 0-100 progress |
| `chunkCount` | number? | Number of vector chunks |
| `embeddingModel` | string? | Model used for embedding |
| `extractionModel` | string? | Model used for text extraction |

**Indexes:** `by_name`

#### 5. `chunks`
Vector embeddings for semantic search.

| Field | Type | Description |
|-------|------|-------------|
| `fileId` | Id<files> | Source file |
| `text` | string | Chunk content |
| `embedding` | number[] | 768-dimensional vector |
| `pageNumber` | number | Source page |
| `metadata` | any? | Extended metadata |

**Vector Index:** `by_embedding` (768 dimensions)
**Indexes:** `by_fileId`

#### 6. `session_logs`
Real-time execution logs for sessions.

| Field | Type | Description |
|-------|------|-------------|
| `sessionId` | Id<sessions> | Parent session |
| `message` | string | Log message |
| `timestamp` | number | Unix timestamp |

**Indexes:** `by_session`

#### 7. `system_config`
Global configuration key-value store.

| Field | Type | Description |
|-------|------|-------------|
| `key` | string | Config key (e.g., "global_prompt") |
| `value` | any | Config value |

**Indexes:** `by_key`

### Legacy/Supporting Tables

| Table | Purpose |
|-------|---------|
| `master_variables` | Reusable variable packs (metaphors, identities) |
| `logic_rules` | Conditional logic triggers |
| `script_templates` | Handlebars-style block templates |
| `blockTemplates` | Block type definitions with constraints |

---

## User Journey & Screens

### Navigation Structure

```
/                           → Landing Page (Home)
/dashboard/brain            → Knowledge & Agent Management
/dashboard/mission          → Mission Control (Context → Strategy → Audit)
/dashboard/review           → Variation Comparison
/dashboard/export           → Download Final Assets
/dashboard/studio           → Assembly Workbench (Advanced)
/dashboard/settings         → Configuration (placeholder)
```

### Screen-by-Screen Walkthrough

---

### 1. Landing Page (`/`)

**File:** `/app/page.tsx`

**Purpose:** Entry point showcasing recent sessions and session creation.

**Features:**
- Hero section with "Architect New Experience" CTA
- Recent sessions list (last 3)
- System status indicators
- New session dialog with title input

**Data Flow:**
```
User clicks "Architect New Experience"
  → Dialog opens for session name
  → createSession mutation called
  → Redirect to /dashboard/mission?sessionId=...
```

---

### 2. The Brain (`/dashboard/brain`)

**File:** `/app/dashboard/brain/page.tsx`

**Purpose:** Central hub for knowledge base and AI agent management.

**Tabs:**

#### Tab 1: Knowledge Base
- **Upload PDFs** → Convex Storage → Gemini File API
- **Vectorize Files** → Text extraction → Chunking (1000 chars, 200 overlap) → Embeddings
- **Inspect Vectors** → View chunks, test semantic search
- **Delete Files** → Cascade removes chunks

#### Tab 2: Agent Roster
- **Create Agents** → Name, role, system prompt, model selection, attached files
- **Edit Agents** → Modify any field
- **Delete Agents** → Remove from roster
- **View Agent Cards** → Shows model, file count, prompt preview

#### Tab 3: Master Directive
- **Global Prompt** → Injected into ALL agent prompts
- Stored in `system_config` with key `global_prompt`

**Key Mutations:**
- `files.generateUploadUrl` → Get presigned URL
- `ai_actions.processUploadedFile` → Upload to Gemini
- `files.startIngestion` → Trigger vectorization
- `ai.createAgent` / `ai.updateAgent` / `ai.deleteAgent`

---

### 3. Mission Control (`/dashboard/mission`)

**File:** `/app/dashboard/mission/page.tsx`

**Purpose:** The main 3-step workflow for content generation.

#### Step 1: CONTEXT (Coordinates)

**Input Fields:**
| Section | Fields |
|---------|--------|
| Current Reality | Arena, Energy State, Current Identity |
| Target Reality | Desired State, Winning Force, Root Sensation |
| Constraints | Time Limit, Budget, Taboos |
| The Hook | Why this matters (textarea) |

**Additional Inputs:**
- Mission Director (agent selector)
- Architecture Mode: `ASSEMBLY` (multi-block) or `DIRECTOR` (single-shot)

**Actions:**
- "Draft Flight Plan" → Generate Strategy (AI creates blocks)
- "Launch Mission" → Skip to Audit (use default blueprint)

---

#### Step 2: STRATEGY (Flight Plan)

**Left Column: The Manifesto**
- Editable textarea with AI-generated strategy
- Save button to persist changes

**Right Column: Architecture Blocks**
- List of AI-designed blocks
- Editable: Block name, expected outcome
- Add/delete blocks
- Preview prompt for individual blocks

**Actions:**
- "Approve & Assemble" → Move to Audit step

---

#### Step 3: AUDIT (System Verification)

**Full-screen overlay with 2-panel layout:**

**Left Panel: Control Center (30%)**
- Editable system config overrides
- Refresh Compile button

**Right Panel: Intelligence Dashboard (70%)**

*Header:*
- Status badges (PDFs count, Vectors count, Probe status)
- "Initiate Audit" button (AI dry-run with tools)

*Tabs:*
1. **Context Sources** → Side-by-side PDFs and Vector RAG results
2. **Compiled Prompt** → Full prompt stream with section markers

**The Audit Process:**
1. **Static Compile** → Assembles prompt without AI call (instant)
2. **AI Probe** → Sends prompt to AI with `search_knowledge_base` tool
3. AI may call tool → Executes vector search → Shows retrieved chunks
4. User reviews what AI would retrieve before committing

**Actions:**
- "AUTHORIZE_AND_LAUNCH" → Execute batch generation

---

### 4. Execution Flow

When "AUTHORIZE_AND_LAUNCH" is clicked:

```
generateBatchVariations action:
  ├── For each variation (A, B, C):
  │   ├── For each block in blueprint:
  │   │   ├── Construct prompt with chain context
  │   │   ├── Call AI with search tool
  │   │   ├── Handle tool calls (vector search)
  │   │   ├── Parse JSON response
  │   │   ├── Append to chain context
  │   │   └── Store block payload
  │   └── Return all blocks for variation
  ├── Wait for all variations (Promise.all)
  ├── Persist blocks to database
  ├── Mark session COMPLETED
  └── Redirect to Review page
```

**Real-time Logs:**
- Each step logs to `session_logs`
- UI subscribes via `useQuery(api.sessions.getLogs)`
- Terminal-style display with timestamps

---

### 5. Review Page (`/dashboard/review`)

**File:** `/app/dashboard/review/page.tsx`

**Purpose:** Compare and select the best variation.

**Layout:**
- Tab bar for variations (A, B, C)
- Full script preview with block headers
- AI reasoning notes for each block

**Actions:**
- Copy to clipboard
- Select variation → Navigate to Export
- Edit Parameters → Return to Mission Control

---

### 6. Export Page (`/dashboard/export`)

**File:** `/app/dashboard/export/page.tsx`

**Purpose:** Download final assets.

**Export Formats:**
1. **Markdown** → Clean formatted script with headers
2. **JSON** → Full metadata, reasoning, block structure

**Preview:** Inline script preview before download

---

## Core Subsystems

### 1. Agent Prompt Construction

**File:** `/convex/ai_actions.ts` → `constructAgentPrompt()`

The prompt is assembled from multiple sources:

```
┌─────────────────────────────────────────┐
│  1. Global Mission (system_config)      │
├─────────────────────────────────────────┤
│  2. Methodology (system_config)         │
├─────────────────────────────────────────┤
│  3. Director Instructions (parent agent)│
├─────────────────────────────────────────┤
│  4. Agent Persona (system_prompt)       │
├─────────────────────────────────────────┤
│  5. User Context (session data)         │
├─────────────────────────────────────────┤
│  6. Task Instruction (specific task)    │
├─────────────────────────────────────────┤
│  7. Output Format (system_config)       │
└─────────────────────────────────────────┘
```

**File Attachments:**
- Parent agent files (methodology) + Child agent files (specific knowledge)
- Sent as Gemini `fileData` parts

---

### 2. Vectorization Pipeline

**File:** `/convex/ingest.ts`

**Process:**
1. **File Upload** → Convex Storage → Gemini File API
2. **Text Extraction** → Gemini model reads PDF
3. **Chunking** → 1000 char chunks, 200 overlap, word-boundary aware
4. **Embedding** → `text-embedding-004` (768 dimensions)
5. **Storage** → Insert into `chunks` table with vector index
6. **Progress** → Update `ingestionProgress` field

**Search:**
- Embed query string
- `ctx.vectorSearch("chunks", "by_embedding", { vector, limit })`
- Fetch chunk content via `getChunks` query

---

### 3. Session State Machine

```
INITIALIZED  ─────────────────────────────────┐
     │                                         │
     ▼                                         │
  (Save Context)                               │
     │                                         │
     ▼                                         │
PLANNING ────────── (Generate Strategy) ──────┤
     │                                         │
     ▼                                         │
  (Approve Blueprint)                          │
     │                                         │
     ▼                                         │
ASSEMBLING ───────── (Execute Batch) ─────────┤
     │                                         │
     ▼                                         │
COMPLETED ◄────────────────────────────────────┘
     │
     ▼
  (Reset/Abort → Back to INITIALIZED)
```

---

### 4. Agentic RAG (Tool-Choice Autonomy)

The system implements "Intent Probing" where the AI decides if it needs additional knowledge:

**Tool Definition:**
```typescript
{
  name: "search_knowledge_base",
  description: "Search the vector database for specific knowledge...",
  parameters: {
    query: { type: "STRING", description: "The targeted search term" }
  }
}
```

**Execution Loop (max 3 turns):**
1. Send prompt + tools to AI
2. If AI returns `functionCall` → Execute search → Append results → Retry
3. If AI returns text → Use as final response

---

## API Reference

### Session Management

| Function | Type | Description |
|----------|------|-------------|
| `sessions.createSession` | mutation | Create new session shell |
| `sessions.getSession` | query | Get session by ID |
| `sessions.listSessions` | query | List user's sessions (limit 20) |
| `sessions.updateSessionContext` | mutation | Update context fields |
| `sessions.updateSessionStrategy` | mutation | Save strategy, set status=PLANNING |
| `sessions.finalizeBlueprint` | mutation | Lock blueprint, create blocks |
| `sessions.resetSession` | mutation | Clear logs/blocks, set ASSEMBLING |
| `sessions.abortSession` | mutation | Reset to INITIALIZED, clear strategy |
| `sessions.markSessionComplete` | mutation | Set status=COMPLETED |
| `sessions.addSessionLog` | mutation | Append log message |
| `sessions.getLogs` | query | Get all log messages |

### Block Management

| Function | Type | Description |
|----------|------|-------------|
| `blocks.listBlocks` | query | Get blocks with template info |
| `blocks.updateBlock` | mutation | Update content/status |
| `blocks.createBlock` | mutation | Create from template |
| `scripts.updateBlockStatus` | mutation | Update any block field |
| `scripts.deleteBlock` | mutation | Delete + reorder remaining |
| `scripts.insertBlock` | mutation | Insert at index + shift others |
| `scripts.createBlockRaw` | mutation | Create block with all fields |

### AI Actions

| Function | Type | Description |
|----------|------|-------------|
| `ai_actions.runAgent` | action | Execute agent with prompt |
| `ai_actions.generateStrategy` | action | AI designs blueprint |
| `ai_actions.generateBatchVariations` | action | Parallel variation generation |
| `ai_actions.generateBlockContent` | action | Single block generation |
| `ai_actions.previewBatchConstruct` | action | Compile prompt + optional AI probe |
| `ai_actions.compilePreviewPrompt` | action | Compile single block prompt |
| `ai_actions.searchVectors` | action | Vector similarity search |
| `ai_actions.processUploadedFile` | action | Upload file to Gemini |
| `ai_actions.listAvailableModels` | action | Fetch available Gemini models |

### File & Vector Management

| Function | Type | Description |
|----------|------|-------------|
| `files.generateUploadUrl` | mutation | Get presigned upload URL |
| `files.saveFileRecord` | mutation | Save file metadata |
| `files.startIngestion` | mutation | Trigger vectorization |
| `files.deleteFile` | mutation | Delete file + chunks |
| `ingest.ingestFileInternal` | internal action | Extract + chunk + embed |
| `vectors.insertChunk` | internal mutation | Store vector chunk |
| `vectors.getVectorStats` | query | Aggregate chunk counts |
| `vectors.getChunksByFile` | query | Get file's chunks (limit 50) |

### Configuration

| Function | Type | Description |
|----------|------|-------------|
| `config.getSystemConfig` | query | Get config by key |
| `config.setSystemConfig` | mutation | Set config key-value |
| `config.getAllConfig` | query | Get all config with defaults |

---

## Tripwires & Optimization Opportunities

### 🔴 Critical Issues

#### 1. Hardcoded User ID
**Location:** Multiple files (`page.tsx`, `sessions.ts`)
**Issue:** `userId: "demo_user"` hardcoded everywhere
**Risk:** No multi-user support, data leakage in production
**Fix:** Implement authentication (Clerk, NextAuth) and use `ctx.auth.getUserIdentity()`

#### 2. No Rate Limiting on AI Calls
**Location:** `/convex/ai_actions.ts`
**Issue:** Unlimited API calls possible
**Risk:** Cost explosion, API quota exhaustion
**Fix:** Implement rate limiting with Convex's built-in rate limiter or external service

#### 3. Unsafe Type Coercion
**Location:** Multiple files
**Issue:** `as any` used extensively for Convex IDs
```typescript
sessionId: sessionId as any
```
**Risk:** Type safety loss, runtime errors
**Fix:** Use proper type narrowing and validation

---

### 🟠 High Priority Optimizations

#### 4. N+1 Query Pattern in Block Listing
**Location:** `/convex/blocks.ts` → `listBlocks`
```typescript
const blocksWithTemplates = await Promise.all(
  blocks.map(async (b) => {
    const template = b.templateId ? await ctx.db.get(b.templateId) : null;
    // ...
  })
);
```
**Impact:** One extra DB call per block
**Fix:** Batch fetch templates first, then join in memory

#### 5. Unbounded Log Growth
**Location:** `/convex/sessions.ts` → `session_logs` table
**Issue:** Logs accumulate indefinitely
**Risk:** Storage costs, slow queries
**Fix:** Implement log rotation or TTL-based cleanup

#### 6. Vector Search Without Filtering
**Location:** `/convex/ai_actions.ts` → `searchVectors`
**Issue:** Searches all chunks across all files
**Risk:** Irrelevant results, slower queries
**Fix:** Add file-based filtering: `filter: q.eq(q.field("fileId"), selectedFileId)`

#### 7. Synchronous Batch Generation
**Location:** `/convex/ai_actions.ts` → `generateBatchVariations`
**Issue:** Blocks within a variation are generated sequentially (chain dependency)
**Current:** `Promise.all` only parallelizes variations, not blocks
**Consideration:** Required for chain context, but could pipeline more aggressively

---

### 🟡 Medium Priority Improvements

#### 8. Missing Error Boundaries
**Location:** Frontend components
**Issue:** No React error boundaries
**Risk:** Entire app crashes on component errors
**Fix:** Add `ErrorBoundary` components around major sections

#### 9. No Retry Logic for AI Calls
**Location:** `/convex/ai_actions.ts`
**Issue:** Single attempt, no exponential backoff
**Risk:** Transient failures cause job failures
**Fix:** Implement retry with exponential backoff

#### 10. Inefficient File Chunking
**Location:** `/convex/ingest.ts` → `splitTextIntoChunks`
**Issue:** Simple character-based splitting
**Improvement:** Use sentence-aware or semantic chunking for better retrieval

#### 11. No Caching of Embeddings
**Location:** `/convex/ai_actions.ts`
**Issue:** Query embedding computed on every search
**Fix:** Cache common query embeddings or use query expansion

#### 12. Client-Side State Duplication
**Location:** `/app/dashboard/mission/page.tsx`
**Issue:** 20+ useState hooks managing related state
**Fix:** Consolidate into a reducer or use Zustand store (like `useStudioStore`)

---

### 🟢 Nice-to-Have Enhancements

#### 13. Add Indexing for Common Queries
**Suggestion:** Index `scriptBlocks` by `variationId` for faster variation filtering

#### 14. Implement Optimistic Updates
**Location:** Block editing, agent CRUD
**Benefit:** Snappier UI response

#### 15. Add Pagination to Sessions List
**Current:** `take(20)` hardcoded
**Improvement:** Cursor-based pagination for large histories

#### 16. Implement Soft Deletes
**Tables:** `sessions`, `agents`, `files`
**Benefit:** Recovery, audit trail

#### 17. Add Metrics/Analytics
**Track:** Generation success rate, average time, token usage
**Purpose:** Cost monitoring, performance optimization

---

## File Tree Summary

```
content-assist/
├── app/
│   ├── page.tsx                    # Landing page
│   ├── layout.tsx                  # Root layout with Convex provider
│   ├── globals.css                 # Global styles
│   ├── ConvexClientProvider.tsx    # Convex context wrapper
│   ├── dashboard/
│   │   ├── layout.tsx              # Dashboard shell with nav
│   │   ├── brain/page.tsx          # Knowledge & Agent management
│   │   ├── mission/page.tsx        # 3-step workflow (Context→Strategy→Audit)
│   │   ├── review/page.tsx         # Variation comparison
│   │   ├── export/page.tsx         # Asset download
│   │   ├── studio/page.tsx         # Advanced workbench
│   │   └── settings/page.tsx       # Configuration (placeholder)
│   └── assembly/
│       ├── TimelinePanel.tsx       # Block timeline editor
│       ├── BrainManagerDialog.tsx  # Inline agent/file manager
│       ├── DeepVerificationDialog.tsx # Prompt preview dialog
│       └── useStudioStore.ts       # Zustand state for studio
├── components/
│   ├── NewSessionDialog.tsx        # Session creation modal
│   ├── ScriptBlockCard.tsx         # Block display component
│   └── ui/                         # shadcn/ui components
├── convex/
│   ├── schema.ts                   # Database schema (12 tables)
│   ├── sessions.ts                 # Session CRUD & state machine
│   ├── scripts.ts                  # Block management
│   ├── blocks.ts                   # Block queries with templates
│   ├── ai.ts                       # Agent CRUD
│   ├── ai_actions.ts               # AI generation actions (46KB!)
│   ├── ingest.ts                   # Vectorization pipeline
│   ├── vectors.ts                  # Vector chunk management
│   ├── files.ts                    # File storage management
│   ├── config.ts                   # System configuration
│   └── seed.ts                     # Demo data seeding
└── lib/
    └── utils.ts                    # Utility functions (cn, etc.)
```

---

## Conclusion

AATM Studio is a sophisticated AI content generation platform with:

- **Strong Architecture**: Clear separation between database, actions, and UI
- **Advanced RAG**: Vector search with agentic tool-calling
- **Multi-Agent System**: Hierarchical agent delegation (Director → Worker)
- **Parallel Generation**: Multiple variations for comparison

**Immediate Priorities:**
1. Implement authentication
2. Add rate limiting
3. Fix N+1 queries
4. Add error boundaries

**Future Enhancements:**
1. Real-time collaboration
2. Version history for sessions
3. A/B testing analytics
4. Custom model fine-tuning

---

*Generated: 2026-01-23*
*Audit completed by: Antigravity AI*
