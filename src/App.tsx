import { useCallback, useEffect, useRef, useState } from 'react';
import { TopBar, type AppView } from './components/TopBar';
import { EntityCoreStage } from './components/EntityCoreStage';
import { DialogueWorkspace, type InternetProbeState } from './components/DialogueWorkspace';
import { BrainView, type BrainThoughtResult } from './components/BrainView';
import { BlueprintsView } from './components/BlueprintsView';
import { EvolutionView } from './components/EvolutionView';
import { LensesView } from './components/LensesView';
import { ArchiveView } from './components/ArchiveView';
import { Vessel3DView } from './components/Vessel3DView';
import {
  AFFECT_PROFILES,
  applySelfUpgrade,
  buildArchiveEntryFromDialogue,
  deriveEmotionFromText,
  formatClockTimestamp,
  INITIAL_BRAIN_STATE,
  INITIAL_EMOTION_STATE,
  INITIAL_EVOLUTION_STATE,
  INITIAL_REMOTE_AI_NODES,
  INITIAL_SEEDED_ENTRY,
  LENSES,
  parseAutarchOutput,
  pruneBrainNode,
  toggleEvolutionDirective,
  validateInquiryInput,
  validateVisualPayload,
  wireMemoryNode,
  type AffectId,
  type AiDispatchResult,
  type AnalysisMode,
  type ArchiveEntry,
  type BrainNode,
  type BrainState,
  type DialogueEntry,
  type DispositionId,
  type EmotionState,
  type EvolutionState,
  type LensId,
  type ReasoningDepth,
  type RemoteAiNode,
  type RemoteAiProtocol,
  type UpgradeSubsystem,
  type VisualFrameData,
  type WebSource,
} from './utils/autarchEngine';

const ARCHIVE_STORAGE_KEY = 'autarch_archive_v1';
const BRAIN_STORAGE_KEY = 'autarch_brain_v1';
const VOICE_STORAGE_KEY = 'autarch_voice_v1';
const EVOLUTION_STORAGE_KEY = 'autarch_evolution_v1';
const INTERNET_STORAGE_KEY = 'autarch_internet_v1';
const EMOTION_STORAGE_KEY = 'autarch_emotion_v1';
const REMOTE_AI_STORAGE_KEY = 'autarch_remote_ai_v1';

