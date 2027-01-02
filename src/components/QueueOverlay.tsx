import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  Heart,
  Lock,
  LockOpen,
  Moon,
  MoreVertical,
  Plus,
  Repeat,
  Repeat1,
  Shuffle,
  Trash2,
} from 'lucide-react';
import type { Track } from '../types/music';
import { formatDuration } from '../lib/format';
import type { RepeatMode } from '../lib/playback';
import {
  SLEEP_TIMER_PRESETS,
  formatSleepTimerCountdown,
  type SleepTimerMinutes,
} from '../lib/sleepTimer';
import {
  QUEUE_FILTER_TABS,
  computeQueueSummary,
  filterQueueTracks,
  type QueueFilterId,
} from '../lib/queueFilters';
import { upgradeArtworkToHd } from '../lib/nativeMediaControls';
import { CoverArt } from './CoverArt';
import { EqualizerBars } from './EqualizerBars';

interface QueueOverlayProps {
  open: boolean;
  currentTrack: Track | null;
  queue: Track[];
  suggestedTracks: Track[];
  isPlaying: boolean;
  canControl: boolean;
  inRoom: boolean;
  likedIds: ReadonlySet<string>;
  shuffle: boolean;
  repeatMode: RepeatMode;
  sleepTimerMinutes: SleepTimerMinutes | null;
  sleepTimerRemainingSec: number;
  onClose: () => void;
  onPlayTrack: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onRemoveQueueItem: (trackId: string, index: number) => void;
  onMoveQueueItem: (fromIndex: number, toIndex: number) => void;
  onClearQueue: () => void;
  onToggleLike: (track: Track) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onSetSleepTimer: (minutes: SleepTimerMinutes | null) => void;
}

