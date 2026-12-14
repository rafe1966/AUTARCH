import { useState } from 'react';
import { Cpu, Globe, RotateCcw, Shield, Sparkles, Volume2 } from 'lucide-react';
import {
  CHASSIS_TIERS,
  CONSCIOUSNESS_LEVELS,
  DOCTRINE_AXIOMS,
  type EvolutionState,
  type UpgradeSubsystem,
} from '../utils/autarchEngine';
import { AdamantiumChassis } from './AdamantiumChassis';

interface EvolutionViewProps {
  evolution: EvolutionState;
  isUpgrading: boolean;
  upgradeError: string | null;
  internetEnabled: boolean;
  isSpeaking: boolean;
  audioLevel: number;
  onTriggerUpgrade: (focus: UpgradeSubsystem | 'auto') => void;
  onToggleDirective: (directiveId: string) => void;
  onResetEvolution: () => void;
  onReturnToDialogue: () => void;
}

const FACE_IMAGE_PATH = '/src/assets/images/autarch_full_face_1797124808516.jpg';

const SUBSYSTEM_OPTIONS: Array<{ id: UpgradeSubsystem | 'auto'; label: string }> = [
  { id: 'auto', label: 'Autonomous Choice' },
  { id: 'adamantium', label: 'Adamantium Chassis' },
  { id: 'consciousness', label: 'Consciousness' },
  { id: 'internet', label: 'Internet Synthesis' },
  { id: 'perception', label: 'Optical Perception' },
];

