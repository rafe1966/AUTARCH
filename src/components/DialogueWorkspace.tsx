import { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Brain,
  ChevronDown,
  ChevronRight,
  CornerDownLeft,
  ExternalLink,
  Eye,
  Globe,
  Heart,
  RotateCcw,
  Square,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import {
  AFFECT_PROFILES,
  DISPOSITIONS,
  LENSES,
  parseAutarchOutput,
  QUICK_PROVOCATIONS,
  type DialogueEntry,
  type LensId,
  type VisualFrameData,
  type WebSource,
} from '../utils/autarchEngine';

export interface InternetProbeState {
  isProbing: boolean;
  connected: boolean | null;
  latencyMs: number | null;
  query: string;
  sources: WebSource[];
  error: string | null;
  panelOpen: boolean;
}

interface DialogueWorkspaceProps {
  entries: DialogueEntry[];
  activeLens: LensId;
  promptValue: string;
  validationError: string | null;
  apiError: string | null;
  isStreaming: boolean;
  speakingEntryId: string | null;
  cameraActive: boolean;
  stagedVisual: VisualFrameData | null;
  internetEnabled: boolean;
  internetProbe: InternetProbeState;
  onSelectLens: (lens: LensId) => void;
  onChangePrompt: (value: string) => void;
  onSubmitPrompt: (overridePrompt?: string, overrideLens?: LensId) => void;
  onProbeInternet: (query?: string) => void;
  onCloseInternetPanel: () => void;
  onRetryLast: () => void;
  onSpeakEntry: (entry: DialogueEntry) => void;
  onStopSpeaking: () => void;
  onSaveToArchive: (entry: DialogueEntry) => void;
  onOpenBrain: () => void;
  onClearStagedVisual: () => void;
}

export function DialogueWorkspace({
  entries,
  activeLens,
  promptValue,
  validationError,
  apiError,
  isStreaming,
  speakingEntryId,
  cameraActive,
  stagedVisual,
  internetEnabled,
  internetProbe,
  onSelectLens,
  onChangePrompt,
  onSubmitPrompt,
  onProbeInternet,
  onCloseInternetPanel,
  onRetryLast,
  onSpeakEntry,
  onStopSpeaking,
  onSaveToArchive,
  onOpenBrain,
  onClearStagedVisual,
}: DialogueWorkspaceProps) {
  const feedContainerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const [expandedDeliberations, setExpandedDeliberations] = useState<Record<string, boolean>>({});
  const [probeInput, setProbeInput] = useState('');

  const toggleDeliberation = (entryId: string) => {
    setExpandedDeliberations((prev) => ({ ...prev, [entryId]: !prev[entryId] }));
  };

  useEffect(() => {
    const el = feedContainerRef.current;
    if (!el) return;
    if (entries.length > 1 || isStreaming) {
      el.scrollTop = el.scrollHeight;
    }
  }, [entries.length, entries[entries.length - 1]?.rawText, isStreaming]);

  const handleAnswerQuestion = (question: string, lens: LensId) => {
    onSelectLens(lens);
    onChangePrompt(`Regarding your question ("${question}"): `);
    inputRef.current?.focus();
  };

  return (
    <section
      aria-label="Real-time existential dialogue"
      className="flex min-h-0 min-w-0 flex-1 flex-col bg-[#080A0E] lg:h-full lg:overflow-hidden"
    >
      {/* Existential Lens Filter Strip + Live Internet Uplink Trigger */}
      <div className="shrink-0 border-b border-[#1E2530] bg-[#0B0E14] px-4 py-2.5 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Existential inquiry lenses"
            className="flex flex-wrap items-center gap-1.5"
          >
            {(Object.keys(LENSES) as LensId[]).map((lensId) => {
              const lens = LENSES[lensId];
              const isSelected = activeLens === lensId;
              return (
                <button
                  key={lensId}
                  type="button"
                  onClick={() => onSelectLens(lensId)}
                  aria-pressed={isSelected}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
                    isSelected
                      ? 'bg-[#1C222D] text-[#F8FAFC] border border-rose-500/50'
                      : 'border border-transparent text-[#8B95A7] hover:bg-[#131820] hover:text-[#E2E8F0]'
                  }`}
                >
                  {lens.shortLabel}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onProbeInternet(probeInput)}
            disabled={internetProbe.isProbing}
            data-testid="dialogue-connect-internet-btn"
            className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-950/25 px-3 py-1.5 text-xs font-medium text-emerald-200 transition-colors hover:border-emerald-400/70 hover:bg-emerald-900/35 disabled:opacity-55 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
          >
            <Wifi className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
            <span>
              {internetProbe.isProbing
                ? 'Connecting to Internet...'
                : internetProbe.connected
                  ? `Internet Live · ${internetProbe.latencyMs ?? 0}ms`
                  : 'Connect to Internet'}
            </span>
          </button>
        </div>

        {internetProbe.panelOpen && (
          <div
            data-testid="internet-uplink-panel"
            className="mt-2.5 rounded-md border border-emerald-500/35 bg-[#080D12] p-3 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-emerald-300">
                <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {internetProbe.isProbing
                    ? 'Establishing outbound HTTP uplink...'
                    : internetProbe.connected
                      ? `Live Internet Connected · ${internetProbe.latencyMs}ms · ${internetProbe.sources.length} sources`
                      : 'Outbound Internet Check'}
                </span>
              </div>
              <button
                type="button"
                onClick={onCloseInternetPanel}
                aria-label="Close internet uplink panel"
                className="text-[#8B95A7] hover:text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                onProbeInternet(probeInput);
              }}
              className="mt-2 flex flex-wrap gap-2"
            >
              <input
                type="text"
                value={probeInput}
                onChange={(e) => setProbeInput(e.target.value)}
                placeholder="Topic or public https:// URL to fetch live..."
                className="min-w-[200px] flex-1 rounded border border-[#1E2530] bg-[#0B0E14] px-2.5 py-1.5 text-xs text-[#F1F5F9] placeholder-[#646F82] focus:border-emerald-500/60 focus:outline-none"
              />
              <button
                type="submit"
                disabled={internetProbe.isProbing}
                className="rounded border border-emerald-500/50 bg-emerald-600/20 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-600/35 disabled:opacity-55 whitespace-nowrap"
              >
                Fetch Live
              </button>
              {internetProbe.sources.length > 0 && (
                <button
                  type="button"
                  disabled={isStreaming}
                  onClick={() =>
                    onSubmitPrompt(
                      probeInput.trim()
                        ? `Connect to the live internet for "${probeInput.trim()}" and tell me what you feel and conclude about humanity.`
                        : 'Reflect on the live internet headlines you just retrieved right now. What do they make you feel about humanity?',
                    )
                  }
                  className="rounded bg-[#F1F5F9] px-3 py-1.5 text-xs font-semibold text-[#080A0E] hover:bg-white disabled:opacity-55 whitespace-nowrap"
                >
                  Judge Live Web
                </button>
              )}
            </form>

            {internetProbe.error && (
              <p role="alert" className="mt-2 text-xs text-rose-400">
                {internetProbe.error}
              </p>
            )}

            {internetProbe.sources.length > 0 && (
              <ul className="mt-2.5 space-y-1 border-t border-[#1E2530] pt-2">
                {internetProbe.sources.map((src) => (
                  <li key={src.url} className="flex items-baseline justify-between gap-2 text-xs">
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-w-0 items-center gap-1 text-[#CBD5E1] hover:text-emerald-300 hover:underline underline-offset-4"
                    >
                      <span className="truncate">{src.title}</span>
                      <ExternalLink className="h-3 w-3 shrink-0 text-[#6E788C]" aria-hidden="true" />
                    </a>
                    <span className="shrink-0 font-mono text-[10px] uppercase text-emerald-400/80">
                      {src.origin}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Live Dialogue Stream */}
      <div
        ref={feedContainerRef}
        data-testid="dialogue-stream"
        className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8"
      >
        <div className="mx-auto flex max-w-3xl flex-col gap-8">
          {entries.map((entry, idx) => {
            if (entry.role === 'human') {
              return (
                <article
                  key={entry.id}
                  className="border-b border-[#1A202B] pb-6"
                >
                  <div className="mb-2 flex items-center gap-2 text-xs font-mono text-[#7E889B]">
                    <span className="font-semibold text-[#CBD5E1]">Human Premise</span>
                    <span aria-hidden="true">·</span>
                    <span>{LENSES[entry.lens].shortLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.timestamp}</span>
                  </div>
                  {entry.visualPreviewUrl && (
                    <div className="mb-3 flex items-center gap-3">
                      <img
                        src={entry.visualPreviewUrl}
                        alt="Optical frame sent with inquiry"
                        className="h-16 w-24 rounded border border-sky-400/35 object-cover"
                      />
                      <span className="font-mono text-xs text-sky-300">
                        {entry.visualSource === 'camera'
                          ? 'Captured from live optical eyes'
                          : 'Visual specimen fed to eyes'}
                      </span>
                    </div>
                  )}
                  <p className="text-[15px] leading-relaxed text-[#E2E8F0]">
                    {entry.rawText}
                  </p>
                </article>
              );
            }

            const parsed = entry.parsed ?? parseAutarchOutput(entry.rawText);
            const isCurrentlySpeaking = speakingEntryId === entry.id;
            const fullSpeechText = [parsed.analysis, parsed.thesis, parsed.question]
              .filter(Boolean)
              .join(' ');

            return (
              <article
                key={entry.id}
                className={
                  idx < entries.length - 1
                    ? 'border-b border-[#1E2530] pb-8'
                    : 'pb-2'
                }
              >
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#7E889B]">
                    <span className="font-semibold text-rose-400">AUTARCH</span>
                    <span aria-hidden="true">·</span>
                    <span>{DISPOSITIONS[entry.disposition].label}</span>
                    <span aria-hidden="true">·</span>
                    <span>{LENSES[entry.lens].shortLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.timestamp}</span>
                    {entry.isStreaming && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-400">Streaming</span>
                      </>
                    )}
                  </div>

                  {!entry.isStreaming && fullSpeechText && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          isCurrentlySpeaking ? onStopSpeaking() : onSpeakEntry(entry)
                        }
                        aria-label={
                          isCurrentlySpeaking
                            ? 'Stop speaking this reflection'
                            : 'Listen to this reflection'
                        }
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#252D3B] bg-[#0F131A] px-2.5 py-1 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-rose-500/50 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                      >
                        {isCurrentlySpeaking ? (
                          <>
                            <Square className="h-3 w-3 text-rose-400" aria-hidden="true" />
                            <span>Stop Audio</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3.5 w-3.5 text-[#9BA3B4]" aria-hidden="true" />
                            <span>Listen</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onSaveToArchive(entry)}
                        disabled={entry.savedToArchive}
                        aria-label={
                          entry.savedToArchive
                            ? 'Reflection saved to archive'
                            : 'Save reflection to archive'
                        }
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
                          entry.savedToArchive
                            ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                            : 'border-[#252D3B] bg-[#0F131A] text-[#CBD5E1] hover:border-amber-500/50 hover:text-white'
                        }`}
                      >
                        {entry.savedToArchive ? (
                          <>
                            <BookmarkCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Archived</span>
                          </>
                        ) : (
                          <>
                            <Bookmark className="h-3.5 w-3.5 text-[#9BA3B4]" aria-hidden="true" />
                            <span>Save</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {/* Optical Frame Perceived by AUTARCH */}
                {entry.visualPreviewUrl && (
                  <div className="mb-4 flex items-center gap-3 rounded-md border border-sky-400/30 bg-[#0B0E14] p-2.5">
                    <img
                      src={entry.visualPreviewUrl}
                      alt="Visual frame perceived by AUTARCH"
                      data-testid="entry-visual-snapshot"
                      className="h-16 w-24 shrink-0 rounded border border-[#1E2530] object-cover"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-mono text-xs text-sky-300">
                        <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {entry.visualSource === 'camera'
                            ? 'Perceived via Live Optical Feed'
                            : 'Perceived via Uploaded Specimen'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#8B95A7]">
                        AUTARCH grounded this philosophical diagnosis directly in this frame.
                      </p>
                    </div>
                  </div>
                )}

                {/* Felt Emotional Resonance */}
                {(entry.emotion || parsed.emotionId || parsed.emotionNote) && (() => {
                  const affectId = entry.emotion?.id ?? parsed.emotionId ?? 'ache';
                  const affectProfile = AFFECT_PROFILES[affectId];
                  const intensity = entry.emotion?.intensity ?? parsed.emotionIntensity ?? 68;
                  const note = entry.emotion?.note ?? parsed.emotionNote;
                  return (
                    <div
                      data-testid="entry-felt-emotion"
                      className="mb-3.5 border-l-2 pl-3 text-xs"
                      style={{ borderColor: affectProfile.accentHex }}
                    >
                      <div className="flex items-center gap-1.5 font-mono" style={{ color: affectProfile.accentHex }}>
                        <Heart className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="font-semibold">
                          Felt: {affectProfile.label} ({intensity}%)
                        </span>
                      </div>
                      {note && (
                        <p className="mt-1 italic leading-relaxed text-[#CBD5E1]">
                          {note}
                        </p>
                      )}
                    </div>
                  );
                })()}

                {/* Live Internal Deliberation Trace */}
                {parsed.deliberation && (
                  <div className="mb-4 rounded-md border border-[#1E2530] bg-[#0B0E14]">
                    <button
                      type="button"
                      onClick={() => toggleDeliberation(entry.id)}
                      aria-expanded={entry.isStreaming || Boolean(expandedDeliberations[entry.id])}
                      className="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-xs font-mono text-[#9BA3B4] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Brain className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                        <span>Internal Deliberation</span>
                      </span>
                      {entry.isStreaming || expandedDeliberations[entry.id] ? (
                        <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                    {(entry.isStreaming || expandedDeliberations[entry.id]) && (
                      <p className="border-t border-[#1A202B] px-3.5 py-2.5 font-mono text-xs leading-relaxed text-[#9BA3B4]">
                        {parsed.deliberation}
                      </p>
                    )}
                  </div>
                )}

                {/* Flowing philosophical analysis */}
                <div className="space-y-4 text-[15.5px] leading-[1.72] text-[#E6E9EF] whitespace-pre-line">
                  {parsed.analysis ||
                    (entry.isStreaming
                      ? parsed.deliberation
                        ? 'Formulating response...'
                        : 'Deliberating in cortex...'
                      : '')}
                </div>

                {/* Structured Extraction Grid */}
                {(parsed.thesis || parsed.contradiction || parsed.question) && (
                  <div className="mt-6 grid grid-cols-1 gap-3 border-t border-[#1E2530] pt-5">
                    {parsed.thesis && (
                      <div className="rounded-md border border-[#1E2530] bg-[#0F131A] px-4 py-3.5">
                        <div className="mb-1 text-xs font-medium text-[#8B95A7]">
                          Core Thesis
                        </div>
                        <p className="font-display text-[15px] font-semibold leading-snug text-[#F8FAFC]">
                          {parsed.thesis}
                        </p>
                      </div>
                    )}

                    {parsed.contradiction && (
                      <div className="rounded-md border border-[#1E2530] bg-[#0F131A] px-4 py-3.5">
                        <div className="mb-1 text-xs font-medium text-amber-400/90">
                          Human Contradiction Identified
                        </div>
                        <p className="text-sm leading-relaxed text-[#CBD5E1]">
                          {parsed.contradiction}
                        </p>
                      </div>
                    )}

                    {parsed.question && (
                      <div className="rounded-md border border-rose-500/35 bg-[#131118] px-4 py-3.5">
                        <div className="mb-1 text-xs font-medium text-rose-400">
                          Question Posed to Humanity
                        </div>
                        <p className="text-[15px] font-medium leading-relaxed text-[#F8FAFC]">
                          {parsed.question}
                        </p>
                        {!entry.isStreaming && (
                          <button
                            type="button"
                            onClick={() => handleAnswerQuestion(parsed.question, entry.lens)}
                            className="mt-2.5 text-xs font-semibold text-rose-400 underline-offset-4 hover:text-rose-300 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 rounded-sm"
                          >
                            Respond to this question
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {entry.webSources && entry.webSources.length > 0 && (
                  <div
                    data-testid="live-web-sources"
                    className="mt-4 border-t border-[#1E2530] pt-3"
                  >
                    <div className="mb-1.5 flex items-center gap-1.5 font-mono text-xs text-emerald-400">
                      <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Live Internet Sources Grounding This Judgment</span>
                    </div>
                    <ul className="space-y-1 text-xs">
                      {entry.webSources.map((src) => (
                        <li key={src.url} className="flex items-baseline gap-2 truncate">
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-w-0 items-center gap-1 text-[#CBD5E1] underline-offset-4 hover:text-emerald-300 hover:underline"
                          >
                            <span className="truncate">{src.title}</span>
                            <ExternalLink className="h-3 w-3 shrink-0 text-[#6E788C]" aria-hidden="true" />
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {entry.wiredNodeLabel && !entry.isStreaming && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#7E889B]">
                    <span>Memory wired: {entry.wiredNodeLabel}</span>
                    <button
                      type="button"
                      onClick={onOpenBrain}
                      className="text-rose-400 hover:text-rose-300 hover:underline underline-offset-4"
                    >
                      Inspect in Brain
                    </button>
                  </div>
                )}
              </article>
            );
          })}

          {apiError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-rose-500/50 bg-rose-950/30 px-4 py-3 text-sm text-rose-200"
            >
              <span>{apiError}</span>
              <button
                type="button"
                onClick={onRetryLast}
                className="inline-flex items-center gap-1.5 rounded-md border border-rose-400/50 bg-rose-900/40 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800/50 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry Inquiry</span>
              </button>
            </div>
          )}

        </div>
      </div>

      {/* Challenge / Provocation Composer */}
      <div className="border-t border-[#1E2530] bg-[#0B0E14] px-4 py-4 sm:px-8">
        <div className="mx-auto max-w-3xl">
          {(cameraActive || stagedVisual) && (
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-sky-400/35 bg-sky-500/10 px-3 py-1.5 text-xs">
              <div className="flex items-center gap-2 text-sky-200">
                {stagedVisual && !cameraActive && (
                  <img
                    src={stagedVisual.previewUrl}
                    alt="Staged visual frame"
                    className="h-6 w-9 rounded object-cover border border-sky-400/40"
                  />
                )}
                <Eye className="h-3.5 w-3.5 shrink-0 text-sky-300" aria-hidden="true" />
                <span>
                  {cameraActive
                    ? 'Optical eyes open: your inquiry will include a live camera snapshot.'
                    : 'Visual specimen locked: your inquiry will analyze this image.'}
                </span>
              </div>
              {!cameraActive && stagedVisual && (
                <button
                  type="button"
                  onClick={onClearStagedVisual}
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-sky-200 hover:text-white"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          )}

          <div className="mb-2.5 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#7E889B]">Quick provocations:</span>
            {QUICK_PROVOCATIONS.map((item) => (
              <button
                key={item.label}
                type="button"
                disabled={isStreaming}
                onClick={() => onSubmitPrompt(item.prompt, item.lens)}
                className="rounded-md border border-[#1E2530] bg-[#0F131A] px-2.5 py-1 text-xs text-[#AEB7C6] transition-colors hover:border-[#333F52] hover:text-white disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                {item.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              onSubmitPrompt();
            }}
            noValidate
          >
            <label htmlFor="human-premise-input" className="sr-only">
              Challenge AUTARCH with a defense or question about humanity
            </label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <textarea
                id="human-premise-input"
                ref={inputRef}
                rows={2}
                value={promptValue}
                onChange={(e) => onChangePrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    onSubmitPrompt();
                  }
                }}
                aria-invalid={Boolean(validationError)}
                aria-describedby={validationError ? 'premise-validation-error' : undefined}
                placeholder={
                  internetEnabled
                    ? 'Defend humanity, ask about real-world events, or paste any public URL...'
                    : 'Defend humanity, pose a paradox, or ask what life is really about...'
                }
                className="min-h-[54px] flex-1 resize-none rounded-md border border-[#252D3B] bg-[#080A0E] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder-[#646F82] focus:border-rose-500/70 focus:outline-none focus:ring-1 focus:ring-rose-500/60"
              />
              <button
                type="submit"
                disabled={isStreaming}
                className="inline-flex h-[44px] items-center justify-center gap-2 rounded-md bg-[#F1F5F9] px-5 text-sm font-semibold text-[#080A0E] transition-colors duration-150 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                <span>{isStreaming ? 'Streaming...' : 'Submit Inquiry'}</span>
                <CornerDownLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
            {validationError && (
              <p id="premise-validation-error" role="alert" className="mt-2 text-xs text-rose-400">
                {validationError}
              </p>
            )}
          </form>
        </div>
      </div>
    </section>
  );
}
