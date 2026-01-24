# Script Factory — User Guide

## Overview
The Script Factory is a complete pipeline for generating transformational scripts using taxonomy-driven RAG retrieval and multi-provider AI generation.

---

## Quick Start

### 1. Access the Factory
Navigate to **Dashboard → Factory** (✨ icon in main nav)

### 2. Initial Setup (/factory/settings)
1. **Block Templates** — Click "Seed Defaults" to create: Hook, Breath, Reframe, Activation
2. **Taxonomy Schema** — Create a classification schema (e.g., "Atam Protocol")
   - Add dimensions like: Reaction (Fight/Freeze/Flee/Fawn), Energy (Heavy/Steady/Flowing)

### 3. Build Your Matrix (/factory/matrix)
Add diagnostic matrix rows for each Arena × Energy × Source combination:
- **Arena:** Work, Home, Social, Self
- **Energy:** Heavy, Steady, Flowing  
- **Source:** People, Money, Time, Self

Each row defines:
- Trap Statement (the pain)
- Reaction + Vector
- Target Identity
- Magic Question

### 4. Upload Knowledge (/factory/knowledge)
1. Upload PDF files
2. Click "Tag" on each file → Select taxonomy schema
3. AI classifies each chunk (GPT-4o-mini, ~$0.01/100 chunks)

### 5. Generate Scripts (/factory/generate)
**4-step wizard:**
1. **Coordinates** — Select Arena/Energy/Source → See live strategy preview
2. **Blocks** — Choose taxonomy schema + block templates
3. **Review** — Select AI provider (OpenAI/Claude/Gemini) + model
4. **Result** — View script, copy, download sidecar JSON

### 6. Manage History (/factory/history)
- Search/filter past scripts
- View details, copy, download
- Delete unwanted scripts

---

## Key Concepts

### $0 Strategy Lookup
Matrix lookup is free — no LLM call needed. Just database query.

### Tag-on-Demand
Embed chunks once, tag with multiple schemas as needed. No re-embedding required.

### Filtered RAG
Retrieval filtered by taxonomy tags (reaction, energy) for precise context.

### Sidecar JSON
Technical metadata exported alongside script:
- Haptic cues with timestamps
- Block durations
- Strategy info

---

## File Structure

```
/dashboard/factory
├── page.tsx          # Overview dashboard
├── settings/         # Schemas + templates
├── matrix/           # 48-bucket strategy table
├── knowledge/        # Files + chunks
├── generate/         # 4-step wizard
└── history/          # Past scripts

/convex/factory
├── files.ts          # File CRUD
├── schemas.ts        # Taxonomy CRUD
├── matrix.ts         # Matrix CRUD + getStrategy
├── templates.ts      # Block templates
├── chunks.ts         # Chunk queries
├── ingestion.ts      # PDF → chunks → embeddings
├── retrieval.ts      # Filtered RAG
└── generation.ts     # Multi-provider generation
```

---

## API Reference

### Matrix Lookup ($0)
```typescript
api.factory.matrix.getStrategy({ arena, energy, source })
→ { trap, reaction, vector, targetIdentity, magicQuestion }
```

### Tag Chunks
```typescript
api.factory.ingestion.tagChunksWithSchema({ fileId, schemaId })
→ { tagged: number, total: number }
```

### Generate Script
```typescript
api.factory.generation.generateScript({
  title, arena, energy, source,
  schemaId, blockTemplateIds,
  provider, model
})
→ { scriptId, content, blocks }
```

### Generate Sidecar
```typescript
api.factory.generation.generateSidecar({ scriptId })
→ { coordinates, strategy, blocks, hapticCues, totalDuration }
```
