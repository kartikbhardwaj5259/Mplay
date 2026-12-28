import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeProgressPercent,
  formatRemainingSeconds,
  getNextRepeatMode,
  resolveNextSoloTrack,
  shouldIgnoreGlobalShortcut,
} from './playback';
import type { Track } from '../types/music';

function makeTrack(id: string, title = `Track ${id}`): Track {
  return {
    id,
    source: 'audius',
    sourceId: id,
    title,
    artist: 'Artist',
    genre: 'Electronic',
    duration: 180,
    artworkUrl: '',
    streamUrl: '',
    downloadUrl: '',
    downloadable: true,
    isPreview: false,
    fileExt: 'mp3',
  };
}

test('getNextRepeatMode cycles off -> all -> one -> off', () => {
  assert.equal(getNextRepeatMode('off'), 'all');
  assert.equal(getNextRepeatMode('all'), 'one');
  assert.equal(getNextRepeatMode('one'), 'off');
});

test('computeProgressPercent clamps safely and handles invalid duration', () => {
  assert.equal(computeProgressPercent(45, 180), 25);
  assert.equal(computeProgressPercent(250, 180), 100);
  assert.equal(computeProgressPercent(-10, 180), 0);
  assert.equal(computeProgressPercent(10, 0), 0);
});

test('formatRemainingSeconds returns non-negative remaining seconds', () => {
  assert.equal(formatRemainingSeconds(30, 180), 150);
  assert.equal(formatRemainingSeconds(200, 180), 0);
  assert.equal(formatRemainingSeconds(-5, 100), 100);
});

test('resolveNextSoloTrack honors repeat-one on natural end but skips on manual skip', () => {
  const a = makeTrack('a');
  const b = makeTrack('b');
  const natural = resolveNextSoloTrack({
    currentTrack: a,
    queue: [b],
    history: [],
    repeatMode: 'one',
    shuffle: false,
    isManualSkip: false,
  });
  assert.equal(natural.action, 'repeat-one');
  assert.equal(natural.nextTrack?.id, 'a');

  const manual = resolveNextSoloTrack({
    currentTrack: a,
    queue: [b],
    history: [],
    repeatMode: 'one',
    shuffle: false,
    isManualSkip: true,
  });
  assert.equal(manual.action, 'play');
  assert.equal(manual.nextTrack?.id, 'b');
  assert.equal(manual.remainingQueue.length, 0);
});

test('resolveNextSoloTrack supports shuffle and repeat-all wrap around', () => {
  const a = makeTrack('a');
  const b = makeTrack('b');
  const c = makeTrack('c');

  const shuffled = resolveNextSoloTrack({
    currentTrack: a,
    queue: [b, c],
    history: [],
    repeatMode: 'off',
    shuffle: true,
    isManualSkip: true,
    randomFn: () => 0.9,
  });
  assert.equal(shuffled.nextTrack?.id, 'c');
  assert.deepEqual(shuffled.remainingQueue.map((t) => t.id), ['b']);

  const wrapped = resolveNextSoloTrack({
    currentTrack: c,
    queue: [],
    history: [b, a],
    repeatMode: 'all',
    shuffle: false,
    isManualSkip: false,
  });
  assert.equal(wrapped.action, 'play');
  assert.equal(wrapped.nextTrack?.id, 'a');
  assert.deepEqual(wrapped.remainingQueue.map((t) => t.id), ['b', 'c']);
});

test('shouldIgnoreGlobalShortcut ignores form inputs and contentEditable elements', () => {
  assert.equal(shouldIgnoreGlobalShortcut({ tagName: 'INPUT' } as unknown as EventTarget), true);
  assert.equal(shouldIgnoreGlobalShortcut({ tagName: 'textarea' } as unknown as EventTarget), true);
  assert.equal(shouldIgnoreGlobalShortcut({ tagName: 'DIV', isContentEditable: true } as unknown as EventTarget), true);
  assert.equal(shouldIgnoreGlobalShortcut({ tagName: 'BUTTON', isContentEditable: false } as unknown as EventTarget), false);
});
