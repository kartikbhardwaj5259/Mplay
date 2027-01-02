import test from 'node:test';
import assert from 'node:assert/strict';
import type { Track } from '../types/music';
import { computeQueueSummary, filterQueueTracks } from './queueFilters';

function makeTrack(id: string, duration: number, genre = 'Punjabi', playCount = 5_000_000): Track {
  return {
    id,
    source: 'youtube',
    sourceId: id,
    title: `Track ${id}`,
    artist: `Artist ${id}`,
    genre,
    duration,
    artworkUrl: '',
    streamUrl: '',
    downloadUrl: '',
    downloadable: false,
    isPreview: false,
    playCount,
    fileExt: 'm4a',
  };
}

test('computeQueueSummary totals current song plus upcoming queue', () => {
  const current = makeTrack('now', 166);
  const queue = [makeTrack('q1', 168), makeTrack('q2', 202)];
  const summary = computeQueueSummary(current, queue);
  assert.equal(summary.trackCount, 3);
  assert.equal(summary.totalDurationSec, 536);
  assert.equal(summary.subtitle, '3 tracks · 8:56');
});

test('filterQueueTracks returns all tracks for all and filters subsets safely', () => {
  const list = [
    makeTrack('1', 180, 'Punjabi', 12_000_000),
    makeTrack('2', 290, 'Indie', 200_000),
    makeTrack('3', 195, 'Electronic', 8_000_000),
  ];
  assert.equal(filterQueueTracks(list, 'all').length, 3);
  assert.ok(filterQueueTracks(list, 'deep-cuts').some((t) => t.id === '2'));
  assert.ok(filterQueueTracks(list, 'party').some((t) => t.id === '1'));
  assert.ok(filterQueueTracks(list, 'popular').some((t) => t.id === '1'));
});
