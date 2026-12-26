# API Documentation (API_DOCUMENTATION.md)

## `GET /api/health`
Returns proxy health and configured Ollama base URL.

## `GET /api/models`
Proxies `GET {OLLAMA_BASE_URL}/api/tags` and returns `{ models: string[] }`.

## `POST /api/chat`
Request:
```json
{
  "model": "qwen3.5:4b",
  "messages": [
    { "role": "system", "content": "..." },
    { "role": "user", "content": "..." }
  ]
}
```
Response `200 OK`: `{ "model": string, "message": { "role": "assistant", "content": string } }`.
