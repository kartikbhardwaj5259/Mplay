import type { Track } from '../types/music.ts';

export type AudioEngineKind = 'youtube' | 'html-audio' | 'none';

/**
 * Ensures only one playback engine owns a track at any time so YouTube IFrame
 * and the <audio> element can never overlap or blend audio.
 */
export function getActiveAudioEngine(track: Pick<Track, 'source'> | null | undefined): AudioEngineKind {
  if (!track) return 'none';
  return track.source === 'youtube' ? 'youtube' : 'html-audio';
}

/**
 * Guards async stream resolution and handoff callbacks against stale track switches.
 */
export function shouldApplyPlaybackEpoch(params: {
  requestEpoch: number;
  currentEpoch: number;
  requestedTrackId: string;
  activeTrackId: string | null | undefined;
}): boolean {
  if (params.requestEpoch !== params.currentEpoch) return false;
  if (!params.activeTrackId) return false;
  return params.requestedTrackId === params.activeTrackId;
}

export type AudioPauseDecision = 'accept-external-pause' | 'ignore' | 'recover-playback';

/**
 * Prevents mobile browsers / WebViews from falsely stopping playback when `<audio>`
 * emits transient `pause` events during background tab switches, buffering, or
 * audio-focus glitches. Explicit OS/lockscreen pauses arrive via MediaSession / Native actions.
 */
export function classifyAudioPauseEvent(params: {
  inRoom: boolean;
  expectedPlaying: boolean;
  hasStarted: boolean;
  currentTime: number;
  seeking: boolean;
  ended: boolean;
  hasCurrentSrc: boolean;
  readyState: number;
  suppressedUntilMs: number;
  nowMs: number;
  visibilityState: string;
}): AudioPauseDecision {
  if (!params.expectedPlaying || params.ended || !params.hasCurrentSrc) {
    return 'ignore';
  }
  if (params.nowMs < params.suppressedUntilMs || params.seeking) {
    return 'ignore';
  }
  if (params.inRoom) {
    return 'recover-playback';
  }
  // In background or while still buffering (`readyState < 3`), never let `<audio>` silently pause
  if (params.visibilityState === 'hidden' || params.readyState < 3 || !params.hasStarted || params.currentTime <= 1.2) {
    return 'recover-playback';
  }
  return 'accept-external-pause';
}

export type PlaybackErrorRecoveryAction = 'retry-stream' | 'advance-next' | 'stop';

export function resolvePlaybackErrorAction(params: {
  retryCount: number;
  maxRetries: number;
  hasNextTrack: boolean;
  autoplayEnabled: boolean;
}): PlaybackErrorRecoveryAction {
  if (params.retryCount < params.maxRetries) {
    return 'retry-stream';
  }
  if (params.hasNextTrack || params.autoplayEnabled) {
    return 'advance-next';
  }
  return 'stop';
}

function normalizeMatchTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !['official', 'audio', 'video', 'lyrics', 'song', 'hd'].includes(token));
}

/**
 * Checks whether a JioSaavn/direct-audio candidate is genuinely the same song before
 * handing off a playing YouTube track in the background.
 */
export function isSafeAudioHandoffMatch(
  sourceTrack: Pick<Track, 'title' | 'artist' | 'duration'>,
  candidateTrack: Pick<Track, 'title' | 'artist' | 'duration'>
): boolean {
  const sourceTitleTokens = normalizeMatchTokens(sourceTrack.title);
  const candidateTitleTokens = new Set(normalizeMatchTokens(candidateTrack.title));
  if (sourceTitleTokens.length === 0 || candidateTitleTokens.size === 0) {
    return false;
  }

  let matchedWords = 0;
  for (const token of sourceTitleTokens) {
    if (candidateTitleTokens.has(token)) {
      matchedWords += 1;
    }
  }
  const overlapRatio = matchedWords / sourceTitleTokens.length;
  if (overlapRatio < 0.5) {
    return false;
  }

  if (sourceTrack.duration > 0 && candidateTrack.duration > 0) {
    const diff = Math.abs(sourceTrack.duration - candidateTrack.duration);
    if (diff > Math.max(45, sourceTrack.duration * 0.35)) {
      return false;
    }
  }
  return true;
}

export function shouldAttemptYoutubeBackgroundHandoff(params: {
  inRoom: boolean;
  isPlaying: boolean;
  trackSource: Track['source'] | undefined;
  visibilityState: string;
  alreadyAttemptedForTrack: boolean;
}): boolean {
  return (
    !params.inRoom &&
    params.isPlaying &&
    params.trackSource === 'youtube' &&
    params.visibilityState === 'hidden' &&
    !params.alreadyAttemptedForTrack
  );
}

export function clampSeekSeconds(seconds: number, maxDuration: number): number {
  if (!Number.isFinite(seconds)) return 0;
  const safeMax = Number.isFinite(maxDuration) && maxDuration > 0 ? maxDuration : Number.MAX_SAFE_INTEGER;
  return Math.min(safeMax, Math.max(0, seconds));
}

export type WatchdogAction = 'none' | 'resume-play' | 'recover-buffer';

export function evaluateWatchdogAction(params: {
  isPlaying: boolean;
  engine: AudioEngineKind;
  audioPaused: boolean;
  audioEnded: boolean;
  audioSeeking: boolean;
  hasSrc: boolean;
  readyState: number;
  currentTime: number;
  lastObservedTime: number;
  stalledTicks: number;
  suppressedUntilMs: number;
  nowMs: number;
}): { action: WatchdogAction; nextStalledTicks: number } {
  if (
    !params.isPlaying ||
    params.engine !== 'html-audio' ||
    params.audioEnded ||
    params.audioSeeking ||
    !params.hasSrc ||
    params.nowMs < params.suppressedUntilMs
  ) {
    return { action: 'none', nextStalledTicks: 0 };
  }

  if (params.audioPaused) {
    if (params.readyState >= 2) {
      return { action: 'resume-play', nextStalledTicks: 0 };
    }
    const nextTicks = params.stalledTicks + 1;
    if (nextTicks >= 2) {
      return { action: 'recover-buffer', nextStalledTicks: 0 };
    }
    return { action: 'none', nextStalledTicks: nextTicks };
  }

  const progressed = Math.abs(params.currentTime - params.lastObservedTime) > 0.15;
  if (progressed) {
    return { action: 'none', nextStalledTicks: 0 };
  }

  const nextTicks = params.stalledTicks + 1;
  if (nextTicks >= 2 && params.readyState < 3) {
    return { action: 'recover-buffer', nextStalledTicks: 0 };
  }
  return { action: 'none', nextStalledTicks: nextTicks };
}

