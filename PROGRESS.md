# Project Progress: The Experience Factory

This document tracks the implementation status of the User Stories from `user_stories.md`.

## Implementation Priorities

### 1. The Vector Ingestor (giving agents a brain)
- [x] **Infrastructure**: Add `chunks` table and Vector Index to Schema.
- [x] **Backend**: Build `ingestFile` action (PDF -> Text -> Chunks -> Embeddings -> DB).
- [x] **Backend**: Build `searchVectors` action.
- [x] **User Story 1**: Knowledge Ingestion (Drag-and-drop proprietary PDFs).

### 2. The Strategy Engine
- [ ] **Backend**: Build `getStrategy` logic mapping Inputs -> High-Level Strategy.
- [ ] **User Story 4**: The Coordinates (Hybrid Input).
- [ ] **User Story 5**: The Strategic Proposal (Flight Plan).
- [ ] **User Story 6**: Human Approval.

### 3. The Sequential Chainer
- [ ] **Backend**: Build chaining logic (Block 1 Output -> Block 2 Input).
- [ ] **User Story 7**: Dynamic Block Layout.
- [ ] **User Story 9**: Sequential Generation.
- [ ] **User Story 10**: The 'Regenerate' Loop.

### 4. The UI Shell
- [ ] **Frontend**: Build Drag-and-Drop Timeline.
- [ ] **User Story 11**: Multi-Format Production Pack.
- [ ] **User Story 12**: The Feedback Loop.

---
**Current Focus**: Priority 1 - The Vector Ingestor.
