# Day 01 — DocChat (Local Ollama RAG)

<!-- live-demo:start -->
[![Live Demo](https://img.shields.io/badge/LIVE_DEMO-Open_App-087F6D?style=for-the-badge)](https://docchat-day01.vercel.app)

🌐 **Live App:** [https://docchat-day01.vercel.app](https://docchat-day01.vercel.app)

<!-- live-demo:end -->


A clean, local-first **Chat with your docs** workspace built for Day 01 of the 30-Day AI Builders Hub. Powered directly by your running **Ollama** models (`qwen3.5:4b` default) with zero paid API keys.

## Quickstart
```bash
npm install
npm run start:all
```
- UI: `http://127.0.0.1:5174`
- Local Ollama Proxy API: `http://127.0.0.1:3002`

## Scripts
- `npm run dev` — Start Vite frontend (`:5174`)
- `npm run dev:api` — Start Node Ollama proxy (`:3002`)
- `npm test` — Run Vitest unit tests
- `npm run build` — Type-check and build production bundle