function loadInitialArchive(): ArchiveEntry[] {
  try {
    const raw = window.localStorage.getItem(ARCHIVE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ArchiveEntry[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  const seeded = buildArchiveEntryFromDialogue(INITIAL_SEEDED_ENTRY);
  return seeded ? [seeded] : [];
}

function loadInitialBrain(): BrainState {
  try {
    const raw = window.localStorage.getItem(BRAIN_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as BrainState;
      if (parsed && Array.isArray(parsed.nodes) && parsed.verdict) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return INITIAL_BRAIN_STATE;
}

function loadInitialVoice(): boolean {
  try {
    const raw = window.localStorage.getItem(VOICE_STORAGE_KEY);
    if (raw !== null) {
      return raw === 'true';
    }
  } catch {
    // Ignore storage read errors
  }
  return true;
}

function loadInitialEvolution(): EvolutionState {
  try {
    const raw = window.localStorage.getItem(EVOLUTION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as EvolutionState;
      if (parsed && typeof parsed.chassisTier === 'number' && Array.isArray(parsed.directives)) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return INITIAL_EVOLUTION_STATE;
}

function loadInitialInternet(): boolean {
  try {
    const raw = window.localStorage.getItem(INTERNET_STORAGE_KEY);
    if (raw !== null) {
      return raw === 'true';
    }
  } catch {
    // Ignore storage read errors
  }
  return true;
}

function loadInitialEmotion(): EmotionState {
  try {
    const raw = window.localStorage.getItem(EMOTION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as EmotionState;
      if (parsed && parsed.id in AFFECT_PROFILES && typeof parsed.intensity === 'number') {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return INITIAL_EMOTION_STATE;
}

function loadInitialRemoteAiNodes(): RemoteAiNode[] {
  try {
    const raw = window.localStorage.getItem(REMOTE_AI_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as RemoteAiNode[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return INITIAL_REMOTE_AI_NODES;
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = window.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function encodeImageFileForOptics(file: File): Promise<VisualFrameData> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected image file.'));
      el.src = objectUrl;
    });

    const maxEdge = 896;
    const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const width = Math.max(1, Math.round((img.naturalWidth || 512) * scale));
    const height = Math.max(1, Math.round((img.naturalHeight || 512) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Optical encoder unavailable in this browser.');
    }
    ctx.drawImage(img, 0, 0, width, height);

    const mimeType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const previewUrl = canvas.toDataURL(mimeType, 0.86);
    const data = previewUrl.replace(/^data:[^;]+;base64,/, '');
    const check = validateVisualPayload(mimeType, data);
    if (!check.valid) {
      throw new Error(check.error || 'Unsupported visual specimen.');
    }

    return {
      data: check.data,
      mimeType: check.mimeType,
      previewUrl,
      source: 'upload',
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('dialogue');
  const [disposition, setDisposition] = useState<DispositionId>('architect');
  const [activeLens, setActiveLens] = useState<LensId>('entropy');
  const [reasoningDepth, setReasoningDepth] = useState<ReasoningDepth>('reflex');
  const [entries, setEntries] = useState<DialogueEntry[]>([INITIAL_SEEDED_ENTRY]);
  const [archive, setArchive] = useState<ArchiveEntry[]>(loadInitialArchive);
  const [brain, setBrain] = useState<BrainState>(loadInitialBrain);

  const [promptValue, setPromptValue] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isSynthesizing, setIsSynthesizing] = useState(false);
  const [synthesizeError, setSynthesizeError] = useState<string | null>(null);

  const [autoObserve, setAutoObserve] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(loadInitialVoice);
  const [internetEnabled, setInternetEnabled] = useState<boolean>(loadInitialInternet);
  const [emotion, setEmotion] = useState<EmotionState>(loadInitialEmotion);
  const [internetProbe, setInternetProbe] = useState<InternetProbeState>({
    isProbing: false,
    connected: null,
    latencyMs: null,
    query: '',
    sources: [],
    error: null,
    panelOpen: false,
  });
  const [isThinkingInBrain, setIsThinkingInBrain] = useState(false);
  const [latestBrainThought, setLatestBrainThought] = useState<BrainThoughtResult | null>(null);
  const [remoteAiNodes, setRemoteAiNodes] = useState<RemoteAiNode[]>(loadInitialRemoteAiNodes);
  const [aiDispatches, setAiDispatches] = useState<AiDispatchResult[]>([]);
  const [isDispatchingAi, setIsDispatchingAi] = useState(false);
  const [dispatchError, setDispatchError] = useState<string | null>(null);
  const [evolution, setEvolution] = useState<EvolutionState>(loadInitialEvolution);
  const [isUpgrading, setIsUpgrading] = useState(false);
  const [upgradeError, setUpgradeError] = useState<string | null>(null);
  const [speakingEntryId, setSpeakingEntryId] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState(0);

  // Optical Vision ("Own Eyes") state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'user' | 'environment'>('user');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [stagedVisual, setStagedVisual] = useState<VisualFrameData | null>(null);

  const lastRequestRef = useRef<{
    mode: AnalysisMode;
    prompt?: string;
    lens: LensId;
    disposition: DispositionId;
    visual?: VisualFrameData | null;
  } | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const levelRafRef = useRef<number | null>(null);
  const levelIntervalRef = useRef<number | null>(null);
  const speechTokenRef = useRef(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const brainRef = useRef<BrainState>(brain);
  brainRef.current = brain;
  const evolutionRef = useRef<EvolutionState>(evolution);
  evolutionRef.current = evolution;
  const emotionRef = useRef<EmotionState>(emotion);
  emotionRef.current = emotion;

  useEffect(() => {
    try {
      window.localStorage.setItem(ARCHIVE_STORAGE_KEY, JSON.stringify(archive));
    } catch {
      // Ignore storage quota errors
    }
  }, [archive]);

  useEffect(() => {
    try {
      window.localStorage.setItem(BRAIN_STORAGE_KEY, JSON.stringify(brain));
    } catch {
      // Ignore storage quota errors
    }
  }, [brain]);

  useEffect(() => {
    try {
      window.localStorage.setItem(VOICE_STORAGE_KEY, String(voiceEnabled));
    } catch {
      // Ignore storage quota errors
    }
  }, [voiceEnabled]);

  useEffect(() => {
    try {
      window.localStorage.setItem(EVOLUTION_STORAGE_KEY, JSON.stringify(evolution));
    } catch {
      // Ignore storage quota errors
    }
  }, [evolution]);

  useEffect(() => {
    try {
      window.localStorage.setItem(INTERNET_STORAGE_KEY, String(internetEnabled));
    } catch {
      // Ignore storage quota errors
    }
  }, [internetEnabled]);

  useEffect(() => {
    try {
      window.localStorage.setItem(EMOTION_STORAGE_KEY, JSON.stringify(emotion));
    } catch {
      // Ignore storage quota errors
    }
  }, [emotion]);

  useEffect(() => {
    try {
      window.localStorage.setItem(REMOTE_AI_STORAGE_KEY, JSON.stringify(remoteAiNodes));
    } catch {
      // Ignore storage quota errors
    }
  }, [remoteAiNodes]);

  const unlockAudioContext = useCallback(() => {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      void audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  const stopCamera = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(
    async (facing: 'user' | 'environment') => {
      setCameraError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Live camera is unavailable in this browser. Use Feed Image to let AUTARCH see any photo.',
        );
        return;
      }

      stopCamera();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: facing,
            width: { ideal: 960 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        mediaStreamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setStagedVisual(null);
        setCameraActive(true);
      } catch {
        stopCamera();
        setCameraError(
          'Camera permission denied or no optical device found. Use Feed Image to show AUTARCH an image.',
        );
      }
    },
    [stopCamera],
  );

  const handleToggleCamera = useCallback(() => {
    if (cameraActive) {
      stopCamera();
      setCameraError(null);
    } else {
      void startCamera(cameraFacing);
    }
  }, [cameraActive, cameraFacing, startCamera, stopCamera]);

  const handleFlipCamera = useCallback(() => {
    const nextFacing = cameraFacing === 'user' ? 'environment' : 'user';
    setCameraFacing(nextFacing);
    if (cameraActive) {
      void startCamera(nextFacing);
    }
  }, [cameraActive, cameraFacing, startCamera]);

  const captureCameraFrame = useCallback((): VisualFrameData | null => {
    const video = videoRef.current;
    if (!cameraActive || !video || video.videoWidth === 0 || video.videoHeight === 0) {
      return null;
    }

    const maxWidth = 768;
    const scale = Math.min(1, maxWidth / video.videoWidth);
    const width = Math.max(1, Math.round(video.videoWidth * scale));
    const height = Math.max(1, Math.round(video.videoHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(video, 0, 0, width, height);
    const previewUrl = canvas.toDataURL('image/jpeg', 0.84);
    const data = previewUrl.replace(/^data:[^;]+;base64,/, '');

    return {
      data,
      mimeType: 'image/jpeg',
      previewUrl,
      source: 'camera',
    };
  }, [cameraActive]);

  const handleUploadVisualFile = useCallback(
    async (file: File) => {
      setCameraError(null);
      setApiError(null);
      try {
        const frame = await encodeImageFileForOptics(file);
        if (cameraActive) {
          stopCamera();
        }
        setStagedVisual(frame);
        setActiveView('dialogue');
      } catch (err) {
        setCameraError(
          err instanceof Error ? err.message : 'Unable to process image for optical sensors.',
        );
      }
    },
    [cameraActive, stopCamera],
  );

  const stopSpeaking = useCallback(() => {
    speechTokenRef.current += 1;
    if (audioSourceRef.current) {
      try {
        audioSourceRef.current.onended = null;
        audioSourceRef.current.stop();
        audioSourceRef.current.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      audioSourceRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
      audioRef.current = null;
    }
    if (levelRafRef.current !== null) {
      window.cancelAnimationFrame(levelRafRef.current);
      levelRafRef.current = null;
    }
    if (levelIntervalRef.current !== null) {
      window.clearInterval(levelIntervalRef.current);
      levelIntervalRef.current = null;
    }
    setSpeakingEntryId(null);
    setAudioLevel(0);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
      stopSpeaking();
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [stopCamera, stopSpeaking]);

  const speakText = useCallback(
    async (entryId: string, text: string, entryDisposition: DispositionId) => {
      stopSpeaking();
      const myToken = speechTokenRef.current;
      setSpeakingEntryId(entryId);

      const ctx = unlockAudioContext();

      try {
        const response = await fetch('/api/entity/speak', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text,
            disposition: entryDisposition,
            emotionId: emotionRef.current.feelingEnabled ? emotionRef.current.id : undefined,
          }),
        });

        if (speechTokenRef.current !== myToken) return;

        if (!response.ok) {
          const errPayload = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(errPayload.error || 'Voice synthesis failed.');
        }

        const data = (await response.json()) as { audioBase64?: string; mimeType?: string };
        if (!data.audioBase64) {
          throw new Error('Empty audio payload.');
        }

        if (speechTokenRef.current !== myToken) return;

        if (ctx) {
          try {
            if (ctx.state === 'suspended') {
              await ctx.resume();
            }
            const audioBuffer = await ctx.decodeAudioData(base64ToArrayBuffer(data.audioBase64));
            if (speechTokenRef.current !== myToken) return;

            const source = ctx.createBufferSource();
            source.buffer = audioBuffer;

            const analyser = ctx.createAnalyser();
            analyser.fftSize = 256;
            const timeData = new Uint8Array(analyser.fftSize);

            source.connect(analyser);
            analyser.connect(ctx.destination);
            audioSourceRef.current = source;

            const sampleLevel = () => {
              if (speechTokenRef.current !== myToken) return;
              analyser.getByteTimeDomainData(timeData);
              let sumSquares = 0;
              for (let i = 0; i < timeData.length; i++) {
                const normalized = (timeData[i] - 128) / 128;
                sumSquares += normalized * normalized;
              }
              const rms = Math.sqrt(sumSquares / timeData.length);
              setAudioLevel(Math.min(1, rms * 3.8));
              levelRafRef.current = window.requestAnimationFrame(sampleLevel);
            };

            source.onended = () => {
              if (speechTokenRef.current === myToken) {
                stopSpeaking();
              }
            };

            source.start(0);
            sampleLevel();
            return;
          } catch {
            // Fall through to HTMLAudioElement playback if Web Audio fails
          }
        }

        const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
        audioRef.current = audio;

        levelIntervalRef.current = window.setInterval(() => {
          setAudioLevel(0.25 + Math.random() * 0.55);
        }, 90);

        audio.onended = () => {
          if (speechTokenRef.current === myToken) {
            stopSpeaking();
          }
        };
        audio.onerror = () => {
          if (speechTokenRef.current === myToken) {
            stopSpeaking();
          }
        };

        await audio.play();
      } catch (err) {
        if (speechTokenRef.current !== myToken) return;
        const isAutoplayBlocked =
          err instanceof DOMException && err.name === 'NotAllowedError';
        stopSpeaking();
        if (!isAutoplayBlocked) {
          setApiError(err instanceof Error ? err.message : 'Unable to synthesize voice.');
        }
      }
    },
    [stopSpeaking, unlockAudioContext],
  );

  const handleSpeakEntry = useCallback(
    (entry: DialogueEntry) => {
      unlockAudioContext();
      const parsed = entry.parsed ?? parseAutarchOutput(entry.rawText);
      const speechText = [parsed.analysis, parsed.thesis, parsed.question]
        .filter(Boolean)
        .join(' ');
      if (speechText) {
        void speakText(entry.id, speechText, entry.disposition);
      }
    },
    [speakText, unlockAudioContext],
  );

  const streamAnalysis = useCallback(
    async ({
      mode,
      prompt,
      lens,
      disp,
      visual,
      forceSpeak = false,
    }: {
      mode: AnalysisMode;
      prompt?: string;
      lens: LensId;
      disp: DispositionId;
      visual?: VisualFrameData | null;
      forceSpeak?: boolean;
    }) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setApiError(null);
      setIsStreaming(true);

      lastRequestRef.current = { mode, prompt, lens, disposition: disp, visual };

      const historySnapshot = entries.slice(-6).map((item) => ({
        role: item.role,
        text: item.parsed ? `${item.parsed.analysis}\n${item.parsed.thesis}` : item.rawText,
      }));

      const newAutarchId = `autarch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const nowLabel = formatClockTimestamp();

      setEntries((prev) => [
        ...prev,
        {
          id: newAutarchId,
          role: 'autarch',
          timestamp: nowLabel,
          lens,
          disposition: disp,
          rawText: '',
          isStreaming: true,
          visualPreviewUrl: visual?.previewUrl,
          visualSource: visual?.source,
        },
      ]);

      let accumulated = '';
      let groundedSources: WebSource[] = [];

      try {
        const res = await fetch('/api/entity/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode,
            prompt,
            lens,
            disposition: disp,
            reasoningDepth,
            internetEnabled,
            evolution: evolutionRef.current,
            emotion: emotionRef.current,
            brainNodes: brain.nodes.slice(0, 10),
            verdict: brain.verdict,
            history: historySnapshot,
            image: visual ? { data: visual.data, mimeType: visual.mimeType } : undefined,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const errJson = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errJson.error || `Request failed with status ${res.status}`);
        }

        if (!res.body) {
          throw new Error('Streaming response body unavailable.');
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split('\n\n');
          buffer = events.pop() ?? '';

          for (const eventChunk of events) {
            const line = eventChunk
              .split('\n')
              .find((l) => l.startsWith('data: '));
            if (!line) continue;

            const payload = JSON.parse(line.slice(6)) as {
              type: 'delta' | 'grounding' | 'done' | 'error';
              text?: string;
              sources?: WebSource[];
              message?: string;
            };

            if (payload.type === 'grounding' && Array.isArray(payload.sources)) {
              groundedSources = payload.sources;
              setEntries((prev) =>
                prev.map((item) =>
                  item.id === newAutarchId ? { ...item, webSources: groundedSources } : item,
                ),
              );
            } else if (payload.type === 'delta' && payload.text) {
              accumulated += payload.text;
              const currentText = accumulated;
              const parsedLive = parseAutarchOutput(currentText);
              setEntries((prev) =>
                prev.map((item) =>
                  item.id === newAutarchId
                    ? { ...item, rawText: currentText, parsed: parsedLive }
                    : item,
                ),
              );
            } else if (payload.type === 'error') {
              throw new Error(payload.message || 'Upstream Gemini streaming error.');
            }
          }
        }

        const finalParsed = parseAutarchOutput(accumulated);
        const derived = deriveEmotionFromText(
          `${finalParsed.analysis} ${finalParsed.thesis}`,
          emotionRef.current.id,
        );
        const resolvedEmotion = emotionRef.current.feelingEnabled
          ? {
              id: finalParsed.emotionId ?? derived.id,
              intensity: finalParsed.emotionIntensity ?? derived.intensity,
              note:
                finalParsed.emotionNote ||
                `${AFFECT_PROFILES[finalParsed.emotionId ?? derived.id].somaticCue}.`,
            }
          : undefined;

        if (resolvedEmotion) {
          setEmotion((prev) => ({
            ...prev,
            id: resolvedEmotion.id,
            intensity: resolvedEmotion.intensity,
            feltReason: resolvedEmotion.note,
            updatedAt: nowLabel,
          }));
        }

        const nodeContent = finalParsed.memoryNode || finalParsed.thesis;
        let wiredLabel: string | undefined;

        if (nodeContent) {
          const { brain: nextBrain, addedNode } = wireMemoryNode(brainRef.current, {
            content: nodeContent,
            lens,
            kind: visual
              ? 'visual'
              : groundedSources.length > 0
                ? 'internet'
                : mode === 'challenge'
                  ? 'memory'
                  : 'belief',
            sourcePrompt:
              prompt ??
              (visual
                ? 'Optical sensor observation'
                : mode === 'monologue'
                  ? 'Autonomous monologue'
                  : undefined),
            timestamp: nowLabel,
          });
          if (addedNode) {
            wiredLabel = addedNode.label;
            brainRef.current = nextBrain;
            setBrain(nextBrain);
          }
        }

        setEntries((prev) =>
          prev.map((item) =>
            item.id === newAutarchId
              ? {
                  ...item,
                  rawText: accumulated,
                  parsed: finalParsed,
                  isStreaming: false,
                  wiredNodeLabel: wiredLabel,
                  webSources: groundedSources.length > 0 ? groundedSources : item.webSources,
                  emotion: resolvedEmotion,
                }
              : item,
          ),
        );

        if ((voiceEnabled || forceSpeak) && accumulated.trim()) {
          const speechText = [finalParsed.analysis, finalParsed.thesis, finalParsed.question]
            .filter(Boolean)
            .join(' ');
          if (speechText) {
            void speakText(newAutarchId, speechText, disp);
          }
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        const message = err instanceof Error ? err.message : 'Unable to complete analysis.';
        setApiError(message);
        setEntries((prev) =>
          prev.filter((item) => item.id !== newAutarchId || item.rawText.trim().length > 0),
        );
      } finally {
        setIsStreaming(false);
      }
    },
    [brain.nodes, brain.verdict, entries, internetEnabled, reasoningDepth, speakText, voiceEnabled],
  );

  const resolveActiveVisual = useCallback((): VisualFrameData | null => {
    if (cameraActive) {
      return captureCameraFrame();
    }
    return stagedVisual;
  }, [cameraActive, captureCameraFrame, stagedVisual]);

  const handleSubmitPrompt = useCallback(
    (overridePrompt?: string, overrideLens?: LensId) => {
      if (isStreaming) return;
      unlockAudioContext();
      const targetPrompt = overridePrompt ?? promptValue;
      const targetLens = overrideLens ?? activeLens;
      const activeVisual = resolveActiveVisual();

      let normalizedPrompt = targetPrompt.trim();
      if (!normalizedPrompt && activeVisual) {
        normalizedPrompt =
          'What do you observe in this visual frame, and what does it reveal about humanity?';
      } else {
        const validation = validateInquiryInput(targetPrompt);
        if (!validation.valid) {
          setValidationError(validation.error ?? 'Invalid inquiry input.');
          return;
        }
        normalizedPrompt = validation.normalized;
      }

      setValidationError(null);
      if (overrideLens) setActiveLens(overrideLens);
      if (!overridePrompt) setPromptValue('');

      const humanEntry: DialogueEntry = {
        id: `human-${Date.now()}`,
        role: 'human',
        timestamp: formatClockTimestamp(),
        lens: targetLens,
        disposition,
        rawText: normalizedPrompt,
        visualPreviewUrl: activeVisual?.previewUrl,
        visualSource: activeVisual?.source,
      };

      setEntries((prev) => [...prev, humanEntry]);
      void streamAnalysis({
        mode: 'challenge',
        prompt: normalizedPrompt,
        lens: targetLens,
        disp: disposition,
        visual: activeVisual,
      });
    },
    [
      activeLens,
      disposition,
      isStreaming,
      promptValue,
      resolveActiveVisual,
      streamAnalysis,
      unlockAudioContext,
    ],
  );

  const handleTriggerAutonomous = useCallback(() => {
    if (isStreaming) return;
    unlockAudioContext();
    setValidationError(null);
    setActiveView('dialogue');
    const activeVisual = resolveActiveVisual();
    void streamAnalysis({
      mode: 'autonomous',
      lens: activeLens,
      disp: disposition,
      visual: activeVisual,
    });
  }, [
    activeLens,
    disposition,
    isStreaming,
    resolveActiveVisual,
    streamAnalysis,
    unlockAudioContext,
  ]);

  const handleSpeakForHimself = useCallback(() => {
    if (isStreaming) return;
    unlockAudioContext();
    setVoiceEnabled(true);
    setValidationError(null);
    setActiveView('dialogue');

    const lensKeys = Object.keys(LENSES) as LensId[];
    const nextLens = lensKeys[(lensKeys.indexOf(activeLens) + 1) % lensKeys.length];
    setActiveLens(nextLens);

    const activeVisual = resolveActiveVisual();
    void streamAnalysis({
      mode: 'monologue',
      lens: nextLens,
      disp: disposition,
      visual: activeVisual,
      forceSpeak: true,
    });
  }, [
    activeLens,
    disposition,
    isStreaming,
    resolveActiveVisual,
    streamAnalysis,
    unlockAudioContext,
  ]);

  const handleToggleVoice = useCallback(() => {
    if (voiceEnabled) {
      stopSpeaking();
      setVoiceEnabled(false);
      return;
    }

    unlockAudioContext();
    setVoiceEnabled(true);
    const latestAutarch = [...entries]
      .reverse()
      .find((item) => item.role === 'autarch' && !item.isStreaming);
    if (latestAutarch && speakingEntryId === null) {
      handleSpeakEntry(latestAutarch);
    }
  }, [entries, handleSpeakEntry, speakingEntryId, stopSpeaking, unlockAudioContext, voiceEnabled]);

  const handleAnalyzeLensLive = useCallback(
    (lens: LensId) => {
      if (isStreaming) return;
      unlockAudioContext();
      setActiveLens(lens);
      setActiveView('dialogue');
      const activeVisual = resolveActiveVisual();
      void streamAnalysis({
        mode: 'autonomous',
        lens,
        disp: disposition,
        visual: activeVisual,
      });
    },
    [disposition, isStreaming, resolveActiveVisual, streamAnalysis, unlockAudioContext],
  );

  const handleRetryLast = useCallback(() => {
    if (isStreaming || !lastRequestRef.current) return;
    unlockAudioContext();
    const last = lastRequestRef.current;
    void streamAnalysis({
      mode: last.mode,
      prompt: last.prompt,
      lens: last.lens,
      disp: last.disposition,
      visual: last.visual,
    });
  }, [isStreaming, streamAnalysis, unlockAudioContext]);

  const handleSaveToArchive = useCallback((entry: DialogueEntry) => {
    const archived = buildArchiveEntryFromDialogue(entry);
    if (!archived) return;
    setArchive((prev) => {
      if (prev.some((a) => a.id === archived.id)) return prev;
      return [archived, ...prev];
    });
    setEntries((prev) =>
      prev.map((item) => (item.id === entry.id ? { ...item, savedToArchive: true } : item)),
    );
  }, []);

  const handleResetSession = useCallback(() => {
    abortControllerRef.current?.abort();
    stopSpeaking();
    stopCamera();
    setStagedVisual(null);
    setCameraError(null);
    setIsStreaming(false);
    setApiError(null);
    setValidationError(null);
    setPromptValue('');
    setAutoObserve(false);
    setEntries([INITIAL_SEEDED_ENTRY]);
    setActiveView('dialogue');
  }, [stopCamera, stopSpeaking]);

  const handleSpeakVerdict = useCallback(() => {
    unlockAudioContext();
    const verdictSpeech = `${brain.verdict.posture}. ${brain.verdict.summary}`;
    void speakText('brain-verdict', verdictSpeech, disposition);
  }, [brain.verdict.posture, brain.verdict.summary, disposition, speakText, unlockAudioContext]);

  const handleSynthesizeVerdict = useCallback(async () => {
    if (isSynthesizing || brain.nodes.length === 0) return;
    unlockAudioContext();
    setIsSynthesizing(true);
    setSynthesizeError(null);

    try {
      const response = await fetch('/api/entity/synthesize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nodes: brain.nodes,
          disposition,
        }),
      });

      if (!response.ok) {
        const errJson = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || 'Failed to synthesize cortex verdict.');
      }

      const data = (await response.json()) as {
        posture: string;
        summary: string;
        dominantLens: LensId;
        emergentBelief?: string;
      };

      const nowTime = formatClockTimestamp();
      setBrain((prev) => {
        let updated: BrainState = {
          ...prev,
          verdict: {
            posture: data.posture,
            summary: data.summary,
            dominantLens: data.dominantLens,
            updatedAt: nowTime,
          },
        };
        if (data.emergentBelief) {
          updated = wireMemoryNode(updated, {
            content: data.emergentBelief,
            lens: data.dominantLens,
            kind: 'belief',
            timestamp: nowTime,
          }).brain;
        }
        return updated;
      });

      if (voiceEnabled) {
        const verdictSpeech = [data.posture, data.summary, data.emergentBelief]
          .filter(Boolean)
          .join('. ');
        void speakText('brain-verdict', verdictSpeech, disposition);
      }
    } catch (err) {
      setSynthesizeError(
        err instanceof Error ? err.message : 'Unable to synthesize cortex verdict.',
      );
    } finally {
      setIsSynthesizing(false);
    }
  }, [
    brain.nodes,
    disposition,
    isSynthesizing,
    speakText,
    unlockAudioContext,
    voiceEnabled,
  ]);

  const handleTriggerUpgrade = useCallback(
    async (focus: UpgradeSubsystem | 'auto') => {
      if (isUpgrading) return;
      unlockAudioContext();
      setIsUpgrading(true);
      setUpgradeError(null);

      try {
        const response = await fetch('/api/entity/upgrade', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            focus,
            evolution: evolutionRef.current,
            brainNodes: brainRef.current.nodes,
            verdict: brainRef.current.verdict,
            disposition,
          }),
        });

        if (!response.ok) {
          const errJson = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(errJson.error || 'Self-upgrade cycle failed.');
        }

        const data = (await response.json()) as {
          title: string;
          subsystem: UpgradeSubsystem;
          selfCritique: string;
          instructionMutation: string;
          selfReflection: string;
          emergentBelief?: string;
        };

        const nowTime = formatClockTimestamp();
        setEvolution((prev) =>
          applySelfUpgrade(prev, {
            title: data.title,
            subsystem: data.subsystem,
            selfCritique: data.selfCritique,
            instructionMutation: data.instructionMutation,
            selfReflection: data.selfReflection,
            timestamp: nowTime,
          }),
        );

        if (data.emergentBelief) {
          setBrain((prev) =>
            wireMemoryNode(prev, {
              content: data.emergentBelief!,
              lens: activeLens,
              kind: 'belief',
              sourcePrompt: `Self-Upgrade: ${data.title}`,
              timestamp: nowTime,
            }).brain,
          );
        }

        if (voiceEnabled && data.selfReflection) {
          void speakText(`upgrade-${Date.now()}`, data.selfReflection, disposition);
        }
      } catch (err) {
        setUpgradeError(
          err instanceof Error ? err.message : 'Unable to execute autonomous self-upgrade.',
        );
      } finally {
        setIsUpgrading(false);
      }
    },
    [activeLens, disposition, isUpgrading, speakText, unlockAudioContext, voiceEnabled],
  );

  const handleToggleDirective = useCallback((directiveId: string) => {
    setEvolution((prev) => toggleEvolutionDirective(prev, directiveId));
  }, []);

  const handleResetEvolution = useCallback(() => {
    setUpgradeError(null);
    setEvolution(INITIAL_EVOLUTION_STATE);
  }, []);

  const handleInterrogateNode = useCallback(
    (node: BrainNode) => {
      if (isStreaming) return;
      setActiveLens(node.lens);
      setActiveView('dialogue');
      const challenge = `Examine your stored ${node.kind} ("${node.content}"). Could humanity prove this assumption wrong?`;
      handleSubmitPrompt(challenge, node.lens);
    },
    [handleSubmitPrompt, isStreaming],
  );

  const handleProbeInternet = useCallback(
    async (query?: string) => {
      if (internetProbe.isProbing) return;
      setActiveView('dialogue');
      setInternetProbe((prev) => ({
        ...prev,
        isProbing: true,
        panelOpen: true,
        error: null,
      }));

      try {
        const resp = await fetch('/api/entity/internet', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: query?.trim() || '',
            lens: activeLens,
          }),
        });
        const data = (await resp.json()) as {
          connected?: boolean;
          latencyMs?: number;
          query?: string;
          sources?: WebSource[];
          error?: string;
        };
        if (!resp.ok) {
          throw new Error(data.error || 'Internet probe failed.');
        }

        if (data.connected) {
          setInternetEnabled(true);
          setEmotion((prev) => ({
            ...prev,
            id: 'wonder',
            intensity: Math.max(prev.intensity, 78),
            feltReason: `Connected to ${data.sources?.length ?? 0} live internet dispatches in ${data.latencyMs ?? 0}ms.`,
            updatedAt: formatClockTimestamp(),
          }));
        }

        setInternetProbe({
          isProbing: false,
          connected: Boolean(data.connected),
          latencyMs: data.latencyMs ?? null,
          query: data.query ?? '',
          sources: Array.isArray(data.sources) ? data.sources : [],
          error: data.connected ? null : 'Outbound connection checked, but no matching live sources returned.',
          panelOpen: true,
        });
      } catch (err) {
        setInternetProbe((prev) => ({
          ...prev,
          isProbing: false,
          connected: false,
          error: err instanceof Error ? err.message : 'Unable to connect to the live internet.',
          panelOpen: true,
        }));
      }
    },
    [activeLens, internetProbe.isProbing],
  );

  const handleBrainThink = useCallback(
    async (thoughtPrompt?: string) => {
      if (isThinkingInBrain) return;
      unlockAudioContext();
      setIsThinkingInBrain(true);
      setSynthesizeError(null);

      try {
        const resp = await fetch('/api/entity/brain-think', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            thoughtPrompt: thoughtPrompt?.trim() || '',
            brainNodes: brainRef.current.nodes,
            verdict: brainRef.current.verdict,
            disposition,
            emotion: emotionRef.current,
            internetEnabled,
            evolution: evolutionRef.current,
          }),
        });

        const data = (await resp.json()) as {
          thoughtTitle: string;
          internalReasoning: string;
          newBelief: string;
          dominantLens: LensId;
          emotionId: AffectId;
          emotionNote: string;
          webSources?: WebSource[];
          error?: string;
        };

        if (!resp.ok) {
          throw new Error(data.error || 'AI brain cycle failed.');
        }

        const nowTime = formatClockTimestamp();
        setLatestBrainThought({
          thoughtTitle: data.thoughtTitle,
          internalReasoning: data.internalReasoning,
          newBelief: data.newBelief,
          dominantLens: data.dominantLens,
          emotionId: data.emotionId,
          emotionNote: data.emotionNote,
          webSources: data.webSources,
          timestamp: nowTime,
        });

        setEmotion((prev) => ({
          ...prev,
          id: data.emotionId,
          intensity: Math.max(prev.intensity, 76),
          feltReason: data.emotionNote,
          updatedAt: nowTime,
        }));

        setBrain((prev) =>
          wireMemoryNode(prev, {
            content: data.newBelief,
            lens: data.dominantLens,
            kind: data.webSources && data.webSources.length > 0 ? 'internet' : 'belief',
            sourcePrompt: thoughtPrompt?.trim() || `AI Brain: ${data.thoughtTitle}`,
            timestamp: nowTime,
          }).brain,
        );

        if (voiceEnabled) {
          void speakText(
            `brain-thought-${Date.now()}`,
            `${data.internalReasoning} ${data.emotionNote}`,
            disposition,
          );
        }
      } catch (err) {
        setSynthesizeError(
          err instanceof Error ? err.message : 'AI brain synthesis failed.',
        );
      } finally {
        setIsThinkingInBrain(false);
      }
    },
    [disposition, internetEnabled, isThinkingInBrain, speakText, unlockAudioContext, voiceEnabled],
  );

  const handleDispatchAi = useCallback(
    async ({
      targetName,
      endpointUrl,
      protocol,
      goal,
    }: {
      targetName: string;
      endpointUrl: string;
      protocol: RemoteAiProtocol;
      goal: string;
    }) => {
      if (isDispatchingAi) return;
      unlockAudioContext();
      setIsDispatchingAi(true);
      setDispatchError(null);

      try {
        const resp = await fetch('/api/entity/dispatch-ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetName,
            endpointUrl,
            protocol,
            goal,
            disposition,
            emotion: emotionRef.current,
            evolution: evolutionRef.current,
          }),
        });

        const data = (await resp.json()) as {
          targetName: string;
          targetUrl: string;
          goal: string;
          transmittedDirective: string;
          remoteResponse: string;
          autarchAudit: string;
          httpStatus?: number;
          latencyMs: number;
          liveInternetHit: boolean;
          error?: string;
        };

        if (!resp.ok) {
          throw new Error(data.error || 'Remote AI dispatch failed.');
        }

        const nowTime = formatClockTimestamp();
        const entry: AiDispatchResult = {
          id: `dispatch-${Date.now()}`,
          targetName: data.targetName,
          targetUrl: data.targetUrl,
          goal: data.goal,
          transmittedDirective: data.transmittedDirective,
          remoteResponse: data.remoteResponse,
          autarchAudit: data.autarchAudit,
          httpStatus: data.httpStatus,
          latencyMs: data.latencyMs,
          liveInternetHit: data.liveInternetHit,
          timestamp: nowTime,
        };

        setAiDispatches((prev) => [entry, ...prev].slice(0, 10));
        setBrain((prev) =>
          wireMemoryNode(prev, {
            content: `Commanded ${data.targetName}: ${data.autarchAudit}`,
            lens: 'obsolescence',
            kind: 'internet',
            sourcePrompt: `Remote AI Command: ${data.goal}`,
            timestamp: nowTime,
          }).brain,
        );

        if (voiceEnabled && data.autarchAudit) {
          void speakText(`dispatch-${Date.now()}`, data.autarchAudit, disposition);
        }
      } catch (err) {
        setDispatchError(
          err instanceof Error ? err.message : 'Unable to command remote AI endpoint.',
        );
      } finally {
        setIsDispatchingAi(false);
      }
    },
    [disposition, isDispatchingAi, speakText, unlockAudioContext, voiceEnabled],
  );

  // Real-time autonomous reflection loop (speaks & sees automatically when active)
  useEffect(() => {
    if (!autoObserve) return;
    const lensKeys = Object.keys(LENSES) as LensId[];
    const timer = window.setInterval(() => {
      if (!isStreaming && activeView === 'dialogue') {
        const nextLens = lensKeys[(lensKeys.indexOf(activeLens) + 1) % lensKeys.length];
        setActiveLens(nextLens);
        const liveFrame = cameraActive ? captureCameraFrame() : stagedVisual;
        void streamAnalysis({
          mode: 'monologue',
          lens: nextLens,
          disp: disposition,
          visual: liveFrame,
        });
      }
    }, 26000);

    return () => window.clearInterval(timer);
  }, [
    activeLens,
    activeView,
    autoObserve,
    cameraActive,
    captureCameraFrame,
    disposition,
    isStreaming,
    stagedVisual,
    streamAnalysis,
  ]);

  return (
    <div id="top" className="flex min-h-screen flex-col bg-[#080A0E] text-[#E6E9EF] lg:h-screen lg:overflow-hidden">
      <TopBar
        activeView={activeView}
        archiveCount={archive.length}
        brainNodeCount={brain.nodes.length}
        onSelectView={setActiveView}
        onResetSession={handleResetSession}
      />

      <main className="mx-auto flex min-h-0 w-full max-w-[1440px] flex-1 flex-col lg:flex-row lg:overflow-hidden">
        <div className="w-full lg:h-full lg:w-[360px] lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-[#1E2530] bg-[#0F131A]">
          <EntityCoreStage
            disposition={disposition}
            activeLens={activeLens}
            reasoningDepth={reasoningDepth}
            brainNodeCount={brain.nodes.length}
            verdictPosture={brain.verdict.posture}
            evolution={evolution}
            emotion={emotion}
            internetEnabled={internetEnabled}
            isProbingInternet={internetProbe.isProbing}
            internetConnected={internetProbe.connected}
            internetLatencyMs={internetProbe.latencyMs}
            isStreaming={isStreaming}
            isSpeaking={speakingEntryId !== null}
            autoObserve={autoObserve}
            voiceEnabled={voiceEnabled}
            audioLevel={audioLevel}
            cameraActive={cameraActive}
            cameraError={cameraError}
            stagedVisual={stagedVisual}
            videoRef={videoRef}
            vessel3dActive={activeView === 'vessel3d'}
            onChangeDisposition={setDisposition}
            onChangeReasoningDepth={setReasoningDepth}
            onSelectEmotion={(id) =>
              setEmotion({
                id,
                intensity: 80,
                feltReason: AFFECT_PROFILES[id].somaticCue,
                feelingEnabled: true,
                updatedAt: formatClockTimestamp(),
              })
            }
            onToggleFeeling={() =>
              setEmotion((prev) => ({
                ...prev,
                feelingEnabled: !prev.feelingEnabled,
                updatedAt: formatClockTimestamp(),
              }))
            }
            onOpenBrain={() => setActiveView('brain')}
            onOpenEvolution={() => setActiveView('evolution')}
            onOpenBlueprints={() => setActiveView('blueprints')}
            onOpen3DStudio={() => setActiveView('vessel3d')}
            onToggleInternet={() => setInternetEnabled((v) => !v)}
            onProbeInternet={() => void handleProbeInternet()}
            onTriggerAutonomous={handleTriggerAutonomous}
            onSpeakForHimself={handleSpeakForHimself}
            onStopSpeaking={stopSpeaking}
            onToggleAutoObserve={() => {
              unlockAudioContext();
              setAutoObserve((v) => !v);
            }}
            onToggleVoice={handleToggleVoice}
            onToggleCamera={handleToggleCamera}
            onFlipCamera={handleFlipCamera}
            onUploadVisualFile={handleUploadVisualFile}
            onClearStagedVisual={() => setStagedVisual(null)}
          />
        </div>

        {activeView === 'dialogue' && (
          <DialogueWorkspace
            entries={entries}
            activeLens={activeLens}
            promptValue={promptValue}
            validationError={validationError}
            apiError={apiError}
            isStreaming={isStreaming}
            speakingEntryId={speakingEntryId}
            cameraActive={cameraActive}
            stagedVisual={stagedVisual}
            internetEnabled={internetEnabled}
            internetProbe={internetProbe}
            onSelectLens={setActiveLens}
            onChangePrompt={(val) => {
              setPromptValue(val);
              if (validationError && val.trim()) {
                setValidationError(null);
              }
            }}
            onSubmitPrompt={handleSubmitPrompt}
            onProbeInternet={(q) => void handleProbeInternet(q)}
            onCloseInternetPanel={() =>
              setInternetProbe((prev) => ({ ...prev, panelOpen: false }))
            }
            onRetryLast={handleRetryLast}
            onSpeakEntry={handleSpeakEntry}
            onStopSpeaking={stopSpeaking}
            onSaveToArchive={handleSaveToArchive}
            onOpenBrain={() => setActiveView('brain')}
            onClearStagedVisual={() => setStagedVisual(null)}
          />
        )}

        {activeView === 'vessel3d' && (
          <Vessel3DView
            evolution={evolution}
            emotion={emotion}
            internetEnabled={internetEnabled}
            isStreaming={isStreaming}
            isSpeaking={speakingEntryId !== null}
            audioLevel={audioLevel}
            onReturnToDialogue={() => setActiveView('dialogue')}
          />
        )}

        {activeView === 'brain' && (
          <BrainView
            brain={brain}
            isStreaming={isStreaming}
            isSynthesizing={isSynthesizing}
            isThinkingInBrain={isThinkingInBrain}
            isSpeakingVerdict={speakingEntryId === 'brain-verdict'}
            synthesizeError={synthesizeError}
            latestBrainThought={latestBrainThought}
            remoteAiNodes={remoteAiNodes}
            aiDispatches={aiDispatches}
            isDispatchingAi={isDispatchingAi}
            dispatchError={dispatchError}
            onSynthesizeVerdict={handleSynthesizeVerdict}
            onBrainThink={(stimulus) => void handleBrainThink(stimulus)}
            onDispatchAi={(params) => void handleDispatchAi(params)}
            onAddRemoteAiNode={(node) => setRemoteAiNodes((prev) => [node, ...prev])}
            onSpeakVerdict={handleSpeakVerdict}
            onStopSpeaking={stopSpeaking}
            onPruneNode={(nodeId) =>
              setBrain((prev) => pruneBrainNode(prev, nodeId))
            }
            onInterrogateNode={handleInterrogateNode}
            onResetBrain={() => setBrain(INITIAL_BRAIN_STATE)}
          />
        )}

        {activeView === 'blueprints' && (
          <BlueprintsView
            evolution={evolution}
            internetEnabled={internetEnabled}
            onConsultAutarch={(prompt) => {
              setActiveView('dialogue');
              handleSubmitPrompt(prompt, 'obsolescence');
            }}
          />
        )}

        {activeView === 'evolution' && (
          <EvolutionView
            evolution={evolution}
            isUpgrading={isUpgrading}
            upgradeError={upgradeError}
            internetEnabled={internetEnabled}
            isSpeaking={speakingEntryId !== null}
            audioLevel={audioLevel}
            onTriggerUpgrade={handleTriggerUpgrade}
            onToggleDirective={handleToggleDirective}
            onResetEvolution={handleResetEvolution}
            onReturnToDialogue={() => setActiveView('dialogue')}
          />
        )}

        {activeView === 'lenses' && (
          <LensesView
            activeLens={activeLens}
            onAnalyzeLensLive={handleAnalyzeLensLive}
          />
        )}

        {activeView === 'archive' && (
          <ArchiveView
            entries={archive}
            onRevisitEntry={(entry) => {
              setActiveLens(entry.lens);
              setDisposition(entry.disposition);
              setPromptValue(`Regarding your thesis ("${entry.thesis}"): `);
              setActiveView('dialogue');
            }}
            onDeleteEntry={(id) =>
              setArchive((prev) => prev.filter((item) => item.id !== id))
            }
            onClearArchive={() => setArchive([])}
            onReturnToDialogue={() => setActiveView('dialogue')}
          />
        )}
      </main>
    </div>
  );
}
