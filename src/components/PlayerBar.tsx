import { memo, useEffect, useRef, useState } from 'react';
import {
  Download,
  ExternalLink,
  Heart,
  Maximize2,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Track } from '../types/music';
import { formatDuration } from '../lib/format';
import type { RepeatMode } from '../lib/playback';
import { usePlaybackClock } from '../lib/playbackClock';
import { formatTrackQualityLabel } from '../lib/youtube';
import type { MiniPlayerBg, MiniPlayerShape } from '../lib/appearance';
import { upgradeArtworkToHd } from '../lib/nativeMediaControls';
import {
  getResolvedArtworkUrl,
  isArtworkWarm,
  warmSingleArtwork,
} from '../lib/artworkPreload';
import {
  getStrokeDashOffset,
  pointerToProgress,
  progressToCoords,
  progressToTime,
} from '../lib/seekRing';
import { CoverArt } from './CoverArt';
import { EqualizerBars } from './EqualizerBars';

interface PlayerBarProps {
  track: Track | null;
  isPlaying: boolean;
  currentTime?: number;
  duration?: number;
  volume: number;
  isMuted: boolean;
  isLiked: boolean;
  inRoom: boolean;
  roomName?: string;
  canControl: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  miniPlayerBg?: MiniPlayerBg;
  miniPlayerShape?: MiniPlayerShape;
  miniPlayerSeekRing?: boolean;
  miniPlayerCompact?: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (seconds: number) => void;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleLike: (track: Track) => void;
  onDownload: (track: Track) => void;
  onResync?: () => void;
  onOpenNowPlaying: () => void;
}

