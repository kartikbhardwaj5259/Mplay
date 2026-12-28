import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterTracks,
  formatCompactCount,
  formatDuration,
  getInitials,
  normalizeRoomCode,
  recordHistoryEntry,
} from './format';
import type { Track } from '../types/music';

const sampleTracks: Track[] = [
  {
    id: '1',
    source: 'audius',
    sourceId: 'a1',
    title: 'Midnight Echo',
    artist: 'Kaito',
    genre: 'Electronic',
    duration: 215,
    artworkUrl: '',
    streamUrl: '',
    downloadUrl: '',
    downloadable: true,
    isPreview: false,
    fileExt: 'mp3',
  },
  {
    id: '2',
    source: 'itunes',
    sourceId: 'i2',
    title: 'Blue Note Waltz',
    artist: 'Maren Trio',
    genre: 'Jazz',
    duration: 30,
    artworkUrl: '',
    streamUrl: '',
    downloadUrl: '',
    downloadable: false,
    isPreview: true,
    fileExt: 'm4a',
  },
];

test('formatDuration handles seconds, minutes, hours, and invalid inputs', () => {
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(65), '1:05');
  assert.equal(formatDuration(3661), '1:01:01');
  assert.equal(formatDuration(-5), '0:00');
  assert.equal(formatDuration(Number.NaN), '0:00');
});

test('formatCompactCount formats thousands and millions cleanly', () => {
  assert.equal(formatCompactCount(0), '');
  assert.equal(formatCompactCount(420), '420');
  assert.equal(formatCompactCount(1500), '1.5K');
  assert.equal(formatCompactCount(2_350_000), '2.4M');
});

test('getInitials handles single, multi-word, and empty names', () => {
  assert.equal(getInitials(''), '?');
  assert.equal(getInitials('Aria'), 'AR');
  assert.equal(getInitials('Listener 574'), 'L5');
});

test('normalizeRoomCode trims, uppercases, and strips invalid characters', () => {
  assert.equal(normalizeRoomCode(' sr-lofi! '), 'SR-LOFI');
  assert.equal(normalizeRoomCode(''), '');
});

test('filterTracks matches title, artist, and genre case-insensitively', () => {
  assert.equal(filterTracks(sampleTracks, '').length, 2);
  assert.equal(filterTracks(sampleTracks, 'kaito')[0]?.id, '1');
  assert.equal(filterTracks(sampleTracks, 'jazz')[0]?.id, '2');
  assert.equal(filterTracks(sampleTracks, 'metal').length, 0);
});

test('recordHistoryEntry puts newest entry first, deduplicates track IDs, and caps length', () => {
  const first = recordHistoryEntry([], sampleTracks[0], 1000);
  const second = recordHistoryEntry(first, sampleTracks[1], 2000);
  assert.equal(second.length, 2);
  assert.equal(second[0]?.track.id, '2');

  const replayed = recordHistoryEntry(second, sampleTracks[0], 3000);
  assert.equal(replayed.length, 2);
  assert.equal(replayed[0]?.track.id, '1');
  assert.equal(replayed[0]?.playedAt, 3000);

  const capped = recordHistoryEntry(replayed, sampleTracks[1], 4000, 1);
  assert.equal(capped.length, 1);
  assert.equal(capped[0]?.track.id, '2');
});
