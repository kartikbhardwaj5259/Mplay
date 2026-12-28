import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY_SLEEP_TIMER,
  SLEEP_TIMER_PRESETS,
  createSleepTimer,
  formatSleepTimerCountdown,
  getSleepTimerRemainingSec,
  isSleepTimerActive,
  isSleepTimerExpired,
  isValidSleepTimerPreset,
} from './sleepTimer';

test('SLEEP_TIMER_PRESETS includes 15, 30, 45, and 60 minutes', () => {
  assert.deepEqual([...SLEEP_TIMER_PRESETS], [15, 30, 45, 60]);
  assert.equal(isValidSleepTimerPreset(15), true);
  assert.equal(isValidSleepTimerPreset(30), true);
  assert.equal(isValidSleepTimerPreset(45), true);
  assert.equal(isValidSleepTimerPreset(60), true);
  assert.equal(isValidSleepTimerPreset(10), false);
  assert.equal(isValidSleepTimerPreset(0), false);
});

test('createSleepTimer sets endsAt accurately relative to nowMs', () => {
  const now = 1_700_000_000_000;
  const timer = createSleepTimer(30, now);
  assert.equal(timer.durationMinutes, 30);
  assert.equal(timer.endsAt, now + 30 * 60_000);
  assert.equal(getSleepTimerRemainingSec(timer, now), 1800);
  assert.equal(isSleepTimerActive(timer, now), true);
  assert.equal(isSleepTimerExpired(timer, now), false);
});

test('getSleepTimerRemainingSec rounds up partial seconds and clamps at 0', () => {
  const now = 1_700_000_000_000;
  const timer = createSleepTimer(15, now);

  assert.equal(getSleepTimerRemainingSec(timer, now + 500), 900);
  assert.equal(getSleepTimerRemainingSec(timer, now + 1_100), 899);
  assert.equal(getSleepTimerRemainingSec(timer, now + 15 * 60_000), 0);
  assert.equal(getSleepTimerRemainingSec(timer, now + 16 * 60_000), 0);
  assert.equal(getSleepTimerRemainingSec(EMPTY_SLEEP_TIMER, now), 0);
});

test('isSleepTimerExpired detects exact and past deadline', () => {
  const now = 1_700_000_000_000;
  const timer = createSleepTimer(45, now);

  assert.equal(isSleepTimerExpired(timer, now + 45 * 60_000 - 1), false);
  assert.equal(isSleepTimerExpired(timer, now + 45 * 60_000), true);
  assert.equal(isSleepTimerExpired(timer, now + 46 * 60_000), true);
  assert.equal(isSleepTimerExpired(EMPTY_SLEEP_TIMER, now), false);
});

test('formatSleepTimerCountdown formats minutes and zero-padded seconds', () => {
  assert.equal(formatSleepTimerCountdown(3600), '60:00');
  assert.equal(formatSleepTimerCountdown(899), '14:59');
  assert.equal(formatSleepTimerCountdown(65), '1:05');
  assert.equal(formatSleepTimerCountdown(5), '0:05');
  assert.equal(formatSleepTimerCountdown(0), '0:00');
  assert.equal(formatSleepTimerCountdown(-12), '0:00');
});
