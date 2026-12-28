import { Home, ListMusic, Search } from 'lucide-react';
import type { ClientView } from '../types/music';

interface BottomGlassNavProps {
  view: ClientView;
  likedCount: number;
  onSelect: (view: ClientView) => void;
}

export function BottomGlassNav({ view, likedCount, onSelect }: BottomGlassNavProps) {
  const isHome = view === 'discover';
  const isSearch = view === 'search';
  const isPlaylist = view === 'liked' || view === 'downloads';

  const items: Array<{
    id: ClientView;
    label: string;
    active: boolean;
    icon: React.ReactNode;
    meta?: number;
  }> = [
    { id: 'discover', label: 'Home', active: isHome, icon: <Home size={16} strokeWidth={isHome ? 2.2 : 1.8} /> },
    { id: 'search', label: 'Search', active: isSearch, icon: <Search size={16} strokeWidth={isSearch ? 2.2 : 1.8} /> },
    {
      id: 'liked',
      label: 'Playlist',
      active: isPlaylist,
      icon: <ListMusic size={16} strokeWidth={isPlaylist ? 2.2 : 1.8} />,
      meta: likedCount > 0 ? likedCount : undefined,
    },
  ];

  return (
    <div className="glass-bar flex shrink-0 items-center justify-center border-t border-line px-3 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom,0px))] sm:pt-2 sm:pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))]">
      <nav
        aria-label="Primary navigation"
        className="glass-dock flex w-full max-w-md items-center justify-between gap-1 rounded-full p-1"
      >
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            aria-current={item.active ? 'page' : undefined}
            className={`flex h-9 flex-1 items-center justify-center gap-2 rounded-full px-3 text-xs font-semibold transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-accent ${
              item.active
                ? 'glass-tab-active text-accent'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
            {typeof item.meta === 'number' && (
              <span className="font-mono-tabular hidden text-[11px] font-medium opacity-70 sm:inline">
                {item.meta}
              </span>
            )}
          </button>
        ))}
      </nav>
    </div>
  );
}
