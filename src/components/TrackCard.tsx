import { memo } from 'react';
import { Download, ExternalLink, Heart, Pause, Play, Plus } from 'lucide-react';
import type { Track } from '../types/music';
import { formatDuration } from '../lib/format';
import { formatTrackQualityLabel } from '../lib/youtube';
import { CoverArt } from './CoverArt';

interface TrackCardProps {
  track: Track;
  isCurrent: boolean;
  isPlaying: boolean;
  isLiked: boolean;
  compact?: boolean;
  size?: 'md' | 'lg';
  onPlay: (track: Track) => void;
  onToggleLike: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onDownload: (track: Track) => void;
}

export const TrackCard = memo(function TrackCard({
  track,
  isCurrent,
  isPlaying,
  isLiked,
  compact = false,
  size = 'lg',
  onPlay,
  onToggleLike,
  onAddToQueue,
  onDownload,
}: TrackCardProps) {
  const activePlaying = isCurrent && isPlaying;
  const isMid = size === 'md';

  if (compact) {
    return (
      <article
        className={`group flex h-[68px] items-center gap-2.5 rounded-xl border p-2 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sm ${
          isCurrent
            ? 'border-accent/50 bg-accent-soft/70'
            : 'border-line bg-panel/75 hover:border-line-strong hover:bg-panel'
        }`}
      >
        <button
          type="button"
          onClick={() => onPlay(track)}
          aria-label={activePlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-surface focus-visible:outline-2 focus-visible:outline-accent"
        >
          <CoverArt
            src={track.artworkUrl}
            alt={`${track.title} by ${track.artist}`}
            className="h-full w-full transition-transform duration-200 group-hover:scale-105"
            iconSize={18}
          />
          <span
            className={`absolute inset-0 flex items-center justify-center bg-black/45 text-white transition-opacity duration-150 ${
              activePlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
            }`}
          >
            {activePlaying ? (
              <Pause size={16} fill="currentColor" />
            ) : (
              <Play size={16} fill="currentColor" className="ml-0.5" />
            )}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onPlay(track)}
          className="flex min-w-0 flex-1 flex-col items-start text-left focus-visible:outline-2 focus-visible:outline-accent"
        >
          <h3
            className={`w-full truncate text-[13px] font-semibold leading-tight tracking-tight transition-colors ${
              isCurrent ? 'text-accent' : 'text-ink group-hover:text-accent'
            }`}
          >
            {track.title}
          </h3>
          <p className="mt-0.5 w-full truncate text-[11px] text-ink-muted">{track.artist}</p>
          <p className="mt-0.5 flex items-center gap-1 text-[10px] text-ink-subtle">
            <span className="font-mono-tabular">{formatDuration(track.duration)}</span>
            {(track.source === 'jiosaavn' || track.source === 'youtube') && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-accent">HD</span>
              </>
            )}
          </p>
        </button>

        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleLike(track);
            }}
            aria-label={isLiked ? `Unlike ${track.title}` : `Like ${track.title}`}
            className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
              isLiked
                ? 'text-accent'
                : 'text-ink-subtle opacity-0 hover:bg-surface hover:text-ink group-hover:opacity-100 focus-visible:opacity-100'
            }`}
          >
            <Heart size={13} fill={isLiked ? 'currentColor' : 'none'} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onAddToQueue(track);
            }}
            aria-label={`Add ${track.title} to queue`}
            className="flex h-7 w-7 items-center justify-center rounded-full text-ink-subtle opacity-0 transition-colors hover:bg-surface hover:text-ink group-hover:opacity-100 focus-visible:opacity-100"
          >
            <Plus size={14} />
          </button>
        </div>
      </article>
    );
  }

  return (
    <article
      className={`group flex flex-col transition-transform duration-200 will-change-transform hover:-translate-y-0.5 active:scale-[0.985] ${
        isMid ? 'gap-2' : 'gap-3'
      }`}
    >
      <div
        className={`relative aspect-square w-full overflow-hidden border border-line-strong/70 bg-surface shadow-[0_14px_32px_-12px_rgba(15,23,42,0.28)] ring-1 ring-white/40 transition-all duration-200 group-hover:shadow-[0_20px_42px_-12px_rgba(15,23,42,0.38)] dark:ring-white/10 dark:shadow-[0_16px_36px_-10px_rgba(0,0,0,0.65)] ${
          isMid ? 'rounded-2xl' : 'rounded-xl'
        }`}
      >
        <CoverArt
          src={track.artworkUrl}
          alt={`${track.title} by ${track.artist}`}
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
          iconSize={isMid ? 26 : 34}
        />
        <div
          className={`absolute inset-0 flex items-end justify-between bg-gradient-to-t from-black/75 via-black/15 to-transparent transition-opacity duration-150 ${
            isMid ? 'p-2' : 'p-3'
          } ${
            activePlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
          }`}
        >
          <div className={`flex items-center ${isMid ? 'gap-1' : 'gap-1'}`}>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleLike(track);
              }}
              aria-label={isLiked ? `Unlike ${track.title}` : `Like ${track.title}`}
              className={`flex items-center justify-center rounded-full bg-white/90 transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-accent ${
                isMid ? 'h-7 w-7' : 'h-8 w-8'
              } ${isLiked ? 'text-accent' : 'text-[#111110]'}`}
            >
              <Heart size={isMid ? 12 : 14} fill={isLiked ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAddToQueue(track);
              }}
              aria-label={`Add ${track.title} to queue`}
              className={`flex items-center justify-center rounded-full bg-white/90 text-[#111110] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-accent ${
                isMid ? 'h-7 w-7' : 'h-8 w-8'
              }`}
            >
              <Plus size={isMid ? 13 : 15} />
            </button>
            {track.downloadable ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDownload(track);
                }}
                aria-label={`Download ${track.title}`}
                className={`flex items-center justify-center rounded-full bg-white/90 text-[#111110] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-accent ${
                  isMid ? 'h-7 w-7' : 'h-8 w-8'
                }`}
              >
                <Download size={isMid ? 12 : 14} />
              </button>
            ) : track.permalink ? (
              <a
                href={track.permalink}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                aria-label={`Open ${track.title} on YouTube`}
                title="Open on YouTube"
                className={`flex items-center justify-center rounded-full bg-white/90 text-[#111110] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-accent ${
                  isMid ? 'h-7 w-7' : 'h-8 w-8'
                }`}
              >
                <ExternalLink size={isMid ? 12 : 13} />
              </a>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => onPlay(track)}
            aria-label={activePlaying ? `Pause ${track.title}` : `Play ${track.title}`}
            className={`flex items-center justify-center rounded-full bg-accent text-white shadow-lg transition-transform duration-150 hover:scale-105 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-white ${
              isMid ? 'h-8 w-8' : 'h-10 w-10'
            }`}
          >
            {activePlaying ? (
              <Pause size={isMid ? 13 : 16} fill="currentColor" />
            ) : (
              <Play size={isMid ? 13 : 16} fill="currentColor" className="ml-0.5" />
            )}
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onPlay(track)}
        className="flex flex-col items-start gap-0.5 text-left focus-visible:outline-2 focus-visible:outline-accent"
      >
        <h3
          className={`w-full truncate font-semibold tracking-tight transition-colors ${
            isMid ? 'text-[13px]' : 'text-sm'
          } ${isCurrent ? 'text-accent' : 'text-ink group-hover:text-accent'}`}
        >
          {track.title}
        </h3>
        <p className="w-full truncate text-xs text-ink-muted">{track.artist}</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-ink-subtle">
          <span className="truncate">{track.genre}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular shrink-0">{formatDuration(track.duration)}</span>
          {(track.source === 'jiosaavn' || track.source === 'youtube') && (
            <>
              <span aria-hidden="true">·</span>
              <span className="shrink-0 font-medium text-accent">HD</span>
            </>
          )}
          {track.isPreview && (
            <>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">{formatTrackQualityLabel(track)}</span>
            </>
          )}
        </p>
      </button>
    </article>
  );
});
