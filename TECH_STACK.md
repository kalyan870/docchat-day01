# Tech Stack (TECH_STACK.md)

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Lucide React
- **Local LLM Backend**: Ollama (`http://127.0.0.1:11434`, default `qwen3.5:4b`)
- **API Proxy**: Node.js built-in `http` server (`server/index.mjs`, port `3002`)
- **RAG Retrieval**: Pure TypeScript chunking + TF-IDF cosine similarity (`src/lib/rag.ts`)
- **Testing**: Vitest
- **Full-Stack Upgrade Path**: Swap `src/lib/rag.ts` store with ChromaDB (`chromadb` skill) or Neon `pgvector` + Clerk Auth + Resend + Vercel.
