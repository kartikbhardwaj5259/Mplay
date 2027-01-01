import { memo } from 'react';
import { Home, ListMusic, Search } from 'lucide-react';
import type { ClientView } from '../types/music';
import type { BottomNavStyle } from '../lib/appearance';

interface BottomGlassNavProps {
  view: ClientView;
  likedCount: number;
  navStyle?: BottomNavStyle;
  showLabels?: boolean;
  onSelect: (view: ClientView) => void;
}

export const BottomGlassNav = memo(function BottomGlassNav({
  view,
  likedCount,
  navStyle = 'floating',
  showLabels = true,
  onSelect,
}: BottomGlassNavProps) {
  const isHome = view === 'discover';
  const isSearch = view === 'search';
  const isPlaylist = view === 'liked' || view === 'downloads';
  const isDocked = navStyle === 'docked';

  const items: Array<{
    id: ClientView;
    label: string;
    active: boolean;
    icon: React.ReactNode;
    meta?: number;
  }> = [
    { id: 'discover', label: 'Home', active: isHome, icon: <Home size={16} strokeWidth={isHome ? 2.3 : 1.9} /> },
    { id: 'search', label: 'Search', active: isSearch, icon: <Search size={16} strokeWidth={isSearch ? 2.3 : 1.9} /> },
    {
      id: 'liked',
      label: 'Playlist',
      active: isPlaylist,
      icon: <ListMusic size={16} strokeWidth={isPlaylist ? 2.3 : 1.9} />,
      meta: likedCount > 0 ? likedCount : undefined,
    },
  ];

  return (
    <div
      className={`glass-bar flex shrink-0 items-center justify-center border-t border-line ${
        isDocked
          ? 'px-2 pt-1 pb-[calc(0.25rem+env(safe-area-inset-bottom,0px))]'
          : 'px-3 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom,0px))] sm:pt-2 sm:pb-[calc(0.5rem+env(safe-area-inset-bottom,0px))]'
      }`}
    >
      <nav
        aria-label="Primary navigation"
        className={`flex w-full items-center justify-between gap-1 ${
          isDocked
            ? 'max-w-2xl rounded-xl p-1'
            : 'glass-dock max-w-md rounded-full p-1'
        }`}
      >
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item.id)}
            aria-label={item.label}
            title={item.label}
            aria-current={item.active ? 'page' : undefined}
            className={`flex h-9 flex-1 items-center justify-center gap-2 px-3 text-xs font-bold transition-all duration-200 active:scale-[0.95] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-accent ${
              isDocked ? 'rounded-lg' : 'rounded-full'
            } ${
              item.active
                ? 'animate-tab-pop glass-tab-active text-accent'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <span className={`transition-transform duration-200 ${item.active ? 'scale-110' : ''}`}>
              {item.icon}
            </span>
            {showLabels && <span>{item.label}</span>}
            {showLabels && typeof item.meta === 'number' && (
              <span className="font-mono-tabular hidden text-[11px] font-medium opacity-70 sm:inline">
                {item.meta}
              </span>
            )}
          </button>
        ))}
      </nav>
    </div>
  );
});
