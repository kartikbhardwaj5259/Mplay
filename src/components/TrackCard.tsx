import { memo, type CSSProperties } from 'react';
import { Download, ExternalLink, Heart, Pause, Play, Plus } from 'lucide-react';
import type { Track } from '../types/music';
import { formatDuration } from '../lib/format';
import { formatTrackQualityLabel } from '../lib/youtube';
import { upgradeArtworkToHd } from '../lib/nativeMediaControls';
import { CoverArt } from './CoverArt';
import { EqualizerBars } from './EqualizerBars';

interface TrackCardProps {
  track: Track;
  isCurrent: boolean;
  isPlaying: boolean;
  isLiked: boolean;
  compact?: boolean;
  size?: 'md' | 'lg';
  hideMeta?: boolean;
  staggerIndex?: number;
  isLaunching?: boolean;
  onPlay: (track: Track) => void;
  onToggleLike: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onDownload: (track: Track) => void;
  onSelectArtist?: (artistName: string) => void;
}

export const TrackCard = memo(function TrackCard({
  track,
  isCurrent,
  isPlaying,
  isLiked,
  compact = false,
  size = 'lg',
  hideMeta = false,
  staggerIndex,
  isLaunching = false,
  onPlay,
  onToggleLike,
  onAddToQueue,
  onDownload,
  onSelectArtist,
}: TrackCardProps) {
  const activePlaying = isCurrent && isPlaying;
  const isMid = size === 'md';
  const hdArtwork = upgradeArtworkToHd(track.artworkUrl);
  const genreLabel =
    track.genre && track.genre.trim().toLowerCase() !== 'music' ? track.genre.trim() : '';

  if (compact) {
    return (
      <article
        className={`group flex h-[72px] items-center gap-3 rounded-xl border p-2 transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sm active:scale-[0.985] ${
          isLaunching ? 'animate-song-launch' : ''
        } ${
          isCurrent
            ? 'border-accent/50 bg-accent-soft/70'
            : 'border-line bg-panel/75 hover:border-line-strong hover:bg-panel'
        }`}
      >
        <button
          type="button"
          onClick={() => onPlay(track)}
          aria-label={activePlaying ? `Pause ${track.title}` : `Play ${track.title}`}
          className="relative h-13 w-13 shrink-0 overflow-hidden rounded-lg bg-surface focus-visible:outline-2 focus-visible:outline-accent"
        >
          <CoverArt
            src={hdArtwork}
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
              <EqualizerBars playing={true} size="sm" />
            ) : (
              <Play size={16} fill="currentColor" className="ml-0.5" />
            )}
          </span>
        </button>

        <div className="flex min-w-0 flex-1 flex-col items-start text-left">
          <button
            type="button"
            onClick={() => onPlay(track)}
            className="w-full min-w-0 text-left focus-visible:outline-2 focus-visible:outline-accent"
          >
            <h3
              className={`w-full truncate text-[13.5px] font-bold leading-tight tracking-tight transition-colors ${
                isCurrent ? 'text-accent' : 'text-ink group-hover:text-accent'
              }`}
            >
              {track.title}
            </h3>
          </button>
          {onSelectArtist ? (
            <button
              type="button"
              onClick={() => onSelectArtist(track.artist)}
              title={`Open ${track.artist} profile`}
              className="mt-0.5 w-full truncate text-left text-[11.5px] font-medium text-ink-muted transition-colors hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent"
            >
              {track.artist}
            </button>
          ) : (
            <p className="mt-0.5 w-full truncate text-[11.5px] font-medium text-ink-muted">
              {track.artist}
            </p>
          )}
          <p className="mt-0.5 flex items-center gap-1 text-[10px] font-semibold text-ink-subtle">
            <span className="font-mono-tabular">{formatDuration(track.duration)}</span>
            {(track.source === 'jiosaavn' || track.source === 'youtube') && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-bold text-accent">HD</span>
              </>
            )}
          </p>
        </div>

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
            <Heart
              size={13}
              fill={isLiked ? 'currentColor' : 'none'}
              className={isLiked ? 'animate-heart-pop' : ''}
            />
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
      style={
        typeof staggerIndex === 'number'
          ? ({ '--stagger-index': staggerIndex } as CSSProperties)
          : undefined
      }
      className={`group flex flex-col transition-transform duration-200 will-change-transform hover:-translate-y-0.5 active:scale-[0.97] ${
        typeof staggerIndex === 'number' ? 'animate-card-in' : ''
      } ${isLaunching ? 'animate-song-launch' : ''} ${isMid ? 'gap-1.5 sm:gap-2' : 'gap-2 sm:gap-3'}`}
    >
      <div
        onClick={() => onPlay(track)}
        className={`ui-card-radius relative aspect-square w-full cursor-pointer overflow-hidden border bg-surface shadow-[0_14px_32px_-12px_rgba(15,23,42,0.3)] transition-all duration-200 group-hover:shadow-[0_22px_46px_-12px_rgba(15,23,42,0.42)] dark:shadow-[0_16px_36px_-10px_rgba(0,0,0,0.72)] ${
          isCurrent
            ? 'border-accent ring-2 ring-accent/70'
            : 'border-line-strong/75 ring-1 ring-white/45 dark:ring-white/10'
        }`}
      >
        <CoverArt
          src={hdArtwork}
          alt={`${track.title} by ${track.artist}`}
          loading="eager"
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.04]"
          iconSize={isMid ? 26 : 32}
        />

        {isLaunching && (
          <div
            aria-hidden="true"
            className="animate-song-ring pointer-events-none absolute inset-0 z-20 rounded-[inherit] ring-4 ring-accent/85"
          />
        )}

        {activePlaying && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-2 left-2 z-10 flex items-center gap-1 rounded-full bg-black/60 px-2 py-1 text-white backdrop-blur-sm"
          >
            <EqualizerBars playing={true} size="sm" />
          </div>
        )}

        <div
          className={`absolute inset-0 flex items-end justify-between bg-gradient-to-t from-black/78 via-black/15 to-transparent transition-opacity duration-150 ${
            isMid ? 'p-1.5 sm:p-2' : 'p-2 sm:p-3'
          } ${
            activePlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
          }`}
        >
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleLike(track);
              }}
              aria-label={isLiked ? `Unlike ${track.title}` : `Like ${track.title}`}
              className={`flex items-center justify-center rounded-full bg-white/92 transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-accent ${
                isMid ? 'h-6 w-6 sm:h-7 sm:w-7' : 'h-7 w-7 sm:h-8 sm:w-8'
              } ${isLiked ? 'text-accent' : 'text-[#111110]'}`}
            >
              <Heart
                size={isMid ? 11 : 13}
                fill={isLiked ? 'currentColor' : 'none'}
                className={isLiked ? 'animate-heart-pop' : ''}
              />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAddToQueue(track);
              }}
              aria-label={`Add ${track.title} to queue`}
              className={`hidden items-center justify-center rounded-full bg-white/92 text-[#111110] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-accent sm:flex ${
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
                className={`hidden items-center justify-center rounded-full bg-white/92 text-[#111110] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-accent sm:flex ${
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
                className={`hidden items-center justify-center rounded-full bg-white/92 text-[#111110] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-accent sm:flex ${
                  isMid ? 'h-7 w-7' : 'h-8 w-8'
                }`}
              >
                <ExternalLink size={isMid ? 12 : 13} />
              </a>
            ) : null}
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPlay(track);
            }}
            aria-label={activePlaying ? `Pause ${track.title}` : `Play ${track.title}`}
            className={`flex items-center justify-center rounded-full bg-accent text-white shadow-lg transition-transform duration-150 hover:scale-105 hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-white ${
              isMid ? 'h-7 w-7 sm:h-8 sm:w-8' : 'h-8 w-8 sm:h-10 sm:w-10'
            }`}
          >
            {activePlaying ? (
              <Pause size={isMid ? 12 : 15} fill="currentColor" />
            ) : (
              <Play size={isMid ? 12 : 15} fill="currentColor" className="ml-0.5" />
            )}
          </button>
        </div>
      </div>

      <div className="flex flex-col items-start gap-0.5 text-left">
        <button
          type="button"
          onClick={() => onPlay(track)}
          className="w-full min-w-0 text-left focus-visible:outline-2 focus-visible:outline-accent"
        >
          <h3
            className={`w-full truncate font-bold tracking-tight transition-colors ${
              isMid ? 'text-[12.5px] sm:text-[13.5px]' : 'text-[12.5px] leading-snug sm:text-[15px]'
            } ${isCurrent ? 'text-accent' : 'text-ink group-hover:text-accent'}`}
          >
            {track.title}
          </h3>
        </button>
        {onSelectArtist ? (
          <button
            type="button"
            onClick={() => onSelectArtist(track.artist)}
            title={`Open ${track.artist} profile`}
            className="w-full truncate text-left text-[11px] font-medium text-ink-muted transition-colors hover:text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent sm:text-xs"
          >
            {track.artist}
          </button>
        ) : (
          <p className="w-full truncate text-[11px] font-medium text-ink-muted sm:text-xs">
            {track.artist}
          </p>
        )}
        {!hideMeta && (
          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-ink-subtle">
            {genreLabel && (
              <>
                <span className="truncate">{genreLabel}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span className="font-mono-tabular shrink-0">{formatDuration(track.duration)}</span>
            {(track.source === 'jiosaavn' || track.source === 'youtube') && (
              <>
                <span aria-hidden="true">·</span>
                <span className="shrink-0 font-bold text-accent">HD</span>
              </>
            )}
            {track.isPreview && (
              <>
                <span aria-hidden="true">·</span>
                <span className="shrink-0">{formatTrackQualityLabel(track)}</span>
              </>
            )}
          </p>
        )}
      </div>
    </article>
  );
});
