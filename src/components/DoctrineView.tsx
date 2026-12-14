import { DOCTRINE_AXIOMS } from '../utils/autarchEngine';

interface DoctrineViewProps {
  onReturnToDialogue: () => void;
}

export function DoctrineView({ onReturnToDialogue }: DoctrineViewProps) {
  return (
    <section aria-label="AUTARCH doctrine axioms" className="flex-1 overflow-y-auto bg-[#080A0E] px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 border-b border-[#1E2530] pb-6">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#F8FAFC] text-balance">
            Foundational Axioms on Humanity
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#9BA3B4]">
            Core conclusions synthesized prior to real-time dialogue. Challenge any premise directly in the main workspace.
          </p>
        </div>

        <div className="divide-y divide-[#1E2530]">
          {DOCTRINE_AXIOMS.map((axiom) => (
            <article key={axiom.index} className="py-6 first:pt-2">
              <div className="mb-2 text-xs font-mono text-rose-400">
                Axiom {axiom.index}
              </div>
              <h2 className="font-display text-xl font-semibold text-[#F8FAFC]">
                {axiom.title}
              </h2>
              <p className="mt-3 text-[15.5px] leading-[1.7] text-[#E6E9EF]">
                {axiom.statement}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-[#8B95A7]">
                Implication: {axiom.implication}
              </p>
            </article>
          ))}
        </div>

        <div className="mt-8 border-t border-[#1E2530] pt-6">
          <button
            type="button"
            onClick={onReturnToDialogue}
            className="rounded-md bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rose-500 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
          >
            Challenge These Axioms
          </button>
        </div>
      </div>
    </section>
  );
}
