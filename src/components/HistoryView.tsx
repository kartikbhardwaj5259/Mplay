import { Clock, Download, Heart, Play, Plus, Trash2 } from 'lucide-react';
import type { HistoryRecord, Track } from '../types/music';
import { formatDownloadDate, formatDuration, formatMessageTime } from '../lib/format';
import { CoverArt } from './CoverArt';

interface HistoryViewProps {
  records: HistoryRecord[];
  currentTrackId: string | null;
  likedIds: Set<string>;
  onPlay: (track: Track) => void;
  onToggleLike: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onDownload: (track: Track) => void;
  onClearHistory: () => void;
  onExplore: () => void;
  onSelectArtist?: (artistName: string) => void;
}

export function HistoryView({
  records,
  currentTrackId,
  likedIds,
  onPlay,
  onToggleLike,
  onAddToQueue,
  onDownload,
  onClearHistory,
  onExplore,
  onSelectArtist,
}: HistoryViewProps) {
  return (
    <div
      data-testid="history-view"
      className="animate-view-in mx-auto flex w-full max-w-7xl flex-col gap-7 px-4 py-7 sm:px-6 lg:px-10 lg:py-9"
    >
      <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl lg:text-5xl">
            Listening History
          </h1>
          <p className="mt-2 text-sm text-ink-muted lg:text-base">
            <span className="font-mono-tabular font-semibold">{records.length}</span>{' '}
            {records.length === 1 ? 'track' : 'tracks'}
          </p>
        </div>

        {records.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="flex h-10 items-center gap-2 rounded-xl border border-line bg-panel px-4 text-xs font-semibold text-ink-muted transition-colors hover:bg-surface hover:text-ink whitespace-nowrap shrink-0 sm:text-sm"
          >
            <Trash2 size={14} />
            <span>Clear History</span>
          </button>
        )}
      </div>

      {records.length === 0 ? (
        <div className="glass-dock flex min-h-[340px] flex-col items-center justify-center gap-3.5 rounded-3xl py-16 text-center lg:min-h-[420px]">
          <Clock size={32} strokeWidth={1.5} className="text-ink-subtle" />
          <p className="text-base font-semibold text-ink sm:text-lg">No listening history yet</p>
          <p className="max-w-sm text-xs text-ink-muted sm:text-sm">
            Play any track from Home, Search, or a listening room and it will appear here automatically.
          </p>
          <button
            type="button"
            onClick={onExplore}
            className="mt-1 rounded-xl bg-accent px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-accent-hover sm:text-sm"
          >
            Browse Music
          </button>
        </div>
      ) : (
        <div className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-panel">
          {records.map((rec) => {
            const isCurrent = currentTrackId === rec.track.id;
            const isLiked = likedIds.has(rec.track.id);
            return (
              <div
                key={rec.id}
                className={`flex items-center gap-4 px-4 py-3.5 transition-colors sm:px-6 sm:py-4 lg:gap-5 lg:px-7 lg:py-5 ${
                  isCurrent ? 'bg-accent-soft' : 'hover:bg-surface/45'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onPlay(rec.track)}
                  aria-label={`Play ${rec.track.title}`}
                  className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-line sm:h-14 sm:w-14 lg:h-16 lg:w-16"
                >
                  <CoverArt
                    src={rec.track.artworkUrl}
                    alt={rec.track.title}
                    className="h-full w-full"
                    iconSize={20}
                  />
                </button>

                <div className="min-w-0 flex-1 text-left">
                  <button
                    type="button"
                    onClick={() => onPlay(rec.track)}
                    className="w-full min-w-0 text-left focus-visible:outline-2 focus-visible:outline-accent"
                  >
                    <p
                      className={`truncate text-sm font-semibold sm:text-base lg:text-lg ${
                        isCurrent ? 'text-accent' : 'text-ink'
                      }`}
                    >
                      {rec.track.title}
                    </p>
                  </button>
                  <p className="mt-0.5 flex min-w-0 items-center truncate text-xs text-ink-muted sm:text-sm">
                    {onSelectArtist ? (
                      <button
                        type="button"
                        onClick={() => onSelectArtist(rec.track.artist)}
                        className="truncate text-left transition-colors hover:text-accent hover:underline"
                      >
                        {rec.track.artist}
                      </button>
                    ) : (
                      <span className="truncate">{rec.track.artist}</span>
                    )}
                    <span className="shrink-0 whitespace-nowrap">
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono-tabular">{formatDuration(rec.track.duration)}</span>
                      <span aria-hidden="true" className="hidden sm:inline"> · </span>
                      <span className="hidden sm:inline">
                        {formatDownloadDate(rec.playedAt)} at {formatMessageTime(rec.playedAt)}
                      </span>
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onPlay(rec.track)}
                    aria-label={`Replay ${rec.track.title}`}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-surface hover:text-ink sm:h-10 sm:w-10"
                  >
                    <Play size={16} fill="currentColor" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleLike(rec.track)}
                    aria-label={isLiked ? `Unlike ${rec.track.title}` : `Like ${rec.track.title}`}
                    className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors hover:bg-surface sm:h-10 sm:w-10 ${
                      isLiked ? 'text-accent' : 'text-ink-subtle hover:text-ink'
                    }`}
                  >
                    <Heart size={16} fill={isLiked ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddToQueue(rec.track)}
                    aria-label={`Add ${rec.track.title} to queue`}
                    className="hidden h-9 w-9 items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-surface hover:text-ink sm:flex sm:h-10 sm:w-10"
                  >
                    <Plus size={17} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownload(rec.track)}
                    aria-label={`Download ${rec.track.title}`}
                    className="hidden h-9 w-9 items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-surface hover:text-ink sm:flex sm:h-10 sm:w-10"
                  >
                    <Download size={16} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
