import { LocalDocument, RetrievedSource } from '../types/doc';
import { tokenize } from './rag';

export function buildFollowUpQuestions(
  query: string,
  sources: RetrievedSource[],
  documents: LocalDocument[]
): string[] {
  const querySet = new Set(tokenize(query));
  const counts = new Map<string, number>();

  for (const s of sources) {
    for (const tok of tokenize(s.text)) {
      if (tok.length < 4 || querySet.has(tok)) continue;
      if (/^\d+$/.test(tok)) continue;
      counts.set(tok, (counts.get(tok) ?? 0) + 1);
    }
  }

  const topTerms = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([term]) => term);

  const suggestions: string[] = [];
  if (topTerms.length > 0) {
    suggestions.push(`Explain more about ${topTerms[0]} from my notes`);
  }
  if (sources.length > 0) {
    suggestions.push(`List key takeaways from ${sources[0].documentName}`);
  }
  if (documents.length > 1) {
    suggestions.push(`Compare ${documents[0].name} and ${documents[1].name}`);
  } else if (topTerms[1]) {
    suggestions.push(`How does ${topTerms[1]} relate to this?`);
  }

  return Array.from(new Set(suggestions)).slice(0, 3);
}
