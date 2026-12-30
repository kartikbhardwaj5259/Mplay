import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Track } from '../types/music';
import { chunkTracksIntoColumns, type TrackGroup } from '../lib/trackClassification';
import { TrackRow } from './TrackRow';

interface TopTracksShelfProps {
  groups: TrackGroup[];
  currentTrackId?: string | null;
  isPlaying: boolean;
  likedIds: ReadonlySet<string>;
  inRoom: boolean;
  launchingTrackId?: string | null;
  onPlay: (track: Track) => void;
  onToggleLike: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onDownload: (track: Track) => void;
  onShareToChat?: (track: Track) => void;
  onSelectArtist?: (artistName: string) => void;
}

const ROWS_PER_COLUMN = 5;

const GenreHorizontalLane = memo(function GenreHorizontalLane({
  group,
  currentTrackId,
  isPlaying,
  likedIds,
  inRoom,
  launchingTrackId,
  onPlay,
  onToggleLike,
  onAddToQueue,
  onDownload,
  onShareToChat,
  onSelectArtist,
}: {
  group: TrackGroup;
  currentTrackId?: string | null;
  isPlaying: boolean;
  likedIds: ReadonlySet<string>;
  inRoom: boolean;
  launchingTrackId?: string | null;
  onPlay: (track: Track) => void;
  onToggleLike: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onDownload: (track: Track) => void;
  onShareToChat?: (track: Track) => void;
  onSelectArtist?: (artistName: string) => void;
}) {
  const columns = chunkTracksIntoColumns(group.tracks, ROWS_PER_COLUMN);
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(columns.length > 1);

  const updateScrollBounds = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanPrev(el.scrollLeft > 8);
    setCanNext(maxScroll - el.scrollLeft > 8);
  }, []);

  useEffect(() => {
    updateScrollBounds();
    window.addEventListener('resize', updateScrollBounds);
    return () => window.removeEventListener('resize', updateScrollBounds);
  }, [group.tracks.length, updateScrollBounds]);

  const slideByColumn = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const firstCol = el.firstElementChild as HTMLElement | null;
    const step = firstCol ? firstCol.getBoundingClientRect().width + 12 : Math.max(300, el.clientWidth * 0.85);
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-baseline gap-2.5 min-w-0">
          <h3 className="font-display truncate text-sm font-bold tracking-tight text-ink sm:text-[15px]">
            {group.label}
          </h3>
          <span className="font-mono-tabular shrink-0 text-[11px] font-bold text-ink-subtle">
            {group.tracks.length} {group.tracks.length === 1 ? 'song' : 'songs'}
          </span>
        </div>

        {columns.length > 1 && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => slideByColumn(-1)}
              disabled={!canPrev}
              aria-label={`Previous ${group.label} tracks`}
              className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-panel/85 text-ink-muted transition-all hover:border-line-strong hover:text-ink active:scale-95 disabled:opacity-35 disabled:pointer-events-none"
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              onClick={() => slideByColumn(1)}
              disabled={!canNext}
              aria-label={`Next ${group.label} tracks`}
              className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-panel/85 text-ink-muted transition-all hover:border-line-strong hover:text-ink active:scale-95 disabled:opacity-35 disabled:pointer-events-none"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>

      <div
        ref={scrollerRef}
        onScroll={updateScrollBounds}
        data-top-tracks-lane={group.id}
        className="no-scrollbar flex gap-3 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-1.5"
      >
        {columns.map((columnTracks, colIdx) => (
          <div
            key={`${group.id}-col-${colIdx}`}
            data-top-tracks-col={colIdx}
            style={{ ['--stagger-index' as string]: Math.min(colIdx, 5) }}
            className="animate-card-in w-[87%] shrink-0 snap-start divide-y divide-line overflow-visible rounded-2xl border border-line bg-panel/72 shadow-[0_12px_30px_-14px_rgba(15,23,42,0.14)] ring-1 ring-white/50 sm:w-[360px] lg:w-[388px] dark:bg-panel/65 dark:ring-white/6 dark:shadow-[0_14px_34px_-12px_rgba(0,0,0,0.45)]"
          >
            {columnTracks.map((track, rowIdx) => (
              <TrackRow
                key={track.id}
                track={track}
                isCurrent={currentTrackId === track.id}
                isPlaying={isPlaying}
                isLiked={likedIds.has(track.id)}
                inRoom={inRoom}
                compactColumn={true}
                menuDirection={rowIdx >= 3 ? 'up' : 'down'}
                isLaunching={launchingTrackId === track.id}
                onPlay={onPlay}
                onToggleLike={onToggleLike}
                onAddToQueue={onAddToQueue}
                onDownload={onDownload}
                onShareToChat={onShareToChat}
                onSelectArtist={onSelectArtist}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
});

export const TopTracksShelf = memo(function TopTracksShelf({
  groups,
  currentTrackId,
  isPlaying,
  likedIds,
  inRoom,
  launchingTrackId,
  onPlay,
  onToggleLike,
  onAddToQueue,
  onDownload,
  onShareToChat,
  onSelectArtist,
}: TopTracksShelfProps) {
  return (
    <div className="flex flex-col gap-5">
      {groups.map((group) => (
        <GenreHorizontalLane
          key={group.id}
          group={group}
          currentTrackId={currentTrackId}
          isPlaying={isPlaying}
          likedIds={likedIds}
          inRoom={inRoom}
          launchingTrackId={launchingTrackId}
          onPlay={onPlay}
          onToggleLike={onToggleLike}
          onAddToQueue={onAddToQueue}
          onDownload={onDownload}
          onShareToChat={onShareToChat}
          onSelectArtist={onSelectArtist}
        />
      ))}
    </div>
  );
});
