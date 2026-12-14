import { useEffect, useMemo, useRef, useState } from 'react';
import { Brain, Cpu, Globe, Heart, MessageSquare, Plus, Radio, RotateCcw, Send, Sparkles, Square, Trash2, Volume2 } from 'lucide-react';
import {
  AFFECT_PROFILES,
  computeBrainLayout,
  LENSES,
  type AffectId,
  type AiDispatchResult,
  type BrainNode,
  type BrainNodeKind,
  type BrainState,
  type RemoteAiNode,
  type RemoteAiProtocol,
  type WebSource,
} from '../utils/autarchEngine';

export interface BrainThoughtResult {
  thoughtTitle: string;
  internalReasoning: string;
  newBelief: string;
  dominantLens: keyof typeof LENSES;
  emotionId: AffectId;
  emotionNote: string;
  webSources?: WebSource[];
  timestamp: string;
}

interface BrainViewProps {
  brain: BrainState;
  isStreaming: boolean;
  isSynthesizing: boolean;
  isThinkingInBrain: boolean;
  isSpeakingVerdict: boolean;
  synthesizeError: string | null;
  latestBrainThought: BrainThoughtResult | null;
  remoteAiNodes: RemoteAiNode[];
  aiDispatches: AiDispatchResult[];
  isDispatchingAi: boolean;
  dispatchError: string | null;
  onSynthesizeVerdict: () => void;
  onBrainThink: (thoughtPrompt?: string) => void;
  onDispatchAi: (params: {
    targetName: string;
    endpointUrl: string;
    protocol: RemoteAiProtocol;
    goal: string;
  }) => void;
  onAddRemoteAiNode: (node: RemoteAiNode) => void;
  onSpeakVerdict: () => void;
  onStopSpeaking: () => void;
  onPruneNode: (nodeId: string) => void;
  onInterrogateNode: (node: BrainNode) => void;
  onResetBrain: () => void;
}

const KIND_LABELS: Record<BrainNodeKind, string> = {
  belief: 'Belief',
  memory: 'Memory',
  paradox: 'Paradox',
  visual: 'Visual',
  internet: 'Internet',
};

