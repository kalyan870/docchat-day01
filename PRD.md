# Product Requirements Document (PRD) — Day 01: DocChat

## Product Name
**DocChat** (`day-01-doc-chat`) — Local-first "Chat with your docs" RAG workspace powered by **Ollama**.

## Problem Statement
Users want to drop in local notes, Markdown, TXT, JSON, or CSV documents and ask grounded questions with explicit source citations—running 100% locally via Ollama with zero paid API keys and zero C++ build-tool headaches.

## Core Goals
1. **Local Privacy**: All documents, chunks, search indexes, and chat messages stay strictly on this machine.
2. **Real Live LLM**: Connected directly to your running Ollama instance (`http://127.0.0.1:11434`), defaulting to `qwen3.5:4b` with a live model selector showing all locally installed Ollama models.
3. **Grounded RAG Answers**: Retrieve top matching document chunks using BM25/TF-IDF cosine scoring, inject numbered source snippets into the prompt, and render clickable citation pills below every answer.
4. **Zero-Friction Start**: Pre-loads a sample study notes document so the user can test immediately, plus drag-and-drop/file upload and folder-style multi-file selection.

## Functional Requirements
- Upload `.md`, `.txt`, `.csv`, `.json`, or `.log` files (multiple at once or via paste modal).
- View uploaded documents with chunk count, character size, and delete action.
- Ask questions in a calm chat interface; receive grounded answers with inline `[S1]`, `[S2]` source badges.
- Switch active local Ollama model dynamically from live `/api/tags`.
- Inspect retrieved source chunks right inside a collapsible citation panel.
- Clear chat history or export chat as Markdown.
