import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GENRE_SECTIONS,
  mergeSeenTrackIds,
  pickMostFamousArtwork,
  pickQueryIndex,
  pickViralArtwork,
  rotateFreshTracks,
  seededShuffle,
} from './discovery';
import type { Track } from '../types/music';

function makeTrack(id: string): Track {
  return {
    id,
    source: 'jiosaavn',
    sourceId: id,
    title: `Track ${id}`,
    artist: `Artist ${id}`,
    genre: 'Bollywood',
    duration: 210,
    artworkUrl: '',
    streamUrl: '',
    downloadUrl: '',
    downloadable: false,
    isPreview: false,
    fileExt: 'm4a',
  };
}

test('GENRE_SECTIONS has multiples of 4 balanced genre sections', () => {
  assert.ok(GENRE_SECTIONS.length >= 8);
  assert.equal(GENRE_SECTIONS.length % 4, 0);
  const ids = new Set(GENRE_SECTIONS.map((g) => g.id));
  assert.equal(ids.size, GENRE_SECTIONS.length);
});

test('pickQueryIndex wraps cleanly within pool length', () => {
  assert.equal(pickQueryIndex(0, 4), 0);
  assert.equal(pickQueryIndex(5, 4), 1);
  assert.equal(pickQueryIndex(-3, 4), 3);
  assert.equal(pickQueryIndex(10, 0), 0);
});

test('seededShuffle produces deterministic order per seed and changes across seeds', () => {
  const items = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  assert.deepEqual(seededShuffle(items, 42), seededShuffle(items, 42));
  assert.notDeepEqual(seededShuffle(items, 42), seededShuffle(items, 43));
});

test('rotateFreshTracks puts unseen songs ahead of previously suggested songs', () => {
  const pool = ['1', '2', '3', '4', '5', '6'].map(makeTrack);
  const rotated = rotateFreshTracks({
    tracks: pool,
    seenIds: new Set(['1', '2', '3']),
    seed: 101,
    limit: 4,
  });

  const ids = rotated.map((t) => t.id);
  assert.equal(ids.length, 4);
  // First 3 results must all be the unseen songs 4, 5, 6
  assert.deepEqual(ids.slice(0, 3).sort(), ['4', '5', '6']);
});

test('mergeSeenTrackIds prepends newly shown IDs, deduplicates, and caps length', () => {
  const merged = mergeSeenTrackIds(['old1', 'old2', 'old3'], ['new1', 'old2', 'new2'], 4);
  assert.deepEqual(merged, ['new1', 'old2', 'new2', 'old1']);
});

test('pickMostFamousArtwork selects the highest playCount track with valid HTTPS artwork and avoids duplicates', () => {
  const low: Track = {
    ...makeTrack('low'),
    artworkUrl: 'https://c.saavncdn.com/low.jpg',
    playCount: 500_000,
  };
  const famous: Track = {
    ...makeTrack('famous'),
    title: 'Kesariya',
    artist: 'Arijit Singh',
    artworkUrl: 'https://c.saavncdn.com/kesariya.jpg',
    playCount: 90_000_000,
  };
  const secondBest: Track = {
    ...makeTrack('second'),
    artworkUrl: 'https://c.saavncdn.com/second.jpg',
    playCount: 40_000_000,
  };
  const noArt: Track = {
    ...makeTrack('noart'),
    artworkUrl: '',
    playCount: 200_000_000,
  };

  const first = pickMostFamousArtwork('Bollywood', [low, noArt, famous, secondBest]);
  assert.deepEqual(first, {
    genre: 'Bollywood',
    artworkUrl: 'https://c.saavncdn.com/kesariya.jpg',
    title: 'Kesariya',
    artist: 'Arijit Singh',
  });

  const deduped = pickMostFamousArtwork(
    'Hindi Pop',
    [low, famous, secondBest],
    new Set(['https://c.saavncdn.com/kesariya.jpg'])
  );
  assert.equal(deduped?.artworkUrl, 'https://c.saavncdn.com/second.jpg');
});

test('pickViralArtwork rotates across top viral songs and avoids previously shown and reused covers', () => {
  const viral1: Track = { ...makeTrack('v1'), artworkUrl: 'https://c.saavncdn.com/v1.jpg', playCount: 90_000 };
  const viral2: Track = { ...makeTrack('v2'), artworkUrl: 'https://c.saavncdn.com/v2.jpg', playCount: 80_000 };
  const viral3: Track = { ...makeTrack('v3'), artworkUrl: 'https://c.saavncdn.com/v3.jpg', playCount: 70_000 };
  const obscure: Track = { ...makeTrack('o1'), artworkUrl: 'https://c.saavncdn.com/o1.jpg', playCount: 500 };

  const picked0 = pickViralArtwork({
    genre: 'Punjabi',
    tracks: [obscure, viral2, viral1, viral3],
    seed: 0,
    topPoolSize: 3,
  });
  const picked1 = pickViralArtwork({
    genre: 'Punjabi',
    tracks: [obscure, viral2, viral1, viral3],
    seed: 1,
    topPoolSize: 3,
  });
  assert.equal(picked0?.artworkUrl, 'https://c.saavncdn.com/v1.jpg');
  assert.equal(picked1?.artworkUrl, 'https://c.saavncdn.com/v2.jpg');

  // Exclude v1 and mark v2 as used by another genre -> must pick v3 (still viral, never obscure)
  const freshPick = pickViralArtwork({
    genre: 'Punjabi',
    tracks: [obscure, viral1, viral2, viral3],
    seed: 0,
    topPoolSize: 3,
    usedArtworkUrls: new Set(['https://c.saavncdn.com/v2.jpg']),
    excludeArtworkUrls: new Set(['https://c.saavncdn.com/v1.jpg']),
  });
  assert.equal(freshPick?.artworkUrl, 'https://c.saavncdn.com/v3.jpg');
});


