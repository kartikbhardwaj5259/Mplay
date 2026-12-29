import { memo, useEffect, useRef, useState } from 'react';
import {
  Download,
  ExternalLink,
  Heart,
  MoreVertical,
  Pause,
  Play,
  Plus,
  Share2,
} from 'lucide-react';
import type { Track } from '../types/music';
import { formatDuration } from '../lib/format';
import { formatTrackQualityLabel } from '../lib/youtube';
import { upgradeArtworkToHd } from '../lib/nativeMediaControls';
import { CoverArt } from './CoverArt';
import { EqualizerBars } from './EqualizerBars';

interface TrackRowProps {
  track: Track;
  isCurrent: boolean;
  isPlaying: boolean;
  isLiked: boolean;
  inRoom?: boolean;
  compactColumn?: boolean;
  menuDirection?: 'down' | 'up';
  isLaunching?: boolean;
  onPlay: (track: Track) => void;
  onToggleLike: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onDownload: (track: Track) => void;
  onShareToChat?: (track: Track) => void;
}

export const TrackRow = memo(function TrackRow({
  track,
  isCurrent,
  isPlaying,
  isLiked,
  inRoom = false,
  compactColumn = false,
  menuDirection = 'down',
  isLaunching = false,
  onPlay,
  onToggleLike,
  onAddToQueue,
  onDownload,
  onShareToChat,
}: TrackRowProps) {
  const activePlaying = isCurrent && isPlaying;
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const hdArtwork = upgradeArtworkToHd(track.artworkUrl);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <div
      className={`track-row-virtual group relative grid items-center transition-[background-color,transform] duration-150 active:scale-[0.985] ${
        compactColumn
          ? 'grid-cols-[50px_minmax(0,1fr)_auto] gap-3 px-3 py-2'
          : 'grid-cols-[56px_minmax(0,1fr)_auto] gap-3.5 px-3 py-2.5 sm:grid-cols-[60px_minmax(0,1.5fr)_minmax(0,0.8fr)_56px_auto]'
      } ${menuOpen ? 'z-30' : 'z-0'} ${isLaunching ? 'animate-song-launch' : ''} ${
        isCurrent ? 'bg-accent-soft' : 'hover:bg-surface/70'
      }`}
    >
      <button
        type="button"
        onClick={() => onPlay(track)}
        aria-label={activePlaying ? `Pause ${track.title}` : `Play ${track.title}`}
        className={`ui-thumb-radius relative shrink-0 overflow-hidden border border-line bg-surface shadow-xs transition-transform duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-accent ${
          compactColumn ? 'h-[50px] w-[50px]' : 'h-14 w-14 sm:h-[60px] sm:w-[60px]'
        }`}
      >
        <CoverArt
          src={hdArtwork}
          alt={track.title}
          className="h-full w-full transition-transform duration-200 group-hover:scale-105"
          iconSize={compactColumn ? 18 : 20}
        />
        {isLaunching && (
          <span
            aria-hidden="true"
            className="animate-song-ring pointer-events-none absolute inset-0 rounded-[inherit] ring-2 ring-accent"
          />
        )}
        <span
          className={`absolute inset-0 flex items-center justify-center bg-black/48 text-white transition-opacity duration-150 ${
            isCurrent ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
          }`}
        >
          {activePlaying ? (
            <span className="flex items-center gap-1">
              <EqualizerBars playing={true} size="sm" />
            </span>
          ) : (
            <Play size={17} fill="currentColor" className="ml-0.5" />
          )}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onPlay(track)}
        className="flex min-w-0 flex-col items-start text-left focus-visible:outline-2 focus-visible:outline-accent"
      >
        <span
          className={`w-full truncate font-bold tracking-tight transition-colors ${
            compactColumn ? 'text-[13.5px] leading-snug' : 'text-[14.5px]'
          } ${isCurrent ? 'text-accent' : 'text-ink'}`}
        >
          {track.title}
        </span>
        <span className="mt-0.5 w-full truncate text-xs font-medium text-ink-muted">
          {track.artist}
          {track.source === 'jiosaavn' || track.source === 'youtube'
            ? ` · ${formatTrackQualityLabel(track)}`
            : ''}
          {compactColumn && track.duration > 0 ? ` · ${formatDuration(track.duration)}` : ''}
          {track.isPreview ? ' · 30s preview' : ''}
        </span>
      </button>

      {!compactColumn && (
        <>
          <span className="hidden truncate text-xs font-medium text-ink-muted sm:block">
            {track.genre}
          </span>

          <span className="font-mono-tabular hidden text-right text-xs font-semibold text-ink-muted sm:block">
            {formatDuration(track.duration)}
          </span>
        </>
      )}

      <div ref={menuRef} className="relative flex items-center justify-end">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setMenuOpen((prev) => !prev);
          }}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label={`More actions for ${track.title}`}
          title="More actions"
          className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
            menuOpen
              ? 'bg-accent-soft text-accent'
              : 'text-ink-muted hover:bg-surface-hover hover:text-ink'
          }`}
        >
          <MoreVertical size={17} />
        </button>

        {menuOpen && (
          <div
            role="menu"
            aria-label={`Actions for ${track.title}`}
            className={`animate-popup-in absolute right-0 z-50 w-48 overflow-hidden rounded-xl border border-line-strong bg-panel p-1.5 shadow-2xl ${
              menuDirection === 'up' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
            }`}
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onToggleLike(track);
                setMenuOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-ink transition-colors hover:bg-surface"
            >
              <Heart
                size={14}
                className={isLiked ? 'text-accent' : 'text-ink-muted'}
                fill={isLiked ? 'currentColor' : 'none'}
              />
              <span>{isLiked ? 'Remove from Liked' : 'Save to Liked'}</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onAddToQueue(track);
                setMenuOpen(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-ink transition-colors hover:bg-surface"
            >
              <Plus size={14} className="text-ink-muted" />
              <span>{inRoom ? 'Add to room queue' : 'Add to queue'}</span>
            </button>

            {inRoom && onShareToChat && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onShareToChat(track);
                  setMenuOpen(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-ink transition-colors hover:bg-surface"
              >
                <Share2 size={14} className="text-ink-muted" />
                <span>Share in room chat</span>
              </button>
            )}

            {track.downloadable ? (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onDownload(track);
                  setMenuOpen(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-ink transition-colors hover:bg-surface"
              >
                <Download size={14} className="text-ink-muted" />
                <span>Download {track.fileExt.toUpperCase()}</span>
              </button>
            ) : track.permalink ? (
              <a
                href={track.permalink}
                target="_blank"
                rel="noopener noreferrer"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-ink transition-colors hover:bg-surface"
              >
                <ExternalLink size={14} className="text-ink-muted" />
                <span>Open on YouTube</span>
              </a>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
});
