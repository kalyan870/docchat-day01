import { RetrievedSource } from '../types/doc';
import { tokenize } from './rag';

export interface AgentStep {
  agent: 'Planner' | 'Synthesizer' | 'Critic';
  durationMs: number;
  summary: string;
  status: 'ok' | 'warn';
}

export interface VerificationResult {
  steps: AgentStep[];
  groundingScore: number; // 0..100
  citedLabels: string[];
  missingLabels: string[];
}

/**
 * Agent 1 — Planner: decomposes the user's question into focused retrieval keywords.
 */
export function runPlannerAgent(question: string, sources: RetrievedSource[]): AgentStep {
  const start = performance.now();
  const keywords = tokenize(question).slice(0, 6);
  const topScore = sources[0]?.score ?? 0;
  return {
    agent: 'Planner',
    durationMs: Math.max(1, Math.round(performance.now() - start)),
    summary: `Extracted ${keywords.length} terms (${keywords.join(', ') || 'general'}) → retrieved ${sources.length} passage${sources.length === 1 ? '' : 's'} (top score ${topScore}).`,
    status: sources.length > 0 ? 'ok' : 'warn',
  };
}

/**
 * Agent 3 — Critic / Verifier: checks that every inline [S#] citation maps to a
 * real retrieved passage and measures factual lexical overlap against sources.
 */
export function runCriticAgent(
  answer: string,
  sources: RetrievedSource[],
  synthesisLatencyMs: number,
  providerLabel: string
): VerificationResult {
  const start = performance.now();
  const validLabels = new Set(sources.map((s) => s.label));
  const citedMatches = Array.from(answer.matchAll(/\[(S\d+(?:\s*,\s*S\d+)*)\]/g));
  const citedSet = new Set<string>();
  for (const m of citedMatches) {
    for (const lbl of m[1].split(/\s*,\s*/)) {
      citedSet.add(lbl);
    }
  }

  const citedLabels = Array.from(citedSet);
  const missingLabels = citedLabels.filter((l) => !validLabels.has(l));

  // Measure grounding: cited presence + token overlap against retrieved text
  const answerTokens = Array.from(new Set(tokenize(answer))).filter((t) => t.length >= 4);
  const corpusTokens = new Set(sources.flatMap((s) => tokenize(s.text)));
  const overlapCount = answerTokens.filter((t) => corpusTokens.has(t)).length;
  const overlapRatio = answerTokens.length > 0 ? overlapCount / answerTokens.length : 1;

  let score = Math.round(overlapRatio * 75 + (citedLabels.length > 0 ? 25 : 0));
  if (missingLabels.length > 0) score = Math.max(20, score - missingLabels.length * 20);
  score = Math.max(0, Math.min(100, score));

  const criticMs = Math.max(1, Math.round(performance.now() - start));

  const steps: AgentStep[] = [
    {
      agent: 'Synthesizer',
      durationMs: Math.round(synthesisLatencyMs),
      summary: `Generated grounded answer via ${providerLabel} (~${Math.max(1, Math.round(answer.length / 4))} output tokens).`,
      status: 'ok',
    },
    {
      agent: 'Critic',
      durationMs: criticMs,
      summary:
        missingLabels.length === 0
          ? `Verified ${citedLabels.length} citation${citedLabels.length === 1 ? '' : 's'} · ${score}% grounding score.`
          : `Flagged unknown citation(s): ${missingLabels.join(', ')} · ${score}% grounding score.`,
      status: missingLabels.length === 0 && score >= 50 ? 'ok' : 'warn',
    },
  ];

  return { steps, groundingScore: score, citedLabels, missingLabels };
}
