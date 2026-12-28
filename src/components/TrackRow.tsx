import { memo } from 'react';
import { Download, ExternalLink, Heart, Pause, Play, Plus, Share2 } from 'lucide-react';
import type { Track } from '../types/music';
import { formatDuration } from '../lib/format';
import { formatTrackQualityLabel } from '../lib/youtube';
import { CoverArt } from './CoverArt';

interface TrackRowProps {
  index: number;
  track: Track;
  isCurrent: boolean;
  isPlaying: boolean;
  isLiked: boolean;
  inRoom?: boolean;
  onPlay: (track: Track) => void;
  onToggleLike: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onDownload: (track: Track) => void;
  onShareToChat?: (track: Track) => void;
}

export const TrackRow = memo(function TrackRow({
  index,
  track,
  isCurrent,
  isPlaying,
  isLiked,
  inRoom = false,
  onPlay,
  onToggleLike,
  onAddToQueue,
  onDownload,
  onShareToChat,
}: TrackRowProps) {
  const activePlaying = isCurrent && isPlaying;

  return (
    <div
      className={`track-row-virtual group grid grid-cols-[28px_40px_minmax(0,1fr)_auto] items-center gap-3 px-2.5 py-2.5 transition-colors duration-150 sm:grid-cols-[32px_42px_minmax(0,1.5fr)_minmax(0,0.8fr)_56px_auto] ${
        isCurrent ? 'bg-accent-soft' : 'hover:bg-surface/70'
      }`}
    >
      <button
        type="button"
        onClick={() => onPlay(track)}
        aria-label={activePlaying ? `Pause ${track.title}` : `Play ${track.title}`}
        className="flex h-7 w-7 items-center justify-center text-ink-subtle transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
      >
        <span className={`font-mono-tabular text-xs ${isCurrent ? 'hidden' : 'group-hover:hidden'}`}>
          {String(index + 1).padStart(2, '0')}
        </span>
        <span className={isCurrent ? 'flex text-accent' : 'hidden group-hover:flex'}>
          {activePlaying ? (
            <Pause size={14} fill="currentColor" />
          ) : (
            <Play size={14} fill="currentColor" className="ml-0.5" />
          )}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onPlay(track)}
        aria-label={`Play ${track.title}`}
        className="h-10 w-10 shrink-0 overflow-hidden rounded border border-line"
      >
        <CoverArt src={track.artworkUrl} alt={track.title} className="h-10 w-10" iconSize={16} />
      </button>

      <button
        type="button"
        onClick={() => onPlay(track)}
        className="flex min-w-0 flex-col items-start text-left focus-visible:outline-2 focus-visible:outline-accent"
      >
        <span
          className={`w-full truncate text-sm font-medium ${
            isCurrent ? 'text-accent' : 'text-ink'
          }`}
        >
          {track.title}
        </span>
        <span className="w-full truncate text-xs text-ink-muted">
          {track.artist}
          {track.source === 'jiosaavn' || track.source === 'youtube'
            ? ` · ${formatTrackQualityLabel(track)}`
            : ''}
          {track.isPreview ? ' · 30s preview' : ''}
        </span>
      </button>

      <span className="hidden truncate text-xs text-ink-muted sm:block">{track.genre}</span>

      <span className="font-mono-tabular hidden text-right text-xs text-ink-muted sm:block">
        {formatDuration(track.duration)}
      </span>

      <div className="flex items-center justify-end gap-0.5">
        <button
          type="button"
          onClick={() => onToggleLike(track)}
          aria-label={isLiked ? `Unlike ${track.title}` : `Like ${track.title}`}
          title={isLiked ? 'Remove from Liked Songs' : 'Save to Liked Songs'}
          className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-accent ${
            isLiked ? 'text-accent' : 'text-ink-subtle hover:text-ink'
          }`}
        >
          <Heart size={15} fill={isLiked ? 'currentColor' : 'none'} />
        </button>

        <button
          type="button"
          onClick={() => onAddToQueue(track)}
          aria-label={`Add ${track.title} to queue`}
          title={inRoom ? 'Add to room queue' : 'Add to queue'}
          className="flex h-8 w-8 items-center justify-center rounded-md text-ink-subtle transition-colors hover:bg-surface-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
        >
          <Plus size={16} />
        </button>

        {inRoom && onShareToChat && (
          <button
            type="button"
            onClick={() => onShareToChat(track)}
            aria-label={`Share ${track.title} in chat`}
            title="Share in room chat"
            className="hidden h-8 w-8 items-center justify-center rounded-md text-ink-subtle transition-colors hover:bg-surface-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-accent md:flex"
          >
            <Share2 size={14} />
          </button>
        )}

        {track.downloadable ? (
          <button
            type="button"
            onClick={() => onDownload(track)}
            aria-label={`Download ${track.title}`}
            title={`Download ${track.fileExt.toUpperCase()}`}
            className="flex h-8 w-8 items-center justify-center rounded-md text-ink-subtle transition-colors hover:bg-surface-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
          >
            <Download size={15} />
          </button>
        ) : track.permalink ? (
          <a
            href={track.permalink}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${track.title} on YouTube`}
            title="Open on YouTube"
            className="flex h-8 w-8 items-center justify-center rounded-md text-ink-subtle transition-colors hover:bg-surface-hover hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
          >
            <ExternalLink size={14} />
          </a>
        ) : null}
      </div>
    </div>
  );
});
