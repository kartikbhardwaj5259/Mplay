import type { HistoryRecord, Track } from '../types/music.ts';
import { extractArtistList, normalizeTrackTitleKey } from './autoplay.ts';
import { seededShuffle } from './discovery.ts';

export interface TasteProfile {
  artistWeights: Map<string, number>;
  genreWeights: Map<string, number>;
  likedIds: Set<string>;
}

function norm(value: string): string {
  return value.trim().toLowerCase();
}

export function buildTasteProfile(params: {
  likedTracks: Track[];
  history: HistoryRecord[];
  currentTrack?: Track | null;
}): TasteProfile {
  const { likedTracks, history, currentTrack } = params;
  const artistWeights = new Map<string, number>();
  const genreWeights = new Map<string, number>();
  const likedIds = new Set<string>();

  const bump = (map: Map<string, number>, key: string, delta: number) => {
    if (!key) return;
    map.set(key, (map.get(key) ?? 0) + delta);
  };

  for (const track of likedTracks.slice(0, 40)) {
    if (!track?.id) continue;
    likedIds.add(track.id);
    for (const artist of extractArtistList(track.artist)) {
      bump(artistWeights, norm(artist), 3.0);
    }
    const g = norm(track.genre || '');
    if (g && g !== 'all genres' && g !== 'music') {
      bump(genreWeights, g, 2.0);
    }
  }

  for (let i = 0; i < Math.min(history.length, 30); i += 1) {
    const rec = history[i];
    if (!rec?.track) continue;
    const recencyFactor = Math.max(0.4, 1.5 - i * 0.04);
    for (const artist of extractArtistList(rec.track.artist)) {
      bump(artistWeights, norm(artist), recencyFactor);
    }
    const g = norm(rec.track.genre || '');
    if (g && g !== 'all genres' && g !== 'music') {
      bump(genreWeights, g, recencyFactor * 0.7);
    }
  }

  if (currentTrack) {
    for (const artist of extractArtistList(currentTrack.artist)) {
      bump(artistWeights, norm(artist), 4.0);
    }
    const g = norm(currentTrack.genre || '');
    if (g && g !== 'all genres' && g !== 'music') {
      bump(genreWeights, g, 2.5);
    }
  }

  return { artistWeights, genreWeights, likedIds };
}

export function scoreTrackRecommendation(
  track: Track,
  profile: TasteProfile,
  seenIds: ReadonlySet<string>,
  seedJitter = 0
): number {
  let score = 0;

  // Quality & completeness preference (full-length HD streams > 30s previews)
  if (!track.isPreview && track.duration >= 90) {
    score += 18;
  } else if (track.isPreview) {
    score -= 14;
  }
  if (track.source === 'jiosaavn' || track.source === 'youtube') {
    score += 6;
  }

  // Popularity / verified hit signal (logarithmic so mega-hits shine without crushing variety)
  if (typeof track.playCount === 'number' && Number.isFinite(track.playCount) && track.playCount > 0) {
    score += Math.min(18, Math.log10(track.playCount + 10) * 2.4);
  }

  // User affinity to artists & genre
  const artists = extractArtistList(track.artist).map(norm);
  let artistAffinity = 0;
  for (const a of artists) {
    const w = profile.artistWeights.get(a) ?? 0;
    if (w > artistAffinity) artistAffinity = w;
  }
  score += Math.min(22, artistAffinity * 3.2);

  const g = norm(track.genre || '');
  if (g) {
    score += Math.min(10, (profile.genreWeights.get(g) ?? 0) * 1.5);
  }

  // Strong novelty boost so "New picks" and every reload keep fresh gems upfront
  if (!seenIds.has(track.id)) {
    score += 24;
  }

  // Mild exploration boost so already-liked songs stay in rotation without crowding new hits
  if (profile.likedIds.has(track.id)) {
    score += 4;
  }

  // Deterministic seed-based tiebreaker / rotation
  score += seedJitter;

  return score;
}

/**
 * Ranks catalog candidates into diverse, hit-rich, taste-aligned recommendations
 * while capping consecutive repetition per primary artist.
 */
export function rankRecommendedTracks(params: {
  tracks: Track[];
  likedTracks: Track[];
  history: HistoryRecord[];
  seenIds: ReadonlySet<string>;
  seed: number;
  limit: number;
  currentTrack?: Track | null;
}): Track[] {
  const { tracks, likedTracks, history, seenIds, seed, limit, currentTrack = null } = params;
  if (tracks.length === 0 || limit <= 0) return [];

  const profile = buildTasteProfile({ likedTracks, history, currentTrack });

  // Deduplicate by track ID and normalized base title so covers/re-uploads don't clutter picks
  const deduped: Track[] = [];
  const seenTrackIds = new Set<string>();
  const seenTitles = new Set<string>();

  const shuffledInput = seededShuffle(tracks, seed);
  for (const track of shuffledInput) {
    if (!track?.id || seenTrackIds.has(track.id)) continue;
    const titleKey = normalizeTrackTitleKey(track.title);
    if (titleKey.length >= 2 && seenTitles.has(titleKey)) continue;
    seenTrackIds.add(track.id);
    if (titleKey.length >= 2) seenTitles.add(titleKey);
    deduped.push(track);
  }

  const scored = deduped
    .map((track, idx) => {
      // Seeded jitter ensures every "New picks" refresh rotates across top tier hits cleanly
      const jitter = ((idx % 7) - 3) * 1.1;
      return {
        track,
        score: scoreTrackRecommendation(track, profile, seenIds, jitter),
        primaryArtist: norm(extractArtistList(track.artist)[0] || track.artist),
      };
    })
    .sort((a, b) => b.score - a.score);

  // Interleave with an artist spacing window so Top Tracks & Quick Picks feel curated, never monotonous
  const selected: Track[] = [];
  const deferred: typeof scored = [];
  const artistCounts = new Map<string, number>();

  for (const item of scored) {
    if (selected.length >= limit) break;
    const prevCount = artistCounts.get(item.primaryArtist) ?? 0;
    const lastArtist =
      selected.length > 0
        ? norm(extractArtistList(selected[selected.length - 1].artist)[0] || selected[selected.length - 1].artist)
        : '';

    if (item.primaryArtist && (item.primaryArtist === lastArtist || prevCount >= 2)) {
      deferred.push(item);
      continue;
    }

    selected.push(item.track);
    if (item.primaryArtist) {
      artistCounts.set(item.primaryArtist, prevCount + 1);
    }
  }

  for (const item of deferred) {
    if (selected.length >= limit) break;
    selected.push(item.track);
  }

  return selected.slice(0, limit);
}
