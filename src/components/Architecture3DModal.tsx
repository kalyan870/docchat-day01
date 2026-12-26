import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Box, RotateCcw, X } from 'lucide-react';

interface Architecture3DModalProps {
  open: boolean;
  onClose: () => void;
  docCount: number;
  chunkCount: number;
  charCount: number;
  liveProvidersCount: number;
  messageCount: number;
  dark: boolean;
}

interface LayerSpec {
  id: string;
  step: string;
  title: string;
  subtitle: string;
  detail: string;
  color: string;
  border: string;
  badge: string;
}

export const Architecture3DModal: React.FC<Architecture3DModalProps> = ({
  open,
  onClose,
  docCount,
  chunkCount,
  charCount,
  liveProvidersCount,
  messageCount,
  dark,
}) => {
  const [rotX, setRotX] = useState(56);
  const [rotZ, setRotZ] = useState(-34);
  const [exploded, setExploded] = useState(true);
  const [activeLayer, setActiveLayer] = useState<string>('router');
  const dragRef = useRef<{ dragging: boolean; x: number; y: number }>({
    dragging: false,
    x: 0,
    y: 0,
  });

  useEffect(() => {
    if (!open) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      if (!dragRef.current.dragging) {
        setRotZ((prev) => prev + dt * 10);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const layers: LayerSpec[] = [
    {
      id: 'output',
      step: '05',
      title: 'Grounded Answer & Citations',
      subtitle: `${messageCount} messages in session`,
      detail:
        'Streams formatted markdown, inline code chips, and clickable [S1]–[S4] citation badges linked straight to the Source Inspector.',
      color: 'from-emerald-500/25 to-teal-500/20',
      border: 'border-emerald-400/50',
      badge: 'text-emerald-300',
    },
    {
      id: 'router',
      step: '04',
      title: 'Smart Multi-LLM Router',
      subtitle: `${liveProvidersCount} live providers ready`,
      detail:
        'Routes through Auto failover: Google Gemini (gemini-3.5-flash-lite, ~0.8s) → OpenRouter → local Ollama (qwen3.5:4b) → Offline Extractive mode.',
      color: 'from-indigo-500/30 to-violet-500/20',
      border: 'border-indigo-400/50',
      badge: 'text-indigo-300',
    },
    {
      id: 'vector',
      step: '03',
      title: 'TF-IDF Vector Index',
      subtitle: 'Top-4 cosine ranking',
      detail:
        'Scores every chunk with inverse document frequency and cosine similarity directly in-memory so retrieval takes under 5ms.',
      color: 'from-sky-500/25 to-blue-500/20',
      border: 'border-sky-400/50',
      badge: 'text-sky-300',
    },
    {
      id: 'chunker',
      step: '02',
      title: 'Overlapping Chunker',
      subtitle: `${chunkCount} indexed chunks`,
      detail:
        'Splits files, pasted notes, and Firecrawl-scraped web pages into 500-character slices with 80-character overlap to preserve context.',
      color: 'from-cyan-500/25 to-sky-500/20',
      border: 'border-cyan-400/50',
      badge: 'text-cyan-300',
    },
    {
      id: 'folder',
      step: '01',
      title: '3D Document Library',
      subtitle: `${docCount} docs · ${charCount.toLocaleString()} chars`,
      detail:
        'Ingests local .md, .txt, .csv, .json files, pasted notes, and URLs via Firecrawl or the built-in zero-key HTML-to-Markdown scraper.',
      color: 'from-blue-600/30 to-indigo-600/25',
      border: 'border-blue-400/50',
      badge: 'text-blue-300',
    },
  ];

  const selected = layers.find((l) => l.id === activeLayer) ?? layers[1];
  const gap = exploded ? 56 : 16;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="3D RAG Pipeline Explorer"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border shadow-2xl ${
          dark
            ? 'border-white/[0.12] bg-[#0B101B]/95 text-slate-100'
            : 'border-slate-200 bg-white text-slate-900'
        }`}
      >
        {/* Header */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 border-b px-6 py-4 ${
            dark ? 'border-white/[0.08]' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-400 to-indigo-600 text-white">
              <Box className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">How DocChat Works — Interactive 3D Pipeline</h2>
              <p className={`text-[11px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                Drag anywhere on the stage to orbit in 3D, or click any floating layer to inspect
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setExploded((v) => !v)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                dark
                  ? 'border-white/[0.12] bg-white/[0.06] hover:bg-white/[0.12]'
                  : 'border-slate-200 bg-slate-100 hover:bg-slate-200'
              }`}
            >
              {exploded ? 'Collapse' : 'Explode'}
            </button>
            <button
              type="button"
              onClick={() => {
                setRotX(56);
                setRotZ(-34);
                setExploded(true);
              }}
              title="Reset camera"
              className={`rounded-lg border p-1.5 transition-colors ${
                dark
                  ? 'border-white/[0.12] bg-white/[0.06] hover:bg-white/[0.12]'
                  : 'border-slate-200 bg-slate-100 hover:bg-slate-200'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close 3D explorer"
              className="rounded-lg p-1.5 text-slate-400 hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Split Stage: Interactive 3D Canvas + Layer Details */}
        <div className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12">
          <div
            onPointerDown={(e) => {
              dragRef.current = { dragging: true, x: e.clientX, y: e.clientY };
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (!dragRef.current.dragging) return;
              const dx = e.clientX - dragRef.current.x;
              const dy = e.clientY - dragRef.current.y;
              dragRef.current = { dragging: true, x: e.clientX, y: e.clientY };
              setRotZ((prev) => prev + dx * 0.45);
              setRotX((prev) => Math.max(15, Math.min(82, prev - dy * 0.35)));
            }}
            onPointerUp={() => {
              dragRef.current.dragging = false;
            }}
            className="relative flex min-h-[380px] cursor-grab select-none items-center justify-center overflow-hidden bg-[#070A12] p-8 active:cursor-grabbing lg:col-span-8"
            style={{
              perspective: '1200px',
              backgroundImage:
                'radial-gradient(ellipse 70% 55% at 50% 50%, rgba(56,189,248,0.16), transparent 65%), radial-gradient(ellipse 40% 35% at 75% 25%, rgba(99,102,241,0.18), transparent 65%)',
            }}
          >
            {/* 3D Perspective Stage */}
            <div
              className="relative h-64 w-64 sm:h-72 sm:w-72"
              style={{
                transformStyle: 'preserve-3d',
                transform: `rotateX(${rotX}deg) rotateZ(${rotZ}deg)`,
                transition: dragRef.current.dragging ? 'none' : 'transform 0.16s ease-out',
              }}
            >
              {/* 3D Perspective Grid Floor beneath Layer 01 */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-12 rounded-3xl border border-sky-400/15"
                style={{
                  transform: `translateZ(${-2 * gap - 36}px)`,
                  backgroundImage:
                    'linear-gradient(to right, rgba(56,189,248,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(56,189,248,0.12) 1px, transparent 1px)',
                  backgroundSize: '28px 28px',
                  boxShadow: 'inset 0 0 60px rgba(7,10,18,0.85)',
                }}
              />

              {/* Glowing central data spine + rising photon orbs */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-400 shadow-[0_0_28px_10px_rgba(56,189,248,0.45)]"
                style={{ transform: `translate(-50%, -50%) translateZ(${-2 * gap - 18}px)` }}
              />
              {[0, 0.9, 1.8].map((delay) => (
                <div
                  key={`orb-${delay}`}
                  aria-hidden="true"
                  className="photon-orb pointer-events-none absolute left-1/2 top-1/2 h-3 w-3 rounded-full bg-sky-300 shadow-[0_0_18px_6px_rgba(56,189,248,0.8)]"
                  style={{ animationDelay: `${delay}s` }}
                />
              ))}

              {/* 4 vertical corner laser guide rails anchored at exact corners */}
              {[
                { left: '16px', top: '16px' },
                { left: 'calc(100% - 16px)', top: '16px' },
                { left: '16px', top: 'calc(100% - 16px)' },
                { left: 'calc(100% - 16px)', top: 'calc(100% - 16px)' },
              ].map((pos, idx) => (
                <div
                  key={`pillar-${idx}`}
                  aria-hidden="true"
                  className="pointer-events-none absolute origin-left rounded-full"
                  style={{
                    ...pos,
                    width: `${gap * 4}px`,
                    height: '2px',
                    transform: `translateZ(${-2 * gap}px) rotateY(-90deg)`,
                    background:
                      'linear-gradient(to right, rgba(56,189,248,0.45), rgba(99,102,241,0.9), rgba(52,211,153,0.75))',
                    boxShadow: '0 0 8px rgba(56,189,248,0.45)',
                  }}
                />
              ))}

              {layers.map((layer, index) => {
                const zOffset = (layers.length - 1 - index - 2) * gap;
                const isSelected = layer.id === selected.id;
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveLayer(layer.id);
                    }}
                    style={{
                      transform: `translateZ(${zOffset}px) ${isSelected ? 'scale(1.04)' : 'scale(1)'}`,
                      transition: 'transform 0.35s cubic-bezier(0.22,1,0.36,1), box-shadow 0.25s ease',
                    }}
                    className={`absolute inset-0 flex flex-col justify-between rounded-2xl border bg-gradient-to-br p-4 text-left backdrop-blur-md ${layer.color} ${layer.border} ${
                      isSelected
                        ? 'ring-2 ring-white/50 shadow-[0_20px_50px_rgba(56,189,248,0.35)]'
                        : 'opacity-85 hover:opacity-100 shadow-[0_12px_30px_rgba(0,0,0,0.45)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`font-mono text-[11px] font-semibold ${layer.badge}`}>
                        LAYER {layer.step}
                      </span>
                      <span className="h-2 w-2 rounded-full bg-white/70" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-white">{layer.title}</p>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-200/90">
                        {layer.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Layer Inspector */}
          <div
            className={`flex flex-col justify-between border-t p-6 lg:col-span-4 lg:border-l lg:border-t-0 ${
              dark ? 'border-white/[0.08]' : 'border-slate-200'
            }`}
          >
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {layers.map((layer) => (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => setActiveLayer(layer.id)}
                    className={`rounded-md px-2 py-1 font-mono text-[11px] font-medium transition-colors ${
                      layer.id === selected.id
                        ? 'bg-blue-600 text-white'
                        : dark
                          ? 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12]'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {layer.step}
                  </button>
                ))}
              </div>

              <div className="space-y-2 pt-2">
                <p className="font-mono text-xs text-sky-400">Layer {selected.step}</p>
                <h3 className="text-lg font-semibold leading-snug">{selected.title}</h3>
                <p className={`font-mono text-xs ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {selected.subtitle}
                </p>
                <p className={`pt-2 text-sm leading-relaxed ${dark ? 'text-slate-300' : 'text-slate-600'}`}>
                  {selected.detail}
                </p>

                <div className="grid grid-cols-2 gap-2 pt-3">
                  <div className={`rounded-xl border p-2.5 ${dark ? 'border-white/[0.08] bg-white/[0.03]' : 'border-slate-200 bg-slate-50'}`}>
                    <p className={`text-[10px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>Avg latency</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-emerald-400">~0.8–1.3s</p>
                  </div>
                  <div className={`rounded-xl border p-2.5 ${dark ? 'border-white/[0.08] bg-white/[0.03]' : 'border-slate-200 bg-slate-50'}`}>
                    <p className={`text-[10px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>Indexed</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-sky-400">{chunkCount} chunks</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
