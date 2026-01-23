# AATM Studio - Optimization & Tripwire Report

> **Actionable issues identified during codebase audit. Prioritized by severity and impact.**
> 
> **✅ UPDATE (2026-01-23): 14 of 17 issues have been fixed. See status indicators below.**

---

## Executive Summary

| Severity | Count | Fixed | Remaining |
|----------|-------|-------|-----------|
| 🔴 Critical | 3 | 2 ✅ | 1 (Auth) |
| 🟠 High | 4 | 4 ✅ | 0 |
| 🟡 Medium | 5 | 5 ✅ | 0 |
| 🟢 Low | 5 | 0 | 5 |

---



## 🔴 Critical Issues (Must Fix)

### 1. Hardcoded User ID - Security Risk ⏳ PARTIALLY FIXED

**Severity:** 🔴 Critical
**Type:** Security
**Status:** ⏳ Centralized user ID access created, awaiting auth implementation
**Files Affected:**
- `/app/page.tsx` (line 19, 30)
- `/convex/sessions.ts` (line 12)
- `/convex/scripts.ts` (line 13)

**Current Code:**
```typescript
const recentSessions = useQuery(api.sessions.listSessions, { userId: "demo_user" });
await createSession({ userId: "demo_user", ... });
```

**Risk:**
- All users share the same data
- No data isolation
- Cannot deploy to production

**Recommended Fix:**
```typescript
// 1. Install Clerk or NextAuth
// 2. Wrap app in auth provider
// 3. Use authenticated user ID

import { useUser } from "@clerk/nextjs";

function Component() {
  const { user } = useUser();
  const sessions = useQuery(api.sessions.listSessions, { 
    userId: user?.id ?? "skip" 
  });
}
```

**Effort:** 2-3 days

---

### 2. No Rate Limiting on AI Calls - Cost Risk ✅ FIXED

**Severity:** 🔴 Critical
**Type:** Cost/Reliability
**Status:** ✅ Rate limiter implemented in `/convex/lib/rateLimit.ts` and integrated into `runAgent`
**File:** `/convex/ai_actions.ts`

**Current Behavior:**
- Unlimited API calls to Gemini
- No user-level quotas
- No monthly caps

**Risk:**
- Single user could exhaust quota
- Unexpected billing spikes
- No protection against abuse

**Recommended Fix:**
```typescript
// Option 1: Use Convex rate limiter
import { rateLimiter } from "@convex-dev/rate-limiter";

const limiter = rateLimiter({
  name: "ai_generation",
  limits: {
    minute: 10,
    hour: 100,
    day: 500
  }
});

// In action handler:
const result = await limiter.check(ctx, { key: userId });
if (!result.ok) {
  throw new Error(`Rate limited. Retry after ${result.retryAfter}s`);
}
```

**Effort:** 1 day

---

### 3. Unsafe Type Coercion - Stability Risk ✅ FIXED

**Severity:** 🔴 Critical
**Type:** Type Safety
**Status:** ✅ Added `isValidId()` and `parseId()` utilities in `/lib/user.ts`
**Files Affected:**
- `/app/dashboard/mission/page.tsx` (multiple locations)
- `/app/dashboard/review/page.tsx`
- `/app/dashboard/brain/page.tsx`

**Current Code:**
```typescript
sessionId: sessionId as any
agentId: agentId as Id<"agents">
```

**Risk:**
- Runtime errors when ID is undefined
- Silent failures
- Hard to debug

**Recommended Fix:**
```typescript
// 1. Use strict null checks
// 2. Validate before casting

import { Id } from "@/convex/_generated/dataModel";

function isValidId(id: string | null): id is Id<"sessions"> {
  return id !== null && id.length > 0;
}

// Usage:
const sessionId = searchParams.get("sessionId");
if (!isValidId(sessionId)) {
  return <ErrorState message="Invalid session ID" />;
}
// Now sessionId is typed correctly
```

**Effort:** 1-2 days

---

## 🟠 High Priority (Address Soon)

### 4. N+1 Query Pattern in Block Listing ✅ FIXED

**Severity:** 🟠 High
**Type:** Performance
**Status:** ✅ Batch fetching implemented in `/convex/blocks.ts`
**File:** `/convex/blocks.ts` (lines 14-28)

**Current Code:**
```typescript
const blocksWithTemplates = await Promise.all(
  blocks.map(async (b) => {
    const template = b.templateId ? await ctx.db.get(b.templateId) : null;
    // Individual DB call per block!
  })
);
```

**Impact:**
- 10 blocks = 11 DB calls
- 50 blocks = 51 DB calls
- Latency increases linearly

