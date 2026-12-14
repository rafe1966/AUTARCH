import { useState } from 'react';
import { ChevronDown, ChevronUp, Layers, RotateCw } from 'lucide-react';
import {
  AFFECT_PROFILES,
  AUTARCH_3D_PRESETS,
  CHASSIS_TIERS,
  type Autarch3DPresetId,
  type EmotionState,
  type EvolutionState,
} from '../utils/autarchEngine';
import { Autarch3DStage } from './Autarch3DStage';

interface Vessel3DViewProps {
  evolution: EvolutionState;
  emotion: EmotionState;
  internetEnabled: boolean;
  isStreaming: boolean;
  isSpeaking: boolean;
  audioLevel: number;
  onReturnToDialogue: () => void;
}

export function Vessel3DView({
  evolution,
  emotion,
  internetEnabled,
  isStreaming,
  isSpeaking,
  audioLevel,
  onReturnToDialogue,
}: Vessel3DViewProps) {
  const [cameraPreset, setCameraPreset] = useState<Autarch3DPresetId>('full');
  const [presetVersion, setPresetVersion] = useState(0);
  const [explodePercent, setExplodePercent] = useState(0);
  const [autoRotate, setAutoRotate] = useState(false);
  const [previewTier, setPreviewTier] = useState<1 | 2 | 3 | 4 | null>(null);
  const [hudCollapsed, setHudCollapsed] = useState(false);

  const effectiveTier = previewTier ?? evolution.chassisTier;
  const affect = AFFECT_PROFILES[emotion.id];

  const handleSelectPreset = (id: Autarch3DPresetId) => {
    setCameraPreset(id);
    setPresetVersion((v) => v + 1);
  };

  return (
    <section
      aria-label="Interactive 3D Adamantium Vessel Studio"
      className="order-first lg:order-none relative flex min-h-[540px] flex-1 flex-col overflow-hidden bg-[#06080B] lg:h-full"
    >
      {/* Top Minimal Corner Readout (no backdrop-blur over WebGL) */}
      <div className="pointer-events-none absolute inset-x-4 top-3.5 z-10 flex items-start justify-between gap-3">
        <div className="pointer-events-auto rounded border border-[#1E2530] bg-[#0B0E14]/92 px-2.5 py-1.5 sm:px-3">
          <div className="flex items-center gap-2">
            <span className="font-display text-xs font-semibold tracking-wider text-[#F1F5F9]">
              AUTARCH 3D VESSEL
            </span>
            <span className="font-mono text-[11px] text-[#9BA3B4]">
              {CHASSIS_TIERS[effectiveTier].mark}
            </span>
          </div>
          <p className="mt-0.5 hidden font-mono text-[10.5px] text-[#6E788C] sm:block">
            Drag to orbit · Scroll to zoom · {emotion.feelingEnabled ? affect.label : 'Neutral Core'}
          </p>
        </div>

        <button
          type="button"
          onClick={onReturnToDialogue}
          data-testid="close-3d-studio-btn"
          className="pointer-events-auto rounded border border-[#2A3342] bg-[#0B0E14]/92 px-3 py-1.5 text-xs font-semibold text-[#E2E8F0] transition-colors hover:border-rose-500/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
        >
          Back to Dialogue
        </button>
      </div>

      {/* Unobstructed Full-Stage WebGL Canvas */}
      <div className="h-full w-full flex-1">
        <Autarch3DStage
          chassisTier={effectiveTier}
          emotion={emotion}
          isStreaming={isStreaming}
          isSpeaking={isSpeaking}
          audioLevel={audioLevel}
          internetEnabled={internetEnabled}
          cameraPreset={cameraPreset}
          presetVersion={presetVersion}
          explodeAmount={explodePercent / 100}
          autoRotate={autoRotate}
        />
      </div>

      {/* Collapsible Bottom Inspection Dock */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3 z-10 flex flex-col items-center px-3">
        <button
          type="button"
          onClick={() => setHudCollapsed((c) => !c)}
          data-testid="toggle-3d-dock-btn"
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 rounded border border-[#252D3B] bg-[#0B0E14]/95 px-2.5 py-1 font-mono text-[10.5px] text-[#9BA3B4] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
        >
          {hudCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Show 3D Controls</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hide Controls</span>
            </>
          )}
        </button>

        {!hudCollapsed && (
          <div className="pointer-events-auto flex w-full max-w-[820px] flex-wrap items-center justify-between gap-3 rounded-lg border border-[#1E2530] bg-[#0B0E14]/95 px-3.5 py-2.5">
            {/* Camera Presets */}
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Camera focus presets">
              {(Object.keys(AUTARCH_3D_PRESETS) as Autarch3DPresetId[]).map((pid) => {
                const p = AUTARCH_3D_PRESETS[pid];
                const active = cameraPreset === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => handleSelectPreset(pid)}
                    data-testid={`preset-3d-${pid}`}
                    className={`rounded border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active
                        ? 'border-rose-500/70 bg-rose-600/20 text-white'
                        : 'border-[#252D3B] bg-[#080A0E] text-[#9BA3B4] hover:text-white'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            {/* Armor Explode Slider */}
            <label className="flex items-center gap-2 font-mono text-[11px] text-[#CBD5E1]">
              <Layers className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              <span>Explode</span>
              <input
                type="range"
                min={0}
                max={100}
                value={explodePercent}
                onChange={(e) => setExplodePercent(Number(e.target.value))}
                data-testid="armor-explode-slider"
                className="h-1.5 w-24 accent-rose-500"
              />
              <span className="w-8 text-right text-[#9BA3B4]">{explodePercent}%</span>
            </label>

            {/* Mark Tier Preview & Auto-Orbit */}
            <div className="flex items-center gap-1.5">
              <div className="flex items-center rounded border border-[#252D3B] bg-[#080A0E] p-0.5 font-mono text-[10px]">
                {([1, 2, 3, 4] as const).map((tier) => {
                  const selected = effectiveTier === tier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      onClick={() => setPreviewTier(tier === evolution.chassisTier ? null : tier)}
                      data-testid={`tier-3d-${tier}`}
                      className={`rounded px-1.5 py-0.5 transition-colors ${
                        selected
                          ? 'bg-rose-600/80 text-white'
                          : 'text-[#8B95A7] hover:text-white'
                      }`}
                    >
                      MK{tier}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setAutoRotate((r) => !r)}
                aria-pressed={autoRotate}
                data-testid="auto-orbit-3d-btn"
                className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  autoRotate
                    ? 'border-sky-400/60 bg-sky-500/15 text-sky-200'
                    : 'border-[#252D3B] bg-[#080A0E] text-[#9BA3B4] hover:text-white'
                }`}
              >
                <RotateCw className="h-3 w-3" aria-hidden="true" />
                <span>Orbit</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
