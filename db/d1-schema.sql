-- Day 01 DocChat — Cloudflare D1 (SQLite) Schema
-- Apply with: wrangler d1 execute docchat-db --file=./db/d1-schema.sql

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL DEFAULT 'local', -- Verified Cloudflare Access JWT email
  name TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'file', -- 'file' | 'note' | 'url'
  source_url TEXT,
  r2_object_key TEXT,                       -- Cloudflare R2 object key
  content TEXT NOT NULL,
  char_count INTEGER NOT NULL DEFAULT 0,
  chunk_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_documents_user ON documents(user_email);

CREATE TABLE IF NOT EXISTS document_chunks (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL,
  user_email TEXT NOT NULL DEFAULT 'local',
  chunk_index INTEGER NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_chunks_doc ON document_chunks(document_id);

CREATE TABLE IF NOT EXISTS chat_messages (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL DEFAULT 'local',
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  provider TEXT,
  model TEXT,
  latency_ms INTEGER,
  sources_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_messages_user ON chat_messages(user_email);