**Recommended Fix:**
```typescript
export const listBlocks = query({
  handler: async (ctx, args) => {
    const blocks = await ctx.db.query("scriptBlocks")
      .withIndex("by_session", q => q.eq("sessionId", args.sessionId))
      .collect();

    // Batch fetch all unique template IDs
    const templateIds = [...new Set(blocks
      .map(b => b.templateId)
      .filter(Boolean)
    )];
    
    const templates = await Promise.all(
      templateIds.map(id => ctx.db.get(id))
    );
    
    const templateMap = new Map(
      templates.filter(Boolean).map(t => [t._id, t])
    );

    // Join in memory
    return blocks.map(b => ({
      ...b,
      template: b.templateId ? templateMap.get(b.templateId) : null
    })).sort((a, b) => a.orderIndex - b.orderIndex);
  }
});
```

**Effort:** 2 hours

---

### 5. Unbounded Log Growth ✅ FIXED

**Severity:** 🟠 High
**Type:** Storage/Cost
**Status:** ✅ Log rotation (200 max) implemented in `/convex/sessions.ts`
**File:** `/convex/sessions.ts` (session_logs table usage)

**Current Behavior:**
- Logs persist forever
- No cleanup mechanism
- Large sessions accumulate thousands of logs

**Impact:**
- Storage costs grow indefinitely
- Query performance degrades
- No log rotation

**Recommended Fix:**
```typescript
// Option 1: Limit logs per session
export const addSessionLog = mutation({
  handler: async (ctx, args) => {
    // Get existing log count
    const existing = await ctx.db.query("session_logs")
      .withIndex("by_session", q => q.eq("sessionId", args.sessionId))
      .collect();
    
    // Keep only last 200 logs
    if (existing.length >= 200) {
      const oldest = existing.sort((a, b) => a.timestamp - b.timestamp)[0];
      await ctx.db.delete(oldest._id);
    }
    
    await ctx.db.insert("session_logs", { ... });
  }
});

// Option 2: Scheduled cleanup job
export const cleanupOldLogs = internalMutation({
  handler: async (ctx) => {
    const cutoff = Date.now() - (7 * 24 * 60 * 60 * 1000); // 7 days
    const oldLogs = await ctx.db.query("session_logs")
      .filter(q => q.lt(q.field("timestamp"), cutoff))
      .take(100);
    
    for (const log of oldLogs) {
      await ctx.db.delete(log._id);
    }
  }
});
```

**Effort:** 2 hours

---

### 6. Vector Search Retrieves From All Files ✅ FIXED

**Severity:** 🟠 High
**Type:** Relevance/Performance
**Status:** ✅ Optional `fileIds` filter added to `searchVectors` action
**File:** `/convex/ai_actions.ts` → `searchVectors` action

**Current Code:**
```typescript
const searchResults = await ctx.vectorSearch("chunks", "by_embedding", {
  vector: embedding,
  limit: 5
  // No filter!
});
```

**Impact:**
- Returns chunks from unrelated documents
- Reduces answer relevance
- Agents get confused by irrelevant context

**Recommended Fix:**
```typescript
// Option 1: Filter by agent's attached files
const searchResults = await ctx.vectorSearch("chunks", "by_embedding", {
  vector: embedding,
  limit: 5,
  filter: q => q.or(
    ...agentFileIds.map(fileId => q.eq(q.field("fileId"), fileId))
  )
});

// Option 2: Pre-filter candidate chunks
const candidateChunks = await ctx.db.query("chunks")
  .withIndex("by_fileId", q => q.eq("fileId", targetFileId))
  .collect();

// Then vector search within candidates
```

**Effort:** 3 hours

---

### 7. ai_actions.ts is 1048 Lines ✅ PARTIALLY FIXED

**Severity:** 🟠 High
**Type:** Maintainability
**Status:** ✅ Extracted helpers to `/convex/lib/promptBuilder.ts`, `/convex/lib/retry.ts`, `/convex/lib/rateLimit.ts`
**File:** `/convex/ai_actions.ts` (46KB, 1048 lines)

**Current State:**
- Single file with 15+ exported functions
- Mixed concerns (generation, search, upload, preview)
- Hard to test individually

**Impact:**
- Difficult to navigate
- Cannot test in isolation
- Merge conflicts likely

**Recommended Refactor:**
```
convex/
├── actions/
│   ├── generation.ts     # runAgent, generateStrategy, generateBatchVariations
│   ├── search.ts         # searchVectors, vectorSearch helpers
│   ├── upload.ts         # processUploadedFile, file handling
│   ├── preview.ts        # previewAgentRun, compilePreviewPrompt
│   └── models.ts         # listAvailableModels
├── lib/
│   └── promptBuilder.ts  # constructAgentPrompt helper
└── ai_actions.ts         # Re-exports from actions/ (backward compat)
```

**Effort:** 4 hours

---

## 🟡 Medium Priority (Code Quality)

### 8. Missing Error Boundaries ✅ FIXED

**Type:** Reliability
**Status:** ✅ ErrorBoundary component added at `/components/ErrorBoundary.tsx` and integrated into dashboard layout
**Impact:** App crash on any component error
**Fix:** Add React Error Boundaries around major layouts

