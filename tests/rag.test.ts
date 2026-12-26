import { describe, expect, it } from 'vitest';
import {
  buildGroundedSystemPrompt,
  buildOfflineExtractiveAnswer,
  chunkText,
  indexDocuments,
  isGreeting,
  retrieveTopChunks,
} from '../src/lib/rag';
import { buildFollowUpQuestions } from '../src/lib/followups';
import { LocalDocument } from '../src/types/doc';

describe('Day 01 DocChat RAG engine', () => {
  const docs: LocalDocument[] = [
    {
      id: 'd1',
      name: 'rag.md',
      content:
        'Retrieval-augmented generation splits documents into overlapping chunks and ranks them using TF-IDF cosine similarity before prompting Ollama.',
      chunkCount: 1,
      charCount: 140,
      createdAt: '2026-12-26T00:00:00.000Z',
    },
    {
      id: 'd2',
      name: 'models.md',
      content:
        'Local Ollama models installed include qwen3.5:4b for daily chat and medgemma2:e4b for medical tasks.',
      chunkCount: 1,
      charCount: 98,
      createdAt: '2026-12-26T00:00:00.000Z',
    },
  ];

  it('splits long text into overlapping chunks', () => {
    const longText = 'word '.repeat(260).trim();
    const chunks = chunkText(longText, 300, 50);
    expect(chunks.length).toBeGreaterThan(3);
  });

  it('retrieves the most relevant document chunk first', () => {
    const chunks = indexDocuments(docs);
    const hits = retrieveTopChunks('Which Ollama models are installed?', chunks, 2);
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].documentName).toBe('models.md');
    expect(hits[0].label).toBe('S1');
  });

  it('builds a grounded system prompt with citations', () => {
    const chunks = indexDocuments(docs);
    const hits = retrieveTopChunks('TF-IDF cosine similarity', chunks, 1);
    const prompt = buildGroundedSystemPrompt(hits);
    expect(prompt).toContain('[S1]');
    expect(prompt).toContain('rag.md');
  });

  it('detects greetings and answers cleanly in offline extractive mode', () => {
    expect(isGreeting('hi')).toBe(true);
    expect(isGreeting('read the documents')).toBe(false);
    const greetingAnswer = buildOfflineExtractiveAnswer('hi', [], docs);
    expect(greetingAnswer).toContain('Offline Extractive mode');
    expect(greetingAnswer).toContain('rag.md');

    const chunks = indexDocuments(docs);
    const hits = retrieveTopChunks('qwen3.5:4b', chunks, 1);
    const offlineHit = buildOfflineExtractiveAnswer('qwen3.5:4b', hits, docs);
    expect(offlineHit).toContain('[S1]');
    expect(offlineHit).toContain('models.md');
  });

  it('builds context-aware follow-up question suggestions', () => {
    const chunks = indexDocuments(docs);
    const hits = retrieveTopChunks('Ollama models', chunks, 2);
    const followUps = buildFollowUpQuestions('Ollama models', hits, docs);
    expect(followUps.length).toBeGreaterThan(0);
    expect(followUps.length).toBeLessThanOrEqual(3);
  });
});
