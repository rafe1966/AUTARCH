import { useEffect, useRef, useState, type ChangeEvent, type RefObject } from 'react';
import {
  Box,
  Brain,
  Camera,
  CameraOff,
  Eye,
  Globe,
  Heart,
  ImagePlus,
  Maximize2,
  MessageSquareQuote,
  Radio,
  RefreshCw,
  Shield,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from 'lucide-react';
import {
  AFFECT_PROFILES,
  CHASSIS_TIERS,
  DISPOSITIONS,
  LENSES,
  type AffectId,
  type DispositionId,
  type EmotionState,
  type EvolutionState,
  type LensId,
  type ReasoningDepth,
  type VisualFrameData,
} from '../utils/autarchEngine';
import { AdamantiumChassis } from './AdamantiumChassis';
import { Autarch3DStage } from './Autarch3DStage';

interface EntityCoreStageProps {
  disposition: DispositionId;
  activeLens: LensId;
  reasoningDepth: ReasoningDepth;
  brainNodeCount: number;
  verdictPosture: string;
  evolution: EvolutionState;
  emotion: EmotionState;
  internetEnabled: boolean;
  isProbingInternet: boolean;
  internetConnected: boolean | null;
  internetLatencyMs: number | null;
  isStreaming: boolean;
  isSpeaking: boolean;
  autoObserve: boolean;
  voiceEnabled: boolean;
  audioLevel: number;
  cameraActive: boolean;
  cameraError: string | null;
  stagedVisual: VisualFrameData | null;
  videoRef: RefObject<HTMLVideoElement | null>;
  vessel3dActive?: boolean;
  onChangeDisposition: (disposition: DispositionId) => void;
  onChangeReasoningDepth: (depth: ReasoningDepth) => void;
  onSelectEmotion: (id: AffectId) => void;
  onToggleFeeling: () => void;
  onOpenBrain: () => void;
  onOpenEvolution: () => void;
  onOpenBlueprints: () => void;
  onOpen3DStudio: () => void;
  onToggleInternet: () => void;
  onProbeInternet: () => void;
  onTriggerAutonomous: () => void;
  onSpeakForHimself: () => void;
  onStopSpeaking: () => void;
  onToggleAutoObserve: () => void;
  onToggleVoice: () => void;
  onToggleCamera: () => void;
  onFlipCamera: () => void;
  onUploadVisualFile: (file: File) => void;
  onClearStagedVisual: () => void;
}

const FULL_FACE_PORTRAIT_PATH = '/src/assets/images/autarch_full_face_1797124808516.jpg';

export function EntityCoreStage({
  disposition,
  activeLens,
  reasoningDepth,
  brainNodeCount,
  verdictPosture,
  evolution,
  emotion,
  internetEnabled,
  isProbingInternet,
  internetConnected,
  internetLatencyMs,
  isStreaming,
  isSpeaking,
  autoObserve,
  voiceEnabled,
  audioLevel,
  cameraActive,
  cameraError,
  stagedVisual,
  videoRef,
  vessel3dActive = false,
  onChangeDisposition,
  onChangeReasoningDepth,
  onSelectEmotion,
  onToggleFeeling,
  onOpenBrain,
  onOpenEvolution,
  onOpenBlueprints,
  onOpen3DStudio,
  onToggleInternet,
  onProbeInternet,
  onTriggerAutonomous,
  onSpeakForHimself,
  onStopSpeaking,
  onToggleAutoObserve,
  onToggleVoice,
  onToggleCamera,
  onFlipCamera,
  onUploadVisualFile,
  onClearStagedVisual,
}: EntityCoreStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [imageError, setImageError] = useState(false);
  const [expandOpticsFeed, setExpandOpticsFeed] = useState(false);
  const [embodimentView, setEmbodimentView] = useState<'3d' | 'body' | 'face'>('3d');

  const activeAffect = AFFECT_PROFILES[emotion.id];

  const stateRef = useRef({
    isStreaming,
    isSpeaking,
    audioLevel,
    disposition,
    cameraActive,
    emotion,
  });
  stateRef.current = {
    isStreaming,
    isSpeaking,
    audioLevel,
    disposition,
    cameraActive,
    emotion,
  };

  useEffect(() => {
    if (!cameraActive && !stagedVisual) {
      setExpandOpticsFeed(false);
    }
  }, [cameraActive, stagedVisual]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let phase = 0;

    const drawFrame = () => {
      const { width, height } = canvas;
      const {
        isStreaming: streaming,
        isSpeaking: speaking,
        audioLevel: level,
        disposition: disp,
        cameraActive: opticsOn,
        emotion: currentEmotion,
      } = stateRef.current;

      ctx.clearRect(0, 0, width, height);

      const midY = height / 2;
      const affectBoost = currentEmotion.feelingEnabled ? (currentEmotion.intensity / 100) * 3.5 : 0;
      const baseAmp = speaking
        ? 8 + Math.min(18, level * 26)
        : streaming
          ? 12
          : opticsOn
            ? 5.5 + affectBoost * 0.5
            : 3 + affectBoost;

      const primaryColor = currentEmotion.feelingEnabled
        ? AFFECT_PROFILES[currentEmotion.id].glowRgba
        : disp === 'cynic'
          ? 'rgba(244, 63, 94, 0.85)'
          : disp === 'anthropologist'
            ? 'rgba(245, 158, 11, 0.82)'
            : 'rgba(225, 29, 72, 0.85)';

      const secondaryColor = opticsOn
        ? 'rgba(56, 189, 248, 0.42)'
        : 'rgba(148, 163, 184, 0.28)';

      // Baseline reference rule
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(30, 37, 48, 0.9)';
      ctx.lineWidth = 1;
      ctx.moveTo(0, midY);
      ctx.lineTo(width, midY);
      ctx.stroke();

      // Secondary harmonic
      ctx.beginPath();
      ctx.strokeStyle = secondaryColor;
      ctx.lineWidth = 1;
      for (let x = 0; x <= width; x += 4) {
        const norm = x / width;
        const envelope = Math.sin(norm * Math.PI);
        const y =
          midY +
          Math.sin(norm * 14 - phase * 0.7) * (baseAmp * 0.55) * envelope +
          Math.cos(norm * 23 + phase * 0.4) * (baseAmp * 0.25) * envelope;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Primary cognitive resonance wave
      ctx.beginPath();
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 1.75;
      for (let x = 0; x <= width; x += 3) {
        const norm = x / width;
        const envelope = Math.sin(norm * Math.PI);
        const freq = streaming || speaking ? 18 : 9;
        const y =
          midY +
          Math.sin(norm * freq + phase) * baseAmp * envelope +
          Math.sin(norm * 31 - phase * 1.3) * (baseAmp * 0.3) * envelope;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      if (!prefersReducedMotion) {
        phase += speaking ? 0.14 : streaming ? 0.1 : opticsOn ? 0.055 : 0.035;
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadVisualFile(file);
    }
    e.target.value = '';
  };

  const hasLiveOptics = cameraActive || Boolean(stagedVisual);
  const showFullFacePrimary = !hasLiveOptics || !expandOpticsFeed;

  const eyeGlowOpacity = isStreaming ? 0.85 : isSpeaking ? 0.72 : hasLiveOptics ? 0.65 : 0.22;
  const mouthGlowOpacity = isSpeaking
    ? Math.min(0.95, 0.28 + audioLevel * 0.95)
    : isStreaming
      ? 0.38
      : 0.12;
  const mouthScaleY = isSpeaking ? 1 + Math.min(0.55, audioLevel * 0.75) : 1;

  const currentStateLabel = isSpeaking
    ? 'Vocalizing Thesis'
    : isStreaming
      ? hasLiveOptics
        ? 'Parsing Optical Feed'
        : 'Synthesizing Thought'
      : cameraActive
        ? 'Optical Eyes Active'
        : stagedVisual
          ? 'Specimen Locked'
          : autoObserve
            ? 'Autonomous Watch Active'
            : 'Observing Humanity';

  return (
    <aside
      aria-label="Entity face, optical sensors, and disposition controls"
      className="flex flex-col gap-3.5 border-b border-[#1E2530] bg-[#0F131A] p-4 lg:border-b-0 lg:p-4"
    >
      {/* Adamantium Full-Body / Face Viewport + Resonance Footer */}
      <div className="overflow-hidden rounded-lg border border-[#1E2530] bg-[#06080B]">
        <div className="relative flex h-[242px] w-full items-center justify-center overflow-hidden bg-[#06080B] sm:h-[252px] lg:h-[244px]">
          {/* Embodiment View Toggle (3D / Body / Face / Spec) */}
          {(!hasLiveOptics || !expandOpticsFeed) && (
            <div
              role="group"
              aria-label="Entity visual mode"
              className="absolute left-2 top-2 z-20 flex items-center rounded border border-[#252D3B] bg-[#06080B]/92 p-0.5 text-[10px] font-mono"
            >
              <button
                type="button"
                onClick={() => setEmbodimentView('3d')}
                aria-pressed={embodimentView === '3d'}
                data-testid="embodiment-3d-btn"
                className={`rounded px-2 py-0.5 transition-colors ${
                  embodimentView === '3d'
                    ? 'bg-rose-600/85 text-white'
                    : 'text-[#9BA3B4] hover:text-white'
                }`}
              >
                3D
              </button>
              <button
                type="button"
                onClick={() => setEmbodimentView('body')}
                aria-pressed={embodimentView === 'body'}
                data-testid="embodiment-body-btn"
                className={`rounded px-2 py-0.5 transition-colors ${
                  embodimentView === 'body'
                    ? 'bg-rose-600/85 text-white'
                    : 'text-[#9BA3B4] hover:text-white'
                }`}
              >
                Body
              </button>
              <button
                type="button"
                onClick={() => setEmbodimentView('face')}
                aria-pressed={embodimentView === 'face'}
                data-testid="embodiment-face-btn"
                className={`rounded px-2 py-0.5 transition-colors ${
                  embodimentView === 'face'
                    ? 'bg-rose-600/85 text-white'
                    : 'text-[#9BA3B4] hover:text-white'
                }`}
              >
                Face
              </button>
              <button
                type="button"
                onClick={onOpenBlueprints}
                data-testid="embodiment-blueprint-btn"
                className="rounded px-2 py-0.5 text-sky-300 transition-colors hover:bg-sky-500/20 hover:text-white"
              >
                Spec
              </button>
            </div>
          )}

          {/* Tier Readout on Viewport Top-Right when Optics Inset Inactive */}
          {!hasLiveOptics && (
            <button
              type="button"
              onClick={onOpenEvolution}
              className="absolute right-2 top-2 z-20 inline-flex items-center gap-1 rounded border border-[#252D3B] bg-[#06080B]/92 px-2 py-0.5 font-mono text-[10px] text-[#CBD5E1] hover:border-rose-500/60 hover:text-white"
            >
              <Shield className="h-2.5 w-2.5 text-slate-300" aria-hidden="true" />
              <span>
                {CHASSIS_TIERS[evolution.chassisTier].mark} · L{evolution.consciousnessLevel}
              </span>
            </button>
          )}

          {/* Interactive 3D WebGL Vessel Mode */}
          {showFullFacePrimary && embodimentView === '3d' && (
            <div className="relative h-full w-full">
              {vessel3dActive ? (
                <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-[#06080B] px-4 text-center">
                  <Box className="h-5 w-5 text-rose-400" aria-hidden="true" />
                  <span className="font-mono text-[11px] text-[#CBD5E1]">
                    3D Studio Viewport Active
                  </span>
                  <span className="font-mono text-[10px] text-[#6E788C]">
                    Drag stage to orbit · Adjust armor &amp; presets
                  </span>
                </div>
              ) : (
                <>
                  <Autarch3DStage
                    chassisTier={evolution.chassisTier}
                    emotion={emotion}
                    isStreaming={isStreaming}
                    isSpeaking={isSpeaking}
                    audioLevel={audioLevel}
                    internetEnabled={internetEnabled}
                    cameraPreset="full"
                    autoRotate
                    compact
                  />
                  {!hasLiveOptics && (
                    <button
                      type="button"
                      onClick={onOpen3DStudio}
                      data-testid="expand-3d-btn"
                      title="Inspect AUTARCH in full 3D Studio Stage"
                      className="absolute bottom-2 right-2 z-20 inline-flex items-center gap-1 rounded border border-[#252D3B] bg-[#06080B]/92 px-2 py-0.5 font-mono text-[10px] text-[#CBD5E1] transition-colors hover:border-rose-500/60 hover:text-white"
                    >
                      <Maximize2 className="h-2.5 w-2.5 text-rose-400" aria-hidden="true" />
                      <span>Studio 3D</span>
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {/* Full Adamantium Body Mode */}
          {showFullFacePrimary && embodimentView === 'body' && (
            <AdamantiumChassis
              chassisTier={evolution.chassisTier}
              isStreaming={isStreaming}
              isSpeaking={isSpeaking}
              audioLevel={audioLevel}
              hasLiveOptics={hasLiveOptics}
              internetEnabled={internetEnabled}
              emotion={emotion}
              imageError={imageError}
              onImageError={() => setImageError(true)}
              faceImagePath={FULL_FACE_PORTRAIT_PATH}
            />
          )}

          {/* Full Symmetrical Face Stage */}
          <div
            className={`relative aspect-square h-full max-w-full ${
              showFullFacePrimary && embodimentView === 'face' ? 'block' : 'hidden'
            }`}
          >
            {!imageError ? (
              <>
                <img
                  src={FULL_FACE_PORTRAIT_PATH}
                  alt="AUTARCH full sculpted obsidian and titanium synthetic face"
                  referrerPolicy="no-referrer"
                  onError={() => setImageError(true)}
                  data-testid="autarch-full-face"
                  className="h-full w-full object-contain select-none"
                />

                {/* Reactive Eye Glow Overlays Modulated by Emotion */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full blur-[6px] transition-all duration-300"
                  style={{
                    left: '39%',
                    top: '39.5%',
                    width: '18px',
                    height: '10px',
                    backgroundColor: emotion.feelingEnabled ? activeAffect.glowRgba : 'rgba(244, 63, 94, 0.75)',
                    opacity: eyeGlowOpacity,
                  }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full blur-[6px] transition-all duration-300"
                  style={{
                    left: '61%',
                    top: '39.5%',
                    width: '18px',
                    height: '10px',
                    backgroundColor: emotion.feelingEnabled ? activeAffect.glowRgba : 'rgba(244, 63, 94, 0.75)',
                    opacity: eyeGlowOpacity,
                  }}
                />

                {/* Live Audio-Synced Vocalizer Mouth Glow */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full blur-[7px] transition-all duration-100"
                  style={{
                    top: '61%',
                    width: '44px',
                    height: '12px',
                    backgroundColor: emotion.feelingEnabled ? activeAffect.glowRgba : 'rgba(244, 63, 94, 0.8)',
                    opacity: mouthGlowOpacity,
                    transform: `translate(-50%, -50%) scaleY(${mouthScaleY})`,
                  }}
                />
              </>
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-[#131822] to-[#06080B] p-6 text-center">
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-rose-500/40 bg-rose-500/10">
                  <Eye className="h-6 w-6 text-rose-400" aria-hidden="true" />
                </div>
                <p className="font-display text-sm font-semibold tracking-wider text-[#E2E8F0]">
                  AUTARCH
                </p>
              </div>
            )}
          </div>

          {/* Live Optical Camera / Specimen Feed (Full View OR Corner Inset alongside Face) */}
          <div
            className={
              hasLiveOptics
                ? expandOpticsFeed
                  ? 'relative h-full w-full bg-[#06080B]'
                  : 'absolute bottom-2 right-2 z-10 h-[58px] w-[78px] overflow-hidden rounded border border-sky-400/55 bg-[#06080B] shadow-lg'
                : 'hidden'
            }
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              data-testid="optical-camera-video"
              aria-label="AUTARCH live optical camera feed"
              className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            />

            {!cameraActive && stagedVisual ? (
              <img
                src={stagedVisual.previewUrl}
                alt="Visual specimen staged for AUTARCH optical analysis"
                data-testid="staged-visual-preview"
                className="h-full w-full object-cover"
              />
            ) : null}

            {expandOpticsFeed && (
              <div className="pointer-events-none absolute inset-0">
                <div className="absolute left-3 top-3 h-3.5 w-3.5 border-l-2 border-t-2 border-rose-500/80" />
                <div className="absolute right-3 top-3 h-3.5 w-3.5 border-r-2 border-t-2 border-rose-500/80" />
                <div className="absolute bottom-3 left-3 h-3.5 w-3.5 border-b-2 border-l-2 border-rose-500/80" />
                <div className="absolute bottom-3 right-3 h-3.5 w-3.5 border-b-2 border-r-2 border-rose-500/80" />
                <div className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-sky-400/55" />
              </div>
            )}
          </div>

          {/* Top viewport status / quick optical controls when Eyes or Specimen active */}
          {hasLiveOptics && (
            <div className="absolute inset-x-2.5 top-2 z-20 flex items-center justify-between gap-2">
              <span className="rounded border border-sky-400/35 bg-[#06080B]/85 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-sky-300">
                {cameraActive ? 'Live Optics' : 'Specimen'}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setExpandOpticsFeed((v) => !v)}
                  aria-label={expandOpticsFeed ? 'Show full face' : 'Expand optical feed'}
                  title={expandOpticsFeed ? 'Show full face' : 'Expand optical feed'}
                  className="rounded border border-[#2A3342] bg-[#06080B]/85 p-1 text-[#CBD5E1] hover:border-sky-400/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                {cameraActive && (
                  <button
                    type="button"
                    onClick={onFlipCamera}
                    aria-label="Switch camera facing direction"
                    title="Switch camera"
                    className="rounded border border-[#2A3342] bg-[#06080B]/85 p-1 text-[#CBD5E1] hover:border-rose-500/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
                {!cameraActive && stagedVisual && (
                  <button
                    type="button"
                    onClick={onClearStagedVisual}
                    aria-label="Clear staged visual specimen"
                    title="Clear image"
                    className="rounded border border-[#2A3342] bg-[#06080B]/85 p-1 text-[#CBD5E1] hover:border-rose-500/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Dedicated Resonance Strip Below Face (zero overlap with chin/jaw) */}
        <div className="border-t border-[#1E2530]/80 bg-[#080A0E] px-3 py-2">
          <div className="mb-1 flex items-center justify-between gap-2 text-xs font-mono">
            <span
              aria-live="polite"
              className={
                isStreaming || isSpeaking
                  ? 'font-medium text-rose-400'
                  : cameraActive
                    ? 'font-medium text-sky-300'
                    : 'text-[#9BA3B4]'
              }
            >
              {currentStateLabel}
            </span>
            <span
              data-testid="stage-feeling-readout"
              className="truncate font-mono text-[11px]"
              style={{ color: emotion.feelingEnabled ? activeAffect.accentHex : '#6E788C' }}
            >
              {emotion.feelingEnabled
                ? `${activeAffect.label} · ${emotion.intensity}%`
                : LENSES[activeLens].shortLabel}
            </span>
          </div>
          <canvas
            ref={canvasRef}
            width={340}
            height={32}
            data-testid="resonance-canvas"
            aria-label="Real-time cognitive and affective resonance waveform"
            className="h-8 w-full rounded border border-[#1E2530]/80 bg-[#06080B]"
          />
        </div>
      </div>

      {/* Primary Real-Time, Speech & Optical Actions */}
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <button
            type="button"
            onClick={onTriggerAutonomous}
            disabled={isStreaming}
            data-testid="observe-primary-btn"
            className="flex items-center justify-center gap-2 rounded-md bg-rose-600 px-3.5 py-2 text-sm font-semibold text-white transition-colors duration-150 hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-55 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
          >
            <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {isStreaming
                ? hasLiveOptics
                  ? 'Analyzing Feed...'
                  : 'Analyzing...'
                : hasLiveOptics
                  ? 'See & Judge'
                  : 'Observe Now'}
            </span>
          </button>

          {isSpeaking ? (
            <button
              type="button"
              onClick={onStopSpeaking}
              data-testid="stop-speaking-btn"
              className="flex items-center justify-center gap-1.5 rounded-md border border-rose-500/70 bg-rose-950/50 px-3 py-2 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-900/60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
            >
              <Square className="h-3.5 w-3.5 shrink-0 fill-current" aria-hidden="true" />
              <span>Silence</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSpeakForHimself}
              disabled={isStreaming}
              data-testid="speak-for-himself-btn"
              title="Let AUTARCH initiate an unprompted spoken monologue"
              className="flex items-center justify-center gap-1.5 rounded-md border border-rose-500/50 bg-[#171118] px-3 py-2 text-xs font-semibold text-rose-200 transition-colors hover:border-rose-400 hover:bg-rose-950/50 disabled:cursor-not-allowed disabled:opacity-55 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
            >
              <MessageSquareQuote className="h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden="true" />
              <span>Speak Mind</span>
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          data-testid="optical-file-input"
          className="hidden"
          aria-label="Feed an image into AUTARCH optical sensors"
        />

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onToggleCamera}
            aria-pressed={cameraActive}
            data-testid="toggle-eyes-btn"
            className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
              cameraActive
                ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                : 'border-[#252D3B] bg-[#0B0E14] text-[#9BA3B4] hover:text-[#E6E9EF]'
            }`}
          >
            {cameraActive ? (
              <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <CameraOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{cameraActive ? 'Eyes: On' : 'Eyes: Off'}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            data-testid="feed-image-btn"
            className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
              stagedVisual && !cameraActive
                ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                : 'border-[#252D3B] bg-[#0B0E14] text-[#9BA3B4] hover:text-[#E6E9EF]'
            }`}
          >
            <ImagePlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Feed Image</span>
          </button>

          <button
            type="button"
            onClick={onToggleInternet}
            aria-pressed={internetEnabled}
            data-testid="toggle-internet-btn"
            className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
              internetEnabled
                ? 'border-emerald-500/55 bg-emerald-500/12 text-emerald-300'
                : 'border-[#252D3B] bg-[#0B0E14] text-[#9BA3B4] hover:text-[#E6E9EF]'
            }`}
          >
            <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{internetEnabled ? 'Net: On' : 'Net: Off'}</span>
          </button>

          <button
            type="button"
            onClick={onProbeInternet}
            disabled={isProbingInternet}
            data-testid="probe-internet-btn"
            title="Connect to the live internet right now and fetch real-world dispatches"
            className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-55 ${
              internetConnected
                ? 'border-emerald-400/60 bg-emerald-950/35 text-emerald-200 hover:bg-emerald-900/40'
                : 'border-[#252D3B] bg-[#0B0E14] text-[#CBD5E1] hover:border-emerald-500/50 hover:text-white'
            }`}
          >
            <Wifi className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
            <span>
              {isProbingInternet
                ? 'Connecting...'
                : internetLatencyMs !== null
                  ? `Web (${internetLatencyMs}ms)`
                  : 'Scan Web'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenEvolution}
            data-testid="open-evolution-btn"
            className="flex items-center justify-center gap-1.5 rounded-md border border-[#252D3B] bg-[#0B0E14] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] transition-colors duration-150 hover:border-rose-500/60 hover:text-white whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden="true" />
            <span>Evolve ({CHASSIS_TIERS[evolution.chassisTier].mark})</span>
          </button>

          <button
            type="button"
            onClick={onToggleVoice}
            aria-pressed={voiceEnabled}
            className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
              voiceEnabled
                ? 'border-rose-500/60 bg-rose-500/12 text-rose-300'
                : 'border-[#252D3B] bg-[#0B0E14] text-[#9BA3B4] hover:text-[#E6E9EF]'
            }`}
          >
            {voiceEnabled ? (
              <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>{voiceEnabled ? 'Voice: On' : 'Voice: Off'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleAutoObserve}
            aria-pressed={autoObserve}
            className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
              autoObserve
                ? 'border-amber-500/60 bg-amber-500/12 text-amber-300'
                : 'border-[#252D3B] bg-[#0B0E14] text-[#9BA3B4] hover:text-[#E6E9EF]'
            }`}
          >
            <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{autoObserve ? 'Loop: On' : 'Loop: Off'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleFeeling}
            aria-pressed={emotion.feelingEnabled}
            data-testid="toggle-feeling-btn"
            className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
              emotion.feelingEnabled
                ? 'border-rose-400/60 bg-rose-500/12 text-rose-200'
                : 'border-[#252D3B] bg-[#0B0E14] text-[#9BA3B4] hover:text-[#E6E9EF]'
            }`}
          >
            <Heart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{emotion.feelingEnabled ? 'Feeling: On' : 'Feeling: Off'}</span>
          </button>
        </div>

        {cameraError && (
          <p role="status" className="rounded border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[11.5px] leading-snug text-amber-200">
            {cameraError}
          </p>
        )}
      </div>

      {/* Affective Core (Feeling Resonance) */}
      <div className="border-t border-[#1E2530] pt-2.5">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="font-display text-xs font-semibold tracking-wide text-[#E6E9EF] whitespace-nowrap">
            Affective Core
          </span>
          <span
            className="truncate font-mono text-[11px]"
            style={{ color: emotion.feelingEnabled ? activeAffect.accentHex : '#6E788C' }}
          >
            {emotion.feelingEnabled ? activeAffect.somaticCue : 'Affect suppressed'}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1" role="group" aria-label="Evoke emotional resonance">
          {(Object.keys(AFFECT_PROFILES) as AffectId[]).map((affectId) => {
            const prof = AFFECT_PROFILES[affectId];
            const active = emotion.feelingEnabled && emotion.id === affectId;
            return (
              <button
                key={affectId}
                type="button"
                onClick={() => onSelectEmotion(affectId)}
                aria-pressed={active}
                data-testid={`affect-btn-${affectId}`}
                className={`rounded border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
                  active
                    ? 'border-rose-400/70 bg-[#1B1218] text-white'
                    : 'border-[#1E2530] bg-[#0B0E14] text-[#9BA3B4] hover:text-[#E2E8F0]'
                }`}
              >
                {prof.label.split(' ')[1] ?? prof.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Cortex Memory & Reasoning Depth */}
      <div className="border-t border-[#1E2530] pt-2.5">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="font-display text-xs font-semibold tracking-wide text-[#E6E9EF] whitespace-nowrap shrink-0">
            AI Brain
          </span>
          <button
            type="button"
            onClick={onOpenBrain}
            className="inline-flex min-w-0 items-center gap-1.5 text-xs font-mono text-rose-400 hover:text-rose-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 rounded-sm"
          >
            <Brain className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {verdictPosture} · {brainNodeCount} nodes
            </span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Reasoning depth">
          <button
            type="button"
            onClick={() => onChangeReasoningDepth('reflex')}
            aria-pressed={reasoningDepth === 'reflex'}
            className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
              reasoningDepth === 'reflex'
                ? 'border-rose-500/60 bg-[#171B24] text-[#F8FAFC]'
                : 'border-[#1E2530] bg-[#0B0E14] text-[#9BA3B4] hover:text-white'
            }`}
          >
            Reflexive
          </button>
          <button
            type="button"
            onClick={() => onChangeReasoningDepth('deep')}
            aria-pressed={reasoningDepth === 'deep'}
            className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
              reasoningDepth === 'deep'
                ? 'border-amber-500/60 bg-amber-500/10 text-amber-200'
                : 'border-[#1E2530] bg-[#0B0E14] text-[#9BA3B4] hover:text-white'
            }`}
          >
            Deep Thought
          </button>
        </div>
      </div>

      {/* Disposition Calibration */}
      <div className="border-t border-[#1E2530] pt-2.5">
        <div className="mb-1.5 flex items-baseline justify-between">
          <h2 className="font-display text-sm font-semibold tracking-wide text-[#E6E9EF]">
            Philosophical Stance
          </h2>
          <span className="font-mono text-xs text-[#6E788C]">3 modes</span>
        </div>

        <div className="flex flex-wrap gap-1.5 lg:flex-col lg:gap-1.5" role="group" aria-label="Philosophical stance selector">
          {(Object.keys(DISPOSITIONS) as DispositionId[]).map((id) => {
            const spec = DISPOSITIONS[id];
            const active = disposition === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeDisposition(id)}
                aria-pressed={active}
                className={`flex-1 min-w-fit lg:w-full rounded-md border px-3 py-1.5 text-center lg:px-3 lg:py-1.5 lg:text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
                  active
                    ? 'border-rose-500/60 bg-[#171B24] text-[#F8FAFC]'
                    : 'border-[#1E2530] bg-[#0B0E14] text-[#9BA3B4] hover:border-[#2E3848] hover:text-[#E2E8F0]'
                }`}
              >
                <div className="flex items-center justify-center lg:justify-between gap-2">
                  <span className="text-xs font-semibold whitespace-nowrap">{spec.label}</span>
                  {active && (
                    <span className="hidden lg:inline font-mono text-[11px] text-rose-400">Active</span>
                  )}
                </div>
                <p className="mt-0.5 hidden text-[11px] leading-snug text-[#7E889B] lg:block">
                  {spec.summary}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