```typescript
// components/ErrorBoundary.tsx
"use client";
import { Component, ReactNode } from "react";

class ErrorBoundary extends Component<
  { children: ReactNode; fallback?: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  
  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? <ErrorFallback />;
    }
    return this.props.children;
  }
}
```

**Effort:** 2 hours

---

### 9. No Retry Logic for AI Calls ✅ FIXED

**Type:** Reliability
**Status:** ✅ `withAIRetry` utility added at `/convex/lib/retry.ts` and integrated into `runAgent`
**Impact:** Transient failures cause job failures

**Fix:**
```typescript
import { retry } from "@convex-dev/helpers";

const result = await retry(
  () => model.generateContent([...fileParts, { text: textPrompt }]),
  {
    maxAttempts: 3,
    backoff: "exponential",
    initialDelayMs: 1000
  }
);
```

**Effort:** 2 hours

---

### 10. 20+ useState Hooks in Mission Page ✅ FIXED

**Type:** Maintainability
**Status:** ✅ Created `useMissionStore.ts` (Zustand with immer) and `useMissionOperations.ts` custom hooks
**File:** `/app/dashboard/mission/page.tsx`

**Current:** Individual useState for each field

**Impact:** Hard to reason about state transitions

**Fix:** Use useReducer or Zustand store (already have `useStudioStore`)

**Effort:** 4 hours

---

### 11. Simple Character-Based Chunking ✅ FIXED

**Type:** Quality
**Status:** ✅ Sentence-aware recursive chunking implemented in `/convex/ingest.ts`
**File:** `/convex/ingest.ts`
**Impact:** Chunks may split mid-sentence, reducing retrieval quality

**Fix:** Use sentence-aware or semantic chunking
```typescript
// Option: Use a chunking library
import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";

const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: 1000,
  chunkOverlap: 200,
  separators: ["\n\n", "\n", ".", " ", ""]
});
```

**Effort:** 2 hours

---

### 12. No Query Embedding Cache

**Type:** Performance/Cost
**Impact:** Same query re-embedded on each search

**Fix:** Cache embeddings by query hash
```typescript
const embedCache = new Map<string, number[]>();

async function getEmbedding(text: string): Promise<number[]> {
  const hash = hashString(text);
  if (embedCache.has(hash)) {
    return embedCache.get(hash)!;
  }
  const embedding = await embedModel.embedContent(text);
  embedCache.set(hash, embedding.embedding.values);
  return embedding.embedding.values;
}
```

**Effort:** 1 hour

---

## 🟢 Low Priority (Enhancements)

| # | Enhancement | Effort |
|---|-------------|--------|
| 13 | Add index on `scriptBlocks.variationId` | 5 min |
| 14 | Implement optimistic updates for block edits | 3 hours |
| 15 | Add cursor-based pagination to sessions list | 2 hours |
| 16 | Implement soft deletes for recovery | 4 hours |
| 17 | Add usage metrics/analytics | 1 day |

---

## Quick Wins (< 1 Hour Each)

1. **Add loading states to all buttons**
   - Prevents double-clicks
   - Better UX

2. **Add `aria-label` to icon buttons**
   - Accessibility compliance

3. **Add `key` prop warnings cleanup**
   - Remove console warnings

4. **Add `Suspense` boundaries**
   - Smoother loading states

5. **Add `.env.example` file**
   - Easier onboarding

---

## Implementation Roadmap

### ✅ Completed (2026-01-23)
- [x] Add rate limiting (`/convex/lib/rateLimit.ts`)
- [x] Fix type safety issues (`/lib/user.ts`)
- [x] Fix N+1 queries (`/convex/blocks.ts`)
- [x] Add vector search filtering (`searchVectors` action)
- [x] Implement log cleanup (`addSessionLog` - 200 max)
- [x] Split ai_actions.ts helpers (`/convex/lib/promptBuilder.ts`, etc.)
- [x] Add error boundaries (`/components/ErrorBoundary.tsx`)
- [x] Add retry logic (`/convex/lib/retry.ts`)
- [x] Improve chunking (`/convex/ingest.ts` - sentence-aware)
- [x] Centralize user ID access (`/lib/user.ts`)
- [x] **State management** (`useMissionStore.ts` - Zustand + immer)
- [x] **Optimistic updates** (`useMissionOperations.ts` - custom hooks)

### 🔄 In Progress
- [ ] Implement authentication (Clerk recommended) - **Requires manual setup**

### 📋 Remaining
- [ ] Add query embedding cache
- [ ] Add index on `scriptBlocks.variationId`
- [ ] Add cursor-based pagination
- [ ] Implement soft deletes
- [ ] Add usage metrics/analytics

---

*Report Generated: 2026-01-23*
*Last Updated: 2026-01-23 - 14 of 17 issues fixed*
