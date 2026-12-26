# Technical Requirements Document (TRD) — Day 01: DocChat

## Architecture
- **Backend Proxy (`server/index.mjs`)**: Zero-dependency Node.js HTTP API (`node:http`) on port `3002` that:
  - Proxies `GET /api/models` → `http://127.0.0.1:11434/api/tags`
  - Handles `POST /api/chat` → `http://127.0.0.1:11434/api/chat` (strictly grounded system prompt + retrieved chunks)
  - Avoids browser CORS issues with Ollama while keeping all keys/endpoints configurable via `.env`.
- **Frontend (`src/`)**: React 18 + TypeScript + Vite + Tailwind CSS (`unslop`-crafted graphite neutral UI with one restrained accent).
- **RAG Engine (`src/lib/rag.ts`)**: Pure TypeScript, zero native addons:
  - Overlapping paragraph/word chunker (`chunkSize = 500 chars`, `overlap = 80 chars`).
  - Tokenized TF-IDF / cosine similarity retriever returning top-K scored chunks (`k = 4`).
  - Deterministic persistence in `localStorage` (`day-01-doc-chat:v1`).

## Non-Functional Requirements
- Works cleanly on **Node.js v26.15.1** with zero `node-gyp` / C++ compilation.
- TypeScript `strict: true`.
- Unit tests via Vitest covering chunking, similarity ranking, prompt building, and edge cases (empty docs, zero hits).
- All user inputs safely rendered as plain React text (no `dangerouslySetInnerHTML`).
