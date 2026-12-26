import { describe, expect, it } from 'vitest';
import { runTenKBenchmark } from '../src/lib/scaleIndex';

describe('10K Scale BM25 Inverted Index', () => {
  it('indexes and queries 10,000 documents cleanly', () => {
    const report = runTenKBenchmark([], 'gpu batching token throughput', 10000);
    expect(report.docCount).toBe(10000);
    expect(report.uniqueTerms).toBeGreaterThan(10);
    expect(report.topHits.length).toBeGreaterThan(0);
    expect(report.queryMs).toBeLessThan(200);
  });
});
