import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Search, X } from 'lucide-react';
import type { Track } from '../types/music';
import {
  filterSearchHistory,
  type SearchHistoryEntry,
} from '../lib/searchHistory';
import { TrackRow } from './TrackRow';

interface SearchViewProps {
  searchQuery: string;
  searchHistory: SearchHistoryEntry[];
  searchResults: Track[];
  loadingSearch: boolean;
  searchError: string;
  currentTrackId: string | null;
  isPlaying: boolean;
  likedIds: ReadonlySet<string>;
  inRoom: boolean;
  launchingTrackId?: string | null;
  onChangeQuery: (query: string) => void;
  onCommitSearch: (query: string) => void;
  onSelectHistory: (entry: SearchHistoryEntry) => void;
  onRemoveHistory: (query: string) => void;
  onClearHistory: () => void;
  onPlayTrack: (track: Track) => void;
  onToggleLike: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onDownload: (track: Track) => void;
  onShareToChat?: (track: Track) => void;
  onSelectArtist: (artistName: string) => void;
}

export const SearchView = memo(function SearchView({
  searchQuery,
  searchHistory,
  searchResults,
  loadingSearch,
  searchError,
  currentTrackId,
  isPlaying,
  likedIds,
  inRoom,
  launchingTrackId,
  onChangeQuery,
  onCommitSearch,
  onSelectHistory,
  onRemoveHistory,
  onClearHistory,
  onPlayTrack,
  onToggleLike,
  onAddToQueue,
  onDownload,
  onShareToChat,
  onSelectArtist,
}: SearchViewProps) {
  const [inputFocused, setInputFocused] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const hasQuery = searchQuery.trim().length > 0;

  const filteredHistory = useMemo(
    () => filterSearchHistory(searchHistory, searchQuery, 12),
    [searchHistory, searchQuery]
  );

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setInputFocused(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  return (
    <div
      data-testid="search-view"
      className="animate-view-in mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:gap-8 lg:px-10 lg:py-8"
    >
      {/* Search Bar Only (All Source Options Hidden — Configured in Settings) */}
      <div className="border-b border-line pb-5">
        <div ref={containerRef} className="relative w-full min-w-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!searchQuery.trim()) return;
              onCommitSearch(searchQuery);
              setInputFocused(false);
            }}
            className="relative flex items-center"
          >
            <Search
              size={20}
              className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-subtle"
            />
            <input
              type="text"
              inputMode="search"
              value={searchQuery}
              onFocus={() => setInputFocused(true)}
              onChange={(e) => {
                onChangeQuery(e.target.value);
                setInputFocused(true);
              }}
              placeholder="Search songs or artists…"
              aria-label="Search music"
              className="h-14 w-full rounded-2xl border border-line bg-panel pr-32 pl-12 text-base text-ink placeholder-ink-subtle focus:border-accent focus:outline-none sm:h-16 sm:text-lg"
            />
            <div className="absolute top-1/2 right-2.5 flex -translate-y-1/2 items-center gap-1.5">
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    onChangeQuery('');
                    setInputFocused(false);
                  }}
                  aria-label="Clear search"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-subtle hover:bg-surface hover:text-ink"
                >
                  <X size={18} />
                </button>
              )}
              <button
                type="submit"
                disabled={!searchQuery.trim()}
                className="h-10 rounded-xl bg-accent px-5 text-sm font-bold text-white transition-all hover:bg-accent-hover active:scale-95 disabled:opacity-40 sm:h-11 sm:px-6 sm:text-base whitespace-nowrap shrink-0"
              >
                Search
              </button>
            </div>
          </form>

          {/* Compact Search History Popup while typing */}
          {hasQuery && inputFocused && filteredHistory.length > 0 && (
            <div
              role="region"
              aria-label="Search history suggestions"
              className="animate-popup-in absolute right-0 left-0 top-[calc(100%+8px)] z-30 max-h-[50vh] overflow-y-auto rounded-2xl border border-line bg-panel shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-line px-4 py-2">
                <span className="text-xs font-bold text-ink-muted">History</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearHistory();
                    setInputFocused(false);
                  }}
                  className="text-xs font-bold text-accent hover:underline"
                >
                  Clear
                </button>
              </div>
              <ul className="divide-y divide-line/60">
                {filteredHistory.map((entry) => (
                  <li key={entry.query} className="flex items-center gap-1 pr-2 hover:bg-surface/65">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectHistory(entry);
                        setInputFocused(false);
                      }}
                      className="flex min-h-[42px] min-w-0 flex-1 items-center gap-2.5 px-4 py-2 text-left"
                    >
                      <Clock size={14} className="shrink-0 text-ink-subtle" />
                      <span className="truncate text-sm font-semibold text-ink">
                        {entry.query}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveHistory(entry.query)}
                      aria-label={`Remove ${entry.query} from search history`}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-subtle hover:bg-surface hover:text-ink"
                    >
                      <X size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Idle View: Compact Search History Grid */}
      {!hasQuery ? (
        <section data-testid="search-history-section" className="space-y-3 pb-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold tracking-tight text-ink sm:text-lg">
              History
            </h2>
            {searchHistory.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                className="min-h-[32px] rounded-lg px-2.5 text-xs font-bold text-accent transition-colors hover:bg-accent-soft whitespace-nowrap shrink-0"
              >
                Clear
              </button>
            )}
          </div>

          {searchHistory.length === 0 ? (
            <div className="flex min-h-[120px] items-center justify-center rounded-2xl border border-line bg-panel px-5 py-6 text-xs font-medium text-ink-muted sm:text-sm">
              No recent searches
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {searchHistory.map((entry) => (
                <div
                  key={entry.query}
                  className="group flex min-h-[42px] items-center overflow-hidden rounded-xl border border-line bg-panel transition-all duration-150 hover:border-accent/60 active:scale-[0.98]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelectHistory(entry);
                      setInputFocused(false);
                    }}
                    className="flex h-full min-w-0 flex-1 items-center gap-2 px-2.5 py-1.5 text-left"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface text-ink-subtle transition-colors group-hover:text-accent">
                      <Clock size={14} />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-xs font-semibold text-ink group-hover:text-accent sm:text-sm">
                      {entry.query}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveHistory(entry.query)}
                    aria-label={`Remove ${entry.query}`}
                    className="flex h-full min-w-[34px] items-center justify-center border-l border-line px-2 text-ink-subtle transition-colors hover:bg-surface hover:text-ink"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : loadingSearch ? (
        <div className="space-y-2.5">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-surface" />
          ))}
        </div>
      ) : searchError ? (
        <p className="py-10 text-center text-sm font-medium text-red-600 dark:text-red-400">
          {searchError}
        </p>
      ) : searchResults.length === 0 ? (
        <div className="py-14 text-center text-sm font-medium text-ink-muted">
          No songs found for “{searchQuery.trim()}”
        </div>
      ) : (
        <div className="divide-y divide-line pb-6">
          {searchResults.map((track, index) => (
            <TrackRow
              key={track.id}
              track={track}
              staggerIndex={index}
              isCurrent={currentTrackId === track.id}
              isPlaying={isPlaying}
              isLiked={likedIds.has(track.id)}
              inRoom={inRoom}
              isLaunching={launchingTrackId === track.id}
              onPlay={(selectedTrack) => {
                onCommitSearch(searchQuery);
                onPlayTrack(selectedTrack);
              }}
              onToggleLike={onToggleLike}
              onAddToQueue={onAddToQueue}
              onDownload={onDownload}
              onShareToChat={onShareToChat}
              onSelectArtist={onSelectArtist}
            />
          ))}
        </div>
      )}
    </div>
  );
});
