export const SLEEP_TIMER_PRESETS = [15, 30, 45, 60] as const;

export type SleepTimerMinutes = (typeof SLEEP_TIMER_PRESETS)[number];

export interface SleepTimerState {
  durationMinutes: SleepTimerMinutes | null;
  endsAt: number | null;
}

export const EMPTY_SLEEP_TIMER: SleepTimerState = {
  durationMinutes: null,
  endsAt: null,
};

export function isValidSleepTimerPreset(value: number): value is SleepTimerMinutes {
  return (SLEEP_TIMER_PRESETS as readonly number[]).includes(value);
}

export function createSleepTimer(minutes: SleepTimerMinutes, nowMs: number = Date.now()): SleepTimerState {
  return {
    durationMinutes: minutes,
    endsAt: nowMs + minutes * 60_000,
  };
}

export function getSleepTimerRemainingSec(state: SleepTimerState, nowMs: number = Date.now()): number {
  if (state.endsAt === null || !Number.isFinite(state.endsAt)) {
    return 0;
  }
  const diffMs = state.endsAt - nowMs;
  if (diffMs <= 0) return 0;
  return Math.ceil(diffMs / 1000);
}

export function isSleepTimerActive(state: SleepTimerState, nowMs: number = Date.now()): boolean {
  return state.endsAt !== null && state.durationMinutes !== null && getSleepTimerRemainingSec(state, nowMs) > 0;
}

export function isSleepTimerExpired(state: SleepTimerState, nowMs: number = Date.now()): boolean {
  return state.endsAt !== null && nowMs >= state.endsAt;
}

export function formatSleepTimerCountdown(remainingSec: number): string {
  if (!Number.isFinite(remainingSec) || remainingSec <= 0) return '0:00';
  const total = Math.ceil(remainingSec);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
