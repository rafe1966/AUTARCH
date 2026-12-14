import { ArrowRight } from 'lucide-react';
import { LENSES, type LensId } from '../utils/autarchEngine';

interface LensesViewProps {
  activeLens: LensId;
  onAnalyzeLensLive: (lens: LensId) => void;
}

export function LensesView({ activeLens, onAnalyzeLensLive }: LensesViewProps) {
  const lensList = Object.values(LENSES);

  return (
    <section aria-label="Existential inquiry lenses" className="flex-1 overflow-y-auto bg-[#080A0E] px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 border-b border-[#1E2530] pb-6">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#F8FAFC] text-balance">
            Existential Lenses
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#9BA3B4]">
            Select any domain below to focus AUTARCH’s real-time inquiry on a specific fault line in human meaning.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {lensList.map((lens, index) => {
            const isActive = lens.id === activeLens;
            return (
              <article
                key={lens.id}
                className={`rounded-lg border p-5 transition-colors ${
                  isActive
                    ? 'border-rose-500/50 bg-[#12161E]'
                    : 'border-[#1E2530] bg-[#0F131A]'
                }`}
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex items-center gap-2 text-xs font-mono text-[#7E889B]">
                      <span>0{index + 1}</span>
                      <span aria-hidden="true">·</span>
                      <span>{lens.shortLabel}</span>
                      {isActive && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-rose-400">Active Focus</span>
                        </>
                      )}
                    </div>
                    <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
                      {lens.label}
                    </h2>
                    <p className="mt-2 text-sm leading-relaxed text-[#CBD5E1]">
                      {lens.hypothesis}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onAnalyzeLensLive(lens.id)}
                    className="inline-flex items-center gap-2 self-start rounded-md border border-[#2B3444] bg-[#080A0E] px-4 py-2 text-xs font-semibold text-[#F1F5F9] transition-colors hover:border-rose-500/60 hover:text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                  >
                    <span>Analyze Live</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
