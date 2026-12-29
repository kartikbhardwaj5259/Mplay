import { useEffect, useRef, useState, type TouchEvent } from 'react';
import {
  ChevronDown,
  Download,
  FastForward,
  Heart,
  ListMusic,
  MessageSquare,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  Repeat1,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RoomReaction, RoomState, Track } from '../types/music';
import { QUICK_REACTIONS, formatDuration, type ThemeMode } from '../lib/format';
import {
  formatRemainingSeconds,
  type RepeatMode,
} from '../lib/playback';
import { getSkipVoteThreshold } from '../lib/roomVotes';
import {
  formatTrackQualityLabel,
  getNextYouTubeThumbFallback,
  type AudioQualityMode,
} from '../lib/youtube';
import type { SleepTimerMinutes } from '../lib/sleepTimer';
import type { AccentThemeId } from '../lib/theme';
import type { AppearanceSettings } from '../lib/appearance';
import { upgradeArtworkToHd } from '../lib/nativeMediaControls';
import { CoverArt } from './CoverArt';
import { EqualizerBars } from './EqualizerBars';
import { SleepTimerMenu } from './SleepTimerMenu';
import { NowPlayingOptionsMenu } from './NowPlayingOptionsMenu';

interface NowPlayingOverlayProps {
  track: Track;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isLiked: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  sleepTimerMinutes: SleepTimerMinutes | null;
  sleepTimerRemainingSec: number;
  autoplay: boolean;
  audioQuality: AudioQualityMode;
  theme: ThemeMode;
  accentTheme: AccentThemeId;
  appearance: AppearanceSettings;
  room: RoomState | null;
  userId: string;
  canControl: boolean;
  queueCount: number;
  reactions: RoomReaction[];
  onClose: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (seconds: number) => void;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onSetSleepTimer: (minutes: SleepTimerMinutes | null) => void;
  onToggleAutoplay: () => void;
  onQueueSimilar: () => void;
  onChangeAudioQuality: (mode: AudioQualityMode) => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangeAccentTheme: (accent: AccentThemeId) => void;
  onChangeAppearance: (patch: Partial<AppearanceSettings>) => void;
  onOpenEqualizerSettings: () => void;
  onToggleLike: (track: Track) => void;
  onDownload: (track: Track) => void;
  onVoteSkip: () => void;
  onSendReaction: (emoji: string) => void;
  onShareTrack: (track: Track) => void;
  onResync: () => void;
  onOpenPanel: () => void;
}

