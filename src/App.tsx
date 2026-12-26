import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  ArrowUp,
  BookOpen,
  Box,
  Check,
  Copy,
  Download,
  FilePlus2,
  FileText,
  Gauge,
  Globe,
  Moon,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  Search,
  Settings,
  Sun,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { INITIAL_DOCUMENTS } from './data/sampleDoc';
import { RichText } from './components/RichText';
import { Folder3D } from './components/Folder3D';
import { Tilt3DCard } from './components/Tilt3DCard';
import { Architecture3DModal } from './components/Architecture3DModal';
import { KnowledgeGraphModal } from './components/KnowledgeGraphModal';
import { ScaleLabModal } from './components/ScaleLabModal';
import { HighlightedExcerpt } from './components/HighlightedExcerpt';
import { ProviderDropdown } from './components/ProviderDropdown';
import { extractPdfText } from './lib/pdf';
import { buildFollowUpQuestions } from './lib/followups';
import { runCriticAgent, runPlannerAgent } from './lib/multiAgent';
import {
  buildGroundedSystemPrompt,
  buildOfflineExtractiveAnswer,
  chunkText,
  indexDocuments,
  retrieveTopChunks,
} from './lib/rag';
import {
  ChatMessage,
  LocalDocument,
  ProviderId,
  ProviderInfo,
  RetrievedSource,
} from './types/doc';

const STORAGE_KEY = 'day-01-doc-chat:v3';

type ThemePreset = 'paper' | 'warm' | 'slate';

const THEME_TOKENS: Record<
  ThemePreset,
  {
    label: string;
    app: string;
    surface: string;
    card: string;
    border: string;
    muted: string;
    subtle: string;
    input: string;
    chip: string;
    primaryBtn: string;
    userBubble: string;
    hoverRow: string;
    dark: boolean;
  }
> = {
  paper: {
    label: 'Paper',
    app: 'paper-bg text-slate-900',
    surface: 'bg-white/85 backdrop-blur-xl shadow-[0_8px_30px_rgba(15,23,42,0.06)]',
    card: 'bg-white/90 border-slate-200/80 shadow-[0_2px_10px_rgba(15,23,42,0.04)]',
    border: 'border-slate-200/80',
    muted: 'text-slate-600',
    subtle: 'text-slate-400',
    input: 'bg-white/90 border-slate-200/90 text-slate-900 placeholder-slate-400',
    chip: 'bg-slate-100/80 border-slate-200/90 text-slate-700 hover:bg-slate-200/70',
    primaryBtn: 'bg-gradient-to-b from-slate-800 to-slate-950 text-white hover:from-slate-700 hover:to-slate-900 shadow-sm',
    userBubble: 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-[0_4px_14px_rgba(37,99,235,0.28)]',
    hoverRow: 'hover:bg-slate-100/80',
    dark: false,
  },
  warm: {
    label: 'Warm',
    app: 'warm-bg text-[#1F1E1A]',
    surface: 'bg-[#FDFCF9]/88 backdrop-blur-xl shadow-[0_8px_30px_rgba(31,30,26,0.06)]',
    card: 'bg-[#FDFCF9]/95 border-[#E2DCD0] shadow-[0_2px_10px_rgba(31,30,26,0.04)]',
    border: 'border-[#E2DCD0]',
    muted: 'text-[#5C584F]',
    subtle: 'text-[#8C877A]',
    input: 'bg-[#FDFCF9] border-[#DDD7CA] text-[#1F1E1A] placeholder-[#9B968A]',
    chip: 'bg-[#F3EFE6] border-[#DDD7CA] text-[#3F3C35] hover:bg-[#EAE4D7]',
    primaryBtn: 'bg-[#1F1E1A] text-[#FDFCF9] hover:bg-[#35332D] shadow-sm',
    userBubble: 'bg-[#1F1E1A] text-[#FDFCF9] shadow-[0_4px_14px_rgba(31,30,26,0.2)]',
    hoverRow: 'hover:bg-[#F3EFE6]',
    dark: false,
  },
  slate: {
    label: 'Aurora',
    app: 'aurora-bg text-slate-100',
    surface: 'glass-panel-dark',
    card: 'docs-hover-glow glass-card-dark border-white/[0.15] border-t-white/[0.28] border-b-black/60 shadow-[0_18px_40px_rgba(0,0,0,0.48),0_4px_0_rgba(12,18,30,0.85)]',
    border: 'border-white/[0.11]',
    muted: 'text-slate-300',
    subtle: 'text-slate-400',
    input: 'docs-hover-glow glass-input-3d border-white/[0.16] text-slate-100 placeholder-slate-400',
    chip: 'docs-hover-glow glass-keycap-3d glass-control-3d border-white/[0.16] border-t-white/[0.28] text-slate-100',
    primaryBtn: 'docs-hover-glow glass-keycap-3d bg-gradient-to-b from-white to-slate-200 border border-white/70 text-slate-950 hover:from-white hover:to-sky-100',
    userBubble: 'docs-hover-glow glass-bubble-user-3d border border-sky-300/35 border-t-white/45 border-b-indigo-950/70 text-slate-50 shadow-[0_14px_30px_rgba(0,0,0,0.42),0_4px_0_rgba(30,58,138,0.65)]',
    hoverRow: 'hover:bg-sky-500/[0.11]',
    dark: true,
  },
};

const FALLBACK_PROVIDERS: ProviderInfo[] = [
  {
    id: 'auto',
    label: 'Auto (Fastest Fallback)',
    available: true,
    requiresKey: false,
    models: ['smart-failover'],
    defaultModel: 'smart-failover',
  },
  {
    id: 'gemini',
    label: 'Google Gemini',
    available: false,
    requiresKey: true,
    models: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'],
    defaultModel: 'gemini-3.5-flash-lite',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    available: false,
    requiresKey: true,
    models: [
      'openai/gpt-4o-mini',
      'google/gemini-2.5-flash-lite',
      'meta-llama/llama-3.3-70b-instruct:free',
      'openrouter/auto',
    ],
    defaultModel: 'openai/gpt-4o-mini',
  },
  {
    id: 'ollama',
    label: 'Ollama (Local)',
    available: false,
    requiresKey: false,
    models: ['qwen3.5:4b'],
    defaultModel: 'qwen3.5:4b',
  },
  {
    id: 'openai',
    label: 'OpenAI-Compatible',
    available: false,
    requiresKey: true,
    models: ['gpt-4o-mini', 'gpt-4.1-mini'],
    defaultModel: 'gpt-4o-mini',
  },
  {
    id: 'offline',
    label: 'Offline Extractive',
    available: true,
    requiresKey: false,
    models: ['built-in-tfidf'],
    defaultModel: 'built-in-tfidf',
  },
];

