# User Flows (USER_FLOWS.md)

1. Open DocChat → sample study notes are pre-loaded and Ollama models load automatically in the top bar.
2. Upload `.md`/`.txt`/`.csv`/`.json` files or paste text → chunks are indexed immediately in-memory and saved locally.
3. Ask a question → top 4 relevant chunks are retrieved, sent to Ollama `qwen3.5:4b`, and rendered with `[S1]`–`[S4]` source chips.
4. Click a citation chip to expand the exact source excerpt.
5. Switch Ollama models or export/clear the chat history.
