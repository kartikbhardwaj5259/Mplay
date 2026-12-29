import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyTopTracks,
  getDefaultClassificationMode,
  getTrackLengthBucket,
  getTrackMoodBucket,
} from './trackClassification';
import type { Track } from '../types/music';

function makeTrack(overrides: Partial<Track> & { id: string }): Track {
  return {
    source: 'jiosaavn',
    sourceId: overrides.id,
    title: `Song ${overrides.id}`,
    artist: `Artist ${overrides.id}`,
    genre: 'Bollywood',
    duration: 240,
    artworkUrl: '',
    streamUrl: '',
    downloadUrl: '',
    downloadable: false,
    isPreview: false,
    fileExt: 'm4a',
    ...overrides,
  };
}

test('getDefaultClassificationMode chooses genre when multiple genres exist and mood for single genre', () => {
  assert.equal(
    getDefaultClassificationMode([
      makeTrack({ id: '1', genre: 'Bollywood' }),
      makeTrack({ id: '2', genre: 'Punjabi' }),
    ]),
    'genre'
  );
  assert.equal(
    getDefaultClassificationMode([
      makeTrack({ id: '1', genre: 'Punjabi' }),
      makeTrack({ id: '2', genre: 'Punjabi' }),
    ]),
    'mood'
  );
});

test('classifyTopTracks groups by genre sorted by size descending', () => {
  const groups = classifyTopTracks(
    [
      makeTrack({ id: '1', genre: 'Punjabi' }),
      makeTrack({ id: '2', genre: 'Bollywood' }),
      makeTrack({ id: '3', genre: 'Bollywood' }),
      makeTrack({ id: '4', genre: 'Tamil' }),
    ],
    'genre'
  );
  assert.deepEqual(
    groups.map((g) => [g.label, g.tracks.length]),
    [
      ['Bollywood', 2],
      ['Punjabi', 1],
      ['Tamil', 1],
    ]
  );
});

test('getTrackMoodBucket and mood classification categorize romantic, party, chill, and featured', () => {
  const romantic = makeTrack({ id: '1', title: 'Tum Hi Ho', genre: 'Bollywood' });
  const party = makeTrack({ id: '2', title: 'Punjabi Party Dance Beat', genre: 'Punjabi' });
  const chill = makeTrack({ id: '3', title: 'Rainy Night Lo-Fi Remix', genre: 'Lo-Fi' });
  const other = makeTrack({ id: '4', title: 'Echoes of Dawn', genre: 'Pop' });

  assert.equal(getTrackMoodBucket(romantic), 'Romantic & Melodies');
  assert.equal(getTrackMoodBucket(party), 'Party & Upbeat');
  assert.equal(getTrackMoodBucket(chill), 'Chill & Soulful');
  assert.equal(getTrackMoodBucket(other), 'Featured Picks');

  const groups = classifyTopTracks([other, chill, party, romantic], 'mood');
  assert.deepEqual(
    groups.map((g) => g.label),
    ['Romantic & Melodies', 'Party & Upbeat', 'Chill & Soulful', 'Featured Picks']
  );
});

test('classifyTopTracks groups by length and popularity tiers cleanly', () => {
  const short = makeTrack({ id: '1', duration: 150, playCount: 100 });
  const mid = makeTrack({ id: '2', duration: 250, playCount: 5000 });
  const long = makeTrack({ id: '3', duration: 400, playCount: 90000 });

  assert.equal(getTrackLengthBucket(short), 'Quick Listens (Under 3:30)');
  assert.equal(getTrackLengthBucket(mid), 'Standard Hits (3:30 – 5:15)');
  assert.equal(getTrackLengthBucket(long), 'Extended Sessions (Over 5:15)');

  const lengthGroups = classifyTopTracks([long, mid, short], 'length');
  assert.deepEqual(
    lengthGroups.map((g) => [g.label, g.tracks[0].id]),
    [
      ['Quick Listens (Under 3:30)', '1'],
      ['Standard Hits (3:30 – 5:15)', '2'],
      ['Extended Sessions (Over 5:15)', '3'],
    ]
  );

  const hitGroups = classifyTopTracks([short, mid, long], 'hits');
  assert.deepEqual(
    hitGroups.map((g) => [g.label, g.tracks[0].id]),
    [
      ['Mega Hits', '3'],
      ['Popular Favorites', '2'],
      ['Rising Picks', '1'],
    ]
  );
});

test('chunkTracksIntoColumns groups tracks into vertical stacks of 5', async () => {
  const { chunkTracksIntoColumns } = await import('./trackClassification');
  const twelve = Array.from({ length: 12 }, (_, idx) => makeTrack({ id: String(idx + 1) }));
  const columns = chunkTracksIntoColumns(twelve, 5);
  assert.equal(columns.length, 3);
  assert.deepEqual(
    columns.map((col) => col.map((t) => t.id)),
    [
      ['1', '2', '3', '4', '5'],
      ['6', '7', '8', '9', '10'],
      ['11', '12'],
    ]
  );
  assert.deepEqual(chunkTracksIntoColumns([], 5), []);
});