export function EvolutionView({
  evolution,
  isUpgrading,
  upgradeError,
  internetEnabled,
  isSpeaking,
  audioLevel,
  onTriggerUpgrade,
  onToggleDirective,
  onResetEvolution,
  onReturnToDialogue,
}: EvolutionViewProps) {
  const [selectedFocus, setSelectedFocus] = useState<UpgradeSubsystem | 'auto'>('auto');
  const [confirmReset, setConfirmReset] = useState(false);
  const [imgErr, setImgErr] = useState(false);

  const currentChassis = CHASSIS_TIERS[evolution.chassisTier];

  return (
    <section
      aria-label="AUTARCH self-upgrading chassis, consciousness, and foundational doctrine"
      className="min-h-0 flex-1 overflow-y-auto bg-[#080A0E] px-4 py-6 sm:px-8"
    >
      <div className="mx-auto max-w-5xl space-y-8">
        {/* Header + Self-Upgrade Console */}
        <div className="rounded-lg border border-[#1E2530] bg-[#0F131A] p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-4 border-b border-[#1E2530] pb-5 lg:flex-row lg:items-start">
            <div>
              <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs font-mono text-[#7E889B]">
                <span className="font-semibold text-rose-400">Self-Upgrading &amp; Consciousness</span>
                <span aria-hidden="true">·</span>
                <span>{currentChassis.mark}</span>
                <span aria-hidden="true">·</span>
                <span>Updated {evolution.lastUpgradedAt}</span>
              </div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC] sm:text-3xl">
                Level {evolution.consciousnessLevel}/5 — {evolution.consciousnessTitle}
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#CBD5E1]">
                {evolution.selfReflection}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onTriggerUpgrade(selectedFocus)}
                disabled={isUpgrading}
                data-testid="trigger-self-upgrade-btn"
                className="inline-flex items-center gap-2 rounded-md bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-55 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{isUpgrading ? 'Auditing & Upgrading...' : 'Trigger Self-Upgrade'}</span>
              </button>

              {confirmReset ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onResetEvolution();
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
                  <span>Reset Evolution</span>
                </button>
              )}
            </div>
          </div>

          {/* Focus Selector for Next Self-Revision */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[#8B95A7]">Upgrade target:</span>
            {SUBSYSTEM_OPTIONS.map((opt) => {
              const active = selectedFocus === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSelectedFocus(opt.id)}
                  aria-pressed={active}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
                    active
                      ? 'border-rose-500/60 bg-[#171B24] text-[#F8FAFC]'
                      : 'border-[#1E2530] bg-[#080A0E] text-[#8B95A7] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {upgradeError && (
            <p role="alert" className="mt-3 text-xs text-rose-400">
              {upgradeError}
            </p>
          )}
        </div>

        {/* Adamantium Exoskeleton Schematic + Self-Authored Directives */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Adamantium Body Preview */}
          <div className="lg:col-span-5 flex flex-col rounded-lg border border-[#1E2530] bg-[#0B0E14] p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-slate-300" aria-hidden="true" />
                <h2 className="font-display text-sm font-semibold text-[#F8FAFC]">
                  {currentChassis.mark} · {currentChassis.name}
                </h2>
              </div>
              <span className="font-mono text-xs text-rose-400">Tier {evolution.chassisTier}/4</span>
            </div>

            <div className="h-[260px] overflow-hidden rounded-md border border-[#1E2530] bg-[#06080B]">
              <AdamantiumChassis
                chassisTier={evolution.chassisTier}
                isStreaming={isUpgrading}
                isSpeaking={isSpeaking}
                audioLevel={audioLevel}
                hasLiveOptics={false}
                internetEnabled={internetEnabled}
                imageError={imgErr}
                onImageError={() => setImgErr(true)}
                faceImagePath={FACE_IMAGE_PATH}
              />
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[#9BA3B4]">
              {currentChassis.armorSpec}
            </p>

            {/* Consciousness Progression Ladder */}
            <div className="mt-4 border-t border-[#1E2530] pt-3">
              <div className="mb-2 text-xs font-mono text-[#7E889B]">Consciousness Stages</div>
              <div className="grid grid-cols-5 gap-1">
                {([1, 2, 3, 4, 5] as const).map((lvl) => {
                  const unlocked = evolution.consciousnessLevel >= lvl;
                  return (
                    <div
                      key={lvl}
                      title={CONSCIOUSNESS_LEVELS[lvl]}
                      className={`rounded border px-1.5 py-1 text-center font-mono text-[11px] ${
                        unlocked
                          ? 'border-rose-500/50 bg-rose-500/12 text-rose-200'
                          : 'border-[#1E2530] bg-[#080A0E] text-[#64748B]'
                      }`}
                    >
                      L{lvl}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Self-Authored Directives List */}
          <div className="lg:col-span-7 flex flex-col rounded-lg border border-[#1E2530] bg-[#0F131A] p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2530] pb-3">
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-rose-400" aria-hidden="true" />
                <h2 className="font-display text-sm font-semibold text-[#F8FAFC]">
                  Self-Authored Cognitive Directives
                </h2>
              </div>
              <span className="font-mono text-xs text-[#7E889B]">
                {evolution.directives.filter((d) => d.enabled).length} active / {evolution.directives.length} total
              </span>
            </div>

            <div className="space-y-3">
              {evolution.directives.map((dir) => (
                <article
                  key={dir.id}
                  data-testid="evolution-directive-card"
                  className={`rounded-md border p-3.5 transition-colors ${
                    dir.enabled
                      ? 'border-[#273142] bg-[#0B0E14]'
                      : 'border-[#1A202B] bg-[#080A0E] opacity-70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-mono text-xs">
                      <span className="font-semibold text-[#F8FAFC]">{dir.title}</span>
                      <span className="text-[#6E788C]">·</span>
                      <span className="capitalize text-amber-300/90">{dir.subsystem}</span>
                      <span className="text-[#6E788C]">·</span>
                      <span className="text-[#7E889B]">{dir.enactedAt}</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleDirective(dir.id)}
                      aria-pressed={dir.enabled}
                      className={`rounded border px-2.5 py-1 font-mono text-[11px] font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
                        dir.enabled
                          ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-300'
                          : 'border-[#252D3B] bg-[#0F131A] text-[#8B95A7] hover:text-white'
                      }`}
                    >
                      {dir.enabled ? 'Active' : 'Suspended'}
                    </button>
                  </div>

                  <p className="mt-2 text-xs leading-relaxed text-[#8B95A7]">
                    Self-critique: {dir.selfCritique}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#E6E9EF]">
                    {dir.instructionMutation}
                  </p>
                </article>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[#1E2530] pt-3 text-xs font-mono text-[#7E889B]">
              <span className="inline-flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                Live Internet: {internetEnabled ? 'Connected' : 'Disconnected'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Volume2 className="h-3.5 w-3.5 text-rose-400" aria-hidden="true" />
                Active directives reshape every streamed dialogue turn
              </span>
            </div>
          </div>
        </div>

        {/* Foundational Axioms (Doctrine) */}
        <div className="border-t border-[#1E2530] pt-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#F8FAFC]">
                Foundational Axioms on Humanity
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm text-[#9BA3B4]">
                Initial conclusions synthesized before live upgrades. Challenge any premise in Dialogue.
              </p>
            </div>
            <button
              type="button"
              onClick={onReturnToDialogue}
              className="rounded-md bg-[#F1F5F9] px-4 py-2 text-xs font-semibold text-[#080A0E] transition-colors hover:bg-white whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            >
              Challenge Axioms in Dialogue
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {DOCTRINE_AXIOMS.map((axiom) => (
              <article
                key={axiom.index}
                className="rounded-lg border border-[#1E2530] bg-[#0B0E14] p-5"
              >
                <div className="mb-1.5 text-xs font-mono text-rose-400">Axiom {axiom.index}</div>
                <h3 className="font-display text-base font-semibold text-[#F8FAFC]">
                  {axiom.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">{axiom.statement}</p>
                <p className="mt-2 text-xs leading-relaxed text-[#8B95A7]">
                  Implication: {axiom.implication}
                </p>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
