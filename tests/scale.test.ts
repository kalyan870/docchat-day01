import { describe, expect, it } from 'vitest';
import { runTenKBenchmark } from '../src/lib/scaleIndex';
import { runCriticAgent, runPlannerAgent } from '../src/lib/multiAgent';
import { RetrievedSource } from '../src/types/doc';

describe('10K Scale BM25 Inverted Index', () => {
  it('indexes and queries 10,000 documents cleanly', () => {
    const report = runTenKBenchmark([], 'gpu batching token throughput', 10000);
    expect(report.docCount).toBe(10000);
    expect(report.uniqueTerms).toBeGreaterThan(10);
    expect(report.topHits.length).toBeGreaterThan(0);
    expect(report.queryMs).toBeLessThan(200);
  });
});

describe('Multi-Agent RAG Verification Pipeline', () => {
  const sampleSources: RetrievedSource[] = [
    {
      label: 'S1',
      documentId: 'doc-1',
      documentName: 'welcome-guide.md',
      chunkIndex: 0,
      score: 0.42,
      text: 'DocChat supports PDF uploads, URL scraping, and grounded inline citations with clickable chips.',
    },
  ];

  it('produces planner trace and verifies valid inline citations', () => {
    const planner = runPlannerAgent('How do citations work?', sampleSources);
    expect(planner.agent).toBe('Planner');
    expect(planner.status).toBe('ok');

    const result = runCriticAgent(
      'DocChat supports grounded inline citations with clickable chips [S1].',
      sampleSources,
      450,
      'gemini'
    );
    expect(result.citedLabels).toEqual(['S1']);
    expect(result.missingLabels).toEqual([]);
    expect(result.groundingScore).toBeGreaterThanOrEqual(70);
    expect(result.steps.map((s) => s.agent)).toEqual(['Synthesizer', 'Critic']);
  });

  it('flags hallucinated citation labels', () => {
    const result = runCriticAgent('Unsupported claim [S9].', sampleSources, 300, 'gemini');
    expect(result.missingLabels).toEqual(['S9']);
    expect(result.steps[1].status).toBe('warn');
  });
});
