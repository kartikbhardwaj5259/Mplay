import type { Track } from '../types/music';

export type RepeatMode = 'off' | 'all' | 'one';
export type VisualizerMode = 'bars' | 'wave' | 'mirror';

export function getNextRepeatMode(current: RepeatMode): RepeatMode {
  if (current === 'off') return 'all';
  if (current === 'all') return 'one';
  return 'off';
}

export function computeProgressPercent(currentTime: number, duration: number): number {
  if (!Number.isFinite(currentTime) || !Number.isFinite(duration) || duration <= 0) {
    return 0;
  }
  return Math.min(100, Math.max(0, (currentTime / duration) * 100));
}

export function formatRemainingSeconds(currentTime: number, duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0) return 0;
  const safeCurrent = Number.isFinite(currentTime) && currentTime > 0 ? currentTime : 0;
  return Math.max(0, duration - safeCurrent);
}

export interface NextSoloTrackResult {
  action: 'play' | 'repeat-one' | 'stop';
  nextTrack: Track | null;
  remainingQueue: Track[];
}

export function resolveNextSoloTrack(params: {
  currentTrack: Track | null;
  queue: Track[];
  history: Track[];
  repeatMode: RepeatMode;
  shuffle: boolean;
  isManualSkip: boolean;
  randomFn?: () => number;
}): NextSoloTrackResult {
  const {
    currentTrack,
    queue,
    history,
    repeatMode,
    shuffle,
    isManualSkip,
    randomFn = Math.random,
  } = params;

  if (!isManualSkip && repeatMode === 'one' && currentTrack) {
    return { action: 'repeat-one', nextTrack: currentTrack, remainingQueue: queue };
  }

  if (queue.length > 0) {
    const idx = shuffle && queue.length > 1
      ? Math.min(queue.length - 1, Math.max(0, Math.floor(randomFn() * queue.length)))
      : 0;
    const nextTrack = queue[idx];
    const remainingQueue = queue.filter((_, i) => i !== idx);
    return { action: 'play', nextTrack, remainingQueue };
  }

  if (repeatMode === 'all' && (history.length > 0 || currentTrack)) {
    const pool = [...history].reverse();
    if (currentTrack) {
      pool.push(currentTrack);
    }
    const idx = shuffle && pool.length > 1
      ? Math.min(pool.length - 1, Math.max(0, Math.floor(randomFn() * pool.length)))
      : 0;
    const nextTrack = pool[idx];
    const remainingQueue = pool.filter((_, i) => i !== idx);
    return { action: 'play', nextTrack, remainingQueue };
  }

  return { action: 'stop', nextTrack: null, remainingQueue: [] };
}

export function shouldIgnoreGlobalShortcut(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: string; isContentEditable?: boolean; getAttribute?: (k: string) => string | null };
  const tag = (el.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (el.isContentEditable) return true;
  if (typeof el.getAttribute === 'function' && el.getAttribute('role') === 'textbox') return true;
  return false;
}
