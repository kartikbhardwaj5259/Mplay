import { useSyncExternalStore } from 'react';

export interface PlaybackClockSnapshot {
  currentTime: number;
  duration: number;
  bufferedSeconds: number;
}

let state: PlaybackClockSnapshot = {
  currentTime: 0,
  duration: 0,
  bufferedSeconds: 0,
};

const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

export function getPlaybackClockSnapshot(): PlaybackClockSnapshot {
  return state;
}

export function subscribePlaybackClock(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setPlaybackClockTime(rawTime: number): void {
  const next = Number.isFinite(rawTime) && rawTime >= 0 ? rawTime : 0;
  // Quantize small sub-0.2s jitter to avoid unnecessary paints while keeping progress crisp
  if (next === state.currentTime) return;
  if (next > 0 && Math.abs(next - state.currentTime) < 0.18) return;
  state = { ...state, currentTime: next };
  emit();
}

export function setPlaybackClockDuration(rawDuration: number): void {
  const next = Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration : 0;
  if (Math.abs(next - state.duration) < 0.25) return;
  state = { ...state, duration: next };
  emit();
}

export function setPlaybackClockBuffered(rawBuffered: number): void {
  const next = Number.isFinite(rawBuffered) && rawBuffered >= 0 ? rawBuffered : 0;
  if (Math.abs(next - state.bufferedSeconds) < 0.5 && !(next === 0 && state.bufferedSeconds !== 0)) {
    return;
  }
  state = { ...state, bufferedSeconds: next };
  emit();
}

export function resetPlaybackClock(nextDuration = 0): void {
  const cleanDur = Number.isFinite(nextDuration) && nextDuration > 0 ? nextDuration : 0;
  if (state.currentTime === 0 && state.duration === cleanDur && state.bufferedSeconds === 0) {
    return;
  }
  state = {
    currentTime: 0,
    duration: cleanDur,
    bufferedSeconds: 0,
  };
  emit();
}

export function usePlaybackClock(): PlaybackClockSnapshot {
  return useSyncExternalStore(
    subscribePlaybackClock,
    getPlaybackClockSnapshot,
    getPlaybackClockSnapshot,
  );
}
