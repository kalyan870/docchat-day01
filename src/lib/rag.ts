import { DocumentChunk, LocalDocument, RetrievedSource } from '../types/doc';

const STOP_WORDS = new Set([
  'the', 'is', 'in', 'at', 'of', 'on', 'and', 'or', 'to', 'a', 'an', 'for',
  'with', 'by', 'as', 'from', 'that', 'this', 'it', 'are', 'be', 'was', 'were',
  'can', 'will', 'would', 'should', 'what', 'which', 'how', 'who', 'where', 'when',
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((tok) => tok.length > 1 && !STOP_WORDS.has(tok));
}

export function chunkText(text: string, chunkSize = 500, overlap = 80): string[] {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];
  if (cleaned.length <= chunkSize) return [cleaned];

  const chunks: string[] = [];
  let start = 0;

  while (start < cleaned.length) {
    let end = Math.min(start + chunkSize, cleaned.length);
    if (end < cleaned.length) {
      const lastNewline = cleaned.lastIndexOf('\n', end);
      const lastSpace = cleaned.lastIndexOf(' ', end);
      if (lastNewline > start + chunkSize * 0.6) {
        end = lastNewline;
      } else if (lastSpace > start + chunkSize * 0.6) {
        end = lastSpace;
      }
    }

    const slice = cleaned.slice(start, end).trim();
    if (slice) chunks.push(slice);
    if (end >= cleaned.length) break;
    start = Math.max(start + 1, end - overlap);
  }

  return chunks;
}

export function indexDocuments(documents: LocalDocument[]): DocumentChunk[] {
  const all: DocumentChunk[] = [];
  for (const doc of documents) {
    const pieces = chunkText(doc.content);
    pieces.forEach((text, index) => {
      all.push({
        id: `${doc.id}::${index}`,
        documentId: doc.id,
        documentName: doc.name,
        chunkIndex: index,
        text,
      });
    });
  }
  return all;
}

function termFrequencies(tokens: string[]): Map<string, number> {
  const tf = new Map<string, number>();
  for (const token of tokens) {
    tf.set(token, (tf.get(token) ?? 0) + 1);
  }
  return tf;
}

export function retrieveTopChunks(
  query: string,
  chunks: DocumentChunk[],
  topK = 4
): RetrievedSource[] {
  const queryTokens = tokenize(query);
  if (queryTokens.length === 0 || chunks.length === 0) return [];

  const docCount = chunks.length;
  const chunkTokens = chunks.map((chunk) => tokenize(chunk.text));
  const docFreq = new Map<string, number>();

  for (const tokens of chunkTokens) {
    for (const unique of new Set(tokens)) {
      docFreq.set(unique, (docFreq.get(unique) ?? 0) + 1);
    }
  }

  const idf = (term: string) =>
    Math.log((docCount + 1) / ((docFreq.get(term) ?? 0) + 1)) + 1;

  const queryTf = termFrequencies(queryTokens);
  let queryNorm = 0;
  const queryVec = new Map<string, number>();
  for (const [term, count] of queryTf.entries()) {
    const weight = count * idf(term);
    queryVec.set(term, weight);
    queryNorm += weight * weight;
  }
  queryNorm = Math.sqrt(queryNorm);
  if (queryNorm === 0) return [];

  const scored = chunks
    .map((chunk, i) => {
      const tf = termFrequencies(chunkTokens[i]);
      let dot = 0;
      let norm = 0;
      for (const [term, count] of tf.entries()) {
        const w = count * idf(term);
        norm += w * w;
        const qw = queryVec.get(term);
        if (qw) dot += w * qw;
      }
      const denom = Math.sqrt(norm) * queryNorm;
      const score = denom === 0 ? 0 : dot / denom;
      return { chunk, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);

  return scored.map((item, idx) => ({
    label: `S${idx + 1}`,
    documentId: item.chunk.documentId,
    documentName: item.chunk.documentName,
    chunkIndex: item.chunk.chunkIndex,
    score: Number(item.score.toFixed(3)),
    text: item.chunk.text,
  }));
}

export function isGreeting(query: string): boolean {
  const cleaned = query.toLowerCase().trim().replace(/[!.,?]/g, '');
  return /^(hi|hello|hey|good morning|good afternoon|good evening|yo)$/.test(cleaned);
}

export function buildGroundedSystemPrompt(
  sources: RetrievedSource[],
  documentNames: string[] = []
): string {
  if (sources.length === 0) {
    const listText =
      documentNames.length > 0
        ? `Currently indexed documents: ${documentNames.join(', ')}.`
        : 'No documents are indexed yet.';
    return [
      'You are DocChat, a calm, accurate local assistant.',
      listText,
      'If the user greets you, greet them back briefly and tell them what documents they can ask about.',
      'For factual questions with no matching document excerpts, state clearly that the answer was not found in their uploaded documents.',
    ].join('\n');
  }

  const contextBlock = sources
    .map(
      (s) =>
        `[${s.label}] Source: ${s.documentName} (chunk ${s.chunkIndex + 1})\n${s.text}`
    )
    .join('\n\n---\n\n');

  return [
    'You are DocChat, a concise, accurate assistant that answers strictly from the provided document sources.',
    'Cite every factual claim inline using bracketed source labels such as [S1] or [S2].',
    'If the sources do not contain the answer, say so plainly without inventing details.',
    '',
    'SOURCES:',
    contextBlock,
  ].join('\n');
}

export function buildOfflineExtractiveAnswer(
  query: string,
  sources: RetrievedSource[],
  documents: LocalDocument[]
): string {
  if (isGreeting(query)) {
    const names = documents.map((d) => d.name).join(', ');
    return documents.length > 0
      ? `Hello. I am running in Offline Extractive mode and can search your ${documents.length} indexed document(s): ${names}. Ask a specific question or click a document name.`
      : 'Hello. Upload a file, paste a note, or add a URL in the sidebar to start querying your documents.';
  }

  if (sources.length === 0) {
    if (documents.length === 0) {
      return 'No documents are indexed yet. Upload a file, paste notes, or add a website URL first.';
    }
    const overview = documents
      .slice(0, 5)
      .map((d) => `- ${d.name} (${d.chunkCount} chunks)`)
      .join('\n');
    return `No exact chunk matched that query in Offline mode. Indexed documents:\n${overview}\n\nTry asking with keywords from these documents, or switch to an LLM provider in Settings.`;
  }

  const bullets = sources
    .map((s) => `- [${s.label}] **${s.documentName}** (score ${s.score}): ${s.text.slice(0, 260).replace(/\n+/g, ' ')}`)
    .join('\n\n');
  return `Top matching excerpts retrieved directly from your documents (Offline Extractive mode):\n\n${bullets}`;
}
