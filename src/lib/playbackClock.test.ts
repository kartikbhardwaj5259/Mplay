import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getPlaybackClockSnapshot,
  resetPlaybackClock,
  setPlaybackClockBuffered,
  setPlaybackClockDuration,
  setPlaybackClockTime,
  subscribePlaybackClock,
} from './playbackClock.ts';

test('playbackClock tracks time, duration, buffer and resets cleanly', () => {
  resetPlaybackClock(0);
  let notifications = 0;
  const unsub = subscribePlaybackClock(() => {
    notifications += 1;
  });

  setPlaybackClockDuration(180);
  assert.equal(getPlaybackClockSnapshot().duration, 180);

  setPlaybackClockTime(12.5);
  assert.equal(getPlaybackClockSnapshot().currentTime, 12.5);

  // Tiny jitter (<0.18s) should not churn subscribers
  const prevNotifications = notifications;
  setPlaybackClockTime(12.55);
  assert.equal(notifications, prevNotifications);

  setPlaybackClockTime(13.0);
  assert.equal(getPlaybackClockSnapshot().currentTime, 13.0);

  setPlaybackClockBuffered(48);
  assert.equal(getPlaybackClockSnapshot().bufferedSeconds, 48);

  resetPlaybackClock(0);
  assert.deepEqual(getPlaybackClockSnapshot(), {
    currentTime: 0,
    duration: 0,
    bufferedSeconds: 0,
  });

  unsub();
});
