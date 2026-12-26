# Architecture (ARCHITECTURE.md)

```mermaid
flowchart LR
    User["User (Upload / Paste / Ask)"] --> UI["React UI (:5174)"]
    UI --> RAG["Pure TS RAG Engine (Chunk + TF-IDF Cosine)"]
    RAG --> Store["localStorage (Docs & Chat)"]
    RAG --> API["Node Proxy (:3002)"]
    API --> Ollama["Local Ollama (:11434, qwen3.5:4b)"]
    Ollama --> API --> UI
```
