import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Cpu, Database, Gauge, Play, ShieldCheck, X } from 'lucide-react';
import { BenchmarkReport, runTenKBenchmark } from '../lib/scaleIndex';
import { ChatMessage, LocalDocument } from '../types/doc';

interface ScaleLabModalProps {
  open: boolean;
  onClose: () => void;
  documents: LocalDocument[];
  messages: ChatMessage[];
  dark: boolean;
}

export const ScaleLabModal: React.FC<ScaleLabModalProps> = ({
  open,
  onClose,
  documents,
  messages,
  dark,
}) => {
  const [bench, setBench] = useState<BenchmarkReport | null>(null);
  const [benchQuery, setBenchQuery] = useState('gpu batching token throughput bm25 ranking');
  const [running, setRunning] = useState(false);

  // Inference cost & GPU utilization simulator (exact numbers from reference video)
  const [dailyRequests, setDailyRequests] = useState(5000);
  const [tokensPerReply, setTokensPerReply] = useState(400);

  const costStats = useMemo(() => {
    const monthlyTokensM = (dailyRequests * tokensPerReply * 30) / 1_000_000;
    const idleGpuCost = monthlyTokensM * 15.25; // 1 req/sec idle GPU ($15.25 / 1M tokens)
    const busyGpuCost = monthlyTokensM * 0.87;  // Full-load batched GPU ($0.87 / 1M tokens)
    const geminiLiteCost = monthlyTokensM * 0.30; // Estimated cloud Flash-Lite output cost
    const savingsPct = ((15.25 - 0.87) / 15.25) * 100;
    return {
      monthlyTokensM,
      idleGpuCost,
      busyGpuCost,
      geminiLiteCost,
      monthlySavings: idleGpuCost - busyGpuCost,
      savingsPct,
    };
  }, [dailyRequests, tokensPerReply]);

  const sessionStats = useMemo(() => {
    const assistantMsgs = messages.filter((m) => m.role === 'assistant' && !m.error);
    const totalChars = assistantMsgs.reduce((s, m) => s + m.content.length, 0);
    const estTokens = Math.round(totalChars / 4);
    const latencies = assistantMsgs.map((m) => m.latencyMs ?? 0).filter((l) => l > 0);
    const avgLatency =
      latencies.length > 0 ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : 0;
    return {
      replies: assistantMsgs.length,
      estTokens,
      avgLatency,
    };
  }, [messages]);

  if (!open) return null;

  const handleRunBench = () => {
    setRunning(true);
    setTimeout(() => {
      const report = runTenKBenchmark(documents, benchQuery, 10000);
      setBench(report);
      setRunning(false);
    }, 40);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Scale, Multi-Agent & Cost Lab"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border shadow-2xl ${
          dark
            ? 'glass-panel-dark border-white/[0.14] text-slate-100'
            : 'border-slate-200 bg-white text-slate-900'
        }`}
      >
        <div
          className={`flex items-center justify-between border-b px-6 py-4 ${
            dark ? 'border-white/[0.08]' : 'border-slate-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-sky-500 text-white shadow-[0_0_16px_rgba(16,185,129,0.35)]">
              <Gauge className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">Engineering Lab — 10K Scale, Multi-Agent & Cost</h2>
              <p className={`text-[11px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                Live BM25 inverted-index benchmark, token cost optimizer, and session telemetry
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close engineering lab"
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* 1. 10,000-Document BM25 Inverted Index Benchmark */}
          <section className={`rounded-2xl border p-4 ${dark ? 'border-white/[0.1] bg-white/[0.03]' : 'border-slate-200 bg-slate-50'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Database className="h-4 w-4 text-sky-400" />
                <h3 className="text-xs font-semibold">1. 10,000-Document BM25 Inverted Index Benchmark</h3>
              </div>
              <button
                type="button"
                onClick={handleRunBench}
                disabled={running}
                className="docs-hover-glow glass-keycap-3d inline-flex items-center gap-1.5 rounded-xl border border-sky-400/45 bg-sky-500/20 px-3 py-1.5 text-xs font-semibold text-sky-200 disabled:opacity-50"
              >
                <Play className="h-3 w-3" />
                {running ? 'Indexing 10,000 docs...' : 'Run 10K Benchmark'}
              </button>
            </div>

            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={benchQuery}
                onChange={(e) => setBenchQuery(e.target.value)}
                placeholder="Benchmark search query..."
                className={`w-full rounded-lg border px-3 py-1.5 font-mono text-xs focus:outline-none ${
                  dark ? 'glass-input-3d border-white/[0.12] text-slate-100' : 'border-slate-300 bg-white text-slate-900'
                }`}
              />
            </div>

            {bench && (
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="rounded-xl border border-white/[0.08] bg-black/25 p-2.5">
                    <p className="text-[10px] text-slate-400">Indexed Docs</p>
                    <p className="font-mono text-sm font-semibold text-sky-300">{bench.docCount.toLocaleString()}</p>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-black/25 p-2.5">
                    <p className="text-[10px] text-slate-400">Index Build</p>
                    <p className="font-mono text-sm font-semibold text-emerald-300">{bench.buildMs} ms</p>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-black/25 p-2.5">
                    <p className="text-[10px] text-slate-400">BM25 Query</p>
                    <p className="font-mono text-sm font-semibold text-emerald-300">{bench.queryMs} ms</p>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-black/25 p-2.5">
                    <p className="text-[10px] text-slate-400">Est. RAM</p>
                    <p className="font-mono text-sm font-semibold text-violet-300">{(bench.estMemoryKb / 1024).toFixed(2)} MB</p>
                  </div>
                </div>
                <div className="space-y-1.5">
                  {bench.topHits.map((hit, idx) => (
                    <div
                      key={`${hit.name}-${idx}`}
                      className="flex items-start justify-between gap-3 rounded-lg border border-white/[0.06] bg-black/20 px-3 py-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-mono font-medium text-sky-300">{hit.name}</p>
                        <p className="truncate text-slate-400">{hit.snippet}</p>
                      </div>
                      <span className="shrink-0 font-mono text-emerald-300">{hit.score}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* 2. GPU Utilization & Cost per 1M Tokens Comparison */}
          <section className={`rounded-2xl border p-4 ${dark ? 'border-white/[0.1] bg-white/[0.03]' : 'border-slate-200 bg-slate-50'}`}>
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-violet-400" />
              <h3 className="text-xs font-semibold">2. Inference Cost per 1M Output Tokens (GPU Batching Optimizer)</h3>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-[11px] text-slate-400">
                <div className="flex justify-between">
                  <span>Daily Requests</span>
                  <span className="font-mono text-slate-200">{dailyRequests.toLocaleString()}/day</span>
                </div>
                <input
                  type="range"
                  min={500}
                  max={100000}
                  step={500}
                  value={dailyRequests}
                  onChange={(e) => setDailyRequests(Number(e.target.value))}
                  className="w-full accent-sky-400"
                />
              </label>
              <label className="space-y-1 text-[11px] text-slate-400">
                <div className="flex justify-between">
                  <span>Avg Output Tokens / Reply</span>
                  <span className="font-mono text-slate-200">{tokensPerReply} tok</span>
                </div>
                <input
                  type="range"
                  min={100}
                  max={2000}
                  step={50}
                  value={tokensPerReply}
                  onChange={(e) => setTokensPerReply(Number(e.target.value))}
                  className="w-full accent-violet-400"
                />
              </label>
            </div>

            <div className="mt-4 space-y-2.5 text-xs">
              <div>
                <div className="mb-1 flex justify-between font-mono text-[11px]">
                  <span className="text-rose-300">GPUs almost idle (1 req/sec) — $15.25 / 1M</span>
                  <span className="text-rose-300">${costStats.idleGpuCost.toFixed(0)}/mo</span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-white/[0.06]">
                  <div className="h-full w-full rounded-full bg-gradient-to-r from-rose-500 to-pink-500" />
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between font-mono text-[11px]">
                  <span className="text-emerald-300">GPUs busy (full-load batching) — $0.87 / 1M</span>
                  <span className="text-emerald-300">${costStats.busyGpuCost.toFixed(0)}/mo</span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-400"
                    style={{ width: `${Math.max(4, (0.87 / 15.25) * 100).toFixed(1)}%` }}
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex justify-between font-mono text-[11px]">
                  <span className="text-sky-300">Cloud Flash-Lite API (est. $0.30 / 1M)</span>
                  <span className="text-sky-300">${costStats.geminiLiteCost.toFixed(0)}/mo</span>
                </div>
                <div className="h-3 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-indigo-400"
                    style={{ width: `${Math.max(2, (0.3 / 15.25) * 100).toFixed(1)}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-200">
              <span>Volume: <strong>{costStats.monthlyTokensM.toFixed(1)}M</strong> tokens/month</span>
              <span>Batching saves <strong>{costStats.savingsPct.toFixed(1)}%</strong> (${costStats.monthlySavings.toFixed(0)}/mo)</span>
            </div>
          </section>

          {/* 3. Live Session Multi-Agent Telemetry */}
          <section className={`rounded-2xl border p-4 ${dark ? 'border-white/[0.1] bg-white/[0.03]' : 'border-slate-200 bg-slate-50'}`}>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <h3 className="text-xs font-semibold">3. Live Session Telemetry (Multi-Agent Verification)</h3>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-white/[0.08] bg-black/25 p-2.5">
                <p className="text-[10px] text-slate-400">Verified Replies</p>
                <p className="font-mono text-sm font-semibold">{sessionStats.replies}</p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-black/25 p-2.5">
                <p className="text-[10px] text-slate-400">Est. Output Tokens</p>
                <p className="font-mono text-sm font-semibold">{sessionStats.estTokens.toLocaleString()}</p>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-black/25 p-2.5">
                <p className="text-[10px] text-slate-400">Avg Latency</p>
                <p className="font-mono text-sm font-semibold">{sessionStats.avgLatency > 0 ? `${(sessionStats.avgLatency / 1000).toFixed(2)}s` : '—'}</p>
              </div>
            </div>
            <p className="mt-2.5 text-[11px] text-slate-400">
              Every answer in DocChat now runs through the 3-agent trace: <strong>Planner</strong> (keyword decomposition & retrieval) → <strong>Synthesizer</strong> (live LLM answer) → <strong>Critic</strong> (citation verification & grounding score).
            </p>
          </section>
        </div>
      </motion.div>
    </div>
  );
};
