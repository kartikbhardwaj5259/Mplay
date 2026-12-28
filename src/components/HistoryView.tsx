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
}: HistoryViewProps) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Listening History
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            <span className="font-mono-tabular">{records.length}</span>{' '}
            {records.length === 1 ? 'track' : 'tracks'} played recently on this device.
          </p>
        </div>

        {records.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-panel px-3.5 text-xs font-medium text-ink-muted transition-colors hover:bg-surface hover:text-ink whitespace-nowrap shrink-0"
          >
            <Trash2 size={13} />
            <span>Clear History</span>
          </button>
        )}
      </div>

      {records.length === 0 ? (
        <div className="glass-dock flex flex-col items-center justify-center gap-3 rounded-2xl py-16 text-center">
          <Clock size={26} strokeWidth={1.5} className="text-ink-subtle" />
          <p className="text-sm font-medium text-ink">No listening history yet</p>
          <p className="max-w-xs text-xs text-ink-muted">
            Play any track from Home, Search, or a listening room and it will appear here automatically.
          </p>
          <button
            type="button"
            onClick={onExplore}
            className="mt-1 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            Browse Music
          </button>
        </div>
      ) : (
        <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
          {records.map((rec) => {
            const isCurrent = currentTrackId === rec.track.id;
            const isLiked = likedIds.has(rec.track.id);
            return (
              <div
                key={rec.id}
                className={`flex items-center gap-3 px-4 py-3 transition-colors ${
                  isCurrent ? 'bg-accent-soft' : 'hover:bg-surface/45'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onPlay(rec.track)}
                  aria-label={`Play ${rec.track.title}`}
                  className="h-11 w-11 shrink-0 overflow-hidden rounded-md border border-line"
                >
                  <CoverArt
                    src={rec.track.artworkUrl}
                    alt={rec.track.title}
                    className="h-11 w-11"
                    iconSize={16}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => onPlay(rec.track)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className={`truncate text-sm font-medium ${isCurrent ? 'text-accent' : 'text-ink'}`}>
                    {rec.track.title}
                  </p>
                  <p className="truncate text-xs text-ink-muted">
                    {rec.track.artist}
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono-tabular">{formatDuration(rec.track.duration)}</span>
                    <span aria-hidden="true" className="hidden sm:inline"> · </span>
                    <span className="hidden sm:inline">
                      {formatDownloadDate(rec.playedAt)} at {formatMessageTime(rec.playedAt)}
                    </span>
                  </p>
                </button>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onPlay(rec.track)}
                    aria-label={`Replay ${rec.track.title}`}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-ink-subtle transition-colors hover:bg-surface hover:text-ink"
                  >
                    <Play size={14} fill="currentColor" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleLike(rec.track)}
                    aria-label={isLiked ? `Unlike ${rec.track.title}` : `Like ${rec.track.title}`}
                    className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors hover:bg-surface ${
                      isLiked ? 'text-accent' : 'text-ink-subtle hover:text-ink'
                    }`}
                  >
                    <Heart size={14} fill={isLiked ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddToQueue(rec.track)}
                    aria-label={`Add ${rec.track.title} to queue`}
                    className="hidden h-8 w-8 items-center justify-center rounded-md text-ink-subtle transition-colors hover:bg-surface hover:text-ink sm:flex"
                  >
                    <Plus size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDownload(rec.track)}
                    aria-label={`Download ${rec.track.title}`}
                    className="hidden h-8 w-8 items-center justify-center rounded-md text-ink-subtle transition-colors hover:bg-surface hover:text-ink sm:flex"
                  >
                    <Download size={14} />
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
