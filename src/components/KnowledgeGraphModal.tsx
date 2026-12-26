import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Network, X } from 'lucide-react';
import { LocalDocument } from '../types/doc';
import { tokenize } from '../lib/rag';

interface KnowledgeGraphModalProps {
  open: boolean;
  onClose: () => void;
  documents: LocalDocument[];
  onOpenDocument: (doc: LocalDocument) => void;
  dark: boolean;
}

interface GraphNode3D {
  id: string;
  label: string;
  type: 'doc' | 'topic';
  x: number;
  y: number;
  z: number;
  phase: number;
  doc?: LocalDocument;
}

interface GraphEdge {
  from: string;
  to: string;
  weight: number;
  pulseOffset: number;
  pulseSpeed: number;
}

interface ProjectedNode {
  node: GraphNode3D;
  sx: number;
  sy: number;
  scale: number;
  z: number;
}

interface Star {
  x: number;
  y: number;
  z: number;
  size: number;
  alpha: number;
}

const IGNORED_TOPICS = new Set([
  'http', 'https', 'github', 'com', 'day', 'days', 'md', 'json', 'true', 'false',
  'your', 'that', 'this', 'from', 'into', 'more', 'have', 'using', 'used', 'will',
  'such', 'only', 'notes', 'file', 'docs', 'chunk', 'chunks', 'default',
]);

