import React from 'react';
import { RetrievedSource } from '../types/doc';

interface RichTextProps {
  text: string;
  sources?: RetrievedSource[];
  dark: boolean;
  onSelectSource?: (index: number) => void;
}

function renderInline(
  line: string,
  sources: RetrievedSource[],
  dark: boolean,
  onSelectSource?: (index: number) => void
): React.ReactNode[] {
  // Tokenize bold (**...**), inline code (`...`), and single or multi citations ([S1] or [S1, S3])
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[S\d+(?:\s*,\s*S\d+)*\])/g;
  const parts = line.split(pattern);

  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold">
          {renderInline(part.slice(2, -2), sources, dark, onSelectSource)}
        </strong>
      );
    }

    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className={`rounded-md border px-1.5 py-0.5 font-mono text-[12px] transition-colors ${
            dark
              ? 'border-white/[0.08] bg-white/[0.07] text-sky-200 hover:border-sky-400/40'
              : 'border-slate-200 bg-slate-100 text-slate-800'
          }`}
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    const multiCiteMatch = part.match(/^\[(S\d+(?:\s*,\s*S\d+)*)\]$/);
    if (multiCiteMatch) {
      const labels = multiCiteMatch[1].split(/\s*,\s*/);
      return (
        <span key={idx} className="inline-flex flex-wrap items-center gap-0.5 align-baseline">
          {labels.map((label) => {
            const sourceIndex = sources.findIndex((s) => s.label === label);
            return (
              <button
                key={`${idx}-${label}`}
                type="button"
                onClick={() => {
                  if (sourceIndex >= 0 && onSelectSource) onSelectSource(sourceIndex);
                }}
                title={
                  sourceIndex >= 0
                    ? `Inspect ${sources[sourceIndex].documentName} (chunk ${sources[sourceIndex].chunkIndex + 1})`
                    : `Source ${label}`
                }
                className={`mx-0.5 inline-flex items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium transition-all active:scale-95 ${
                  dark
                    ? 'border-sky-400/30 bg-sky-500/15 text-sky-300 hover:border-sky-300/70 hover:bg-sky-500/25 hover:shadow-[0_0_10px_rgba(56,189,248,0.35)]'
                    : 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                }`}
              >
                {label}
              </button>
            );
          })}
        </span>
      );
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const RichText: React.FC<RichTextProps> = ({
  text,
  sources = [],
  dark,
  onSelectSource,
}) => {
  const lines = text.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let listItems: React.ReactNode[] = [];

  const flushList = (key: string) => {
    if (listItems.length > 0) {
      blocks.push(
        <ul key={key} className="my-2.5 space-y-1.5 pl-4 list-disc marker:text-slate-400">
          {listItems}
        </ul>
      );
      listItems = [];
    }
  };

  lines.forEach((rawLine, i) => {
    const line = rawLine.trim();
    const bulletMatch = line.match(/^[-*]\s+(.*)$/);
    if (bulletMatch) {
      listItems.push(
        <li key={`li-${i}`} className="leading-relaxed">
          {renderInline(bulletMatch[1], sources, dark, onSelectSource)}
        </li>
      );
      return;
    }

    flushList(`ul-${i}`);

    if (!line) {
      return;
    }

    const headingMatch = line.match(/^#{1,3}\s+(.*)$/);
    if (headingMatch) {
      blocks.push(
        <h3 key={`h-${i}`} className="mt-3 mb-1 text-sm font-semibold">
          {renderInline(headingMatch[1], sources, dark, onSelectSource)}
        </h3>
      );
      return;
    }

    blocks.push(
      <p key={`p-${i}`} className="my-2 leading-relaxed first:mt-0 last:mb-0">
        {renderInline(line, sources, dark, onSelectSource)}
      </p>
    );
  });

  flushList('ul-end');

  return <div className="text-[14px] leading-relaxed">{blocks}</div>;
};
