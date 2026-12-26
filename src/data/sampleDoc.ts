import { chunkText } from '../lib/rag';
import { LocalDocument } from '../types/doc';

const SAMPLE_CONTENT = `# DocChat — Quick Start Guide

## Supported Inputs
- **PDF & Text Uploads:** Drop or select .pdf, .md, .txt, .csv, or .json files directly in the Library panel.
- **Website URLs:** Click URL to extract readable content from any public webpage automatically.
- **Pasted Notes:** Click Paste to save meeting notes, documentation snippets, or drafts right into your library.

## Smart Citation Retrieval
Every question splits your documents into overlapping chunks, ranks the most relevant passages using TF-IDF cosine similarity, and cites exact source passages inline with clickable [S1]–[S4] chips. Click any chip to inspect the highlighted excerpt in the Source Inspector.

## Interactive 3D Views
- **3D Flow:** Open the interactive 5-layer pipeline explorer to inspect how indexing, retrieval, and model failover work together.
- **Graph:** Open the continuous 3D Knowledge Constellation to explore how your documents connect through shared topics.`;

export const INITIAL_DOCUMENTS: LocalDocument[] = [
  {
    id: 'sample-welcome-guide',
    name: 'welcome-guide.md',
    content: SAMPLE_CONTENT,
    chunkCount: chunkText(SAMPLE_CONTENT).length,
    charCount: SAMPLE_CONTENT.length,
    createdAt: '2026-12-26T00:00:00.000Z',
  },
];
