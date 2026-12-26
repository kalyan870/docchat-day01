import React from 'react';
import { tokenize } from '../lib/rag';

interface HighlightedExcerptProps {
  text: string;
  query: string;
  dark: boolean;
}

export const HighlightedExcerpt: React.FC<HighlightedExcerptProps> = ({
  text,
  query,
  dark,
}) => {
  const terms = Array.from(new Set(tokenize(query))).filter((t) => t.length >= 2);
  if (terms.length === 0) {
    return <>{text}</>;
  }

  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`\\b(${escaped.join('|')})\\b`, 'gi');
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, idx) => {
        const isMatch = terms.includes(part.toLowerCase());
        if (!isMatch) {
          return <React.Fragment key={idx}>{part}</React.Fragment>;
        }
        return (
          <mark
            key={idx}
            className={`rounded px-1 py-0.5 font-medium ${
              dark
                ? 'bg-sky-400/25 text-sky-200 ring-1 ring-sky-400/35'
                : 'bg-blue-100 text-blue-900 ring-1 ring-blue-300'
            }`}
          >
            {part}
          </mark>
        );
      })}
    </>
  );
};
