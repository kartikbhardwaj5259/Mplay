import type { Track } from '../types/music';

function normalizeToken(value: string): string {
  return value.trim().toLowerCase();
}

const GENERIC_ARTIST_TOKENS = new Set([
  'various artists',
  'unknown artist',
  'original motion picture soundtrack',
  'soundtrack',
  'ost',
  'music',
  'audio',
]);

export function extractArtistList(artist: string): string[] {
  return artist
    .split(/[,&/]|\bfeat\.?\b|\bft\.?\b/i)
    .map((part) => part.trim())
    .filter((part) => part.length > 1 && !GENERIC_ARTIST_TOKENS.has(normalizeToken(part)));
}

function getArtistTokens(artist: string): Set<string> {
  return new Set(extractArtistList(artist).map(normalizeToken));
}

export function getRelatedSearchQuery(track: Track | null): string {
  if (!track) return '';
  const artists = extractArtistList(track.artist);
  if (artists.length > 0) {
    // Prefer the most recognizable lead artist (last credited is often the lead vocalist on JioSaavn soundtrack metadata, otherwise first)
    const primary = artists.length >= 2 && artists[0].length > 18 ? artists[artists.length - 1] : artists[0];
    return primary.slice(0, 60);
  }
  const genre = track.genre.trim();
  if (genre && normalizeToken(genre) !== 'all genres') {
    return genre;
  }
  return track.title.split('(')[0].trim().slice(0, 60);
}

function scoreCandidate(current: Track, candidate: Track): number {
  let score = 0;
  const curArtistList = extractArtistList(current.artist).map(normalizeToken);
  const candArtists = getArtistTokens(candidate.artist);

  if (curArtistList.length > 0 && candArtists.has(curArtistList[0])) {
    score += 6;
  } else {
    for (const artist of candArtists) {
      if (curArtistList.includes(artist)) {
        score += 4;
        break;
      }
    }
  }

  const curAlbum = current.album ? normalizeToken(current.album) : '';
  const candAlbum = candidate.album ? normalizeToken(candidate.album) : '';
  if (curAlbum && candAlbum && curAlbum.length > 2 && curAlbum === candAlbum) {
    score += 4;
  }

  const curGenre = normalizeToken(current.genre);
  const candGenre = normalizeToken(candidate.genre);
  if (curGenre && candGenre && curGenre === candGenre) {
    score += 3;
  }

  if (candidate.source === current.source) {
    score += 1;
  }

  if (!candidate.isPreview && candidate.duration >= 90) {
    score += 1.5;
  } else if (candidate.isPreview) {
    score -= 2;
  }

  if (typeof candidate.playCount === 'number' && candidate.playCount > 0) {
    score += Math.min(2, Math.log10(candidate.playCount + 10) * 0.25);
  }

  return score;
}

export function normalizeTrackTitleKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/\(\s*from\s+[^)]*\)/gi, '')
    .replace(/\[\s*from\s+[^\]]*\]/gi, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function pickAutoQueueTracks(params: {
  currentTrack: Track | null;
  candidates: Track[];
  queue: Track[];
  history: Track[];
  limit?: number;
}): Track[] {
  const { currentTrack, candidates, queue, history, limit = 6 } = params;
  if (!currentTrack || limit <= 0 || candidates.length === 0) {
    return [];
  }

  const excludedHard = new Set<string>([currentTrack.id, ...queue.map((t) => t.id)]);
  const excludedTitles = new Set<string>(
    [currentTrack.title, ...queue.map((t) => t.title)]
      .map(normalizeTrackTitleKey)
      .filter((key) => key.length >= 2)
  );
  const recentHistoryIds = new Set<string>(history.slice(0, 15).map((t) => t.id));

  const seen = new Set<string>();
  const seenTitles = new Set<string>();
  const freshPool: Track[] = [];
  const fallbackPool: Track[] = [];

  for (const track of candidates) {
    if (!track?.id || excludedHard.has(track.id) || seen.has(track.id)) continue;
    const titleKey = normalizeTrackTitleKey(track.title);
    if (titleKey.length >= 2 && (excludedTitles.has(titleKey) || seenTitles.has(titleKey))) {
      continue;
    }
    seen.add(track.id);
    if (titleKey.length >= 2) {
      seenTitles.add(titleKey);
    }
    if (recentHistoryIds.has(track.id)) {
      fallbackPool.push(track);
    } else {
      freshPool.push(track);
    }
  }

  const sortByScore = (list: Track[]) =>
    list
      .map((track, idx) => ({ track, score: scoreCandidate(currentTrack, track), idx }))
      .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.idx - b.idx))
      .map((item) => item.track);

  const ranked = [...sortByScore(freshPool), ...sortByScore(fallbackPool)];
  return ranked.slice(0, limit);
}

export function mergeRelatedQueue(params: {
  existingQueue: Track[];
  autoQueuedIds: ReadonlySet<string>;
  newRelatedTracks: Track[];
  currentTrackId: string;
}): { nextQueue: Track[]; nextAutoQueuedIds: Set<string> } {
  const { existingQueue, autoQueuedIds, newRelatedTracks, currentTrackId } = params;
  // Preserve manually added tracks in order
  const manualTracks = existingQueue.filter(
    (t) => t.id !== currentTrackId && !autoQueuedIds.has(t.id)
  );
  const manualIds = new Set(manualTracks.map((t) => t.id));
  const manualTitles = new Set(
    manualTracks.map((t) => normalizeTrackTitleKey(t.title)).filter((k) => k.length >= 2)
  );

  const nextAuto: Track[] = [];
  const nextAutoQueuedIds = new Set<string>();
  const nextAutoTitles = new Set<string>();
  for (const track of newRelatedTracks) {
    if (!track?.id || track.id === currentTrackId || manualIds.has(track.id) || nextAutoQueuedIds.has(track.id)) {
      continue;
    }
    const titleKey = normalizeTrackTitleKey(track.title);
    if (titleKey.length >= 2 && (manualTitles.has(titleKey) || nextAutoTitles.has(titleKey))) {
      continue;
    }
    nextAuto.push(track);
    nextAutoQueuedIds.add(track.id);
    if (titleKey.length >= 2) {
      nextAutoTitles.add(titleKey);
    }
  }

  return {
    nextQueue: [...manualTracks, ...nextAuto],
    nextAutoQueuedIds,
  };
}
