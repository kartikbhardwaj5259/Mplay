import test from 'node:test';
import assert from 'node:assert/strict';
import type { Track } from '../types/music.ts';
import {
  buildArtistProfileFallback,
  extractSearchArtists,
  formatListenerMetric,
  getPrimaryArtistName,
  normalizeArtistProfileData,
  parseArtistNames,
  sanitizeArtistBio,
} from './artistProfile.ts';

function makeTrack(overrides: Partial<Track> = {}): Track {
  return {
    id: overrides.id ?? 'jiosaavn:abc1',
    source: overrides.source ?? 'jiosaavn',
    sourceId: overrides.sourceId ?? 'abc1',
    title: overrides.title ?? 'Tum Hi Ho',
    artist: overrides.artist ?? 'Arijit Singh',
    album: overrides.album ?? 'Aashiqui 2',
    genre: overrides.genre ?? 'Bollywood',
    duration: overrides.duration ?? 262,
    artworkUrl: overrides.artworkUrl ?? 'https://example.com/art.jpg',
    streamUrl: '/api/tracks/jiosaavn/abc1/stream',
    downloadUrl: '/api/tracks/jiosaavn/abc1/download',
    downloadable: true,
    isPreview: false,
    fileExt: 'm4a',
    ...overrides,
  };
}

test('parseArtistNames splits featured and multi-singer credits cleanly', () => {
  assert.deepEqual(parseArtistNames('Pritam, Arijit Singh & Shreya Ghoshal'), [
    'Pritam',
    'Arijit Singh',
    'Shreya Ghoshal',
  ]);
  assert.deepEqual(parseArtistNames('Diljit Dosanjh feat. Badshah (ft. Remix)'), [
    'Diljit Dosanjh',
    'Badshah',
  ]);
  assert.equal(getPrimaryArtistName('A.R. Rahman, Sukhwinder Singh'), 'A.R. Rahman');
});

test('sanitizeArtistBio strips HTML and removes any unwanted platform brand mentions', () => {
  const dirty = '<p>Arijit Singh became the most streamed Indian singer on <b>Spotify</b> in 2024.</p>';
  const cleaned = sanitizeArtistBio(dirty, 'Arijit Singh');
  assert.equal(cleaned.toLowerCase().includes('spotify'), false);
  assert.equal(cleaned.includes('<p>'), false);
  assert.ok(cleaned.includes('Arijit Singh'));
});

test('normalizeArtistProfileData deduplicates tracks, populates albums/related artists, and excludes prohibited branding', () => {
  const profile = normalizeArtistProfileData({
    name: 'Arijit Singh',
    bio: 'Famous artist on Spotify with millions of listeners.',
    topTracks: [
      makeTrack({ id: '1', title: 'Kesariya', artist: 'Pritam, Arijit Singh', album: 'Brahmastra' }),
      makeTrack({ id: '2', title: 'Kesariya', artist: 'Pritam, Arijit Singh', album: 'Brahmastra' }),
      makeTrack({ id: '3', title: 'Apna Bana Le', artist: 'Arijit Singh, Sachin-Jigar', album: 'Bhediya' }),
    ],
  });

  assert.equal(profile.topTracks.length, 2);
  assert.equal(profile.bio.toLowerCase().includes('spotify'), false);
  assert.ok(profile.albums.some((a) => a.title === 'Brahmastra'));
  assert.ok(profile.relatedArtists.some((r) => r.name === 'Pritam'));
  assert.ok(profile.relatedArtists.some((r) => r.name === 'Sachin-Jigar'));
});

test('formatListenerMetric formats millions and thousands cleanly', () => {
  assert.equal(formatListenerMetric(42_500_000, 'monthly listeners'), '42.5M monthly listeners');
  assert.equal(formatListenerMetric(640_000, 'followers'), '640K followers');
});

test('buildArtistProfileFallback gathers local catalog tracks for clicked artist', () => {
  const tracks = [
    makeTrack({ id: '1', title: 'Kesariya', artist: 'Pritam, Arijit Singh' }),
    makeTrack({ id: '2', title: 'Lover', artist: 'Diljit Dosanjh' }),
    makeTrack({ id: '3', title: 'Chaleya', artist: 'Anirudh, Arijit Singh' }),
  ];

  const profile = buildArtistProfileFallback('Arijit Singh', tracks);
  assert.equal(profile.name, 'Arijit Singh');
  assert.equal(profile.topTracks.length, 2);
});

test('extractSearchArtists ranks matching artists from search results, filters record labels, and populates featured fallback when idle', () => {
  const searchTracks = [
    makeTrack({ id: '1', title: 'Kesariya', artist: 'Pritam, Arijit Singh', artworkUrl: 'https://example.com/k.jpg' }),
    makeTrack({ id: '2', title: 'Lover', artist: 'Diljit Dosanjh', artworkUrl: 'https://example.com/l.jpg' }),
    makeTrack({ id: '3', title: 'Tum Hi Ho', artist: 'Arijit Singh', artworkUrl: 'https://example.com/t.jpg' }),
    makeTrack({ id: '4', title: 'Saware', artist: 'T-Series, Sony Music India', artworkUrl: 'https://example.com/x.jpg' }),
  ];

  const activeArtists = extractSearchArtists({
    query: 'arijit',
    searchResults: searchTracks,
    seedTracks: [],
    limit: 6,
  });
  assert.equal(activeArtists[0]?.name, 'Arijit Singh');
  assert.equal(activeArtists[0]?.trackCount, 2);
  assert.equal(activeArtists.some((a) => a.name.includes('T-Series') || a.name.includes('Sony Music')), false);

  const idleArtists = extractSearchArtists({
    query: '',
    searchResults: [],
    seedTracks: [makeTrack({ id: '9', artist: 'Shreya Ghoshal', artworkUrl: 'https://example.com/s.jpg' })],
    limit: 6,
  });
  assert.equal(idleArtists.length, 6);
  assert.ok(idleArtists.some((a) => a.name === 'Shreya Ghoshal'));
  assert.equal(idleArtists.some((a) => a.name.toLowerCase().includes('spotify')), false);
});