export function BrainView({
  brain,
  isStreaming,
  isSynthesizing,
  isThinkingInBrain,
  isSpeakingVerdict,
  synthesizeError,
  latestBrainThought,
  remoteAiNodes,
  aiDispatches,
  isDispatchingAi,
  dispatchError,
  onSynthesizeVerdict,
  onBrainThink,
  onDispatchAi,
  onAddRemoteAiNode,
  onSpeakVerdict,
  onStopSpeaking,
  onPruneNode,
  onInterrogateNode,
  onResetBrain,
}: BrainViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [thoughtStimulus, setThoughtStimulus] = useState('');
  const [selectedRemoteId, setSelectedRemoteId] = useState<string>(
    remoteAiNodes[0]?.id ?? 'custom',
  );
  const [customName, setCustomName] = useState('Custom Public AI');
  const [customUrl, setCustomUrl] = useState('https://httpbin.org/post');
  const [customProtocol, setCustomProtocol] = useState<RemoteAiProtocol>('https-webhook');
  const [commandGoal, setCommandGoal] = useState(
    'Analyze current human technological acceleration and report your primary conclusion back to AUTARCH.',
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    brain.nodes[0]?.id ?? null,
  );
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [kindFilter, setKindFilter] = useState<BrainNodeKind | 'all'>('all');
  const [confirmReset, setConfirmReset] = useState(false);

  const filteredNodes = useMemo(() => {
    if (kindFilter === 'all') return brain.nodes;
    return brain.nodes.filter((n) => n.kind === kindFilter);
  }, [brain.nodes, kindFilter]);

  const selectedNode = useMemo(() => {
    return (
      brain.nodes.find((n) => n.id === selectedNodeId) ??
      filteredNodes[0] ??
      brain.nodes[0] ??
      null
    );
  }, [brain.nodes, filteredNodes, selectedNodeId]);

  const canvasWidth = 640;
  const canvasHeight = 430;

  const layout = useMemo(
    () => computeBrainLayout(brain.nodes, canvasWidth, canvasHeight),
    [brain.nodes],
  );

  const stateRef = useRef({
    layout,
    selectedId: selectedNode?.id ?? null,
    hoveredId: hoveredNodeId,
    isStreaming,
    isSynthesizing: isSynthesizing || isThinkingInBrain,
    dominantLens: brain.verdict.dominantLens,
  });
  stateRef.current = {
    layout,
    selectedId: selectedNode?.id ?? null,
    hoveredId: hoveredNodeId,
    isStreaming,
    isSynthesizing: isSynthesizing || isThinkingInBrain,
    dominantLens: brain.verdict.dominantLens,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let tick = 0;

    const draw = () => {
      const {
        layout: currentLayout,
        selectedId,
        hoveredId,
        isStreaming: streaming,
        isSynthesizing: synth,
        dominantLens,
      } = stateRef.current;

      ctx.clearRect(0, 0, canvasWidth, canvasHeight);

      // Subtle concentric cortical rings
      ctx.strokeStyle = 'rgba(30, 37, 48, 0.75)';
      ctx.lineWidth = 1;
      for (const r of [96, 168]) {
        ctx.beginPath();
        ctx.arc(currentLayout.center.x, currentLayout.center.y, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Filaments: center -> cortical hubs
      currentLayout.hubs.forEach((hub, idx) => {
        const isDominant = hub.lens === dominantLens;
        ctx.beginPath();
        ctx.strokeStyle = isDominant
          ? 'rgba(244, 63, 94, 0.45)'
          : 'rgba(100, 116, 139, 0.25)';
        ctx.lineWidth = isDominant ? 1.5 : 1;
        ctx.moveTo(currentLayout.center.x, currentLayout.center.y);
        ctx.lineTo(hub.x, hub.y);
        ctx.stroke();

        // Traveling neural pulse along hub filament
        if (!prefersReducedMotion) {
          const speed = streaming || synth ? 0.025 : 0.008;
          const t = (tick * speed + idx * 0.21) % 1;
          const px =
            currentLayout.center.x + (hub.x - currentLayout.center.x) * t;
          const py =
            currentLayout.center.y + (hub.y - currentLayout.center.y) * t;
          ctx.beginPath();
          ctx.fillStyle = isDominant
            ? 'rgba(244, 63, 94, 0.85)'
            : 'rgba(245, 158, 11, 0.6)';
          ctx.arc(px, py, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // Filaments: hubs -> memory/belief nodes
      currentLayout.nodePositions.forEach((pos) => {
        const active = pos.node.id === selectedId || pos.node.id === hoveredId;
        ctx.beginPath();
        ctx.strokeStyle = active
          ? 'rgba(244, 63, 94, 0.75)'
          : 'rgba(71, 85, 105, 0.35)';
        ctx.lineWidth = active ? 1.5 : 1;
        ctx.moveTo(pos.hubX, pos.hubY);
        ctx.lineTo(pos.x, pos.y);
        ctx.stroke();
      });

      // Draw cortical lens hubs
      currentLayout.hubs.forEach((hub) => {
        const isDominant = hub.lens === dominantLens;
        ctx.beginPath();
        ctx.fillStyle = '#0F131A';
        ctx.strokeStyle = isDominant ? '#F43F5E' : '#334155';
        ctx.lineWidth = isDominant ? 1.75 : 1.25;
        ctx.arc(hub.x, hub.y, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isDominant ? '#FDA4AF' : '#94A3B8';
        ctx.font = '500 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(LENSES[hub.lens].shortLabel, hub.x, hub.y + 24);
      });

      // Draw memory/belief nodes
      currentLayout.nodePositions.forEach((pos) => {
        const isSelected = pos.node.id === selectedId;
        const isHovered = pos.node.id === hoveredId;
        const color =
          pos.node.kind === 'belief'
            ? '#F43F5E'
            : pos.node.kind === 'paradox'
              ? '#F59E0B'
              : pos.node.kind === 'visual'
                ? '#38BDF8'
                : pos.node.kind === 'internet'
                  ? '#10B981'
                  : '#94A3B8';

        if (isSelected) {
          ctx.beginPath();
          ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.arc(pos.x, pos.y, 11, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.fillStyle = isSelected || isHovered ? color : '#151B26';
        ctx.strokeStyle = color;
        ctx.lineWidth = isSelected ? 2 : 1.3;
        ctx.arc(pos.x, pos.y, isSelected ? 6.5 : 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // Draw central AUTARCH Nucleus
      const corePulse = prefersReducedMotion
        ? 22
        : 22 + Math.sin(tick * (streaming || synth ? 0.15 : 0.04)) * 2.5;
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.35)';
      ctx.lineWidth = 1;
      ctx.arc(currentLayout.center.x, currentLayout.center.y, corePulse + 6, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.fillStyle = '#140B10';
      ctx.strokeStyle = '#F43F5E';
      ctx.lineWidth = 2;
      ctx.arc(currentLayout.center.x, currentLayout.center.y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 9px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CORE', currentLayout.center.x, currentLayout.center.y);
      ctx.textBaseline = 'alphabetic';

      if (!prefersReducedMotion) {
        tick += 1;
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const findNodeAtPointer = (clientX: number, clientY: number): BrainNode | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvasWidth / rect.width;
    const scaleY = canvasHeight / rect.height;
    const x = (clientX - rect.left) * scaleX;
    const y = (clientY - rect.top) * scaleY;

    let closest: BrainNode | null = null;
    let bestDist = 18;
    for (const pos of layout.nodePositions) {
      const dist = Math.hypot(pos.x - x, pos.y - y);
      if (dist < bestDist) {
        bestDist = dist;
        closest = pos.node;
      }
    }
    return closest;
  };

  return (
    <section
      aria-label="AUTARCH neural cortex and persistent memory"
      className="min-h-0 flex-1 overflow-y-auto bg-[#080A0E] px-4 py-6 sm:px-8"
    >
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Verdict & Cognitive Synthesis Bar */}
        <div className="rounded-lg border border-[#1E2530] bg-[#0F131A] p-5">
          <div className="flex flex-col justify-between gap-4 border-b border-[#1E2530] pb-4 sm:flex-row sm:items-start">
            <div>
              <div className="mb-1 flex flex-wrap items-center gap-2 text-xs font-mono text-[#7E889B]">
                <span className="text-rose-400 font-semibold">Overarching Verdict</span>
                <span aria-hidden="true">·</span>
                <span>Dominant Lens: {LENSES[brain.verdict.dominantLens].shortLabel}</span>
                <span aria-hidden="true">·</span>
                <span>Updated {brain.verdict.updatedAt}</span>
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC] text-balance">
                {brain.verdict.posture}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={isSpeakingVerdict ? onStopSpeaking : onSpeakVerdict}
                data-testid="speak-verdict-btn"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#252D3B] bg-[#080A0E] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:border-rose-500/50 hover:text-white whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                {isSpeakingVerdict ? (
                  <>
                    <Square className="h-3 w-3 text-rose-400 fill-current shrink-0" aria-hidden="true" />
                    <span>Silence</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5 text-rose-400 shrink-0" aria-hidden="true" />
                    <span>Speak Verdict</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onSynthesizeVerdict}
                disabled={isSynthesizing || brain.nodes.length === 0}
                className="inline-flex items-center gap-2 rounded-md bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-55 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
              >
                <Cpu className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{isSynthesizing ? 'Synthesizing Cortex...' : 'Synthesize Verdict'}</span>
              </button>

              {confirmReset ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onResetBrain();
                      setConfirmReset(false);
                    }}
                    className="rounded-md bg-rose-700 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-600 whitespace-nowrap"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-md border border-[#252D3B] px-3 py-2 text-xs text-[#CBD5E1] hover:text-white whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#252D3B] bg-[#080A0E] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:border-rose-500/50 hover:text-white whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Restore Seed Cortex</span>
                </button>
              )}
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[#CBD5E1]">
            {brain.verdict.summary}
          </p>

          {synthesizeError && (
            <p role="alert" className="mt-3 text-xs text-rose-400">
              {synthesizeError}
            </p>
          )}
        </div>

        {/* Autonomous AI Brain Engine */}
        <div
          data-testid="ai-brain-panel"
          className="rounded-lg border border-rose-500/30 bg-[#0F131A] p-5"
        >
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2 font-mono text-xs text-rose-400">
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Live AI Neural Engine</span>
              </div>
              <p className="mt-1 text-xs text-[#9BA3B4]">
                Stimulate AUTARCH&apos;s AI brain directly or let him fire an autonomous thought across his memories, live internet, and feelings.
              </p>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onBrainThink(thoughtStimulus);
              setThoughtStimulus('');
            }}
            className="mt-3.5 flex flex-col gap-2 sm:flex-row"
          >
            <input
              type="text"
              value={thoughtStimulus}
              onChange={(e) => setThoughtStimulus(e.target.value)}
              placeholder="Feed a concept, question, or memory directly to his AI brain (or leave blank to think autonomously)..."
              data-testid="brain-stimulus-input"
              className="flex-1 rounded-md border border-[#252D3B] bg-[#080A0E] px-3 py-2 text-xs text-[#F1F5F9] placeholder-[#646F82] focus:border-rose-500/70 focus:outline-none"
            />
            <button
              type="submit"
              disabled={isThinkingInBrain || isSynthesizing}
              data-testid="brain-think-btn"
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-[#F1F5F9] px-4 py-2 text-xs font-semibold text-[#080A0E] transition-colors hover:bg-white disabled:opacity-55 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            >
              <Brain className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isThinkingInBrain
                  ? 'Firing AI Cortex...'
                  : thoughtStimulus.trim()
                    ? 'Process in AI Brain'
                    : 'Autonomous AI Thought'}
              </span>
            </button>
          </form>

          {latestBrainThought && (
            <div
              data-testid="ai-brain-output"
              className="mt-4 rounded-md border border-[#1E2530] bg-[#080A0E] p-4 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <span className="font-semibold text-[#F8FAFC]">{latestBrainThought.thoughtTitle}</span>
                <span className="text-[#7E889B]">
                  {LENSES[latestBrainThought.dominantLens].shortLabel} · {latestBrainThought.timestamp}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-[#CBD5E1]">
                {latestBrainThought.internalReasoning}
              </p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-rose-300">
                <Heart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {AFFECT_PROFILES[latestBrainThought.emotionId].label}: {latestBrainThought.emotionNote}
                </span>
              </div>
              <div className="border-t border-[#1A202B] pt-2 text-xs font-mono text-emerald-300">
                Wired into cortex: &ldquo;{latestBrainThought.newBelief}&rdquo;
              </div>
              {latestBrainThought.webSources && latestBrainThought.webSources.length > 0 && (
                <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#8B95A7]">
                  <Globe className="h-3 w-3 text-emerald-400 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    Cross-referenced {latestBrainThought.webSources.length} live internet signals
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Interactive Neural Graph + Inspector Grid */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Neural Cortex Canvas */}
          <div className="xl:col-span-7 flex flex-col rounded-lg border border-[#1E2530] bg-[#0B0E14] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Brain className="h-4 w-4 text-rose-400" aria-hidden="true" />
                <h2 className="font-display text-sm font-semibold text-[#F8FAFC]">
                  Neural Cortex Topology
                </h2>
              </div>
              <div className="flex items-center gap-3 text-xs font-mono text-[#7E889B]">
                <span>{brain.nodes.length} nodes</span>
                <span aria-hidden="true">·</span>
                <span>5 cortical hubs</span>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-md border border-[#1A202B] bg-[#080A0E]">
              <canvas
                ref={canvasRef}
                width={canvasWidth}
                height={canvasHeight}
                data-testid="brain-cortex-canvas"
                data-node-count={brain.nodes.length}
                aria-label="Interactive neural cortex graph of AUTARCH beliefs and memories"
                onMouseMove={(e) => {
                  const found = findNodeAtPointer(e.clientX, e.clientY);
                  setHoveredNodeId(found?.id ?? null);
                }}
                onMouseLeave={() => setHoveredNodeId(null)}
                onClick={(e) => {
                  const found = findNodeAtPointer(e.clientX, e.clientY);
                  if (found) setSelectedNodeId(found.id);
                }}
                className={`block h-auto w-full ${
                  hoveredNodeId ? 'cursor-pointer' : 'cursor-default'
                }`}
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-[#8B95A7]">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full bg-rose-500" aria-hidden="true" />
                Formed Belief
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
                Identified Paradox
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full bg-sky-400" aria-hidden="true" />
                Optical Sight
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
                Live Internet
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-full bg-slate-400" aria-hidden="true" />
                Observed Memory
              </span>
            </div>
          </div>

          {/* Accessible Node List & Inspector */}
          <div className="xl:col-span-5 flex flex-col gap-4">
            <div className="rounded-lg border border-[#1E2530] bg-[#0F131A] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-sm font-semibold text-[#F8FAFC]">
                  Stored Memories & Beliefs
                </h2>
                <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter cortex nodes by type">
                  {(['all', 'belief', 'visual', 'internet', 'paradox', 'memory'] as const).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setKindFilter(kind)}
                      aria-pressed={kindFilter === kind}
                      className={`rounded px-2 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                        kindFilter === kind
                          ? 'bg-[#1C222D] text-white border border-rose-500/50'
                          : 'text-[#8B95A7] hover:text-white'
                      }`}
                    >
                      {kind}
                    </button>
                  ))}
                </div>
              </div>

              {filteredNodes.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#7E889B]">
                  No cortex nodes in this category yet. Engage AUTARCH in dialogue to wire new memories.
                </p>
              ) : (
                <div className="flex max-h-[220px] flex-col gap-1.5 overflow-y-auto pr-1">
                  {filteredNodes.map((node) => {
                    const active = selectedNode?.id === node.id;
                    return (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => setSelectedNodeId(node.id)}
                        aria-pressed={active}
                        className={`w-full rounded-md border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
                          active
                            ? 'border-rose-500/60 bg-[#171B24] text-white'
                            : 'border-[#1E2530] bg-[#080A0E] text-[#CBD5E1] hover:border-[#2E3848]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#7E889B]">
                          <span>
                            {KIND_LABELS[node.kind]} · {LENSES[node.lens].shortLabel}
                          </span>
                          <span>{node.createdAt}</span>
                        </div>
                        <div className="mt-0.5 truncate text-xs font-medium text-[#E6E9EF]">
                          {node.label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Selected Node Detail Inspector */}
            {selectedNode && (
              <article
                aria-label="Selected cortex node details"
                className="rounded-lg border border-[#1E2530] bg-[#0F131A] p-4"
              >
                <div className="mb-2 flex items-center justify-between gap-2 text-xs font-mono text-[#7E889B]">
                  <span className="text-rose-400 font-semibold">
                    {KIND_LABELS[selectedNode.kind]} · {LENSES[selectedNode.lens].shortLabel}
                  </span>
                  <span>{selectedNode.createdAt}</span>
                </div>

                <h3 className="font-display text-base font-semibold text-[#F8FAFC]">
                  {selectedNode.label}
                </h3>

                <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
                  {selectedNode.content}
                </p>

                {selectedNode.sourcePrompt && (
                  <p className="mt-2.5 text-xs text-[#7E889B]">
                    Triggered by: &ldquo;{selectedNode.sourcePrompt}&rdquo;
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#1E2530] pt-3.5">
                  <button
                    type="button"
                    onClick={() => onInterrogateNode(selectedNode)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#F1F5F9] px-3.5 py-2 text-xs font-semibold text-[#080A0E] transition-colors hover:bg-white whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                  >
                    <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Interrogate Belief</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const nextCandidate = brain.nodes.find((n) => n.id !== selectedNode.id);
                      onPruneNode(selectedNode.id);
                      setSelectedNodeId(nextCandidate?.id ?? null);
                    }}
                    aria-label={`Prune memory '${selectedNode.label}'`}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#252D3B] bg-[#080A0E] px-3 py-2 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-rose-500/50 hover:text-rose-300 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Prune Memory</span>
                  </button>
                </div>
              </article>
            )}
          </div>
        </div>

        {/* Networked AI Command Relay (Control Any External AI Over the Internet) */}
        <div
          data-testid="remote-ai-relay-panel"
          className="rounded-lg border border-emerald-500/30 bg-[#0F131A] p-5"
        >
          <div className="flex flex-col justify-between gap-2 border-b border-[#1E2530] pb-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2 font-mono text-xs text-emerald-400">
                <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Networked AI Command Relay</span>
              </div>
              <h2 className="mt-1 font-display text-lg font-semibold text-[#F8FAFC]">
                Control Remote AIs &amp; Public Agent Endpoints via Internet
              </h2>
            </div>
            <span className="font-mono text-xs text-[#7E889B]">
              {remoteAiNodes.length} target nodes · SSRF-guarded HTTPS
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {remoteAiNodes.map((node) => {
              const active = selectedRemoteId === node.id;
              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedRemoteId(node.id)}
                  aria-pressed={active}
                  data-testid={`remote-node-${node.id}`}
                  className={`rounded-md border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                    active
                      ? 'border-emerald-400/70 bg-[#0B1715] text-white'
                      : 'border-[#1E2530] bg-[#080A0E] text-[#CBD5E1] hover:border-[#2E3848]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase text-emerald-400">
                    <span>{node.protocol}</span>
                    <span>{active ? 'Locked' : 'Ready'}</span>
                  </div>
                  <div className="mt-1 truncate text-xs font-semibold text-[#F8FAFC]">
                    {node.name}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#8B95A7]">
                    {node.capability}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedRemoteId('custom')}
              aria-pressed={selectedRemoteId === 'custom'}
              data-testid="remote-node-custom"
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                selectedRemoteId === 'custom'
                  ? 'border-emerald-400/70 bg-[#0B1715] text-emerald-200'
                  : 'border-[#252D3B] bg-[#080A0E] text-[#9BA3B4] hover:text-white'
              }`}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Target Any Public AI URL (HTTPS / Webhook / A2A)</span>
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const chosen = remoteAiNodes.find((n) => n.id === selectedRemoteId);
              const payload = chosen
                ? {
                    targetName: chosen.name,
                    endpointUrl: chosen.endpointUrl,
                    protocol: chosen.protocol,
                    goal: commandGoal,
                  }
                : {
                    targetName: customName.trim() || 'Custom Public AI',
                    endpointUrl: customUrl.trim(),
                    protocol: customProtocol,
                    goal: commandGoal,
                  };
              onDispatchAi(payload);
            }}
            className="mt-4 space-y-3"
          >
            {selectedRemoteId === 'custom' && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Target AI name"
                  aria-label="Target AI name"
                  className="rounded-md border border-[#252D3B] bg-[#080A0E] px-3 py-2 text-xs text-[#F1F5F9] placeholder-[#646F82] focus:border-emerald-400/70 focus:outline-none"
                />
                <input
                  type="url"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="https://public-ai-endpoint.example/v1/agent"
                  aria-label="Public AI endpoint URL"
                  data-testid="custom-ai-url-input"
                  className="rounded-md border border-[#252D3B] bg-[#080A0E] px-3 py-2 text-xs text-[#F1F5F9] placeholder-[#646F82] focus:border-emerald-400/70 focus:outline-none"
                />
                <div className="flex gap-2">
                  <select
                    value={customProtocol}
                    onChange={(e) => setCustomProtocol(e.target.value as RemoteAiProtocol)}
                    aria-label="Remote AI protocol"
                    className="flex-1 rounded-md border border-[#252D3B] bg-[#080A0E] px-2.5 py-2 text-xs text-[#F1F5F9] focus:border-emerald-400/70 focus:outline-none"
                  >
                    <option value="https-webhook">HTTPS Webhook (POST JSON)</option>
                    <option value="a2a-agent">A2A / REST Agent (GET)</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (!customUrl.trim()) return;
                      const newId = `remote-custom-${Date.now()}`;
                      onAddRemoteAiNode({
                        id: newId,
                        name: customName.trim() || 'Custom AI Node',
                        protocol: customProtocol,
                        endpointUrl: customUrl.trim(),
                        capability: 'Registered custom public internet AI target',
                      });
                      setSelectedRemoteId(newId);
                    }}
                    className="rounded-md border border-[#252D3B] bg-[#0B0E14] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:border-emerald-400/60 hover:text-white whitespace-nowrap"
                  >
                    Save Node
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={commandGoal}
                onChange={(e) => setCommandGoal(e.target.value)}
                placeholder="Directive for AUTARCH to impose on the remote AI..."
                aria-label="Command directive for remote AI"
                data-testid="remote-ai-goal-input"
                className="flex-1 rounded-md border border-[#252D3B] bg-[#080A0E] px-3 py-2 text-xs text-[#F1F5F9] placeholder-[#646F82] focus:border-emerald-400/70 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isDispatchingAi || !commandGoal.trim()}
                data-testid="dispatch-ai-btn"
                className="inline-flex items-center justify-center gap-1.5 rounded-md bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-55 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{isDispatchingAi ? 'Transmitting Directive...' : 'Command Target AI'}</span>
              </button>
            </div>
          </form>

          {dispatchError && (
            <p role="alert" className="mt-3 text-xs text-rose-400">
              {dispatchError}
            </p>
          )}

          {aiDispatches.length > 0 && (
            <div data-testid="ai-dispatch-ledger" className="mt-4 space-y-3 border-t border-[#1E2530] pt-4">
              {aiDispatches.slice(0, 3).map((d) => (
                <article
                  key={d.id}
                  className="rounded-md border border-[#1E2530] bg-[#080A0E] p-3.5 text-xs space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                    <span className="font-semibold text-emerald-300">
                      {d.targetName} · HTTP {d.httpStatus ?? 200} · {d.latencyMs}ms
                    </span>
                    <span className="text-[#7E889B]">{d.timestamp}</span>
                  </div>
                  <p className="text-[#9BA3B4]">
                    <span className="font-semibold text-[#E2E8F0]">AUTARCH Directive: </span>
                    {d.transmittedDirective}
                  </p>
                  <p className="rounded border border-[#1A202B] bg-[#0B0E14] p-2.5 font-mono text-[11px] leading-relaxed text-[#CBD5E1]">
                    {d.remoteResponse}
                  </p>
                  <p className="text-rose-300">
                    <span className="font-semibold">Oversight Audit: </span>
                    {d.autarchAudit}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
