# Database Schema (DATABASE_SCHEMA.md)

Local MVP persists versioned JSON in `localStorage` (`day-01-doc-chat:v1`). Future Neon PostgreSQL + `pgvector` schema:
- `documents (id, user_id, name, content, created_at)`
- `chunks (id, document_id, chunk_index, content, embedding vector(768))`
- `messages (id, user_id, role, content, sources_json, model, created_at)`