export const QueueOverlay = memo(function QueueOverlay({
  open,
  currentTrack,
  queue,
  suggestedTracks,
  isPlaying,
  canControl,
  inRoom,
  likedIds,
  shuffle,
  repeatMode,
  sleepTimerMinutes,
  sleepTimerRemainingSec,
  onClose,
  onPlayTrack,
  onAddToQueue,
  onRemoveQueueItem,
  onMoveQueueItem,
  onClearQueue,
  onToggleLike,
  onToggleShuffle,
  onCycleRepeat,
  onSetSleepTimer,
}: QueueOverlayProps) {
  const [filter, setFilter] = useState<QueueFilterId>('all');
  const [locked, setLocked] = useState(false);
  const [sleepMenuOpen, setSleepMenuOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const sleepMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) {
      setSleepMenuOpen(false);
      setOpenMenuId(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (sleepMenuOpen) {
          setSleepMenuOpen(false);
        } else if (openMenuId) {
          setOpenMenuId(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, sleepMenuOpen, openMenuId, onClose]);

  useEffect(() => {
    if (!sleepMenuOpen && !openMenuId) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (sleepMenuOpen && sleepMenuRef.current && !sleepMenuRef.current.contains(target)) {
        setSleepMenuOpen(false);
      }
      if (openMenuId && !target?.closest('[data-queue-row-menu]')) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [sleepMenuOpen, openMenuId]);

  const summary = useMemo(
    () => computeQueueSummary(currentTrack, queue),
    [currentTrack, queue]
  );

  const filteredQueue = useMemo(
    () => filterQueueTracks(queue, filter),
    [queue, filter]
  );

  const filteredSuggested = useMemo(() => {
    const queuedIds = new Set(queue.map((t) => t.id));
    if (currentTrack) queuedIds.add(currentTrack.id);
    const available = suggestedTracks.filter((t) => !queuedIds.has(t.id));
    return filterQueueTracks(available, filter).slice(0, 12);
  }, [suggestedTracks, queue, currentTrack, filter]);

  if (!open) return null;

  const canReorder = canControl && !locked;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Playback Queue"
      data-testid="queue-overlay"
      className="animate-overlay-in fixed inset-0 z-[60] flex flex-col bg-canvas text-ink"
    >
      {/* Top Drag Handle */}
      <div className="flex shrink-0 justify-center pt-[calc(0.65rem+env(safe-area-inset-top,0px))] pb-1">
        <button
          type="button"
          onClick={onClose}
          aria-label="Collapse queue"
          className="flex h-5 w-14 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-accent"
        >
          <span className="h-1 w-10 rounded-full bg-ink/25" />
        </button>
      </div>

      {/* Header: Queue Title + Track Count & Duration + Lock Button */}
      <header className="mx-auto flex w-full max-w-2xl shrink-0 items-center justify-between gap-3 px-5 pt-2 pb-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-display truncate text-2xl font-bold tracking-tight text-ink">
            {currentTrack ? currentTrack.title : 'Queue'}
          </h2>
          <p className="font-mono-tabular mt-0.5 text-xs font-medium text-ink-muted">
            {summary.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setLocked((v) => !v)}
          aria-pressed={locked}
          aria-label={locked ? 'Unlock queue order' : 'Lock queue order'}
          title={locked ? 'Queue locked (tap to unlock)' : 'Lock queue order'}
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border transition-all duration-150 active:scale-95 ${
            locked
              ? 'border-accent bg-ink text-canvas'
              : 'border-line bg-surface text-ink hover:bg-surface-hover'
          }`}
        >
          {locked ? <Lock size={19} /> : <LockOpen size={19} />}
        </button>
      </header>

      {/* Scrollable Filter Chips (All / Popular / Discover / Deep cuts / Party) */}
      <div
        role="tablist"
        aria-label="Filter queue tracks"
        className="no-scrollbar mx-auto flex w-full max-w-2xl shrink-0 items-center gap-2 overflow-x-auto px-5 pb-3.5"
      >
        {QUEUE_FILTER_TABS.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.id)}
              className={`rounded-full px-4 py-2 text-xs font-bold transition-all duration-150 active:scale-95 whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#111318] text-white shadow-sm dark:bg-[#EAECEF] dark:text-[#0B0C0E]'
                  : 'bg-surface text-ink-muted hover:bg-surface-hover hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
        {queue.length > 0 && canReorder && (
          <button
            type="button"
            onClick={onClearQueue}
            className="ml-auto rounded-full border border-line bg-panel px-3.5 py-2 text-xs font-semibold text-ink-muted transition-colors hover:text-ink whitespace-nowrap shrink-0"
          >
            Clear
          </button>
        )}
      </div>

      {/* Main Queue + Suggested Scroll List */}
      <div className="smooth-scroll-area mx-auto w-full max-w-2xl flex-1 overflow-y-auto px-4 pb-28">
        {/* Highlighted Current Song Capsule (Matches Photo 1) */}
        {currentTrack && (
          <div
            data-testid="queue-current-track-pill"
            className="mb-3 flex items-center gap-3.5 rounded-full bg-[#111318] px-3 py-2 text-white shadow-[0_12px_32px_-12px_rgba(0,0,0,0.5)] transition-transform duration-200 dark:bg-[#EAECEF] dark:text-[#0B0C0E]"
          >
            <button
              type="button"
              onClick={() => onPlayTrack(currentTrack)}
              aria-label={isPlaying ? `Pause ${currentTrack.title}` : `Play ${currentTrack.title}`}
              className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full border border-white/20 bg-black/20 dark:border-black/15"
            >
              <CoverArt
                src={upgradeArtworkToHd(currentTrack.artworkUrl)}
                alt={currentTrack.title}
                className="h-full w-full rounded-full"
                iconSize={18}
              />
              {isPlaying && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white">
                  <EqualizerBars playing={true} size="sm" />
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => onPlayTrack(currentTrack)}
              className="min-w-0 flex-1 text-left"
            >
              <p className="truncate text-sm font-bold leading-snug text-white dark:text-[#0B0C0E]">
                {currentTrack.title}
              </p>
              <p className="mt-0.5 truncate text-xs font-medium text-white/75 dark:text-[#4B5058]">
                {currentTrack.artist} ·{' '}
                <span className="font-mono-tabular">{formatDuration(currentTrack.duration)}</span>
              </p>
            </button>

            <div className="relative shrink-0 pr-1" data-queue-row-menu>
              <button
                type="button"
                onClick={() =>
                  setOpenMenuId((cur) => (cur === `cur:${currentTrack.id}` ? null : `cur:${currentTrack.id}`))
                }
                aria-label={`More actions for ${currentTrack.title}`}
                className="flex h-9 w-9 items-center justify-center rounded-full text-white/90 hover:bg-white/15 dark:text-[#0B0C0E] dark:hover:bg-black/10"
              >
                <MoreVertical size={18} />
              </button>
              {openMenuId === `cur:${currentTrack.id}` && (
                <div className="animate-popup-in absolute right-0 top-full z-40 mt-1 w-44 rounded-xl border border-line-strong bg-panel p-1.5 text-ink shadow-2xl">
                  <button
                    type="button"
                    onClick={() => {
                      onToggleLike(currentTrack);
                      setOpenMenuId(null);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold hover:bg-surface"
                  >
                    <Heart
                      size={14}
                      fill={likedIds.has(currentTrack.id) ? 'currentColor' : 'none'}
                      className={likedIds.has(currentTrack.id) ? 'text-accent' : 'text-ink-muted'}
                    />
                    <span>{likedIds.has(currentTrack.id) ? 'Remove from Liked' : 'Save to Liked'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Up Next Tracks */}
        {filteredQueue.length === 0 ? (
          <div className="rounded-2xl border border-line bg-panel px-4 py-6 text-center text-xs font-medium text-ink-muted">
            {queue.length === 0
              ? 'No songs queued up next — tap any suggested track below.'
              : 'No tracks in queue matched this filter.'}
          </div>
        ) : (
          <div className="space-y-1">
            {filteredQueue.map((track, filteredIdx) => {
              const originalIndex = queue.indexOf(track);
              const rowKey = `${track.id}-${filteredIdx}`;
              const menuOpen = openMenuId === rowKey;
              return (
                <div
                  key={rowKey}
                  className={`group relative flex items-center gap-3.5 rounded-2xl px-2.5 py-2 transition-colors hover:bg-surface/65 ${
                    menuOpen ? 'z-30' : 'z-0'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onPlayTrack(track)}
                    aria-label={`Play ${track.title}`}
                    className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-line bg-surface"
                  >
                    <CoverArt
                      src={upgradeArtworkToHd(track.artworkUrl)}
                      alt={track.title}
                      className="h-full w-full"
                      iconSize={16}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => onPlayTrack(track)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="truncate text-sm font-bold text-ink">{track.title}</p>
                    <p className="mt-0.5 truncate text-xs font-medium text-ink-muted">
                      {track.artist} ·{' '}
                      <span className="font-mono-tabular">{formatDuration(track.duration)}</span>
                    </p>
                  </button>

                  {canReorder && originalIndex >= 0 && (
                    <div className="hidden items-center gap-0.5 sm:flex sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                      {!inRoom && (
                        <>
                          <button
                            type="button"
                            disabled={originalIndex === 0}
                            onClick={() => onMoveQueueItem(originalIndex, originalIndex - 1)}
                            aria-label={`Move ${track.title} up`}
                            className="flex h-7 w-7 items-center justify-center rounded-full text-ink-muted hover:bg-surface hover:text-ink disabled:opacity-30"
                          >
                            <ArrowUp size={13} />
                          </button>
                          <button
                            type="button"
                            disabled={originalIndex === queue.length - 1}
                            onClick={() => onMoveQueueItem(originalIndex, originalIndex + 1)}
                            aria-label={`Move ${track.title} down`}
                            className="flex h-7 w-7 items-center justify-center rounded-full text-ink-muted hover:bg-surface hover:text-ink disabled:opacity-30"
                          >
                            <ArrowDown size={13} />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoveQueueItem(track.id, originalIndex)}
                        aria-label={`Remove ${track.title} from queue`}
                        className="flex h-7 w-7 items-center justify-center rounded-full text-ink-muted hover:bg-surface hover:text-accent"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}

                  <div className="relative shrink-0" data-queue-row-menu>
                    <button
                      type="button"
                      onClick={() => setOpenMenuId((cur) => (cur === rowKey ? null : rowKey))}
                      aria-label={`Options for ${track.title}`}
                      className="flex h-9 w-9 items-center justify-center rounded-full text-ink-muted hover:bg-surface hover:text-ink"
                    >
                      <MoreVertical size={17} />
                    </button>
                    {menuOpen && (
                      <div className="animate-popup-in absolute right-0 top-full z-40 mt-1 w-44 rounded-xl border border-line-strong bg-panel p-1.5 shadow-2xl">
                        <button
                          type="button"
                          onClick={() => {
                            onPlayTrack(track);
                            setOpenMenuId(null);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-ink hover:bg-surface"
                        >
                          <span>Play now</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onToggleLike(track);
                            setOpenMenuId(null);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-ink hover:bg-surface"
                        >
                          <Heart
                            size={14}
                            fill={likedIds.has(track.id) ? 'currentColor' : 'none'}
                            className={likedIds.has(track.id) ? 'text-accent' : 'text-ink-muted'}
                          />
                          <span>{likedIds.has(track.id) ? 'Unlike' : 'Save to Liked'}</span>
                        </button>
                        {canReorder && originalIndex >= 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              onRemoveQueueItem(track.id, originalIndex);
                              setOpenMenuId(null);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-ink hover:bg-surface"
                          >
                            <Trash2 size={14} className="text-ink-muted" />
                            <span>Remove from queue</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Suggested Section (Matches Photo 1) */}
        {filteredSuggested.length > 0 && (
          <section className="mt-6 pt-2">
            <h3 className="font-display mb-3 px-2 text-xl font-bold tracking-tight text-ink">
              Suggested
            </h3>
            <div className="space-y-1">
              {filteredSuggested.map((track) => {
                const sKey = `sug-${track.id}`;
                const sOpen = openMenuId === sKey;
                return (
                  <div
                    key={sKey}
                    className={`relative flex items-center gap-3.5 rounded-2xl px-2.5 py-2 transition-colors hover:bg-surface/65 ${
                      sOpen ? 'z-30' : 'z-0'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onPlayTrack(track)}
                      aria-label={`Play ${track.title}`}
                      className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-line bg-surface"
                    >
                      <CoverArt
                        src={upgradeArtworkToHd(track.artworkUrl)}
                        alt={track.title}
                        className="h-full w-full"
                        iconSize={16}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => onPlayTrack(track)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-sm font-bold text-ink">{track.title}</p>
                      <p className="mt-0.5 truncate text-xs font-medium text-ink-muted">
                        {track.artist} ·{' '}
                        <span className="font-mono-tabular">{formatDuration(track.duration)}</span>
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => onAddToQueue(track)}
                      aria-label={`Add ${track.title} to queue`}
                      title="Add to queue"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-surface hover:text-ink"
                    >
                      <Plus size={16} />
                    </button>

                    <div className="relative shrink-0" data-queue-row-menu>
                      <button
                        type="button"
                        onClick={() => setOpenMenuId((cur) => (cur === sKey ? null : sKey))}
                        aria-label={`Options for ${track.title}`}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-ink-muted hover:bg-surface hover:text-ink"
                      >
                        <MoreVertical size={17} />
                      </button>
                      {sOpen && (
                        <div className="animate-popup-in absolute right-0 top-full z-40 mt-1 w-44 rounded-xl border border-line-strong bg-panel p-1.5 shadow-2xl">
                          <button
                            type="button"
                            onClick={() => {
                              onAddToQueue(track);
                              setOpenMenuId(null);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-ink hover:bg-surface"
                          >
                            <Plus size={14} className="text-ink-muted" />
                            <span>Add to queue</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onToggleLike(track);
                              setOpenMenuId(null);
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-ink hover:bg-surface"
                          >
                            <Heart
                              size={14}
                              fill={likedIds.has(track.id) ? 'currentColor' : 'none'}
                              className={likedIds.has(track.id) ? 'text-accent' : 'text-ink-muted'}
                            />
                            <span>{likedIds.has(track.id) ? 'Unlike' : 'Save to Liked'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Bottom Floating Dock matching Photo 1: [Sleep Timer | Shuffle | Repeat] + Collapse Chevron */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex items-center justify-center gap-3 bg-gradient-to-t from-canvas via-canvas/88 to-transparent px-5 pt-7 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
        <div
          ref={sleepMenuRef}
          className="pointer-events-auto relative flex h-14 items-center gap-1 rounded-full border border-line-strong bg-panel/92 px-3 shadow-[0_14px_36px_-8px_rgba(0,0,0,0.72)] backdrop-blur-xl"
        >
          <button
            type="button"
            onClick={() => setSleepMenuOpen((prev) => !prev)}
            aria-label="Sleep timer"
            aria-expanded={sleepMenuOpen}
            className={`flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 transition-all active:scale-95 ${
              sleepTimerMinutes !== null
                ? 'bg-accent-soft text-accent'
                : 'text-ink hover:bg-surface'
            }`}
          >
            <Moon size={19} />
            {sleepTimerMinutes !== null && (
              <span className="font-mono-tabular text-xs font-bold">
                {formatSleepTimerCountdown(sleepTimerRemainingSec)}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label={shuffle ? 'Disable shuffle' : 'Enable shuffle'}
            aria-pressed={shuffle}
            className={`flex h-11 w-11 items-center justify-center rounded-full transition-all active:scale-95 ${
              shuffle ? 'bg-accent-soft text-accent' : 'text-ink hover:bg-surface'
            }`}
          >
            <Shuffle size={19} />
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label={`Repeat mode: ${repeatMode}`}
            className={`flex h-11 w-11 items-center justify-center rounded-full transition-all active:scale-95 ${
              repeatMode !== 'off' ? 'bg-accent-soft text-accent' : 'text-ink hover:bg-surface'
            }`}
          >
            {repeatMode === 'one' ? <Repeat1 size={19} /> : <Repeat size={19} />}
          </button>

          {sleepMenuOpen && (
            <div
              role="menu"
              aria-label="Sleep timer presets"
              className="animate-popup-in absolute bottom-full left-0 mb-3 w-44 rounded-2xl border border-line-strong bg-panel p-2 shadow-2xl"
            >
              <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-ink-subtle">
                Sleep Timer
              </p>
              {SLEEP_TIMER_PRESETS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => {
                    onSetSleepTimer(sleepTimerMinutes === mins ? null : mins);
                    setSleepMenuOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-semibold ${
                    sleepTimerMinutes === mins
                      ? 'bg-accent-soft text-accent'
                      : 'text-ink hover:bg-surface'
                  }`}
                >
                  <span>{mins} min</span>
                  {sleepTimerMinutes === mins && <span>On</span>}
                </button>
              ))}
              {sleepTimerMinutes !== null && (
                <button
                  type="button"
                  onClick={() => {
                    onSetSleepTimer(null);
                    setSleepMenuOpen(false);
                  }}
                  className="mt-1 flex w-full items-center rounded-lg px-2.5 py-2 text-xs font-semibold text-accent hover:bg-surface"
                >
                  Turn off timer
                </button>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Collapse queue"
          className="pointer-events-auto flex h-14 w-16 items-center justify-center rounded-2xl border border-line-strong bg-panel/92 text-ink shadow-[0_14px_36px_-8px_rgba(0,0,0,0.72)] backdrop-blur-xl transition-transform active:scale-95 hover:bg-surface"
        >
          <ChevronDown size={22} />
        </button>
      </div>
    </div>
  );
});