export function NowPlayingOverlay({
  track,
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  isLiked,
  shuffle,
  repeatMode,
  sleepTimerMinutes,
  sleepTimerRemainingSec,
  autoplay,
  audioQuality,
  theme,
  accentTheme,
  appearance,
  room,
  userId,
  canControl,
  queueCount,
  reactions,
  onClose,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onSetSleepTimer,
  onToggleAutoplay,
  onQueueSimilar,
  onChangeAudioQuality,
  onChangeTheme,
  onChangeAccentTheme,
  onChangeAppearance,
  onOpenEqualizerSettings,
  onToggleLike,
  onDownload,
  onVoteSkip,
  onSendReaction,
  onShareTrack,
  onResync,
  onOpenPanel,
}: NowPlayingOverlayProps) {
  const effectiveDuration = duration > 0 ? duration : track.duration || 0;
  const clampedTime = Math.min(Math.max(0, currentTime), effectiveDuration || 0);
  const progressPct =
    effectiveDuration > 0 ? Math.min(100, (clampedTime / effectiveDuration) * 100) : 0;
  const remaining = formatRemainingSeconds(clampedTime, effectiveDuration);
  const effectiveVolume = isMuted ? 0 : volume;
  const volumePct = Math.min(100, Math.max(0, effectiveVolume * 100));

  const skipVotes = room?.skipVotes ?? [];
  const skipThreshold = room ? getSkipVoteThreshold(room.members.length) : 1;
  const hasVotedSkip = skipVotes.includes(userId);
  const isFullscreen = appearance.artworkLayout === 'fullscreen';
  const hdArtwork = upgradeArtworkToHd(track.artworkUrl);
  const isPureBlackBackdrop = !isFullscreen && appearance.expandedBackdrop === 'black';

  const [backdropSrc, setBackdropSrc] = useState(hdArtwork);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartYRef = useRef<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setBackdropSrc(hdArtwork);
  }, [hdArtwork]);

  const handleBackdropError = () => {
    const nextFallback = getNextYouTubeThumbFallback(backdropSrc);
    if (nextFallback && nextFallback !== backdropSrc) {
      setBackdropSrc(nextFallback);
    } else {
      setBackdropSrc('');
    }
  };

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  const handleTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, button, a')) return;
    if (scrollContainerRef.current && scrollContainerRef.current.scrollTop > 4) return;
    const touch = e.touches[0];
    if (!touch) return;
    dragStartYRef.current = touch.clientY;
    setIsDragging(true);
  };

  const handleTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const touch = e.touches[0];
    if (!touch) return;
    const delta = touch.clientY - dragStartYRef.current;
    if (delta > 0) {
      setDragOffsetY(Math.min(delta * 0.85, 240));
    } else {
      setDragOffsetY(0);
    }
  };

  const handleTouchEnd = () => {
    if (dragStartYRef.current === null) return;
    const shouldClose = dragOffsetY > 90;
    dragStartYRef.current = null;
    setIsDragging(false);
    if (shouldClose) {
      setDragOffsetY(0);
      onClose();
    } else {
      setDragOffsetY(0);
    }
  };

  const artworkSizeClasses =
    appearance.expandedArtworkSize === 'max'
      ? 'w-[min(94vw,49dvh)] max-w-[470px] sm:w-[min(82vw,52dvh)] sm:max-w-[530px] lg:w-full lg:max-w-[min(620px,70dvh)] xl:max-w-[min(660px,72dvh)]'
      : 'w-[min(84vw,40dvh)] max-w-[390px] sm:w-[min(70vw,44dvh)] sm:max-w-[450px] lg:w-full lg:max-w-[min(520px,60dvh)]';

  const isVinyl = appearance.artworkMotion === 'vinyl';
  const isBreathe = appearance.artworkMotion === 'breathe';

  const frameRadiusOuter = isVinyl
    ? 'rounded-full p-2 sm:p-3'
    : appearance.expandedCorners === 'sharp'
    ? 'rounded-2xl p-1.5 sm:p-2'
    : 'rounded-[32px] p-1.5 sm:rounded-[38px] sm:p-2.5';

  const frameRadiusInner = isVinyl
    ? 'rounded-full'
    : appearance.expandedCorners === 'sharp'
    ? 'rounded-xl'
    : 'rounded-[26px] sm:rounded-[30px]';

  const consoleContent = (
    <div className="relative z-10 flex flex-col gap-3 sm:gap-4">
      {/* Track Metadata + Action Pills */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-ink-muted">
            {appearance.showTechBadge && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-0.5 font-bold text-accent ring-1 ring-accent/20">
                {formatTrackQualityLabel(track)}
              </span>
            )}
            <span className="font-semibold">{track.genre}</span>
            {track.album && (
              <>
                <span aria-hidden="true" className="hidden opacity-60 sm:inline">
                  ·
                </span>
                <span className="hidden truncate sm:inline">{track.album}</span>
              </>
            )}
          </div>
          <h2
            title={track.title}
            className="font-display mt-1.5 line-clamp-1 text-xl font-bold leading-tight tracking-tight text-ink sm:line-clamp-2 sm:text-[30px]"
          >
            {track.title}
          </h2>
          <p className="mt-0.5 truncate text-sm font-semibold text-ink-muted sm:text-[15px]">
            {track.artist}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => onToggleLike(track)}
            aria-label={isLiked ? 'Unlike track' : 'Like track'}
            className={`liquid-glass-pill flex h-10 w-10 items-center justify-center rounded-full transition-all duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-accent ${
              isLiked ? 'bg-accent-soft text-accent ring-1 ring-accent/35' : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Heart
              size={18}
              fill={isLiked ? 'currentColor' : 'none'}
              className={isLiked ? 'animate-heart-pop' : ''}
            />
          </button>
          {track.downloadable && (
            <button
              type="button"
              onClick={() => onDownload(track)}
              aria-label="Download track"
              title={`Download ${track.fileExt.toUpperCase()}`}
              className="liquid-glass-pill flex h-10 w-10 items-center justify-center rounded-full text-ink-muted transition-all duration-150 hover:scale-105 hover:text-ink active:scale-95 focus-visible:outline-2 focus-visible:outline-accent"
            >
              <Download size={17} />
            </button>
          )}
        </div>
      </div>

      {/* Slim Glass Track Seek Slider */}
      <div className="flex flex-col gap-1.5">
        <div className="group relative flex h-4 items-center">
          <div className="pointer-events-none h-[3px] w-full overflow-hidden rounded-full bg-ink/18 transition-all duration-150 group-hover:h-[4.5px] dark:bg-white/24">
            <div
              className="h-full rounded-full bg-gradient-to-r from-accent via-accent to-accent-hover transition-[width] duration-100"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={effectiveDuration || 100}
            step={0.5}
            value={clampedTime}
            disabled={!canControl}
            onChange={(e) => onSeek(Number(e.target.value))}
            aria-label="Seek position"
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
          />
          {canControl && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-white bg-accent shadow-md transition-transform duration-150 group-hover:scale-135"
              style={{ left: `${progressPct}%` }}
            />
          )}
        </div>
        <div className="flex items-center justify-between text-[11px] font-semibold text-ink-muted">
          <span className="font-mono-tabular">{formatDuration(clampedTime)}</span>
          <span className="font-mono-tabular">-{formatDuration(remaining)}</span>
        </div>
      </div>

      {/* Tactile Transport Controls */}
      <div className="flex items-center justify-center gap-3 sm:gap-5">
        {!room && (
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label={shuffle ? 'Disable shuffle' : 'Enable shuffle'}
            aria-pressed={shuffle}
            className={`flex h-9 w-9 items-center justify-center rounded-full transition-all duration-150 hover:scale-105 active:scale-95 ${
              shuffle
                ? 'bg-accent-soft text-accent ring-1 ring-accent/30'
                : 'text-ink-muted hover:bg-white/25 hover:text-ink dark:hover:bg-white/10'
            }`}
          >
            <Shuffle size={17} />
          </button>
        )}

        <button
          type="button"
          onClick={onPrev}
          disabled={!canControl}
          aria-label="Previous track"
          className="liquid-glass-pill flex h-11 w-11 items-center justify-center rounded-full text-ink transition-all duration-150 hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <SkipBack size={20} fill="currentColor" />
        </button>

        <button
          type="button"
          onClick={onTogglePlay}
          disabled={!canControl}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="flex h-[66px] w-[66px] items-center justify-center rounded-full bg-accent text-white shadow-[0_14px_34px_-4px_rgba(0,0,0,0.52),0_1.5px_1.5px_rgba(255,255,255,0.48)_inset] ring-1 ring-white/25 transition-all duration-150 hover:scale-105 hover:bg-accent-hover active:scale-95 disabled:cursor-not-allowed disabled:bg-surface disabled:text-ink-subtle"
        >
          {isPlaying ? (
            <Pause size={25} fill="currentColor" />
          ) : (
            <Play size={25} fill="currentColor" className="ml-0.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onNext}
          disabled={!canControl}
          aria-label="Next track"
          className="liquid-glass-pill flex h-11 w-11 items-center justify-center rounded-full text-ink transition-all duration-150 hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <SkipForward size={20} fill="currentColor" />
        </button>

        {!room ? (
          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label={`Repeat mode: ${repeatMode}`}
            className={`flex h-9 w-9 items-center justify-center rounded-full transition-all duration-150 hover:scale-105 active:scale-95 ${
              repeatMode !== 'off'
                ? 'bg-accent-soft text-accent ring-1 ring-accent/30'
                : 'text-ink-muted hover:bg-white/25 hover:text-ink dark:hover:bg-white/10'
            }`}
          >
            {repeatMode === 'one' ? <Repeat1 size={17} /> : <Repeat size={17} />}
          </button>
        ) : (
          <button
            type="button"
            onClick={onVoteSkip}
            aria-label={hasVotedSkip ? 'Remove skip vote' : 'Vote to skip track'}
            className={`flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              hasVotedSkip
                ? 'bg-accent-soft text-accent ring-1 ring-accent/40'
                : 'liquid-glass-pill text-ink hover:bg-white/40 dark:hover:bg-white/14'
            }`}
          >
            <FastForward size={14} />
            <span className="font-mono-tabular">
              {skipVotes.length}/{skipThreshold}
            </span>
          </button>
        )}
      </div>

      {/* Bottom Utility Dock with Volume, Sleep Timer & Options */}
      <div className="liquid-glass-pill flex flex-wrap items-center justify-between gap-2.5 rounded-full px-2.5 py-1.5">
        <div className="flex items-center gap-1.5 pl-0.5">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted || volume === 0 ? 'Unmute' : 'Mute'}
            className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-white/30 hover:text-ink dark:hover:bg-white/10"
          >
            {isMuted || volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <div className="group relative flex h-4 w-20 items-center sm:w-24">
            <div className="pointer-events-none h-[3px] w-full overflow-hidden rounded-full bg-ink/18 transition-all duration-150 group-hover:h-[4px] dark:bg-white/24">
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
              className="pointer-events-none absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-white bg-accent shadow-sm transition-transform duration-150 group-hover:scale-125"
              style={{ left: `${volumePct}%` }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {room && (
            <>
              <div className="flex items-center gap-0.5 rounded-full bg-surface/50 p-0.5">
                {QUICK_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => onSendReaction(emoji)}
                    aria-label={`React ${emoji}`}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-sm transition-transform duration-150 hover:scale-110 hover:bg-panel/80"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => onShareTrack(track)}
                aria-label="Share track in room chat"
                className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:bg-white/30 hover:text-ink dark:hover:bg-white/10"
              >
                <Share2 size={14} />
              </button>
              <button
                type="button"
                onClick={onResync}
                aria-label="Resync room audio"
                className="flex h-8 w-8 items-center justify-center rounded-full text-ink-muted hover:bg-white/30 hover:text-ink dark:hover:bg-white/10"
              >
                <RefreshCw size={14} />
              </button>
            </>
          )}

          <SleepTimerMenu
            variant="pill"
            activeMinutes={sleepTimerMinutes}
            remainingSec={sleepTimerRemainingSec}
            onSelect={onSetSleepTimer}
          />

          <NowPlayingOptionsMenu
            inRoom={Boolean(room)}
            autoplay={autoplay}
            audioQuality={audioQuality}
            theme={theme}
            accentTheme={accentTheme}
            appearance={appearance}
            onToggleAutoplay={onToggleAutoplay}
            onQueueSimilar={onQueueSimilar}
            onChangeAudioQuality={onChangeAudioQuality}
            onChangeTheme={onChangeTheme}
            onChangeAccentTheme={onChangeAccentTheme}
            onChangeAppearance={onChangeAppearance}
            onOpenEqualizerSettings={onOpenEqualizerSettings}
          />
        </div>
      </div>
    </div>
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Expanded Now Playing"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      style={
        dragOffsetY > 0
          ? {
              transform: `translate3d(0, ${dragOffsetY}px, 0)`,
              opacity: Math.max(0.55, 1 - dragOffsetY / 420),
            }
          : undefined
      }
      className={`animate-overlay-in fixed inset-0 z-50 flex flex-col overflow-hidden text-ink will-change-transform ${
        isPureBlackBackdrop ? 'oled bg-black text-white' : 'bg-canvas'
      } ${isDragging ? '' : 'transition-[transform,opacity] duration-200 ease-out'}`}
    >
      {/* Artwork Backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {backdropSrc && isFullscreen ? (
          <>
            <img
              src={backdropSrc}
              alt=""
              referrerPolicy="no-referrer"
              onError={handleBackdropError}
              className={`h-full w-full object-cover object-center transition-transform duration-1000 ease-out ${
                isPlaying ? 'scale-100' : 'scale-[1.03]'
              }`}
            />
            <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/45 via-black/15 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 h-[56%] bg-gradient-to-t from-black/62 via-black/26 to-transparent" />
          </>
        ) : backdropSrc && appearance.expandedBackdrop === 'vivid' ? (
          <>
            <img
              src={backdropSrc}
              alt=""
              referrerPolicy="no-referrer"
              onError={handleBackdropError}
              className={`h-full w-full object-cover object-center blur-[32px] saturate-[2.2] transition-transform duration-1000 ease-out ${
                isPlaying ? 'scale-115 opacity-75' : 'scale-105 opacity-55'
              }`}
            />
            <div className="absolute inset-0 bg-gradient-to-b from-canvas/45 via-canvas/25 to-canvas/75 dark:from-black/45 dark:via-black/28 dark:to-black/78" />
          </>
        ) : backdropSrc && appearance.expandedBackdrop === 'ambient' ? (
          <>
            <img
              src={backdropSrc}
              alt=""
              referrerPolicy="no-referrer"
              onError={handleBackdropError}
              className={`h-full w-full object-cover object-center blur-[72px] saturate-[1.85] transition-transform duration-1000 ease-out ${
                isPlaying ? 'scale-125 opacity-[0.44] dark:opacity-[0.52]' : 'scale-115 opacity-[0.28] dark:opacity-[0.34]'
              }`}
            />
            <div className="absolute -left-24 top-1/4 h-[420px] w-[420px] rounded-full bg-accent/22 blur-[110px]" />
            <div className="absolute -right-24 bottom-10 h-[380px] w-[380px] rounded-full bg-accent-hover/18 blur-[120px]" />
            <div className="absolute inset-0 bg-gradient-to-b from-canvas/55 via-canvas/38 to-canvas/75 dark:from-canvas/48 dark:via-canvas/32 dark:to-canvas/72" />
          </>
        ) : null}
      </div>

      {/* Floating room reactions */}
      {room && reactions.length > 0 && (
        <div className="pointer-events-none fixed right-6 bottom-28 z-50 flex flex-col items-end gap-1.5 sm:right-10">
          {reactions.map((r) => (
            <div
              key={r.id}
              className="animate-float-reaction liquid-glass-pill flex items-center gap-1.5 rounded-full px-3 py-1.5 text-base"
            >
              <span>{r.emoji}</span>
              <span className="text-[11px] font-medium text-ink">{r.senderName}</span>
            </div>
          ))}
        </div>
      )}

      {/* Top floating glass bar */}
      <header className="relative z-10 flex min-h-16 shrink-0 items-center justify-between gap-3 px-4 pt-[env(safe-area-inset-top,0px)] sm:px-8">
        <button
          type="button"
          onClick={onClose}
          aria-label="Collapse Now Playing"
          className={`liquid-glass-pill ${isFullscreen ? 'liquid-glass-pill-hero' : ''} flex h-10 w-10 items-center justify-center rounded-full text-ink transition-all duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-accent`}
        >
          <ChevronDown size={20} />
        </button>

        <div
          className={`liquid-glass-pill ${isFullscreen ? 'liquid-glass-pill-hero' : ''} flex max-w-[240px] items-center gap-2 rounded-full px-4 py-1.5 text-center sm:max-w-sm`}
        >
          <span className={isPlaying ? 'text-accent' : 'text-ink-subtle'}>
            <EqualizerBars playing={isPlaying} size="sm" />
          </span>
          <p className="truncate text-[11px] font-bold tracking-wide text-ink">
            {room ? `${room.name} · ${room.code}` : track.genre}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenPanel();
          }}
          aria-label={room ? 'Open room chat and queue' : 'Open playback queue'}
          className={`liquid-glass-pill ${isFullscreen ? 'liquid-glass-pill-hero' : ''} flex h-10 items-center gap-2 rounded-full px-3.5 text-xs font-bold text-ink transition-all duration-150 hover:scale-[1.03] active:scale-95 focus-visible:outline-2 focus-visible:outline-accent whitespace-nowrap shrink-0`}
        >
          {room ? <MessageSquare size={15} /> : <ListMusic size={15} />}
          <span className="hidden sm:inline">{room ? 'Room' : 'Queue'}</span>
          {!room && queueCount > 0 && (
            <span className="font-mono-tabular flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-soft px-1.5 text-[10.5px] font-bold text-accent">
              {queueCount}
            </span>
          )}
        </button>
      </header>

      {/* Main Content Stage */}
      {isFullscreen ? (
        <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-end px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] pt-4 sm:px-8 sm:pb-[calc(2rem+env(safe-area-inset-bottom,0px))]">
          <div className="liquid-glass-card liquid-glass-card-hero relative w-full max-w-[680px] rounded-[32px] p-5 sm:p-6">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden rounded-[32px]"
            >
              <div className="liquid-glass-sheen absolute inset-0" />
            </div>
            {consoleContent}
          </div>
        </div>
      ) : (
        <div
          ref={scrollContainerRef}
          className="smooth-scroll-area relative z-10 mx-auto flex min-h-0 w-full max-w-[1260px] flex-1 flex-col justify-between overflow-y-auto px-3.5 pt-1 pb-[calc(0.9rem+env(safe-area-inset-bottom,0px))] sm:px-8 sm:py-4 lg:grid lg:grid-cols-12 lg:items-end lg:gap-10 lg:pb-8 lg:pt-4"
        >
          <div className="flex min-h-0 flex-1 w-full items-center justify-center py-1 lg:col-span-7 lg:h-full lg:py-0">
            <div
              key={track.id}
              className={`animate-art-reveal relative ${artworkSizeClasses} transition-transform duration-700 ease-out will-change-transform ${
                isPlaying ? (isBreathe ? 'animate-art-breathe' : 'scale-100') : 'scale-[0.965]'
              }`}
            >
              {backdropSrc && appearance.expandedBackdrop !== 'black' && appearance.expandedBackdrop !== 'minimal' && (
                <img
                  src={backdropSrc}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  onError={handleBackdropError}
                  className={`pointer-events-none absolute -inset-4 -z-10 h-[calc(100%+32px)] w-[calc(100%+32px)] rounded-[44px] object-cover blur-3xl transition-opacity duration-700 ${
                    isPlaying ? 'opacity-60' : 'opacity-28'
                  }`}
                />
              )}
              <div className={`liquid-glass-artwork-frame ${frameRadiusOuter}`}>
                <div
                  className={`relative aspect-square w-full overflow-hidden ${frameRadiusInner} border border-white/40 bg-surface shadow-[0_26px_64px_-14px_rgba(0,0,0,0.48)] ring-1 ring-white/25 ${
                    isVinyl ? `animate-vinyl-spin ${isPlaying ? '' : 'animate-vinyl-paused'}` : ''
                  }`}
                >
                  <CoverArt
                    src={hdArtwork}
                    alt={track.title}
                    loading="eager"
                    fetchPriority="high"
                    className="h-full w-full object-cover"
                    iconSize={88}
                  />
                  {isVinyl && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-1/2 h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white/80 bg-canvas/90 shadow-inner"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="relative mt-auto w-full max-w-xl shrink-0 self-center pt-2 lg:col-span-5 lg:mt-0 lg:max-w-none lg:self-end lg:pt-0">
            <div className="liquid-glass-card relative rounded-[30px] p-4 sm:rounded-[34px] sm:p-6">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-hidden rounded-[34px]"
              >
                <div className="liquid-glass-sheen absolute inset-0" />
              </div>
              {consoleContent}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
