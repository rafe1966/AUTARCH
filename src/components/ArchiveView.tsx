import { useState } from 'react';
import { Trash2, ArrowUpRight, Search } from 'lucide-react';
import {
  DISPOSITIONS,
  filterArchiveEntries,
  LENSES,
  type ArchiveEntry,
  type LensId,
} from '../utils/autarchEngine';

interface ArchiveViewProps {
  entries: ArchiveEntry[];
  onRevisitEntry: (entry: ArchiveEntry) => void;
  onDeleteEntry: (id: string) => void;
  onClearArchive: () => void;
  onReturnToDialogue: () => void;
}

export function ArchiveView({
  entries,
  onRevisitEntry,
  onDeleteEntry,
  onClearArchive,
  onReturnToDialogue,
}: ArchiveViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [lensFilter, setLensFilter] = useState<LensId | 'all'>('all');
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = filterArchiveEntries(entries, searchQuery, lensFilter);

  return (
    <section aria-label="Archived existential reflections" className="flex-1 overflow-y-auto bg-[#080A0E] px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[#1E2530] pb-6">
          <div>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#F8FAFC] text-balance">
              Reflection Archive
            </h1>
            <p className="mt-1.5 text-sm text-[#9BA3B4]">
              Saved theses, identified contradictions, and existential questions preserved across sessions.
            </p>
          </div>

          {entries.length > 0 && (
            <div className="flex items-center gap-2">
              {confirmClear ? (
                <>
                  <span className="text-xs text-[#9BA3B4]">Clear all?</span>
                  <button
                    type="button"
                    onClick={() => {
                      onClearArchive();
                      setConfirmClear(false);
                    }}
                    className="rounded-md bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 whitespace-nowrap"
                  >
                    Confirm Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-md border border-[#252D3B] px-3 py-1.5 text-xs text-[#CBD5E1] hover:text-white whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="rounded-md border border-[#252D3B] bg-[#0F131A] px-3.5 py-2 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-rose-500/50 hover:text-white whitespace-nowrap"
                >
                  Clear Archive
                </button>
              )}
            </div>
          )}
        </div>

        {/* Search & Filter Controls */}
        {entries.length > 0 && (
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-sm">
              <label htmlFor="archive-search-input" className="sr-only">
                Search archived reflections
              </label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#646F82]"
                aria-hidden="true"
              />
              <input
                id="archive-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by thesis, paradox, or keyword..."
                className="w-full rounded-md border border-[#252D3B] bg-[#0F131A] py-2 pl-9 pr-3 text-sm text-[#F1F5F9] placeholder-[#646F82] focus:border-rose-500/60 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter archive by lens">
              <button
                type="button"
                onClick={() => setLensFilter('all')}
                aria-pressed={lensFilter === 'all'}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  lensFilter === 'all'
                    ? 'bg-[#1C222D] text-white border border-rose-500/50'
                    : 'text-[#8B95A7] hover:text-white'
                }`}
              >
                All ({entries.length})
              </button>
              {(Object.keys(LENSES) as LensId[]).map((lensId) => (
                <button
                  key={lensId}
                  type="button"
                  onClick={() => setLensFilter(lensId)}
                  aria-pressed={lensFilter === lensId}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    lensFilter === lensId
                      ? 'bg-[#1C222D] text-white border border-rose-500/50'
                      : 'text-[#8B95A7] hover:text-white'
                  }`}
                >
                  {LENSES[lensId].shortLabel}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Empty States */}
        {entries.length === 0 ? (
          <div className="rounded-lg border border-[#1E2530] bg-[#0F131A] p-8 text-center">
            <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
              No Reflections Archived
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#8B95A7]">
              Save any reflection from the live dialogue stream to preserve AUTARCH’s theses and questions here.
            </p>
            <button
              type="button"
              onClick={onReturnToDialogue}
              className="mt-5 rounded-md bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 whitespace-nowrap"
            >
              Return to Dialogue
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-lg border border-[#1E2530] bg-[#0F131A] p-8 text-center">
            <p className="text-sm text-[#9BA3B4]">
              No archived reflections match your current filter.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {filtered.map((entry) => (
              <article
                key={entry.id}
                className="rounded-lg border border-[#1E2530] bg-[#0F131A] p-5"
              >
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#7E889B]">
                    <span>{LENSES[entry.lens].shortLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{DISPOSITIONS[entry.disposition].label}</span>
                    <span aria-hidden="true">·</span>
                    <span>{entry.timestamp}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onRevisitEntry(entry)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#252D3B] bg-[#080A0E] px-2.5 py-1 text-xs font-medium text-[#E2E8F0] hover:border-rose-500/50 whitespace-nowrap"
                    >
                      <span>Continue Thread</span>
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry.id)}
                      aria-label={`Delete reflection '${entry.title}'`}
                      className="rounded-md border border-[#252D3B] bg-[#080A0E] p-1.5 text-[#8B95A7] transition-colors hover:border-rose-500/50 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <h2 className="font-display text-lg font-semibold text-[#F8FAFC]">
                  {entry.thesis || entry.title}
                </h2>
                {entry.contradiction && (
                  <p className="mt-2 text-sm text-[#CBD5E1]">
                    <span className="text-amber-400/90 font-medium">Contradiction: </span>
                    {entry.contradiction}
                  </p>
                )}
                {entry.question && (
                  <p className="mt-2 text-sm text-rose-300/90">
                    <span className="font-medium">Question: </span>
                    {entry.question}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