interface PersistedState {
  documents: LocalDocument[];
  messages: ChatMessage[];
}

function loadState(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { documents: INITIAL_DOCUMENTS, messages: [] };
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      documents:
        Array.isArray(parsed.documents) && parsed.documents.length > 0
          ? parsed.documents
          : INITIAL_DOCUMENTS,
      messages: Array.isArray(parsed.messages) ? parsed.messages : [],
    };
  } catch {
    return { documents: INITIAL_DOCUMENTS, messages: [] };
  }
}

export function App(): React.ReactElement {
  const initial = useMemo(() => loadState(), []);
  const [theme, setTheme] = useState<ThemePreset>('slate');
  const t = THEME_TOKENS[theme];
  const dark = t.dark;
  const [isDragging, setIsDragging] = useState(false);
  const [folderHovered, setFolderHovered] = useState(false);
  const [show3DModal, setShow3DModal] = useState(false);
  const [showGraphModal, setShowGraphModal] = useState(false);
  const [showLabModal, setShowLabModal] = useState(false);
  const [lastQuery, setLastQuery] = useState('');
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [streamedText, setStreamedText] = useState('');
  const [previewDoc, setPreviewDoc] = useState<LocalDocument | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [documents, setDocuments] = useState<LocalDocument[]>(initial.documents);
  const [docSearch, setDocSearch] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>(initial.messages);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showLibrary, setShowLibrary] = useState(true);
  const [showInspector, setShowInspector] = useState(
    () => (typeof window !== 'undefined' ? window.innerWidth >= 1024 : true)
  );

  const [providers, setProviders] = useState<ProviderInfo[]>(FALLBACK_PROVIDERS);
  const [selectedProvider, setSelectedProvider] = useState<ProviderId>('auto');
  const [selectedModel, setSelectedModel] = useState('smart-failover');
  const [apiKeys, setApiKeys] = useState<Record<string, string>>({});
  const [customBaseUrl, setCustomBaseUrl] = useState('');
  const [firecrawlKey, setFirecrawlKey] = useState('');
  const [firecrawlConfigured, setFirecrawlConfigured] = useState(false);

  const [showPasteModal, setShowPasteModal] = useState(false);
  const [pasteName, setPasteName] = useState('');
  const [pasteBody, setPasteBody] = useState('');

  const [showUrlModal, setShowUrlModal] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [urlLoading, setUrlLoading] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [activeSources, setActiveSources] = useState<RetrievedSource[]>([]);
  const [activeSourceIndex, setActiveSourceIndex] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const chunks = useMemo(() => indexDocuments(documents), [documents]);
  const filteredDocs = useMemo(() => {
    const q = docSearch.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter((d) => d.name.toLowerCase().includes(q));
  }, [documents, docSearch]);

  const activeProviderInfo = useMemo(
    () => providers.find((p) => p.id === selectedProvider) ?? providers[0],
    [providers, selectedProvider]
  );

  const inspectedSource = activeSources[activeSourceIndex] ?? null;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ documents, messages }));
    } catch {
      // ignore quota errors
    }
  }, [documents, messages]);

  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages, loading]);

  const loadProviders = async () => {
    try {
      const res = await fetch('/api/providers');
      if (!res.ok) throw new Error('API unreachable');
      const data = (await res.json()) as {
        providers?: ProviderInfo[];
        firecrawlConfigured?: boolean;
      };
      const list = Array.isArray(data.providers) ? data.providers : FALLBACK_PROVIDERS;
      setProviders(list);
      setFirecrawlConfigured(Boolean(data.firecrawlConfigured));
      const auto = list.find((p) => p.id === 'auto');
      if (auto?.available) {
        setSelectedProvider('auto');
        setSelectedModel('smart-failover');
      } else {
        setSelectedProvider('offline');
        setSelectedModel('built-in-tfidf');
      }
    } catch {
      setSelectedProvider('offline');
      setSelectedModel('built-in-tfidf');
    }
  };

  useEffect(() => {
    loadProviders();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setShowPasteModal(false);
        setShowUrlModal(false);
        setShowSettingsModal(false);
        setPreviewDoc(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleDropFiles = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const files = Array.from(event.dataTransfer.files ?? []);
    for (const file of files) {
      try {
        if (/\.pdf$/i.test(file.name)) {
          const text = await extractPdfText(file);
          if (text) addDocument(file.name, text);
        } else if (/\.(md|txt|csv|json|log)$/i.test(file.name)) {
          const text = await file.text();
          addDocument(file.name, text);
        }
      } catch (err) {
        console.error('Failed to read dropped file:', file.name, err);
      }
    }
  };

  const handleProviderChange = (id: ProviderId) => {
    setSelectedProvider(id);
    const info = providers.find((p) => p.id === id);
    if (info) setSelectedModel(info.defaultModel);
  };

  const addDocument = (name: string, content: string, sourceUrl?: string) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    const doc: LocalDocument = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim() || `note-${documents.length + 1}.md`,
      content: trimmed,
      chunkCount: chunkText(trimmed).length,
      charCount: trimmed.length,
      sourceUrl,
      createdAt: new Date().toISOString(),
    };
    setDocuments((prev) => [doc, ...prev]);
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    for (const file of files) {
      try {
        if (/\.pdf$/i.test(file.name)) {
          const text = await extractPdfText(file);
          if (text) addDocument(file.name, text);
        } else {
          const text = await file.text();
          addDocument(file.name, text);
        }
      } catch (err) {
        console.error('Failed to read uploaded file:', file.name, err);
      }
    }
    event.target.value = '';
  };

  const handlePasteSave = () => {
    if (!pasteBody.trim()) return;
    addDocument(pasteName || `note-${documents.length + 1}.md`, pasteBody);
    setPasteName('');
    setPasteBody('');
    setShowPasteModal(false);
  };

  const handleScrapeUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = urlInput.trim();
    if (!target || urlLoading) return;
    setUrlLoading(true);
    setUrlError(null);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (firecrawlKey.trim()) headers['x-firecrawl-key'] = firecrawlKey.trim();
      const res = await fetch('/api/scrape', {
        method: 'POST',
        headers,
        body: JSON.stringify({ url: target }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      addDocument(data.title || target, data.content, data.url);
      setUrlInput('');
      setShowUrlModal(false);
    } catch (err) {
      setUrlError(err instanceof Error ? err.message : 'Failed to fetch URL.');
    } finally {
      setUrlLoading(false);
    }
  };

  const handleDeleteDoc = (id: string) => {
    setDocuments((prev) => prev.filter((doc) => doc.id !== id));
    setActiveSources((prev) => prev.filter((s) => s.documentId !== id));
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      setCopiedId(null);
    }
  };

  const handleExportChat = () => {
    const md = messages
      .map(
        (m) =>
          `### ${m.role === 'user' ? 'Question' : `Answer (${m.provider ?? selectedProvider} / ${m.model ?? selectedModel})`}\n\n${m.content}`
      )
      .join('\n\n---\n\n');
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `docchat-export-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSend = async (promptText?: string, forceProvider?: ProviderId) => {
    const question = (promptText ?? input).trim();
    if (!question || loading) return;

    const providerToUse = forceProvider ?? selectedProvider;
    const started = performance.now();
    setMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        role: 'user',
        content: question,
        createdAt: new Date().toISOString(),
      },
    ]);
    setLastQuery(question);
    setInput('');
    setLoading(true);

    const sources = retrieveTopChunks(question, chunks, 4);
    if (sources.length > 0) {
      setActiveSources(sources);
      setActiveSourceIndex(0);
    }

    if (providerToUse === 'offline') {
      const answer = buildOfflineExtractiveAnswer(question, sources, documents);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: answer,
          sources,
          provider: 'offline',
          model: 'built-in-tfidf',
          latencyMs: Math.round(performance.now() - started),
          createdAt: new Date().toISOString(),
        },
      ]);
      setLoading(false);
      return;
    }

    const systemPrompt = buildGroundedSystemPrompt(
      sources,
      documents.map((d) => d.name)
    );

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const key = apiKeys[providerToUse]?.trim();
      if (key) headers['x-provider-key'] = key;
      if (providerToUse === 'openai' && customBaseUrl.trim()) {
        headers['x-provider-base-url'] = customBaseUrl.trim();
      }

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          provider: providerToUse,
          model: providerToUse === 'auto' ? '' : selectedModel,
          messages: [
            { role: 'system', content: systemPrompt },
            ...messages
              .filter((m) => !m.error)
              .slice(-4)
              .map((m) => ({ role: m.role, content: m.content })),
            { role: 'user', content: question },
          ],
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);

      const fullContent = data.message?.content || 'No response returned.';
      const latencyMs = data.latencyMs ?? Math.round(performance.now() - started);
      const resolvedProvider = data.provider || providerToUse;
      const plannerStep = runPlannerAgent(question, sources);
      const verification = runCriticAgent(fullContent, sources, latencyMs, String(resolvedProvider));
      const msgId = `a-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: msgId,
          role: 'assistant',
          content: fullContent,
          sources,
          provider: resolvedProvider,
          model: data.model || selectedModel,
          latencyMs,
          groundingScore: verification.groundingScore,
          agentSteps: [plannerStep, ...verification.steps],
          createdAt: new Date().toISOString(),
        },
      ]);

      // Token-by-token live reveal effect (non-blocking, respects reduced motion)
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (!prefersReduced && fullContent.length > 0) {
        const tokens = fullContent.split(/(\s+)/);
        let idx = 0;
        setStreamingMsgId(msgId);
        setStreamedText('');
        const stepSize = Math.max(1, Math.ceil(tokens.length / 40));
        const timer = window.setInterval(() => {
          idx += stepSize;
          if (idx >= tokens.length) {
            setStreamingMsgId(null);
            setStreamedText('');
            window.clearInterval(timer);
          } else {
            setStreamedText(tokens.slice(0, idx).join(''));
          }
        }, 20);
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: err instanceof Error ? err.message : 'Unable to reach provider.',
          sources,
          provider: providerToUse,
          createdAt: new Date().toISOString(),
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const getLastUserQuestion = (index: number): string | null => {
    for (let i = index - 1; i >= 0; i--) {
      if (messages[i].role === 'user') return messages[i].content;
    }
    return null;
  };

  const readyCount = providers.filter((p) => p.id !== 'auto' && p.id !== 'offline' && p.available).length;

  return (
    <MotionConfig reducedMotion="user">
    <div
      ref={stageRef}
      onMouseMove={(e) => {
        if (!stageRef.current) return;
        stageRef.current.style.setProperty('--mx', `${e.clientX}px`);
        stageRef.current.style.setProperty('--my', `${e.clientY}px`);
      }}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDragging(false);
      }}
      onDrop={handleDropFiles}
      className={`glass-stage-3d relative flex h-dvh w-full flex-col gap-3 overflow-clip p-3 transition-colors md:flex-row ${t.app}`}
    >
      {dark && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-clip">
          <div
            className="absolute inset-0 transition-opacity duration-300"
            style={{
              background:
                'radial-gradient(620px circle at var(--mx, 50%) var(--my, 35%), rgba(56, 189, 248, 0.14), rgba(99, 102, 241, 0.08) 38%, transparent 72%)',
            }}
          />
          <motion.div
            animate={{ x: [0, 48, -24, 0], y: [0, -32, 20, 0], scale: [1, 1.08, 0.96, 1] }}
            transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full opacity-30 blur-[90px]"
            style={{ background: 'radial-gradient(circle, rgba(56,189,248,0.55), transparent 70%)' }}
          />
          <motion.div
            animate={{ x: [0, -40, 26, 0], y: [0, 36, -18, 0], scale: [1, 0.94, 1.1, 1] }}
            transition={{ duration: 19, repeat: Infinity, ease: 'easeInOut' }}
            className="absolute -bottom-24 -right-24 h-[440px] w-[440px] rounded-full opacity-25 blur-[100px]"
            style={{ background: 'radial-gradient(circle, rgba(99,102,241,0.55), transparent 70%)' }}
          />
          <div className="spatial-floor-3d" />
          <div className="optical-grain absolute inset-0" />
        </div>
      )}
      {isDragging && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-blue-600/10 backdrop-blur-[2px]">
          <div className={`rounded-2xl border-2 border-dashed border-blue-600 px-8 py-6 text-center ${t.surface}`}>
            <p className="text-sm font-medium text-blue-700">Drop .pdf, .md, .txt, .csv, or .json files to index</p>
          </div>
        </div>
      )}
      {/* LEFT FLOATING LIBRARY PANEL */}
      <AnimatePresence initial={false}>
      {showLibrary && (
      <motion.aside
        key="library-rail"
        initial={{ opacity: 0, x: -16 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -16 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className={`flex w-full shrink-0 flex-col overflow-hidden rounded-2xl border md:h-full md:w-[258px] ${
          dark ? 'border-beam-soft beam-delay-1 md:wing-3d-left' : ''
        } ${t.surface} ${t.border}`}
      >
        <div className={`flex items-center justify-between border-b px-4 py-3.5 ${t.border}`}>
          <div className="flex items-center gap-2.5" style={{ perspective: '400px' }}>
            <div
              className="flex h-8 w-8 items-center justify-center rounded-lg border-t border-white/35 bg-gradient-to-br from-sky-400 via-blue-600 to-indigo-700 text-white shadow-[0_8px_20px_rgba(37,99,235,0.45),inset_0_1px_0_rgba(255,255,255,0.35)] transition-transform duration-300 hover:rotate-y-12"
              style={{ transform: 'rotateX(10deg) rotateY(-10deg)' }}
            >
              <BookOpen className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-sm font-semibold leading-tight tracking-tight">DocChat</h1>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              setTheme((prev) => (prev === 'paper' ? 'warm' : prev === 'warm' ? 'slate' : 'paper'))
            }
            title={`Theme: ${t.label} (click to cycle Paper / Warm / Slate)`}
            aria-label="Cycle theme preset"
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${t.chip}`}
          >
            {dark ? <Moon className="h-3 w-3" /> : <Sun className="h-3 w-3" />}
            <span>{t.label}</span>
          </button>
        </div>

        <div className={`space-y-2.5 border-b p-3 ${t.border}`}>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            onMouseEnter={() => setFolderHovered(true)}
            onMouseLeave={() => setFolderHovered(false)}
            className={`border-beam group flex w-full flex-col items-center justify-center rounded-xl border border-dashed px-3 pb-3 pt-2 text-center transition-all ${
              dark
                ? 'border-sky-400/25 bg-sky-500/[0.05] hover:bg-sky-500/[0.11] hover:shadow-[0_0_24px_rgba(56,189,248,0.16)]'
                : 'border-blue-300 bg-blue-50/60 hover:border-blue-500 hover:bg-blue-50'
            }`}
          >
            <Folder3D open={folderHovered || isDragging} docCount={documents.length} dark={dark} />
            <span className="mt-1.5 text-xs font-medium">Drop or upload docs</span>
            <span className={`text-[10px] ${t.subtle}`}>.pdf, .md, .txt, .csv, .json</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.md,.txt,.csv,.json,.log"
            onChange={handleFileUpload}
            className="hidden"
          />
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setShowPasteModal(true)}
              className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors ${t.chip}`}
            >
              <FilePlus2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              Paste
            </button>
            <button
              type="button"
              onClick={() => {
                setUrlError(null);
                setShowUrlModal(true);
              }}
              className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors ${t.chip}`}
            >
              <Globe className="h-3.5 w-3.5" strokeWidth={1.75} />
              URL
            </button>
          </div>

          <div className="relative">
            <Search
              className={`pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 ${t.subtle}`}
            />
            <input
              ref={searchInputRef}
              type="text"
              value={docSearch}
              onChange={(e) => setDocSearch(e.target.value)}
              placeholder="Filter documents"
              aria-label="Filter documents"
              className={`w-full rounded-lg border py-1.5 pl-8 pr-14 text-xs focus:border-blue-500 focus:outline-none ${t.input}`}
            />
            <kbd
              className={`pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border px-1.5 py-0.5 font-mono text-[9px] font-medium ${
                dark
                  ? 'border-white/[0.14] bg-white/[0.06] text-slate-400'
                  : 'border-slate-200 bg-slate-100 text-slate-500'
              }`}
            >
              Ctrl+K
            </kbd>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          <div className={`mb-2 flex items-center justify-between px-1 text-[11px] font-medium ${t.subtle}`}>
            <span>Library ({documents.length})</span>
            <span className="font-mono tabular-nums">{chunks.length} chunks</span>
          </div>

          <ul className="space-y-1">
            <AnimatePresence initial={false}>
            {filteredDocs.map((doc, idx) => (
              <motion.li
                layout
                key={doc.id}
                initial={{ opacity: 0, x: -12, scale: 0.97 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -10, scale: 0.96 }}
                transition={{
                  layout: { type: 'spring', stiffness: 360, damping: 30 },
                  duration: 0.22,
                  delay: Math.min(idx * 0.03, 0.18),
                  ease: [0.22, 1, 0.36, 1],
                }}
                whileHover={{ x: 4, y: -1 }}
                whileTap={{ scale: 0.985 }}
                className={`group relative flex items-start justify-between gap-2 overflow-hidden rounded-xl border px-2.5 py-2.5 transition-colors ${
                  dark
                    ? 'docs-hover-glow border-beam-soft beam-delay-2 border-white/[0.08] bg-white/[0.02]'
                    : 'border-transparent hover:border-slate-200 hover:bg-slate-50 hover:shadow-sm'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-2 left-0 w-0.5 scale-y-0 rounded-full bg-sky-400 transition-transform duration-200 group-hover:scale-y-100"
                />
                <div className="flex min-w-0 items-start gap-2.5">
                  <div
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${
                      doc.sourceUrl
                        ? 'bg-blue-500/10 text-blue-600'
                        : dark
                          ? 'bg-white/[0.06] text-slate-300'
                          : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {doc.sourceUrl ? (
                      <Globe className="h-3.5 w-3.5" strokeWidth={1.75} />
                    ) : (
                      <FileText className="h-3.5 w-3.5" strokeWidth={1.75} />
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewDoc(doc)}
                    className="min-w-0 text-left"
                  >
                    <p className="truncate text-xs font-medium hover:text-blue-600">{doc.name}</p>
                    <p className={`font-mono text-[11px] tabular-nums ${t.subtle}`}>
                      {doc.chunkCount} chunks &middot; {doc.charCount.toLocaleString()} ch
                    </p>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteDoc(doc.id)}
                  title={`Remove ${doc.name}`}
                  className="rounded p-1 text-slate-400 opacity-0 transition-opacity hover:text-rose-500 group-hover:opacity-100 focus:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </motion.li>
            ))}
            </AnimatePresence>
          </ul>
        </div>
      </motion.aside>
      )}
      </AnimatePresence>

      {/* CENTER FLOATING CONVERSATION PANEL */}
      <main className={`flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border ${dark ? 'border-beam-soft beam-delay-2 center-slab-3d' : ''} ${t.surface} ${t.border}`}>
        <header className={`relative z-30 flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2.5 ${t.border}`}>
          <div className="flex shrink-0 items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setShowLibrary((s) => !s)}
              title={showLibrary ? 'Hide library sidebar' : 'Show library sidebar'}
              aria-label="Toggle library sidebar"
              className={`rounded-lg border p-1.5 transition-colors ${t.chip}`}
            >
              {showLibrary ? (
                <PanelLeftClose className="h-3.5 w-3.5" />
              ) : (
                <PanelLeftOpen className="h-3.5 w-3.5" />
              )}
            </button>
            <span className="live-beacon inline-flex h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.75)]" aria-hidden="true" />
            <span className={`hidden font-medium xl:inline ${t.muted}`}>
              {readyCount} live provider{readyCount === 1 ? '' : 's'} ready
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <ProviderDropdown
              providers={providers}
              value={selectedProvider}
              onChange={handleProviderChange}
              dark={dark}
            />

            {selectedProvider !== 'auto' && (
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                aria-label="Select model"
                className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs focus:border-blue-500 focus:outline-none ${t.input}`}
              >
                {(activeProviderInfo.models.length > 0
                  ? activeProviderInfo.models
                  : [selectedModel]
                ).map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>
            )}

            <motion.button
              type="button"
              whileHover={{ scale: 1.04, y: -1 }}
              whileTap={{ scale: 0.96, y: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              onClick={() => setShow3DModal(true)}
              title="Open interactive 3D RAG pipeline explorer"
              className={`shimmer-btn inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-b-2 px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                dark
                  ? 'border-sky-400/45 border-b-blue-700 bg-gradient-to-b from-sky-500/25 to-blue-600/25 text-sky-200 shadow-[0_0_16px_rgba(56,189,248,0.22)] hover:from-sky-500/35 hover:to-blue-600/35'
                  : 'border-blue-300 border-b-blue-400 bg-blue-50 text-blue-700 hover:bg-blue-100'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              <span>3D Flow</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ scale: 1.04, y: -1 }}
              whileTap={{ scale: 0.96, y: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              onClick={() => setShowGraphModal(true)}
              title="Open document knowledge graph"
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-b-2 px-2.5 py-1.5 text-xs font-medium transition-colors ${
                dark
                  ? 'border-violet-400/35 border-b-violet-700/60 bg-violet-500/15 text-violet-200 hover:bg-violet-500/25'
                  : 'border-violet-200 border-b-violet-300 bg-violet-50 text-violet-700 hover:bg-violet-100'
              }`}
            >
              <Network className="h-3.5 w-3.5" />
              <span>Graph</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ scale: 1.04, y: -1 }}
              whileTap={{ scale: 0.96, y: 1 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              onClick={() => setShowLabModal(true)}
              title="Open 10K Scale, Multi-Agent & Cost Lab"
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-b-2 px-2.5 py-1.5 text-xs font-medium transition-colors ${
                dark
                  ? 'border-emerald-400/35 border-b-emerald-700/60 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                  : 'border-emerald-200 border-b-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              }`}
            >
              <Gauge className="h-3.5 w-3.5" />
              <span>Lab</span>
            </motion.button>

            <button
              type="button"
              onClick={() => setShowSettingsModal(true)}
              className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${t.chip}`}
            >
              <Settings className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Keys</span>
            </button>

            <button
              type="button"
              onClick={handleExportChat}
              disabled={messages.length === 0}
              title="Export chat as Markdown"
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-40 ${t.chip}`}
            >
              <Download className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setMessages([])}
              disabled={messages.length === 0}
              className={`shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-40 ${t.chip}`}
            >
              Clear
            </button>

            <button
              type="button"
              onClick={() => setShowInspector((s) => !s)}
              title="Toggle source inspector"
              aria-label="Toggle source inspector"
              className={`inline-flex rounded-lg border p-1.5 transition-colors ${t.chip}`}
            >
              {showInspector ? (
                <PanelRightClose className="h-3.5 w-3.5" />
              ) : (
                <PanelRightOpen className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </header>

        <div ref={chatScrollRef} className="flex-1 overflow-y-auto px-5 py-6 sm:px-8">
          <div className="mx-auto max-w-3xl space-y-6">
            {messages.length === 0 ? (
              <motion.div
                initial={{ opacity: 0, y: 10, filter: 'blur(6px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                className="pt-10"
              >
                <div className="mb-5 flex items-center gap-3" style={{ perspective: '700px' }}>
                  <motion.div
                    animate={{
                      rotateX: [8, -4, 8],
                      rotateY: [-12, 12, -12],
                      y: [0, -5, 0],
                    }}
                    transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl border border-t-white/40 shadow-[0_14px_30px_rgba(56,189,248,0.25),inset_0_1px_0_rgba(255,255,255,0.4)] ${
                      dark
                        ? 'border-sky-300/35 bg-gradient-to-br from-sky-400/40 via-blue-600/45 to-indigo-700/50 text-white backdrop-blur-xl'
                        : 'border-blue-300 bg-gradient-to-br from-blue-500 to-indigo-600 text-white'
                    }`}
                    style={{ transformStyle: 'preserve-3d' }}
                  >
                    <BookOpen className="h-5 w-5" strokeWidth={1.8} />
                  </motion.div>
                  <div className={`h-px flex-1 ${dark ? 'bg-gradient-to-r from-sky-400/35 via-indigo-400/20 to-transparent' : 'bg-slate-200'}`} />
                </div>
                <h2 className="text-2xl font-medium tracking-tight">
                  Ask across your notes and web sources
                </h2>
                <p className={`mt-2 max-w-lg text-sm leading-relaxed ${t.muted}`}>
                  Answers cite exact passages from your library and fail over automatically between Gemini, OpenRouter, local Ollama, and offline search.
                </p>

                <div className="mt-8 space-y-2">
                  {[
                    'Which file formats can I upload to DocChat?',
                    'How do clickable citations work in this app?',
                    'What is the difference between 3D Flow and Graph?',
                  ].map((prompt, idx) => (
                    <motion.button
                      key={prompt}
                      type="button"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, delay: 0.08 + idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                      whileHover={{ x: 4, y: -1 }}
                      whileTap={{ scale: 0.99 }}
                      onClick={() => handleSend(prompt)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm transition-all ${
                        dark
                          ? 'glass-control-3d border-white/[0.12] text-slate-200 hover:border-sky-400/45 hover:text-sky-200'
                          : `${t.hoverRow} ${t.muted} border-slate-200 hover:text-blue-600`
                      }`}
                    >
                      <span>{prompt}</span>
                    </motion.button>
                  ))}
                </div>
              </motion.div>
            ) : (
              messages.map((msg, idx) => (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                  className={msg.role === 'user' ? 'flex justify-end' : 'space-y-2'}
                >
                  {msg.role === 'user' ? (
                    <Tilt3DCard
                      dark={dark}
                      maxTilt={5.5}
                      className={`max-w-xl rounded-2xl rounded-br-sm px-4 py-2.5 text-sm ${dark ? 'border-beam-soft beam-delay-1' : ''} ${t.userBubble}`}
                    >
                      {msg.content}
                    </Tilt3DCard>
                  ) : (
                    <Tilt3DCard
                      dark={dark}
                      maxTilt={4.5}
                      className={`rounded-2xl border px-5 py-4 text-sm leading-relaxed ${
                        msg.error
                          ? dark
                            ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                            : 'border-rose-200 bg-rose-50 text-rose-800'
                          : `${dark ? 'border-beam-soft beam-delay-3' : ''} ${t.card}`
                      }`}
                    >
                      <RichText
                        text={streamingMsgId === msg.id ? streamedText : msg.content}
                        sources={msg.sources}
                        dark={dark}
                        onSelectSource={(sIdx) => {
                          setActiveSources(msg.sources || []);
                          setActiveSourceIndex(sIdx);
                          setShowInspector(true);
                        }}
                      />

                      {msg.error && (
                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-rose-500/20 pt-3">
                          {getLastUserQuestion(idx) && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleSend(getLastUserQuestion(idx)!)}
                                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-700"
                              >
                                <RefreshCw className="h-3 w-3" />
                                Retry
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSend(getLastUserQuestion(idx)!, 'offline')}
                                className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${t.chip}`}
                              >
                                Answer in Offline mode
                              </button>
                            </>
                          )}
                        </div>
                      )}

                      {!msg.error && (
                        <div className={`mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t pt-3 ${t.border}`}>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {msg.sources &&
                              msg.sources.map((source, sIdx) => (
                                <button
                                  key={`${msg.id}-${source.label}`}
                                  type="button"
                                  onClick={() => {
                                    setActiveSources(msg.sources || []);
                                    setActiveSourceIndex(sIdx);
                                    setShowInspector(true);
                                  }}
                                  className={`rounded-md border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                                    inspectedSource?.label === source.label &&
                                    inspectedSource?.documentId === source.documentId
                                      ? 'border-blue-500 bg-blue-500/10 text-blue-600'
                                      : t.chip
                                  }`}
                                >
                                  {source.label} {source.documentName}
                                </button>
                              ))}
                          </div>

                          <div className="flex items-center gap-2">
                            {msg.groundingScore !== undefined && (
                              <span
                                title={
                                  msg.agentSteps
                                    ?.map((s) => `${s.agent} (${s.durationMs}ms): ${s.summary}`)
                                    .join('\n') || 'Verified by Planner → Synthesizer → Critic'
                                }
                                className={`hidden rounded-full border px-2 py-0.5 font-mono text-[10px] tabular-nums sm:inline-flex ${
                                  msg.groundingScore >= 60
                                    ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                                    : 'border-amber-400/35 bg-amber-500/15 text-amber-300'
                                }`}
                              >
                                3-agent · {msg.groundingScore}%
                              </span>
                            )}
                            {msg.latencyMs !== undefined && (
                              <span className={`inline-flex items-center gap-1 font-mono text-[11px] tabular-nums ${t.subtle}`}>
                                <Zap className="h-3 w-3" />
                                {(msg.latencyMs / 1000).toFixed(1)}s &middot; {msg.provider}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => handleCopyMessage(msg.id, msg.content)}
                              title="Copy answer"
                              className={`rounded p-1 transition-colors ${t.subtle} hover:text-blue-600`}
                            >
                              {copiedId === msg.id ? (
                                <Check className="h-3.5 w-3.5 text-emerald-500" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                      )}
                    </Tilt3DCard>
                  )}

                  {/* #4 Smart Follow-Up Chips after the latest assistant reply */}
                  {msg.role === 'assistant' &&
                    !msg.error &&
                    idx === messages.length - 1 &&
                    !loading &&
                    streamingMsgId !== msg.id && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {buildFollowUpQuestions(
                          getLastUserQuestion(idx) ?? '',
                          msg.sources ?? [],
                          documents
                        ).map((q) => (
                          <button
                            key={q}
                            type="button"
                            onClick={() => handleSend(q)}
                            className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-all active:scale-95 ${
                              dark
                                ? 'docs-hover-glow border-beam-soft beam-delay-2 glass-control-3d border-white/[0.14] text-slate-200 hover:text-sky-100'
                                : 'border-slate-200 bg-white text-slate-600 hover:border-blue-300 hover:text-blue-700'
                            }`}
                          >
                            {q}
                          </button>
                        ))}
                      </div>
                    )}
                </motion.div>
              ))
            )}

            {loading && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className={`inline-flex items-center gap-2.5 rounded-full border px-4 py-2 text-xs ${t.card} ${t.muted}`}
              >
                <span className="h-2 w-2 animate-pulse rounded-full bg-blue-500" aria-hidden="true" />
                <span>Retrieving matching chunks and querying {activeProviderInfo.label}...</span>
              </motion.div>
            )}
            <div ref={chatEndRef} />
          </div>
        </div>

        {/* 21st.dev-style Composable Prompt Box (seamless, no harsh divider line) */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="px-5 pb-4 pt-2 sm:px-8"
        >
          <div className={`border-beam mx-auto max-w-3xl rounded-2xl border p-2 shadow-[0_8px_28px_rgba(0,0,0,0.22)] transition-all focus-within:border-sky-400/60 focus-within:shadow-[0_0_26px_rgba(56,189,248,0.18)] ${t.input}`}>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about your documents, notes, or scraped pages..."
              aria-label="Ask about your documents"
              className="w-full bg-transparent px-2.5 py-2 text-sm focus:outline-none"
            />
            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach file"
                  aria-label="Attach file"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition-all ${
                    dark
                      ? 'glass-control-3d border-white/[0.14] border-t-white/[0.24] text-slate-200 hover:border-sky-400/50 hover:text-sky-200'
                      : `${t.chip} hover:text-blue-600`
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" strokeWidth={1.9} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUrlError(null);
                    setShowUrlModal(true);
                  }}
                  title="Add URL"
                  aria-label="Add URL"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition-all ${
                    dark
                      ? 'glass-control-3d border-white/[0.14] border-t-white/[0.24] text-slate-200 hover:border-sky-400/50 hover:text-sky-200'
                      : `${t.chip} hover:text-blue-600`
                  }`}
                >
                  <Globe className="h-3.5 w-3.5" strokeWidth={1.9} />
                </button>
                <button
                  type="button"
                  onClick={() => setShowPasteModal(true)}
                  title="Paste note"
                  aria-label="Paste note"
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition-all ${
                    dark
                      ? 'glass-control-3d border-white/[0.14] border-t-white/[0.24] text-slate-200 hover:border-sky-400/50 hover:text-sky-200'
                      : `${t.chip} hover:text-blue-600`
                  }`}
                >
                  <FilePlus2 className="h-3.5 w-3.5" strokeWidth={1.9} />
                </button>
              </div>
              <motion.button
                type="submit"
                whileTap={{ scale: 0.94 }}
                disabled={!input.trim() || loading}
                aria-label="Send message"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-xl transition-opacity disabled:opacity-40 ${t.primaryBtn}`}
              >
                <ArrowUp className="h-4 w-4" strokeWidth={2} />
              </motion.button>
            </div>
          </div>
        </form>
      </main>

      {/* RIGHT FLOATING SOURCE INSPECTOR */}
      <AnimatePresence initial={false}>
      {showInspector && (
        <motion.aside
          key="source-inspector"
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 20 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className={`fixed inset-y-3 right-3 z-40 flex w-[290px] shrink-0 flex-col overflow-hidden rounded-2xl border shadow-2xl lg:static lg:z-auto lg:h-full lg:w-[300px] ${
            dark ? 'border-beam-soft beam-delay-3 lg:wing-3d-right' : ''
          } ${t.surface} ${t.border}`}
        >
          <div className={`flex items-center justify-between border-b px-4 py-3.5 ${t.border}`}>
            <h2 className="text-xs font-semibold">Source Inspector</h2>
            <div className="flex items-center gap-2">
              <span className={`font-mono text-[11px] tabular-nums ${t.subtle}`}>
                {activeSources.length} retrieved
              </span>
              <button
                type="button"
                onClick={() => setShowInspector(false)}
                aria-label="Close source inspector"
                className={`rounded p-0.5 lg:hidden ${t.subtle}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {activeSources.length === 0 ? (
            <div className={`p-5 text-xs leading-relaxed ${t.subtle}`}>
              Citations appear here automatically after you ask a question so you can verify every grounded claim against the exact source passage.
            </div>
          ) : (
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className={`space-y-2 border-b p-3 ${t.border}`}>
                <p className={`text-[11px] font-medium ${t.subtle}`}>Relevance comparison</p>
                {activeSources.map((src, idx) => {
                  const pct = Math.max(8, Math.min(100, Math.round(src.score * 100)));
                  return (
                    <button
                      key={`${src.documentId}-${src.chunkIndex}`}
                      type="button"
                      onClick={() => setActiveSourceIndex(idx)}
                      className="relative flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-white/[0.04]"
                    >
                      {idx === activeSourceIndex && (
                        <motion.span
                          layoutId="active-source-pill"
                          transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                          className={`pointer-events-none absolute inset-0 rounded-lg border ${
                            dark
                              ? 'border-sky-400/35 bg-sky-500/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                              : 'border-blue-200 bg-blue-50'
                          }`}
                        />
                      )}
                      <span
                        className={`relative z-10 w-6 shrink-0 font-mono text-[11px] font-medium ${
                          idx === activeSourceIndex ? 'text-sky-400' : t.subtle
                        }`}
                      >
                        {src.label}
                      </span>
                      <div className={`relative z-10 h-1.5 flex-1 overflow-hidden rounded-full ${dark ? 'bg-white/10' : 'bg-slate-200'}`}>
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.45, delay: idx * 0.05, ease: [0.22, 1, 0.36, 1] }}
                          className={`h-full rounded-full ${idx === activeSourceIndex ? 'bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.6)]' : 'bg-slate-400'}`}
                        />
                      </div>
                      <span className={`relative z-10 w-9 shrink-0 text-right font-mono text-[10px] tabular-nums ${t.subtle}`}>
                        {src.score}
                      </span>
                    </button>
                  );
                })}
              </div>

              {inspectedSource && (
                <div className="flex-1 space-y-3 overflow-y-auto p-4">
                  <div>
                    <p className="text-xs font-semibold">{inspectedSource.documentName}</p>
                    <p className={`mt-0.5 font-mono text-[11px] tabular-nums ${t.subtle}`}>
                      Chunk {inspectedSource.chunkIndex + 1} &middot; Relevance {inspectedSource.score}
                    </p>
                    <div className={`mt-2 h-1.5 w-full overflow-hidden rounded-full ${dark ? 'bg-white/10' : 'bg-slate-200'}`}>
                      <div
                        className="h-full rounded-full bg-blue-600"
                        style={{ width: `${Math.min(100, Math.round(inspectedSource.score * 100))}%` }}
                      />
                    </div>
                  </div>

                  <motion.div
                    key={`${inspectedSource.documentId}-${inspectedSource.chunkIndex}`}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.18, ease: 'easeOut' }}
                    className={`rounded-xl border p-3.5 text-xs leading-relaxed whitespace-pre-wrap ${dark ? 'border-beam-soft beam-delay-1' : ''} ${t.card} ${t.muted}`}
                  >
                    <HighlightedExcerpt
                      text={inspectedSource.text}
                      query={lastQuery || getLastUserQuestion(messages.length) || ''}
                      dark={dark}
                    />
                  </motion.div>
                </div>
              )}
            </div>
          )}
        </motion.aside>
      )}
      </AnimatePresence>

      {/* Interactive Document Knowledge Graph */}
      <KnowledgeGraphModal
        open={showGraphModal}
        onClose={() => setShowGraphModal(false)}
        documents={documents}
        onOpenDocument={(doc) => setPreviewDoc(doc)}
        dark={dark}
      />

      {/* Interactive 3D Pipeline Explorer */}
      <Architecture3DModal
        open={show3DModal}
        onClose={() => setShow3DModal(false)}
        docCount={documents.length}
        chunkCount={chunks.length}
        charCount={documents.reduce((sum, d) => sum + d.charCount, 0)}
        liveProvidersCount={readyCount}
        messageCount={messages.length}
        dark={dark}
      />

      {/* Engineering Lab — 10K Scale Benchmark, Multi-Agent & Cost Optimizer */}
      <ScaleLabModal
        open={showLabModal}
        onClose={() => setShowLabModal(false)}
        documents={documents}
        messages={messages}
        dark={dark}
      />

      {/* Document Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className={`animate-modal-in flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border ${t.surface} ${t.border}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`flex items-center justify-between border-b px-5 py-4 ${t.border}`}>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold">{previewDoc.name}</h2>
                <p className={`mt-0.5 font-mono text-[11px] tabular-nums ${t.subtle}`}>
                  {previewDoc.chunkCount} chunks &middot; {previewDoc.charCount.toLocaleString()} chars
                </p>
              </div>
              <button type="button" onClick={() => setPreviewDoc(null)} className={t.subtle}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className={`flex-1 overflow-y-auto whitespace-pre-wrap p-5 text-xs leading-relaxed ${t.muted}`}>
              {previewDoc.content}
            </div>
          </div>
        </div>
      )}

      {/* Paste Note Modal */}
      {showPasteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowPasteModal(false)}
        >
          <div
            className={`animate-modal-in w-full max-w-lg rounded-2xl border p-5 ${t.surface} ${t.border}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Add note text</h2>
              <button type="button" onClick={() => setShowPasteModal(false)} className={t.subtle}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              <input
                type="text"
                value={pasteName}
                onChange={(e) => setPasteName(e.target.value)}
                placeholder="Filename (e.g. architecture-notes.md)"
                className={`w-full rounded-lg border px-3 py-2 text-xs focus:border-blue-500 focus:outline-none ${t.input}`}
              />
              <textarea
                rows={7}
                value={pasteBody}
                onChange={(e) => setPasteBody(e.target.value)}
                placeholder="Paste markdown, meeting notes, or docs"
                className={`w-full rounded-lg border px-3 py-2 text-xs focus:border-blue-500 focus:outline-none ${t.input}`}
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowPasteModal(false)}
                  className={`rounded-lg border px-3 py-1.5 text-xs ${t.chip}`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handlePasteSave}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-medium ${t.primaryBtn}`}
                >
                  Index note
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* URL Scrape Modal */}
      {showUrlModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowUrlModal(false)}
        >
          <form
            onSubmit={handleScrapeUrl}
            className={`animate-modal-in w-full max-w-md rounded-2xl border p-5 ${t.surface} ${t.border}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Index a website URL</h2>
              <button type="button" onClick={() => setShowUrlModal(false)} className={t.subtle}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className={`mb-3 text-xs leading-relaxed ${t.muted}`}>
              {firecrawlConfigured || firecrawlKey.trim()
                ? 'Using Firecrawl API for clean Markdown extraction.'
                : 'Using the built-in zero-key HTML extractor. Add a Firecrawl key in Keys for JS-rendered pages.'}
            </p>
            <input
              type="url"
              required
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/docs"
              className={`w-full rounded-lg border px-3 py-2 text-xs focus:border-blue-500 focus:outline-none ${t.input}`}
            />
            {urlError && <p className="mt-2 text-xs text-rose-500">{urlError}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowUrlModal(false)}
                className={`rounded-lg border px-3 py-1.5 text-xs ${t.chip}`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={urlLoading}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium disabled:opacity-50 ${t.primaryBtn}`}
              >
                {urlLoading ? 'Fetching...' : 'Fetch & index'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Provider & Scraping Keys Modal */}
      {showSettingsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowSettingsModal(false)}
        >
          <div
            className={`animate-modal-in w-full max-w-lg rounded-2xl border p-5 ${t.surface} ${t.border}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Provider & scraping keys</h2>
              <button type="button" onClick={() => setShowSettingsModal(false)} className={t.subtle}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className={`mb-4 text-xs ${t.muted}`}>
              Your OpenRouter and Google Gemini keys are already loaded securely from local `.env`. Override keys entered below stay in browser session memory only.
            </p>
            <div className="space-y-3">
              <div>
                <label className={`mb-1 block text-xs font-medium ${t.muted}`}>OpenRouter API key override</label>
                <input
                  type="password"
                  value={apiKeys.openrouter || ''}
                  onChange={(e) => setApiKeys((p) => ({ ...p, openrouter: e.target.value }))}
                  placeholder="Loaded from .env (leave blank to keep)"
                  className={`w-full rounded-lg border px-3 py-2 text-xs focus:border-blue-500 focus:outline-none ${t.input}`}
                />
              </div>
              <div>
                <label className={`mb-1 block text-xs font-medium ${t.muted}`}>Google Gemini API key override</label>
                <input
                  type="password"
                  value={apiKeys.gemini || ''}
                  onChange={(e) => setApiKeys((p) => ({ ...p, gemini: e.target.value }))}
                  placeholder="Loaded from .env (leave blank to keep)"
                  className={`w-full rounded-lg border px-3 py-2 text-xs focus:border-blue-500 focus:outline-none ${t.input}`}
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={`mb-1 block text-xs font-medium ${t.muted}`}>OpenAI-compatible key</label>
                  <input
                    type="password"
                    value={apiKeys.openai || ''}
                    onChange={(e) => setApiKeys((p) => ({ ...p, openai: e.target.value }))}
                    placeholder="sk-..."
                    className={`w-full rounded-lg border px-3 py-2 text-xs focus:border-blue-500 focus:outline-none ${t.input}`}
                  />
                </div>
                <div>
                  <label className={`mb-1 block text-xs font-medium ${t.muted}`}>Custom base URL</label>
                  <input
                    type="url"
                    value={customBaseUrl}
                    onChange={(e) => setCustomBaseUrl(e.target.value)}
                    placeholder="https://api.openai.com/v1"
                    className={`w-full rounded-lg border px-3 py-2 text-xs focus:border-blue-500 focus:outline-none ${t.input}`}
                  />
                </div>
              </div>
              <div>
                <label className={`mb-1 block text-xs font-medium ${t.muted}`}>Firecrawl API key (optional)</label>
                <input
                  type="password"
                  value={firecrawlKey}
                  onChange={(e) => setFirecrawlKey(e.target.value)}
                  placeholder="fc-... (blank uses built-in scraper)"
                  className={`w-full rounded-lg border px-3 py-2 text-xs focus:border-blue-500 focus:outline-none ${t.input}`}
                />
              </div>
            </div>
            <div className="mt-5 flex items-center justify-between">
              <button
                type="button"
                onClick={loadProviders}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs ${t.chip}`}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh providers
              </button>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium ${t.primaryBtn}`}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </MotionConfig>
  );
}

export default App;
