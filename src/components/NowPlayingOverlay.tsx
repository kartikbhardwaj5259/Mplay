import { memo, useEffect, useRef, useState, type TouchEvent } from 'react';
import {
  ChevronDown,
  Download,
  FastForward,
  Heart,
  ListMusic,
  MessageSquare,
  MessageSquarePlus,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  Repeat1,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RoomReaction, RoomState, Track } from '../types/music';
import { QUICK_REACTIONS, formatDuration, type ThemeMode } from '../lib/format';
import {
  formatRemainingSeconds,
  type RepeatMode,
} from '../lib/playback';
import { usePlaybackClock } from '../lib/playbackClock';
import { getSkipVoteThreshold } from '../lib/roomVotes';
import {
  formatTrackQualityLabel,
  type AudioQualityMode,
} from '../lib/youtube';
import type { SleepTimerMinutes } from '../lib/sleepTimer';
import type { AccentThemeId } from '../lib/theme';
import type { AppearanceSettings } from '../lib/appearance';
import { upgradeArtworkToHd } from '../lib/nativeMediaControls';
import {
  getResolvedArtworkUrl,
  isArtworkWarm,
  warmArtworkUrls,
  warmSingleArtwork,
} from '../lib/artworkPreload';
import { CoverArt } from './CoverArt';
import { EqualizerBars } from './EqualizerBars';
import { SeekSlider } from './SeekSlider';
import { SleepTimerMenu } from './SleepTimerMenu';
import { NowPlayingOptionsMenu } from './NowPlayingOptionsMenu';

interface NowPlayingOverlayProps {
  track: Track;
  isPlaying: boolean;
  currentTime?: number;
  duration?: number;
  bufferedSeconds?: number;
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
  closing?: boolean;
  onExitComplete?: () => void;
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
  onOpenQueue?: () => void;
  onSelectArtist?: (artistName: string) => void;
}

