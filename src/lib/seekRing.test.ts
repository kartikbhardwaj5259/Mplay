import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampProgress,
  getStrokeDashOffset,
  pointerToProgress,
  progressToCoords,
  progressToTime,
} from './seekRing';

test('clampProgress clamps finite bounds and handles NaN', () => {
  assert.equal(clampProgress(-0.5), 0);
  assert.equal(clampProgress(0.42), 0.42);
  assert.equal(clampProgress(1.8), 1);
  assert.equal(clampProgress(Number.NaN), 0);
});

test('pointerToProgress maps cardinal positions clockwise from 12 o clock', () => {
  assert.ok(Math.abs(pointerToProgress(50, 50, 50, 10) - 0) < 1e-6);
  assert.ok(Math.abs(pointerToProgress(50, 50, 90, 50) - 0.25) < 1e-6);
  assert.ok(Math.abs(pointerToProgress(50, 50, 50, 90) - 0.5) < 1e-6);
  assert.ok(Math.abs(pointerToProgress(50, 50, 10, 50) - 0.75) < 1e-6);
  assert.equal(pointerToProgress(50, 50, 50, 50), 0);
});

test('progressToCoords matches cardinal ring coordinates', () => {
  const top = progressToCoords(0, 32, 32, 28);
  assert.ok(Math.abs(top.x - 32) < 1e-6 && Math.abs(top.y - 4) < 1e-6);

  const right = progressToCoords(0.25, 32, 32, 28);
  assert.ok(Math.abs(right.x - 60) < 1e-6 && Math.abs(right.y - 32) < 1e-6);

  const bottom = progressToCoords(0.5, 32, 32, 28);
  assert.ok(Math.abs(bottom.x - 32) < 1e-6 && Math.abs(bottom.y - 60) < 1e-6);

  const left = progressToCoords(0.75, 32, 32, 28);
  assert.ok(Math.abs(left.x - 4) < 1e-6 && Math.abs(left.y - 32) < 1e-6);
});

test('progressToTime and getStrokeDashOffset scale linearly', () => {
  assert.equal(progressToTime(0.5, 200), 100);
  assert.equal(progressToTime(1.4, 180), 180);
  assert.equal(progressToTime(0.3, 0), 0);

  assert.equal(getStrokeDashOffset(0, 100), 100);
  assert.equal(getStrokeDashOffset(0.25, 100), 75);
  assert.equal(getStrokeDashOffset(1, 100), 0);
});