export const KnowledgeGraphModal: React.FC<KnowledgeGraphModalProps> = ({
  open,
  onClose,
  documents,
  onOpenDocument,
  dark,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hoveredIdRef = useRef<string | null>(null);
  const projectedRef = useRef<ProjectedNode[]>([]);
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });
  const rotRef = useRef({ yaw: 0.2, pitch: 0.28 });
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const { nodes, edges } = useMemo(() => {
    const docFreq = new Map<string, number>();
    const perDocCounts = documents.map((doc) => {
      const counts = new Map<string, number>();
      for (const tok of tokenize(doc.content)) {
        if (tok.length < 4 || IGNORED_TOPICS.has(tok) || /^\d+$/.test(tok)) continue;
        counts.set(tok, (counts.get(tok) ?? 0) + 1);
      }
      for (const key of counts.keys()) {
        docFreq.set(key, (docFreq.get(key) ?? 0) + 1);
      }
      return { doc, counts };
    });

    const totalScores = new Map<string, number>();
    for (const { counts } of perDocCounts) {
      for (const [term, c] of counts.entries()) {
        totalScores.set(term, (totalScores.get(term) ?? 0) + c * (docFreq.get(term) ?? 1));
      }
    }

    const topTopics = Array.from(totalScores.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([term]) => term);

    const docNodes: GraphNode3D[] = documents.slice(0, 6).map((doc, idx, arr) => {
      const count = Math.max(1, arr.length);
      const angle = (idx / count) * Math.PI * 2;
      const radius = count === 1 ? 0 : count === 2 ? 78 : 96;
      return {
        id: `doc:${doc.id}`,
        label: doc.name,
        type: 'doc',
        x: Math.cos(angle) * radius,
        y: count === 2 ? (idx === 0 ? -52 : 52) : Math.sin(angle * 2) * 32,
        z: Math.sin(angle) * (radius * 0.65),
        phase: idx * 1.4,
        doc,
      };
    });

    const topicNodes: GraphNode3D[] = topTopics.map((topic, idx, arr) => {
      // Fibonacci-inspired 3D sphere distribution
      const t = (idx + 0.5) / Math.max(1, arr.length);
      const phi = Math.acos(1 - 2 * t);
      const theta = Math.PI * (1 + Math.sqrt(5)) * idx;
      const r = 195;
      return {
        id: `topic:${topic}`,
        label: topic,
        type: 'topic',
        x: r * Math.sin(phi) * Math.cos(theta),
        y: r * Math.cos(phi) * 0.72,
        z: r * Math.sin(phi) * Math.sin(theta),
        phase: idx * 0.85,
      };
    });

    const builtEdges: GraphEdge[] = [];
    let seed = 0;
    for (const { doc, counts } of perDocCounts.slice(0, 6)) {
      for (const topic of topTopics) {
        const w = counts.get(topic) ?? 0;
        if (w > 0) {
          seed += 1;
          builtEdges.push({
            from: `doc:${doc.id}`,
            to: `topic:${topic}`,
            weight: w,
            pulseOffset: (seed * 0.27) % 1,
            pulseSpeed: 0.26 + (seed % 4) * 0.06,
          });
        }
      }
    }

    return { nodes: [...docNodes, ...topicNodes], edges: builtEdges };
  }, [documents]);

  const stars = useMemo<Star[]>(() => {
    const list: Star[] = [];
    for (let i = 0; i < 65; i++) {
      const a = i * 2.39996;
      const r = 210 + (i % 7) * 38;
      const y = ((i * 53) % 360) - 180;
      list.push({
        x: Math.cos(a) * r,
        y,
        z: Math.sin(a) * r,
        size: 0.8 + (i % 3) * 0.55,
        alpha: 0.18 + (i % 5) * 0.09,
      });
    }
    return list;
  }, []);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    const fov = 560;

    const project = (x: number, y: number, z: number, yaw: number, pitch: number, cx: number, cy: number) => {
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const x1 = x * cosY - z * sinY;
      const z1 = x * sinY + z * cosY;

      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);
      const y2 = y * cosP - z1 * sinP;
      const z2 = y * sinP + z1 * cosP;

      const scale = fov / Math.max(120, fov + z2);
      return { sx: cx + x1 * scale, sy: cy + y2 * scale, scale, z: z2 };
    };

    const drawRing = (
      radius: number,
      tiltX: number,
      color: string,
      yaw: number,
      pitch: number,
      cx: number,
      cy: number
    ) => {
      ctx.beginPath();
      const segs = 72;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const rx = Math.cos(a) * radius;
        const rz = Math.sin(a) * radius;
        const ry = rz * Math.sin(tiltX);
        const rzt = rz * Math.cos(tiltX);
        const p = project(rx, ry, rzt, yaw, pitch, cx, cy);
        if (i === 0) ctx.moveTo(p.sx, p.sy);
        else ctx.lineTo(p.sx, p.sy);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.stroke();
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now * 0.001;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.clientWidth || 820;
      const height = canvas.clientHeight || 430;
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;

      // Continuous smooth 3D auto-orbit (pauses only while user drags)
      if (!dragRef.current.active) {
        rotRef.current.yaw += dt * 0.32;
        rotRef.current.pitch = 0.24 + Math.sin(t * 0.45) * 0.14;
      }

      const { yaw, pitch } = rotRef.current;
      const hoveredId = hoveredIdRef.current;

      // Ambient radial nebula glow
      const bgGlow = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(width, height) * 0.55);
      bgGlow.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
      bgGlow.addColorStop(0.45, 'rgba(99, 102, 241, 0.11)');
      bgGlow.addColorStop(1, 'rgba(7, 10, 18, 0)');
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, width, height);

      // Slow drifting 3D starfield
      for (const s of stars) {
        const p = project(s.x, s.y, s.z, yaw * 0.35, pitch * 0.5, cx, cy);
        const depthFade = Math.max(0.1, Math.min(1, p.scale * 0.9));
        ctx.fillStyle = `rgba(186, 230, 253, ${(s.alpha * depthFade).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, s.size * p.scale, 0, Math.PI * 2);
        ctx.fill();
      }

      // Two tilted 3D orbital wireframe rings
      drawRing(212, 0.35, 'rgba(56, 189, 248, 0.14)', yaw * 0.85, pitch, cx, cy);
      drawRing(236, -0.58, 'rgba(139, 92, 246, 0.13)', -yaw * 0.6, pitch, cx, cy);

      // Project all nodes with subtle 3D floating bobbing
      const projected: ProjectedNode[] = nodes.map((node) => {
        const bobY = node.y + Math.sin(t * 1.4 + node.phase) * 7;
        const p = project(node.x, bobY, node.z, yaw, pitch, cx, cy);
        return { node, ...p };
      });
      projectedRef.current = projected;
      const pMap = new Map(projected.map((p) => [p.node.id, p]));

      // Draw connecting edges + continuous traveling photon pulses
      for (const edge of edges) {
        const a = pMap.get(edge.from);
        const b = pMap.get(edge.to);
        if (!a || !b) continue;

        const isActive = hoveredId === edge.from || hoveredId === edge.to;
        const isDim = hoveredId !== null && !isActive;
        const avgScale = (a.scale + b.scale) * 0.5;

        const grad = ctx.createLinearGradient(a.sx, a.sy, b.sx, b.sy);
        if (isActive) {
          grad.addColorStop(0, 'rgba(56, 189, 248, 0.95)');
          grad.addColorStop(1, 'rgba(167, 139, 250, 0.95)');
        } else {
          const alpha = (isDim ? 0.06 : Math.min(0.45, 0.18 * avgScale));
          grad.addColorStop(0, `rgba(56, 189, 248, ${alpha.toFixed(3)})`);
          grad.addColorStop(1, `rgba(139, 92, 246, ${alpha.toFixed(3)})`);
        }

        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.strokeStyle = grad;
        ctx.lineWidth = isActive ? 2.2 : Math.max(0.7, Math.min(1.8, (0.7 + edge.weight * 0.15) * avgScale));
        ctx.stroke();

        // Traveling glowing light pulse along each active/visible edge
        if (!isDim) {
          const prog = (t * edge.pulseSpeed + edge.pulseOffset) % 1;
          const px = a.sx + (b.sx - a.sx) * prog;
          const py = a.sy + (b.sy - a.sy) * prog;
          const pr = (isActive ? 3.8 : 2.3) * avgScale;
          const pulseGrad = ctx.createRadialGradient(px, py, 0, px, py, pr * 2.4);
          pulseGrad.addColorStop(0, isActive ? 'rgba(224, 242, 254, 1)' : 'rgba(56, 189, 248, 0.95)');
          pulseGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = pulseGrad;
          ctx.beginPath();
          ctx.arc(px, py, pr * 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Depth-sort back to front so front spheres naturally overlap back spheres
      const sorted = [...projected].sort((a, b) => b.z - a.z);

      for (const item of sorted) {
        const { node, sx, sy, scale } = item;
        const isDoc = node.type === 'doc';
        const isHovered = hoveredId === node.id;
        const isConnected =
          !hoveredId ||
          isHovered ||
          edges.some(
            (e) =>
              (e.from === hoveredId && e.to === node.id) ||
              (e.to === hoveredId && e.from === node.id)
          );

        const alpha = isConnected ? Math.max(0.42, Math.min(1, scale * 0.98)) : 0.2;
        const baseR = isDoc ? (isHovered ? 24 : 20) : isHovered ? 13 : 10;
        const r = Math.max(5, baseR * scale);

        ctx.save();
        ctx.globalAlpha = alpha;

        // Outer halo glow
        const halo = ctx.createRadialGradient(sx, sy, r * 0.5, sx, sy, r * 2.3);
        halo.addColorStop(0, isDoc ? 'rgba(56, 189, 248, 0.42)' : 'rgba(139, 92, 246, 0.34)');
        halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(sx, sy, r * 2.3, 0, Math.PI * 2);
        ctx.fill();

        // 3D glossy glass sphere body
        const sphere = ctx.createRadialGradient(
          sx - r * 0.35,
          sy - r * 0.38,
          r * 0.1,
          sx,
          sy,
          r
        );
        if (isDoc) {
          sphere.addColorStop(0, 'rgba(186, 230, 253, 0.95)');
          sphere.addColorStop(0.35, 'rgba(37, 99, 235, 0.85)');
          sphere.addColorStop(1, 'rgba(15, 23, 42, 0.92)');
        } else {
          sphere.addColorStop(0, 'rgba(221, 214, 254, 0.92)');
          sphere.addColorStop(0.4, 'rgba(124, 58, 237, 0.82)');
          sphere.addColorStop(1, 'rgba(24, 18, 48, 0.92)');
        }

        ctx.fillStyle = sphere;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();

        // Crisp rim border
        ctx.strokeStyle = isDoc ? 'rgba(125, 211, 252, 0.92)' : 'rgba(196, 181, 253, 0.88)';
        ctx.lineWidth = isHovered ? 2.2 : 1.2;
        ctx.stroke();

        // Label with subtle dark pill backing for readability
        const label = node.label.length > 24 ? `${node.label.slice(0, 22)}…` : node.label;
        ctx.font = `${isDoc ? '600' : '500'} ${Math.max(9.5, (isDoc ? 11.5 : 10.5) * Math.min(1.15, scale)).toFixed(1)}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = isDoc ? '#f8fafc' : '#cbd5e1';
        ctx.fillText(label, sx, sy + r + 15);

        ctx.restore();
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [open, nodes, edges, stars]);

  if (!open) return null;

  const findNodeAt = (clientX: number, clientY: number): GraphNode3D | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const frontFirst = [...projectedRef.current].sort((a, b) => a.z - b.z);
    for (const item of frontFirst) {
      const hitR = (item.node.type === 'doc' ? 26 : 16) * item.scale;
      const dx = mx - item.sx;
      const dy = my - item.sy;
      if (dx * dx + dy * dy <= hitR * hitR) return item.node;
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      rotRef.current.yaw += dx * 0.008;
      rotRef.current.pitch = Math.max(-0.9, Math.min(0.9, rotRef.current.pitch + dy * 0.006));
      return;
    }
    const hit = findNodeAt(e.clientX, e.clientY);
    hoveredIdRef.current = hit?.id ?? null;
    setHoveredLabel(hit ? `${hit.type === 'doc' ? 'Document' : 'Topic'}: ${hit.label}` : null);
    e.currentTarget.style.cursor = hit?.type === 'doc' ? 'pointer' : 'grab';
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const hit = findNodeAt(e.clientX, e.clientY);
    if (hit?.doc) {
      onOpenDocument(hit.doc);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Document Knowledge Graph"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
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
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-sky-500 text-white shadow-[0_0_16px_rgba(56,189,248,0.35)]">
              <Network className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">3D Knowledge Constellation</h2>
              <p className={`text-[11px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                Continuous 3D orbit · Drag to tilt · Hover to trace · Click a blue sphere to preview
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {hoveredLabel && (
              <span className="hidden rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-1 font-mono text-[10px] text-sky-200 sm:inline">
                {hoveredLabel}
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close knowledge graph"
              className="rounded-lg p-1.5 text-slate-400 hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="relative h-[430px] w-full overflow-hidden bg-[#060911]">
          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={() => {
              dragRef.current.active = false;
              hoveredIdRef.current = null;
              setHoveredLabel(null);
            }}
            onClick={handleClick}
            className="block h-full w-full touch-none"
          />
          <div className="pointer-events-none absolute bottom-3 left-4 flex items-center gap-3 font-mono text-[10px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.85)]" />
              {documents.length} docs
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-violet-400 shadow-[0_0_8px_rgba(167,139,250,0.85)]" />
              {nodes.filter((n) => n.type === 'topic').length} topics
            </span>
            <span>{edges.length} links</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