export const NowPlayingOverlay = memo(function NowPlayingOverlay({
  track,
  isPlaying,
  currentTime: propCurrentTime,
  duration: propDuration,
  bufferedSeconds: propBufferedSeconds,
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
  closing = false,
  onExitComplete,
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
  onOpenQueue,
  onSelectArtist,
}: NowPlayingOverlayProps) {
  const clock = usePlaybackClock();
  const currentTime = propCurrentTime ?? clock.currentTime;
  const duration = propDuration ?? clock.duration;
  const bufferedSeconds = propBufferedSeconds ?? clock.bufferedSeconds;
  const effectiveDuration = duration > 0 ? duration : track.duration || 0;
  const [scrubTime, setScrubTime] = useState<number | null>(null);

  const clampedTime = Math.min(Math.max(0, scrubTime ?? currentTime), effectiveDuration || 0);
  const remaining = formatRemainingSeconds(clampedTime, effectiveDuration);
  const effectiveVolume = isMuted ? 0 : volume;
  const volumePct = Math.min(100, Math.max(0, effectiveVolume * 100));

  const skipVotes = room?.skipVotes ?? [];
  const skipThreshold = room ? getSkipVoteThreshold(room.members.length) : 1;
  const hasVotedSkip = skipVotes.includes(userId);
  const isFullscreen = appearance.artworkLayout === 'fullscreen';
  const isImmersive = appearance.artworkLayout === 'immersive';
  const isApple = appearance.artworkLayout === 'apple';
  const hdArtwork = upgradeArtworkToHd(track.artworkUrl);
  const isPureBlackBackdrop = !isFullscreen && !isImmersive && !isApple && appearance.expandedBackdrop === 'black';
  const cleanGenre = track.genre?.trim() || '';
  const cleanAlbum = track.album?.trim() || '';

  const openQueueView = () => {
    if (!room && onOpenQueue) {
      onOpenQueue();
      return;
    }
    onClose();
    onOpenPanel();
  };

  const handleShareQuick = () => {
    if (room) {
      onShareTrack(track);
      return;
    }
    const shareText = `${track.title} — ${track.artist}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      void navigator.share({ title: track.title, text: shareText, url: track.permalink || window.location.href }).catch(() => {});
      return;
    }
    void navigator.clipboard?.writeText(track.permalink || shareText).catch(() => {});
  };

  const [backdropSrc, setBackdropSrc] = useState(() => {
    const resolved = getResolvedArtworkUrl(hdArtwork);
    return resolved && isArtworkWarm(resolved) ? resolved : '';
  });
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [exitFromY, setExitFromY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartYRef = useRef<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    warmArtworkUrls([track.artworkUrl, hdArtwork], 4);
    const resolved = getResolvedArtworkUrl(hdArtwork);
    if (!resolved) {
      setBackdropSrc('');
      return;
    }
    if (isArtworkWarm(resolved)) {
      setBackdropSrc(resolved);
      return;
    }
    let cancelled = false;
    setBackdropSrc('');
    void warmSingleArtwork(resolved).then((workingUrl) => {
      if (!cancelled) {
        setBackdropSrc(workingUrl || '');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [hdArtwork, track.artworkUrl]);

  useEffect(() => {
    setScrubTime(null);
  }, [track.id]);

  useEffect(() => {
    if (!closing) {
      setExitFromY(0);
    }
  }, [closing]);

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
    const releasedY = dragOffsetY;
    dragStartYRef.current = null;
    setIsDragging(false);
    setDragOffsetY(0);
    if (shouldClose) {
      setExitFromY(releasedY);
      onClose();
    }
  };

  const artworkSizeClasses =
    appearance.expandedArtworkSize === 'max'
      ? 'w-[min(94vw,49dvh)] max-w-[470px] sm:w-[min(82vw,52dvh)] sm:max-w-[530px] lg:w-full lg:max-w-[min(620px,70dvh)] xl:max-w-[min(660px,72dvh)]'
      : 'w-[min(84vw,40dvh)] max-w-[390px] sm:w-[min(70vw,44dvh)] sm:max-w-[450px] lg:w-full lg:max-w-[min(520px,60dvh)]';

  const isVinyl = appearance.artworkMotion === 'vinyl';
  const isBreathe = appearance.artworkMotion === 'breathe';

  const frameRadiusInner = isVinyl
    ? 'rounded-full'
    : appearance.expandedCorners === 'sharp'
    ? 'rounded-[20px] sm:rounded-[24px]'
    : 'rounded-[28px] sm:rounded-[34px]';

  const controllerSurfaceClass = isPureBlackBackdrop
    ? 'bg-[#0B0B0F] border border-white/12 shadow-[0_24px_56px_-14px_rgba(0,0,0,0.85)]'
    : 'bg-panel border border-line shadow-[0_22px_54px_-14px_rgba(15,23,42,0.22)] dark:shadow-[0_26px_62px_-14px_rgba(0,0,0,0.72)]';

  const controllerControlClass = isPureBlackBackdrop
    ? 'bg-[#17171E] border border-white/12 text-ink hover:bg-[#22222C]'
    : 'bg-surface border border-line text-ink hover:bg-surface-hover';

  const consoleContent = (
    <div className="relative z-10 flex flex-col gap-3 sm:gap-4">
      {/* Track Metadata + Modern Action Pills */}
      <div className="flex items-start justify-between gap-3">
        <div key={`np-meta-${track.id}`} className="animate-song-enter min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-ink-muted">
            {appearance.showTechBadge && (
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-accent-soft px-2.5 py-0.5 font-bold text-accent ring-1 ring-accent/20">
                {formatTrackQualityLabel(track)}
              </span>
            )}
            {cleanGenre && <span className="font-semibold">{cleanGenre}</span>}
            {cleanAlbum && (
              <>
                {cleanGenre && (
                  <span aria-hidden="true" className="hidden opacity-60 sm:inline">
                    ·
                  </span>
                )}
                <span className="hidden truncate sm:inline">{cleanAlbum}</span>
              </>
            )}
          </div>
          <h2
            title={track.title}
            className="font-display mt-1.5 line-clamp-1 text-xl font-bold leading-tight tracking-tight text-ink sm:line-clamp-2 sm:text-[30px]"
          >
            {track.title}
          </h2>
          {onSelectArtist ? (
            <button
              type="button"
              onClick={() => onSelectArtist(track.artist)}
              title={`Open ${track.artist} profile`}
              className="mt-1 inline-flex max-w-full items-center gap-1.5 text-left text-sm font-semibold text-ink-muted transition-colors hover:text-accent hover:underline sm:text-[15px]"
            >
              <User size={14} className="shrink-0 opacity-75" />
              <span className="truncate">{track.artist}</span>
            </button>
          ) : (
            <p className="mt-0.5 truncate text-sm font-semibold text-ink-muted sm:text-[15px]">
              {track.artist}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => onToggleLike(track)}
            aria-label={isLiked ? 'Unlike track' : 'Like track'}
            className={`flex h-10 w-10 items-center justify-center rounded-2xl border transition-all duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-accent ${
              isLiked
                ? 'border-accent/35 bg-accent-soft text-accent'
                : `${controllerControlClass} text-ink-muted hover:text-ink`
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
              className={`flex h-10 w-10 items-center justify-center rounded-2xl transition-all duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-accent ${controllerControlClass} text-ink-muted hover:text-ink`}
            >
              <Download size={17} />
            </button>
          )}
        </div>
      </div>

      {/* Customizable Seek Slider (Slim default, Wavy, Standard, Buffer, Squeezy) */}
      <div className="flex flex-col gap-1.5">
        <SeekSlider
          styleMode={appearance.sliderStyle}
          currentTime={currentTime}
          duration={effectiveDuration}
          bufferedSeconds={bufferedSeconds}
          isPlaying={isPlaying}
          canControl={canControl}
          trackId={track.id}
          onSeek={onSeek}
          onScrubPreview={setScrubTime}
        />
        <div className="flex items-center justify-between text-[11px] font-semibold text-ink-muted">
          <span className="font-mono-tabular">{formatDuration(clampedTime)}</span>
          <span className="font-mono-tabular">-{formatDuration(remaining)}</span>
        </div>
      </div>

      {/* Modern Transport Controls with Rounded-Rectangle Play Button */}
      <div className="flex items-center justify-center gap-2.5 sm:gap-4">
        {!room && (
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label={shuffle ? 'Disable shuffle' : 'Enable shuffle'}
            aria-pressed={shuffle}
            className={`flex h-10 w-10 items-center justify-center rounded-2xl transition-all duration-150 hover:scale-105 active:scale-95 ${
              shuffle
                ? 'bg-accent-soft text-accent ring-1 ring-accent/30'
                : 'text-ink-muted hover:bg-surface hover:text-ink'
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
          className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-all duration-150 hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 ${controllerControlClass}`}
        >
          <SkipBack size={20} fill="currentColor" />
        </button>

        <button
          type="button"
          data-testid="expanded-play-button"
          onClick={onTogglePlay}
          disabled={!canControl}
          aria-label={isPlaying ? 'Pause' : 'Play'}
          className="flex h-[58px] w-[84px] items-center justify-center rounded-[20px] bg-accent text-white shadow-[0_14px_30px_-8px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.28)] transition-all duration-150 hover:scale-[1.04] hover:bg-accent-hover active:scale-95 disabled:cursor-not-allowed disabled:bg-surface disabled:text-ink-subtle"
        >
          {isPlaying ? (
            <Pause size={24} fill="currentColor" />
          ) : (
            <Play size={24} fill="currentColor" className="ml-0.5" />
          )}
        </button>

        <button
          type="button"
          onClick={onNext}
          disabled={!canControl}
          aria-label="Next track"
          className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-all duration-150 hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 ${controllerControlClass}`}
        >
          <SkipForward size={20} fill="currentColor" />
        </button>

        {!room ? (
          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label={`Repeat mode: ${repeatMode}`}
            className={`flex h-10 w-10 items-center justify-center rounded-2xl transition-all duration-150 hover:scale-105 active:scale-95 ${
              repeatMode !== 'off'
                ? 'bg-accent-soft text-accent ring-1 ring-accent/30'
                : 'text-ink-muted hover:bg-surface hover:text-ink'
            }`}
          >
            {repeatMode === 'one' ? <Repeat1 size={17} /> : <Repeat size={17} />}
          </button>
        ) : (
          <button
            type="button"
            onClick={onVoteSkip}
            aria-label={hasVotedSkip ? 'Remove skip vote' : 'Vote to skip track'}
            className={`flex h-10 items-center gap-1.5 rounded-2xl px-3 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              hasVotedSkip
                ? 'bg-accent-soft text-accent ring-1 ring-accent/40'
                : controllerControlClass
            }`}
          >
            <FastForward size={14} />
            <span className="font-mono-tabular">
              {skipVotes.length}/{skipThreshold}
            </span>
          </button>
        )}
      </div>

      {/* Modern Solid Matte Utility Dock with Volume, Sleep Timer & Options */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-2.5 py-1.5 ${
          isPureBlackBackdrop ? 'border-white/12 bg-[#14141A]' : 'border-line bg-surface'
        }`}
      >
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
      data-overlay-state={closing ? 'closing' : 'open'}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      onAnimationEnd={(e) => {
        if (closing && e.target === e.currentTarget && e.animationName === 'overlayOut') {
          onExitComplete?.();
        }
      }}
      style={
        closing
          ? ({ '--overlay-exit-from': `${exitFromY}px` } as Record<string, string>)
          : dragOffsetY > 0
            ? {
                transform: `translate3d(0, ${dragOffsetY}px, 0)`,
                opacity: Math.max(0.55, 1 - dragOffsetY / 420),
              }
            : undefined
      }
      className={`${
        closing ? 'animate-overlay-out pointer-events-none' : 'animate-overlay-in'
      } fixed inset-0 z-50 flex flex-col overflow-hidden text-ink ${
        isPureBlackBackdrop ? 'oled bg-black text-white' : 'bg-canvas'
      } ${isDragging ? 'will-change-transform' : ''}`}
    >
      {/* GPU-Light Artwork Backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {backdropSrc && isFullscreen ? (
          <>
            <img
              src={backdropSrc}
              alt=""
              referrerPolicy="no-referrer"
              decoding="sync"
              className={`h-full w-full object-cover object-center transition-transform duration-700 ease-out ${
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
              decoding="sync"
              className={`h-full w-full transform-gpu object-cover object-center blur-2xl saturate-[1.85] transition-opacity duration-500 ${
                isPlaying ? 'scale-110 opacity-70' : 'scale-105 opacity-50'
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
              decoding="sync"
              className={`h-full w-full transform-gpu object-cover object-center blur-3xl saturate-[1.6] transition-opacity duration-500 ${
                isPlaying ? 'scale-115 opacity-[0.38] dark:opacity-[0.44]' : 'scale-110 opacity-[0.24] dark:opacity-[0.28]'
              }`}
            />
            <div
              className="absolute inset-0"
              style={{
                backgroundImage:
                  'radial-gradient(65% 55% at 22% 24%, var(--ambient-glow-1), transparent 72%), radial-gradient(60% 50% at 82% 78%, var(--ambient-glow-2), transparent 72%)',
              }}
            />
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
              className="animate-float-reaction flex items-center gap-1.5 rounded-full border border-line bg-panel px-3 py-1.5 text-base shadow-lg"
            >
              <span>{r.emoji}</span>
              <span className="text-[11px] font-medium text-ink">{r.senderName}</span>
            </div>
          ))}
        </div>
      )}

      {/* Modern Top Navigation Bar (hidden on Immersive & Apple Music layouts) */}
      {!isImmersive && !isApple && (
        <header className="relative z-10 flex min-h-16 shrink-0 items-center justify-between gap-3 px-4 pt-[env(safe-area-inset-top,0px)] sm:px-8">
          <button
            type="button"
            onClick={onClose}
            aria-label="Collapse Now Playing"
            className={`flex h-10 w-10 items-center justify-center rounded-2xl border transition-all duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-accent ${
              isFullscreen
                ? 'border-white/18 bg-black/70 text-white hover:bg-black/85'
                : 'border-line bg-panel text-ink shadow-xs hover:bg-surface'
            }`}
          >
            <ChevronDown size={20} />
          </button>

          <div
            className={`flex max-w-[240px] items-center gap-2 rounded-2xl border px-3.5 py-1.5 text-center shadow-xs sm:max-w-sm ${
              isFullscreen
                ? 'border-white/18 bg-black/70 text-white'
                : 'border-line bg-panel text-ink'
            }`}
          >
            <span className={isPlaying ? 'text-accent' : 'text-ink-subtle'}>
              <EqualizerBars playing={isPlaying} size="sm" />
            </span>
            <p className="truncate text-[11px] font-bold tracking-wide">
              {room ? `${room.name} · ${room.code}` : cleanGenre || 'Now Playing'}
            </p>
          </div>

          <button
            type="button"
            onClick={openQueueView}
            aria-label={room ? 'Open room chat and queue' : 'Open playback queue'}
            className={`flex h-10 items-center gap-2 rounded-2xl border px-3.5 text-xs font-bold transition-all duration-150 hover:scale-[1.03] active:scale-95 focus-visible:outline-2 focus-visible:outline-accent whitespace-nowrap shrink-0 ${
              isFullscreen
                ? 'border-white/18 bg-black/70 text-white hover:bg-black/85'
                : 'border-line bg-panel text-ink shadow-xs hover:bg-surface'
            }`}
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
      )}

      {/* Main Content Stage */}
      {isImmersive ? (
        <div
          data-testid="expanded-immersive-stage"
          className="relative flex h-full w-full flex-col overflow-hidden bg-[#0E0D0C] text-white"
        >
          {/* Ambient Blurred Fill behind desktop column */}
          {backdropSrc && (
            <img
              src={backdropSrc}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              decoding="sync"
              className="pointer-events-none absolute inset-0 hidden h-full w-full scale-115 object-cover opacity-35 blur-3xl saturate-150 sm:block"
            />
          )}

          <div className="relative mx-auto flex h-full w-full max-w-[460px] flex-col justify-between overflow-hidden bg-[#0F0E0D] shadow-2xl">
            {/* Edge-to-Edge Top Artwork with Seamless Bottom Gradient Fade */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[66%]">
              <CoverArt
                src={hdArtwork}
                alt={track.title}
                loading="eager"
                fetchPriority="high"
                decoding="sync"
                className="h-full w-full object-cover object-top"
                iconSize={96}
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/45 via-black/15 to-transparent"
              />
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[58%]"
                style={{
                  background:
                    'linear-gradient(to bottom, rgba(15,14,13,0) 0%, rgba(15,14,13,0.58) 42%, rgba(15,14,13,0.94) 76%, #0F0E0D 100%)',
                }}
              />
            </div>

            {/* Floating Top Circular Controls */}
            <header className="relative z-10 flex items-center justify-between px-4 pt-[calc(1rem+env(safe-area-inset-top,0px))]">
              <button
                type="button"
                onClick={onClose}
                aria-label="Collapse Now Playing"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition-transform active:scale-95 hover:bg-black/65"
              >
                <ChevronDown size={20} />
              </button>

              <button
                type="button"
                onClick={openQueueView}
                aria-label={room ? 'Open room chat and queue' : 'Open playback queue'}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md transition-transform active:scale-95 hover:bg-black/65"
              >
                {room ? <MessageSquare size={18} /> : <ListMusic size={18} />}
              </button>
            </header>

            {/* Borderless Lower Control Stack (Matches Photo 2) */}
            <div
              data-testid="expanded-player-controller"
              className="animate-console-rise relative z-10 mt-auto flex flex-col gap-5 px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]"
            >
              {/* Title/Artist Left + Share/Heart Pills Right */}
              <div className="flex items-end justify-between gap-3">
                <div key={`np-imm-${track.id}`} className="animate-song-enter min-w-0 flex-1">
                  <h2
                    title={track.title}
                    className="font-display line-clamp-2 text-[25px] font-bold leading-tight tracking-tight text-white"
                  >
                    {track.title}
                  </h2>
                  {onSelectArtist ? (
                    <button
                      type="button"
                      onClick={() => onSelectArtist(track.artist)}
                      className="mt-1 block max-w-full truncate text-left text-[15px] font-medium text-white/85 hover:underline"
                    >
                      {track.artist}
                    </button>
                  ) : (
                    <p className="mt-1 truncate text-[15px] font-medium text-white/85">
                      {track.artist}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2 pb-0.5">
                  <button
                    type="button"
                    onClick={handleShareQuick}
                    aria-label="Share track"
                    className="flex h-10 w-12 items-center justify-center rounded-full bg-white/16 text-white backdrop-blur-md transition-all active:scale-95 hover:bg-white/24"
                  >
                    <Share2 size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleLike(track)}
                    aria-label={isLiked ? 'Unlike track' : 'Like track'}
                    className={`flex h-10 w-12 items-center justify-center rounded-full backdrop-blur-md transition-all active:scale-95 ${
                      isLiked
                        ? 'bg-white text-[#0B0C0E]'
                        : 'bg-white/16 text-white hover:bg-white/24'
                    }`}
                  >
                    <Heart
                      size={18}
                      fill={isLiked ? 'currentColor' : 'none'}
                      className={isLiked ? 'animate-heart-pop' : ''}
                    />
                  </button>
                </div>
              </div>

              {/* Seek Slider & Timestamps */}
              <div className="flex flex-col gap-1.5">
                <SeekSlider
                  styleMode={appearance.sliderStyle}
                  currentTime={currentTime}
                  duration={effectiveDuration}
                  bufferedSeconds={bufferedSeconds}
                  isPlaying={isPlaying}
                  canControl={canControl}
                  trackId={track.id}
                  onSeek={onSeek}
                  onScrubPreview={setScrubTime}
                />
                <div className="flex items-center justify-between text-xs font-semibold text-white/75">
                  <span className="font-mono-tabular">{formatDuration(clampedTime)}</span>
                  <span className="font-mono-tabular">{formatDuration(effectiveDuration)}</span>
                </div>
              </div>

              {/* Huge White Rounded-Pill Play/Pause + Circular Prev/Next */}
              <div className="flex items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={onPrev}
                  disabled={!canControl}
                  aria-label="Previous track"
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-transform active:scale-95 hover:bg-white/22 disabled:opacity-40"
                >
                  <SkipBack size={22} fill="currentColor" />
                </button>

                <button
                  type="button"
                  data-testid="expanded-play-button"
                  onClick={onTogglePlay}
                  disabled={!canControl}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="flex h-[68px] flex-1 max-w-[205px] items-center justify-center gap-2.5 rounded-[24px] bg-white px-6 text-lg font-bold text-[#0B0C0E] shadow-[0_18px_40px_-10px_rgba(0,0,0,0.65)] transition-all hover:scale-[1.02] active:scale-95 disabled:opacity-50"
                >
                  {isPlaying ? (
                    <>
                      <Pause size={22} fill="currentColor" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play size={22} fill="currentColor" />
                      <span>Play</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={onNext}
                  disabled={!canControl}
                  aria-label="Next track"
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-transform active:scale-95 hover:bg-white/22 disabled:opacity-40"
                >
                  <SkipForward size={22} fill="currentColor" />
                </button>
              </div>

              {/* Bottom Utility Bar + Circular ⋮ Options Button */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <div className="flex flex-1 items-center justify-around rounded-2xl border border-white/10 bg-white/10 p-1 backdrop-blur-md">
                  <button
                    type="button"
                    onClick={openQueueView}
                    aria-label="Open queue"
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-white/85 transition-colors hover:bg-white/12 hover:text-white"
                  >
                    <ListMusic size={18} />
                  </button>

                  <SleepTimerMenu
                    variant="immersive"
                    activeMinutes={sleepTimerMinutes}
                    remainingSec={sleepTimerRemainingSec}
                    onSelect={onSetSleepTimer}
                  />

                  <button
                    type="button"
                    onClick={onToggleShuffle}
                    aria-label={shuffle ? 'Disable shuffle' : 'Enable shuffle'}
                    aria-pressed={shuffle}
                    className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                      shuffle
                        ? 'bg-white/22 text-white'
                        : 'text-white/85 hover:bg-white/12 hover:text-white'
                    }`}
                  >
                    <Shuffle size={18} />
                  </button>

                  <button
                    type="button"
                    onClick={room ? () => { onClose(); onOpenPanel(); } : onQueueSimilar}
                    aria-label={room ? 'Open room chat' : 'Add related tracks to queue'}
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-white/85 transition-colors hover:bg-white/12 hover:text-white"
                  >
                    <MessageSquarePlus size={18} />
                  </button>

                  <button
                    type="button"
                    onClick={onCycleRepeat}
                    aria-label={`Repeat mode: ${repeatMode}`}
                    className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                      repeatMode !== 'off'
                        ? 'bg-white/22 text-white'
                        : 'text-white/85 hover:bg-white/12 hover:text-white'
                    }`}
                  >
                    {repeatMode === 'one' ? <Repeat1 size={18} /> : <Repeat size={18} />}
                  </button>
                </div>

                <NowPlayingOptionsMenu
                  inRoom={Boolean(room)}
                  autoplay={autoplay}
                  audioQuality={audioQuality}
                  theme={theme}
                  accentTheme={accentTheme}
                  appearance={appearance}
                  triggerVariant="circle"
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
        </div>
      ) : isApple ? (
        <div
          data-testid="expanded-apple-stage"
          className="relative flex h-full w-full flex-col overflow-hidden bg-[#141416] text-white"
        >
          {/* Lush Apple Music Blurred Chromatic Artwork Backdrop */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            {backdropSrc && (
              <img
                src={backdropSrc}
                alt=""
                referrerPolicy="no-referrer"
                decoding="sync"
                className="h-full w-full scale-125 object-cover object-center blur-3xl saturate-[1.9] opacity-85 transition-all duration-700"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/42 to-black/78" />
          </div>

          {/* Centered Apple Music Grab Handle + Top Collapse */}
          <div className="relative z-10 flex shrink-0 items-center justify-center pt-[calc(0.8rem+env(safe-area-inset-top,0px))] pb-1">
            <button
              type="button"
              onClick={onClose}
              aria-label="Collapse Now Playing"
              className="flex h-6 w-16 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-white"
            >
              <span className="h-1.5 w-10 rounded-full bg-white/40 transition-colors hover:bg-white/70" />
            </button>
          </div>

          {/* Responsive Apple Music Body */}
          <div
            ref={scrollContainerRef}
            className="smooth-scroll-area relative z-10 mx-auto flex min-h-0 w-full max-w-[1140px] flex-1 flex-col justify-between overflow-y-auto px-6 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:px-10 lg:grid lg:grid-cols-12 lg:items-center lg:gap-14 lg:py-8"
          >
            {/* Artwork with iconic Apple Music shrink-on-pause spring */}
            <div className="flex min-h-0 flex-1 w-full items-center justify-center py-2 lg:col-span-6 lg:py-0">
              <div
                key={`apple-art-${track.id}`}
                data-testid="expanded-artwork-frame"
                className={`relative aspect-square w-[min(84vw,42dvh)] max-w-[390px] sm:w-[min(68vw,46dvh)] sm:max-w-[440px] lg:w-full lg:max-w-[min(520px,64dvh)] overflow-hidden rounded-[16px] sm:rounded-[20px] bg-black/30 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform ${
                  isPlaying
                    ? 'scale-100 shadow-[0_32px_80px_-14px_rgba(0,0,0,0.72)]'
                    : 'scale-[0.86] shadow-[0_14px_34px_-10px_rgba(0,0,0,0.5)]'
                }`}
              >
                <CoverArt
                  src={hdArtwork}
                  alt={track.title}
                  loading="eager"
                  fetchPriority="high"
                  decoding="sync"
                  className="h-full w-full rounded-[inherit] object-cover"
                  iconSize={88}
                />
              </div>
            </div>

            {/* Borderless Apple Music Controls Column */}
            <div
              data-testid="expanded-player-controller"
              className="animate-console-rise mx-auto flex w-full max-w-[430px] shrink-0 flex-col gap-5 pt-2 lg:col-span-6 lg:max-w-[460px] lg:pt-0"
            >
              {/* Title/Artist Left + Like & More Circle Buttons Right */}
              <div className="flex items-center justify-between gap-3">
                <div key={`np-apple-${track.id}`} className="animate-song-enter min-w-0 flex-1">
                  <h2
                    title={track.title}
                    className="font-display truncate text-[22px] font-bold tracking-tight text-white sm:text-2xl"
                  >
                    {track.title}
                  </h2>
                  {onSelectArtist ? (
                    <button
                      type="button"
                      onClick={() => onSelectArtist(track.artist)}
                      className="mt-0.5 block max-w-full truncate text-left text-[17px] font-medium text-white/72 transition-colors hover:text-white hover:underline"
                    >
                      {track.artist}
                    </button>
                  ) : (
                    <p className="mt-0.5 truncate text-[17px] font-medium text-white/72">
                      {track.artist}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleLike(track)}
                    aria-label={isLiked ? 'Unlike track' : 'Like track'}
                    className={`flex h-10 w-10 items-center justify-center rounded-full backdrop-blur-md transition-all active:scale-95 ${
                      isLiked
                        ? 'bg-white text-[#0B0C0E]'
                        : 'bg-white/16 text-white hover:bg-white/24'
                    }`}
                  >
                    <Heart
                      size={17}
                      fill={isLiked ? 'currentColor' : 'none'}
                      className={isLiked ? 'animate-heart-pop' : ''}
                    />
                  </button>

                  <NowPlayingOptionsMenu
                    inRoom={Boolean(room)}
                    autoplay={autoplay}
                    audioQuality={audioQuality}
                    theme={theme}
                    accentTheme={accentTheme}
                    appearance={appearance}
                    triggerVariant="circle"
                    circleSize="sm"
                    menuPlacement="bottom"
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

              {/* Scrubber & Elapsed / Remaining Time */}
              <div className="flex flex-col gap-1.5">
                <SeekSlider
                  styleMode={appearance.sliderStyle}
                  currentTime={currentTime}
                  duration={effectiveDuration}
                  bufferedSeconds={bufferedSeconds}
                  isPlaying={isPlaying}
                  canControl={canControl}
                  trackId={track.id}
                  onSeek={onSeek}
                  onScrubPreview={setScrubTime}
                />
                <div className="flex items-center justify-between text-[11.5px] font-semibold text-white/65">
                  <span className="font-mono-tabular">{formatDuration(clampedTime)}</span>
                  <span className="font-mono-tabular">
                    -{formatDuration(formatRemainingSeconds(clampedTime, effectiveDuration))}
                  </span>
                </div>
              </div>

              {/* Centered Apple Music Transport Row */}
              <div className="flex items-center justify-center gap-8 py-1">
                <button
                  type="button"
                  onClick={onPrev}
                  disabled={!canControl}
                  aria-label="Previous track"
                  className="flex h-12 w-12 items-center justify-center rounded-full text-white transition-transform active:scale-90 hover:bg-white/10 disabled:opacity-40"
                >
                  <SkipBack size={28} fill="currentColor" />
                </button>

                <button
                  type="button"
                  data-testid="expanded-play-button"
                  onClick={onTogglePlay}
                  disabled={!canControl}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="flex h-16 w-20 items-center justify-center rounded-[22px] bg-white/18 text-white backdrop-blur-md transition-all hover:scale-105 hover:bg-white/26 active:scale-95 disabled:opacity-40"
                >
                  {isPlaying ? (
                    <Pause size={30} fill="currentColor" />
                  ) : (
                    <Play size={30} fill="currentColor" className="translate-x-0.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onNext}
                  disabled={!canControl}
                  aria-label="Next track"
                  className="flex h-12 w-12 items-center justify-center rounded-full text-white transition-transform active:scale-90 hover:bg-white/10 disabled:opacity-40"
                >
                  <SkipForward size={28} fill="currentColor" />
                </button>
              </div>

              {/* Apple Music Volume Bar */}
              <div className="flex items-center gap-3 px-0.5">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={isMuted ? 'Unmute' : 'Mute'}
                  className="text-white/65 transition-colors hover:text-white"
                >
                  <VolumeX size={15} />
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => onVolumeChange(Number(e.target.value))}
                  aria-label="Volume"
                  className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-white/22 accent-white"
                />
                <Volume2 size={16} className="shrink-0 text-white/65" />
              </div>

              {/* Bottom Apple Music Utility Icons */}
              <div className="flex items-center justify-around pt-1">
                <button
                  type="button"
                  onClick={onToggleShuffle}
                  aria-label={shuffle ? 'Disable shuffle' : 'Enable shuffle'}
                  aria-pressed={shuffle}
                  className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                    shuffle ? 'bg-white/22 text-white' : 'text-white/70 hover:text-white'
                  }`}
                >
                  <Shuffle size={18} />
                </button>

                <button
                  type="button"
                  onClick={handleShareQuick}
                  aria-label="Share track"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-white/70 transition-colors hover:text-white"
                >
                  <Share2 size={18} />
                </button>

                <SleepTimerMenu
                  variant="immersive"
                  activeMinutes={sleepTimerMinutes}
                  remainingSec={sleepTimerRemainingSec}
                  onSelect={onSetSleepTimer}
                />

                <button
                  type="button"
                  onClick={onCycleRepeat}
                  aria-label={`Repeat mode: ${repeatMode}`}
                  className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                    repeatMode !== 'off'
                      ? 'bg-white/22 text-white'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  {repeatMode === 'one' ? <Repeat1 size={18} /> : <Repeat size={18} />}
                </button>

                <button
                  type="button"
                  onClick={openQueueView}
                  aria-label={room ? 'Open room chat and queue' : 'Open playback queue'}
                  className="relative flex h-10 w-10 items-center justify-center rounded-xl text-white/75 transition-colors hover:text-white"
                >
                  {room ? <MessageSquare size={18} /> : <ListMusic size={19} />}
                  {!room && queueCount > 0 && (
                    <span className="font-mono-tabular absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-white px-1 text-[9px] font-bold text-[#0B0C0E]">
                      {queueCount}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : isFullscreen ? (
        <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-end px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] pt-4 sm:px-8 sm:pb-[calc(2rem+env(safe-area-inset-bottom,0px))]">
          <div
            data-testid="expanded-player-controller"
            className={`animate-console-rise relative w-full max-w-[680px] rounded-[28px] p-5 sm:p-6 ${controllerSurfaceClass}`}
          >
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
              {/* Single GPU-light ambient chromatic halo under artwork */}
              {backdropSrc && appearance.expandedBackdrop !== 'minimal' && (
                <img
                  src={backdropSrc}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  loading="eager"
                  decoding="sync"
                  className={`pointer-events-none absolute inset-x-4 -bottom-5 top-6 -z-10 h-[calc(100%-6px)] w-[calc(100%-32px)] transform-gpu ${
                    isVinyl ? 'rounded-full' : 'rounded-[36px]'
                  } object-cover blur-2xl saturate-[1.65] transition-opacity duration-300 ${
                    appearance.expandedBackdrop === 'black'
                      ? isPlaying
                        ? 'opacity-42'
                        : 'opacity-20'
                      : isPlaying
                        ? 'opacity-68'
                        : 'opacity-34'
                  }`}
                />
              )}
              <div
                data-testid="expanded-artwork-frame"
                className={`relative aspect-square w-full overflow-hidden ${frameRadiusInner} bg-surface shadow-[0_34px_76px_-16px_rgba(0,0,0,0.52),0_16px_32px_-10px_rgba(0,0,0,0.34),0_4px_12px_rgba(0,0,0,0.18)] dark:shadow-[0_38px_88px_-14px_rgba(0,0,0,0.84),0_16px_36px_-10px_rgba(0,0,0,0.62)] ${
                  isVinyl ? `animate-vinyl-spin ${isPlaying ? '' : 'animate-vinyl-paused'}` : ''
                }`}
              >
                <CoverArt
                  src={hdArtwork}
                  alt={track.title}
                  loading="eager"
                  fetchPriority="high"
                  decoding="sync"
                  className="h-full w-full rounded-[inherit] object-cover contrast-[1.03] saturate-[1.06]"
                  iconSize={88}
                />
                {/* Museum-grade optical studio lighting & top lacquer sheen (zero CSS border) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-[inherit] bg-gradient-to-br from-white/18 via-transparent to-black/22 mix-blend-soft-light"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-[inherit] bg-gradient-to-t from-black/14 via-transparent to-white/6 shadow-[inset_0_1.5px_0_rgba(255,255,255,0.3),inset_0_-1.5px_0_rgba(0,0,0,0.22)]"
                />
                {isVinyl && (
                  <>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-full opacity-30"
                      style={{
                        backgroundImage:
                          'repeating-radial-gradient(circle at center, rgba(255,255,255,0.12) 0px, rgba(255,255,255,0.12) 1px, transparent 1px, transparent 5px)',
                      }}
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-gradient-to-br from-white/85 via-neutral-200/80 to-neutral-500/75 shadow-[0_6px_18px_rgba(0,0,0,0.42),inset_0_1px_2px_rgba(255,255,255,0.85)] dark:from-neutral-700 dark:via-neutral-800 dark:to-black"
                    >
                      <span className="h-4.5 w-4.5 rounded-full bg-canvas shadow-[inset_0_1px_3px_rgba(0,0,0,0.55)]" />
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="relative mt-auto w-full max-w-xl shrink-0 self-center pt-2 lg:col-span-5 lg:mt-0 lg:max-w-none lg:self-end lg:pt-0">
            <div
              data-testid="expanded-player-controller"
              className={`animate-console-rise relative rounded-[28px] p-4 sm:rounded-[32px] sm:p-6 ${controllerSurfaceClass}`}
            >
              {consoleContent}
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