const RING_VIEW = 64;
const RING_CENTER = RING_VIEW / 2;
const RING_RADIUS = 29;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export const PlayerBar = memo(function PlayerBar({
  track,
  isPlaying,
  currentTime: propCurrentTime,
  duration: propDuration,
  volume,
  isMuted,
  isLiked,
  inRoom,
  roomName,
  canControl,
  shuffle,
  repeatMode,
  miniPlayerBg = 'hd-art',
  miniPlayerShape = 'pill',
  miniPlayerSeekRing = true,
  miniPlayerCompact = false,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
  onDownload,
  onResync,
  onOpenNowPlaying,
}: PlayerBarProps) {
  const clock = usePlaybackClock();
  const currentTime = propCurrentTime ?? clock.currentTime;
  const duration = propDuration ?? clock.duration;
  const ringRef = useRef<HTMLDivElement | null>(null);
  const [draggingProgress, setDraggingProgress] = useState<number | null>(null);
  const [hoveringRing, setHoveringRing] = useState(false);

  const effectiveDuration = duration > 0 ? duration : track?.duration || 0;
  const clampedTime = Math.min(Math.max(0, currentTime), effectiveDuration || 0);
  const liveProgress =
    effectiveDuration > 0 ? Math.min(1, clampedTime / effectiveDuration) : 0;
  const displayProgress = draggingProgress ?? liveProgress;
  const displayTime =
    draggingProgress !== null
      ? progressToTime(draggingProgress, effectiveDuration)
      : clampedTime;
  const dashOffset = getStrokeDashOffset(displayProgress, RING_CIRCUMFERENCE);
  const knob = progressToCoords(displayProgress, RING_CENTER, RING_CENTER, RING_RADIUS);

  const effectiveVolume = isMuted ? 0 : volume;
  const volumePct = Math.min(100, Math.max(0, effectiveVolume * 100));
  const canSeek = Boolean(track && canControl && effectiveDuration > 0);
  const isScrubbing = draggingProgress !== null;
  const hdArtwork = track?.artworkUrl ? upgradeArtworkToHd(track.artworkUrl) : '';
  const resolvedHdArtwork = hdArtwork ? getResolvedArtworkUrl(hdArtwork) : '';
  const [warmBackdropUrl, setWarmBackdropUrl] = useState(() =>
    resolvedHdArtwork && isArtworkWarm(resolvedHdArtwork) ? resolvedHdArtwork : '',
  );
  useEffect(() => {
    if (!resolvedHdArtwork) {
      setWarmBackdropUrl('');
      return;
    }
    if (isArtworkWarm(resolvedHdArtwork)) {
      setWarmBackdropUrl(resolvedHdArtwork);
      return;
    }
    let cancelled = false;
    void warmSingleArtwork(resolvedHdArtwork).then((working) => {
      if (!cancelled) setWarmBackdropUrl(working || '');
    });
    return () => {
      cancelled = true;
    };
  }, [resolvedHdArtwork]);
  const hasFullBgArt = Boolean(warmBackdropUrl && miniPlayerBg !== 'glass');
  const radiusClass = miniPlayerShape === 'docked' ? 'rounded-2xl' : 'rounded-full';
  const heightClass = miniPlayerCompact ? 'h-[60px] sm:h-[66px]' : 'h-[68px] sm:h-[76px]';

  const getProgressFromPointer = (clientX: number, clientY: number): number => {
    const el = ringRef.current;
    if (!el) return liveProgress;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return pointerToProgress(cx, cy, clientX, clientY);
  };

  const handleRingPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canSeek || !miniPlayerSeekRing) return;
    if ((e.target as HTMLElement).closest('button[data-artwork-expand]')) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const nextProgress = getProgressFromPointer(e.clientX, e.clientY);
    setDraggingProgress(nextProgress);
  };

  const handleRingPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbing || !canSeek) return;
    const nextProgress = getProgressFromPointer(e.clientX, e.clientY);
    setDraggingProgress(nextProgress);
  };

  const handleRingPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrubbing) return;
    const nextProgress = getProgressFromPointer(e.clientX, e.clientY);
    setDraggingProgress(null);
    if (canSeek) {
      onSeek(progressToTime(nextProgress, effectiveDuration));
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 px-2.5 pb-2.5 sm:px-5 sm:pb-3">
      <footer
        className={`liquid-glass-player pointer-events-auto relative mx-auto flex w-full max-w-[1180px] items-center justify-between gap-2 pl-1.5 pr-2.5 transition-all duration-200 sm:gap-4 sm:pl-2 sm:pr-4 ${heightClass} ${radiusClass}`}
      >
        {/* Clipped HD artwork backdrop & liquid glass refraction */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 overflow-hidden ${radiusClass}`}
        >
          {warmBackdropUrl && miniPlayerBg === 'hd-art' && (
            <>
              <img
                src={warmBackdropUrl}
                alt=""
                referrerPolicy="no-referrer"
                decoding="sync"
                className={`absolute inset-0 h-full w-full scale-105 object-cover object-center blur-[9px] saturate-150 transition-opacity duration-500 ${
                  isPlaying ? 'opacity-60' : 'opacity-42'
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-r from-white/75 via-white/62 to-white/70 dark:from-black/72 dark:via-black/58 dark:to-black/68" />
            </>
          )}
          {warmBackdropUrl && miniPlayerBg === 'vivid-art' && (
            <>
              <img
                src={warmBackdropUrl}
                alt=""
                referrerPolicy="no-referrer"
                decoding="sync"
                className={`absolute inset-0 h-full w-full scale-105 object-cover object-center blur-[3px] saturate-[1.85] transition-opacity duration-500 ${
                  isPlaying ? 'opacity-85' : 'opacity-65'
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-r from-black/58 via-black/42 to-black/58" />
            </>
          )}
          {warmBackdropUrl && miniPlayerBg === 'glass' && (
            <img
              src={warmBackdropUrl}
              alt=""
              referrerPolicy="no-referrer"
              decoding="sync"
              className={`absolute -left-4 top-1/2 h-36 w-36 -translate-y-1/2 rounded-full object-cover blur-3xl transition-opacity duration-500 ${
                isPlaying ? 'opacity-32' : 'opacity-18'
              }`}
            />
          )}
          <div className="liquid-glass-sheen absolute inset-0" />
          {/* Subtle bottom progress bar when circular seek ring is turned off */}
          {!miniPlayerSeekRing && track && effectiveDuration > 0 && (
            <div className="absolute inset-x-4 bottom-0 h-[2.5px] overflow-hidden rounded-full bg-ink/15 dark:bg-white/20">
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-150"
                style={{ width: `${Math.min(100, displayProgress * 100)}%` }}
              />
            </div>
          )}
        </div>

        {/* Left: Circular Artwork with Interactive Seek Ring + Metadata + Quick Actions */}
        <div
          className={`relative z-10 flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3 md:max-w-[360px] ${
            hasFullBgArt && miniPlayerBg === 'vivid-art' ? 'text-white' : ''
          }`}
        >
          {track ? (
            <>
              <div
                ref={ringRef}
                onPointerDown={handleRingPointerDown}
                onPointerMove={handleRingPointerMove}
                onPointerUp={handleRingPointerUp}
                onPointerCancel={() => setDraggingProgress(null)}
                onPointerEnter={() => setHoveringRing(true)}
                onPointerLeave={() => setHoveringRing(false)}
                title={canSeek && miniPlayerSeekRing ? 'Drag around artwork to seek' : undefined}
                className={`relative flex shrink-0 touch-none items-center justify-center rounded-full ${
                  miniPlayerCompact
                    ? 'h-[48px] w-[48px] sm:h-[54px] sm:w-[54px]'
                    : 'h-[56px] w-[56px] sm:h-[62px] sm:w-[62px]'
                } ${canSeek && miniPlayerSeekRing ? 'cursor-pointer' : ''}`}
              >
                {isScrubbing && (
                  <div className="font-mono-tabular pointer-events-none absolute -top-9 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full border border-line-strong bg-panel px-2.5 py-0.5 text-[11px] font-semibold text-accent shadow-lg">
                    {formatDuration(displayTime)} / {formatDuration(effectiveDuration)}
                  </div>
                )}

                <input
                  type="range"
                  min={0}
                  max={effectiveDuration || 100}
                  step={0.5}
                  value={clampedTime}
                  disabled={!canSeek}
                  onChange={(e) => onSeek(Number(e.target.value))}
                  aria-label="Seek track position"
                  className="sr-only"
                />

                {miniPlayerSeekRing && (
                  <svg
                    viewBox={`0 0 ${RING_VIEW} ${RING_VIEW}`}
                    className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="playerSeekRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="var(--color-accent-hex)" />
                        <stop offset="100%" stopColor="var(--color-accent-hover-hex)" />
                      </linearGradient>
                    </defs>
                    <circle
                      cx={RING_CENTER}
                      cy={RING_CENTER}
                      r={RING_RADIUS}
                      fill="none"
                      stroke="currentColor"
                      className={miniPlayerBg === 'vivid-art' ? 'text-white/25' : 'text-ink/16 dark:text-white/18'}
                      strokeWidth={hoveringRing || isScrubbing ? 3.8 : 3}
                    />
                    {displayProgress > 0 && (
                      <circle
                        cx={RING_CENTER}
                        cy={RING_CENTER}
                        r={RING_RADIUS}
                        fill="none"
                        stroke="var(--color-accent-hex)"
                        strokeOpacity={isScrubbing ? 0.5 : 0.28}
                        strokeWidth={isScrubbing ? 7 : 5.5}
                        strokeLinecap="round"
                        strokeDasharray={RING_CIRCUMFERENCE}
                        strokeDashoffset={dashOffset}
                        transform={`rotate(-90 ${RING_CENTER} ${RING_CENTER})`}
                        className="transition-[stroke-dashoffset] duration-100"
                      />
                    )}
                    <circle
                      cx={RING_CENTER}
                      cy={RING_CENTER}
                      r={RING_RADIUS}
                      fill="none"
                      stroke="url(#playerSeekRingGrad)"
                      strokeWidth={hoveringRing || isScrubbing ? 3.8 : 3}
                      strokeLinecap="round"
                      strokeDasharray={RING_CIRCUMFERENCE}
                      strokeDashoffset={dashOffset}
                      transform={`rotate(-90 ${RING_CENTER} ${RING_CENTER})`}
                      className="transition-[stroke-dashoffset] duration-100"
                    />
                    {canSeek && (
                      <circle
                        cx={knob.x}
                        cy={knob.y}
                        r={isScrubbing ? 4.6 : hoveringRing ? 4.1 : 3.1}
                        fill="var(--color-accent-hex)"
                        stroke="#ffffff"
                        strokeWidth={1.6}
                        className="transition-[r] duration-150"
                        style={{
                          filter: 'drop-shadow(0 1px 3px rgba(0, 0, 0, 0.35))',
                        }}
                      />
                    )}
                  </svg>
                )}

                <button
                  key={`art-${track.id}`}
                  type="button"
                  data-artwork-expand="true"
                  onClick={onOpenNowPlaying}
                  aria-label="Expand Now Playing view"
                  className={`animate-song-enter group relative z-10 overflow-hidden rounded-full border border-white/50 bg-surface shadow-md transition-transform duration-200 hover:scale-[1.03] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-accent ${
                    miniPlayerCompact
                      ? 'h-[38px] w-[38px] sm:h-[42px] sm:w-[42px]'
                      : 'h-[44px] w-[44px] sm:h-[49px] sm:w-[49px]'
                  }`}
                >
                  <CoverArt
                    src={hdArtwork}
                    alt={track.title}
                    className="h-full w-full object-cover"
                    iconSize={16}
                  />
                  {isPlaying && (
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/32 text-white transition-opacity duration-150 group-hover:opacity-0">
                      <EqualizerBars playing={true} size="sm" />
                    </span>
                  )}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                  >
                    <Maximize2 size={13} />
                  </span>
                </button>
              </div>

              <button
                key={`meta-${track.id}`}
                type="button"
                onClick={onOpenNowPlaying}
                aria-label="Expand Now Playing view"
                className="animate-song-enter group min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-accent"
              >
                <p
                  className={`truncate text-[13px] font-bold leading-tight tracking-tight transition-colors sm:text-sm ${
                    miniPlayerBg === 'vivid-art' && hdArtwork
                      ? 'text-white drop-shadow-xs group-hover:text-accent'
                      : 'text-ink group-hover:text-accent'
                  }`}
                >
                  {track.title}
                </p>
                <div
                  className={`mt-0.5 flex min-w-0 items-center text-[11px] font-medium sm:text-xs ${
                    miniPlayerBg === 'vivid-art' && hdArtwork ? 'text-white/80' : 'text-ink-muted'
                  }`}
                >
                  <span className="min-w-0 truncate">{track.artist}</span>
                  {(track.source === 'jiosaavn' || track.source === 'youtube' || track.isPreview) && (
                    <span className="shrink-0 whitespace-nowrap">
                      {track.source === 'jiosaavn' || track.source === 'youtube'
                        ? ` · ${formatTrackQualityLabel(track)}`
                        : ''}
                      {track.isPreview ? ' · 30s preview' : ''}
                    </span>
                  )}
                </div>
                {!miniPlayerCompact && (
                  <p
                    className={`font-mono-tabular mt-0.5 hidden text-[10px] font-medium sm:block ${
                      miniPlayerBg === 'vivid-art' && hdArtwork ? 'text-white/70' : 'text-ink-subtle'
                    }`}
                  >
                    {formatDuration(displayTime)} / {formatDuration(effectiveDuration)}
                  </p>
                )}
              </button>

              <div className="hidden items-center gap-0.5 sm:flex">
                <button
                  type="button"
                  onClick={() => onToggleLike(track)}
                  aria-label={isLiked ? 'Unlike current track' : 'Like current track'}
                  className={`flex h-8 w-8 items-center justify-center rounded-full transition-all duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-accent ${
                    isLiked
                      ? 'bg-accent-soft text-accent'
                      : miniPlayerBg === 'vivid-art' && hdArtwork
                      ? 'text-white/80 hover:bg-white/20 hover:text-white'
                      : 'text-ink-subtle hover:bg-white/30 hover:text-ink dark:hover:bg-white/10'
                  }`}
                >
                  <Heart
                    size={15}
                    fill={isLiked ? 'currentColor' : 'none'}
                    className={isLiked ? 'animate-heart-pop' : ''}
                  />
                </button>
                {track.downloadable ? (
                  <button
                    type="button"
                    onClick={() => onDownload(track)}
                    aria-label="Download current track"
                    title={`Download ${track.fileExt.toUpperCase()}`}
                    className={`flex h-8 w-8 items-center justify-center rounded-full transition-all duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-accent ${
                      miniPlayerBg === 'vivid-art' && hdArtwork
                        ? 'text-white/80 hover:bg-white/20 hover:text-white'
                        : 'text-ink-subtle hover:bg-white/30 hover:text-ink dark:hover:bg-white/10'
                    }`}
                  >
                    <Download size={14} />
                  </button>
                ) : track.permalink ? (
                  <a
                    href={track.permalink}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Open current track on YouTube"
                    title="Open on YouTube"
                    className={`flex h-8 w-8 items-center justify-center rounded-full transition-all duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-accent ${
                      miniPlayerBg === 'vivid-art' && hdArtwork
                        ? 'text-white/80 hover:bg-white/20 hover:text-white'
                        : 'text-ink-subtle hover:bg-white/30 hover:text-ink dark:hover:bg-white/10'
                    }`}
                  >
                    <ExternalLink size={14} />
                  </a>
                ) : null}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-3 pl-0.5">
              <div className="liquid-glass-pill flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-full text-ink-subtle sm:h-[60px] sm:w-[60px]">
                <Play size={17} className="ml-0.5 opacity-70" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-bold text-ink-muted sm:text-sm">
                  Nothing playing
                </p>
                <p className="truncate text-[11px] text-ink-subtle sm:text-xs">
                  Pick any song to start listening
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Center: Transport Controls */}
        <div className="relative z-10 flex shrink-0 items-center justify-center gap-1.5 sm:gap-2.5">
          {!inRoom && (
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label={shuffle ? 'Disable shuffle' : 'Enable shuffle'}
              aria-pressed={shuffle}
              className={`hidden h-8 w-8 items-center justify-center rounded-full transition-all duration-150 active:scale-95 lg:flex ${
                shuffle
                  ? 'bg-accent-soft text-accent'
                  : miniPlayerBg === 'vivid-art' && hdArtwork
                  ? 'text-white/80 hover:bg-white/20 hover:text-white'
                  : 'text-ink-subtle hover:bg-white/30 hover:text-ink dark:hover:bg-white/10'
              }`}
            >
              <Shuffle size={14} />
            </button>
          )}

          <button
            type="button"
            onClick={onPrev}
            disabled={!track || !canControl}
            aria-label="Previous track"
            className={`hidden h-9 w-9 items-center justify-center rounded-full transition-all duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 sm:flex ${
              miniPlayerBg === 'vivid-art' && hdArtwork
                ? 'text-white/90 hover:bg-white/20 hover:text-white'
                : 'text-ink-muted hover:bg-white/30 hover:text-ink dark:hover:bg-white/10'
            }`}
          >
            <SkipBack size={16} fill="currentColor" />
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            disabled={!track || !canControl}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className={`flex h-11 w-11 items-center justify-center rounded-full transition-all duration-150 focus-visible:outline-2 focus-visible:outline-accent sm:h-12 sm:w-12 ${
              !track || !canControl
                ? 'liquid-glass-pill cursor-not-allowed text-ink-subtle opacity-65'
                : 'bg-accent text-white shadow-[0_8px_22px_-4px_rgba(0,0,0,0.34),0_1px_0_rgba(255,255,255,0.4)_inset] hover:scale-105 hover:bg-accent-hover active:scale-90'
            }`}
          >
            {isPlaying ? (
              <Pause size={18} fill="currentColor" className="animate-tab-pop" />
            ) : (
              <Play size={18} fill="currentColor" className="ml-0.5 animate-tab-pop" />
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            disabled={!track || !canControl}
            aria-label="Next track"
            className={`flex h-9 w-9 items-center justify-center rounded-full transition-all duration-150 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 ${
              miniPlayerBg === 'vivid-art' && hdArtwork
                ? 'text-white/90 hover:bg-white/20 hover:text-white'
                : 'text-ink-muted hover:bg-white/30 hover:text-ink dark:hover:bg-white/10'
            }`}
          >
            <SkipForward size={16} fill="currentColor" />
          </button>

          {!inRoom && (
            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label={`Repeat mode: ${repeatMode}`}
              className={`hidden h-8 w-8 items-center justify-center rounded-full transition-all duration-150 active:scale-95 lg:flex ${
                repeatMode !== 'off'
                  ? 'bg-accent-soft text-accent'
                  : miniPlayerBg === 'vivid-art' && hdArtwork
                  ? 'text-white/80 hover:bg-white/20 hover:text-white'
                  : 'text-ink-subtle hover:bg-white/30 hover:text-ink dark:hover:bg-white/10'
              }`}
            >
              {repeatMode === 'one' ? <Repeat1 size={14} /> : <Repeat size={14} />}
            </button>
          )}
        </div>

        {/* Right: Room Sync / Volume */}
        <div className="relative z-10 flex shrink-0 items-center justify-end gap-1.5 sm:gap-2 md:flex-1 md:max-w-[360px]">
          {inRoom && onResync && (
            <button
              type="button"
              onClick={onResync}
              title={`Synced with ${roomName || 'room'} — click to resync`}
              className="liquid-glass-pill hidden h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-ink-muted transition-all hover:text-ink active:scale-95 lg:flex whitespace-nowrap shrink-0"
            >
              <RefreshCw size={12} />
              <span>Sync</span>
            </button>
          )}

          <div className="hidden items-center gap-1.5 md:flex">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted || volume === 0 ? 'Unmute' : 'Mute'}
              className={`flex h-8 w-8 items-center justify-center rounded-full transition-all active:scale-95 ${
                miniPlayerBg === 'vivid-art' && hdArtwork
                  ? 'text-white/85 hover:bg-white/20 hover:text-white'
                  : 'text-ink-muted hover:bg-white/30 hover:text-ink dark:hover:bg-white/10'
              }`}
            >
              {isMuted || volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
            <div className="group relative flex h-5 w-20 items-center">
              <div className="pointer-events-none h-[4px] w-full overflow-hidden rounded-full bg-ink/18 dark:bg-white/22">
                <div
                  className="h-full rounded-full bg-accent transition-[width] duration-75"
                  style={{ width: `${volumePct}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={effectiveVolume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                aria-label="Volume"
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white bg-accent shadow-sm transition-transform duration-150 group-hover:scale-125"
                style={{ left: `${volumePct}%` }}
              />
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
});
