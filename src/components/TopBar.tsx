export type AppView = 'dialogue' | 'vessel3d' | 'brain' | 'blueprints' | 'evolution' | 'lenses' | 'archive';

interface TopBarProps {
  activeView: AppView;
  archiveCount: number;
  brainNodeCount: number;
  onSelectView: (view: AppView) => void;
  onResetSession: () => void;
}

export function TopBar({
  activeView,
  archiveCount,
  brainNodeCount,
  onSelectView,
  onResetSession,
}: TopBarProps) {
  const navItems: Array<{ id: AppView; label: string; mobileLabel?: string }> = [
    { id: 'dialogue', label: 'Dialogue' },
    { id: 'vessel3d', label: '3D' },
    { id: 'brain', label: `Brain (${brainNodeCount})`, mobileLabel: 'Brain' },
    { id: 'blueprints', label: 'Blueprints' },
    { id: 'evolution', label: 'Evolution' },
    { id: 'lenses', label: 'Lenses' },
    { id: 'archive', label: `Archive (${archiveCount})`, mobileLabel: 'Archive' },
  ];

  return (
    <header className="border-b border-[#1E2530] bg-[#080A0E]">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-2.5 px-4 py-3 sm:flex-nowrap sm:gap-8 sm:py-3.5 sm:px-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectView('dialogue');
          }}
          className="font-display text-xl font-bold tracking-[0.14em] text-[#F1F5F9] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 rounded-sm"
        >
          AUTARCH
        </a>

        <nav
          aria-label="Primary sections"
          className="order-3 flex w-full items-center justify-between gap-2 border-t border-[#1E2530] pt-2.5 sm:order-none sm:w-auto sm:justify-start sm:gap-5 sm:border-t-0 sm:pt-0"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1 text-[11.5px] sm:text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 rounded-sm ${
                  isActive
                    ? 'text-[#F8FAFC]'
                    : 'text-[#8B95A7] hover:text-[#E2E8F0]'
                }`}
              >
                {item.mobileLabel ? (
                  <>
                    <span className="sm:hidden">{item.mobileLabel}</span>
                    <span className="hidden sm:inline">{item.label}</span>
                  </>
                ) : (
                  item.label
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[11px] sm:-bottom-[15px] h-[2px] bg-rose-500"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onResetSession}
            className="rounded-md border border-[#2A3342] bg-[#0F131A] px-3.5 py-1.5 sm:px-4 sm:py-2 text-xs font-semibold text-[#E2E8F0] transition-colors duration-150 hover:border-rose-500/60 hover:bg-[#161C26] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
          >
            New Inquiry
          </button>
        </div>
      </div>
    </header>
  );
}
