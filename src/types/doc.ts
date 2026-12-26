export type ProviderId = 'auto' | 'gemini' | 'openrouter' | 'ollama' | 'openai' | 'offline';

export interface ProviderInfo {
  id: ProviderId;
  label: string;
  available: boolean;
  requiresKey: boolean;
  models: string[];
  defaultModel: string;
}

export interface LocalDocument {
  id: string;
  name: string;
  content: string;
  chunkCount: number;
  charCount: number;
  sourceUrl?: string;
  createdAt: string;
}

export interface DocumentChunk {
  id: string;
  documentId: string;
  documentName: string;
  chunkIndex: number;
  text: string;
}

export interface RetrievedSource {
  label: string;
  documentId: string;
  documentName: string;
  chunkIndex: number;
  score: number;
  text: string;
}

export interface AgentTraceStep {
  agent: 'Planner' | 'Synthesizer' | 'Critic';
  durationMs: number;
  summary: string;
  status: 'ok' | 'warn';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: RetrievedSource[];
  model?: string;
  provider?: ProviderId;
  latencyMs?: number;
  groundingScore?: number;
  agentSteps?: AgentTraceStep[];
  createdAt: string;
  error?: boolean;
}
