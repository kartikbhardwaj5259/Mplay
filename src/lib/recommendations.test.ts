import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTasteProfile, rankRecommendedTracks } from './recommendations';
import type { HistoryRecord, Track } from '../types/music';

function makeTrack(
  id: string,
  artist: string,
  genre: string,
  opts: Partial<Track> = {}
): Track {
  return {
    id,
    source: 'jiosaavn',
    sourceId: id,
    title: opts.title || `Song ${id}`,
    artist,
    genre,
    duration: opts.duration ?? 210,
    artworkUrl: 'https://c.saavncdn.com/cover.jpg',
    streamUrl: `/api/tracks/jiosaavn/${id}/stream`,
    downloadUrl: `/api/tracks/jiosaavn/${id}/download`,
    downloadable: true,
    isPreview: opts.isPreview ?? false,
    playCount: opts.playCount,
    fileExt: 'm4a',
    ...opts,
  };
}

test('buildTasteProfile weighs liked tracks higher than older history', () => {
  const liked = [makeTrack('l1', 'Arijit Singh', 'Bollywood')];
  const history: HistoryRecord[] = [
    { id: 'hist-1', track: makeTrack('h1', 'Diljit Dosanjh', 'Punjabi'), playedAt: Date.now() },
  ];
  const profile = buildTasteProfile({ likedTracks: liked, history });

  assert.ok((profile.artistWeights.get('arijit singh') ?? 0) > (profile.artistWeights.get('diljit dosanjh') ?? 0));
  assert.ok(profile.likedIds.has('l1'));
});

test('rankRecommendedTracks prioritizes unseen full-length personalized hits and prevents artist crowding', () => {
  const liked = [makeTrack('liked-a', 'Arijit Singh', 'Bollywood')];
  const candidates: Track[] = [
    makeTrack('seen-hit', 'Arijit Singh', 'Bollywood', { playCount: 80_000_000 }),
    makeTrack('preview-1', 'Arijit Singh', 'Bollywood', { isPreview: true, duration: 30, source: 'itunes' }),
    makeTrack('a1', 'Arijit Singh', 'Bollywood', { playCount: 60_000_000 }),
    makeTrack('a2', 'Arijit Singh', 'Bollywood', { playCount: 55_000_000 }),
    makeTrack('a3', 'Arijit Singh', 'Bollywood', { playCount: 50_000_000 }),
    makeTrack('p1', 'Pritam', 'Bollywood', { playCount: 70_000_000 }),
    makeTrack('p2', 'Shreya Ghoshal', 'Bollywood', { playCount: 45_000_000 }),
  ];

  const ranked = rankRecommendedTracks({
    tracks: candidates,
    likedTracks: liked,
    history: [],
    seenIds: new Set(['seen-hit']),
    seed: 123,
    limit: 5,
  });

  assert.equal(ranked.length, 5);
  // Full-length unseen tracks should outrank 30s preview & already seen track
  assert.ok(!ranked.slice(0, 4).some((t) => t.id === 'preview-1'));
  // Ensure consecutive tracks aren't all the exact same artist when diverse hits exist
  const arijitCountInTop4 = ranked.slice(0, 4).filter((t) => t.artist === 'Arijit Singh').length;
  assert.ok(arijitCountInTop4 <= 2);
});

test('rankRecommendedTracks changes mix on different refresh seeds', () => {
  const candidates = ['1', '2', '3', '4', '5', '6', '7', '8'].map((id) =>
    makeTrack(id, `Artist ${id}`, 'Bollywood', { playCount: 10_000_000 })
  );
  const runA = rankRecommendedTracks({
    tracks: candidates,
    likedTracks: [],
    history: [],
    seenIds: new Set(),
    seed: 11,
    limit: 6,
  });
  const runB = rankRecommendedTracks({
    tracks: candidates,
    likedTracks: [],
    history: [],
    seenIds: new Set(),
    seed: 99,
    limit: 6,
  });

  assert.notDeepEqual(
    runA.map((t) => t.id),
    runB.map((t) => t.id)
  );
});
