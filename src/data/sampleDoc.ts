import { chunkText } from '../lib/rag';
import { LocalDocument } from '../types/doc';

const SAMPLE_CONTENT = `# 30-Day AI Roadmap — Study Notes

## The Three Tracks
1. AI Apps & RAG (Days 01–10): AnythingLLM, Open WebUI, Resume-Matcher, Meetily, Khoj, WrenAI, GraphRAG, LightRAG, RAGFlow, Deep Research.
2. AI Agents (Days 11–25): GPT-Researcher, STORM, Social Media Agent, AI Hedge Fund, TradingAgents, RealtimeVoiceChat, DBHub (MCP), PR-Agent, Aider, Open-Lovable, MoneyPrinterTurbo, Paper2Code, AI-Scientist, DeerFlow, OpenHands.
3. From Scratch (Days 26–30): LLMs-from-scratch, llm.c, Open-R1, nano-vllm, nanochat.

## Local Ollama Models Installed
- qwen3.5:4b (default model for Day 01 DocChat)
- qwen3.5:4b-omb-64k (extended 64k context variant)
- medgemma2:e4b (medical domain model)
- nemotron-3.5-bolt:e2b (compact fast model)

## RAG Architecture Notes
Every query follows four steps: split documents into overlapping chunks, score chunks with TF-IDF cosine similarity, pass the top 4 chunks into the system prompt, and cite sources inline with [S1]–[S4].`;

export const INITIAL_DOCUMENTS: LocalDocument[] = [
  {
    id: 'sample-roadmap-notes',
    name: 'ai-roadmap-notes.md',
    content: SAMPLE_CONTENT,
    chunkCount: chunkText(SAMPLE_CONTENT).length,
    charCount: SAMPLE_CONTENT.length,
    createdAt: '2026-12-26T00:00:00.000Z',
  },
];
