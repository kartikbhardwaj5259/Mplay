import type { Track } from '../types/music.ts';

const JUNK_WORDS = new Set([
  'official',
  'audio',
  'video',
  'music',
  'lyric',
  'lyrics',
  'full',
  'song',
  'songs',
  'hd',
  'hq',
  '4k',
  '1080p',
  'latest',
  'new',
  'trending',
  'topic',
  'vevo',
  'feat',
  'ft',
]);

const MODIFIER_PENALTY_WORDS = [
  'karaoke',
  'instrumental',
  'ringtone',
  'tribute',
  'cover',
  'originally',
  'perfomed',
  'performed',
  '8d',
  'slowed',
  'reverb',
  'lofi',
  'lo-fi',
  'remix',
  'mashup',
  'unplugged',
  'acapella',
  'nightcore',
  'sped up',
] as const;

export function cleanTrackQueryText(raw: string): string {
  return raw
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
    .split('|')[0]
    .replace(/\b(official audio|official music video|official video|full song|lyric video|lyrics|topic|vevo)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildFallbackSearchQueries(track: Pick<Track, 'title' | 'artist'>): string[] {
  const cleanTitle = cleanTrackQueryText(track.title);
  const primaryArtist = cleanTrackQueryText(
    track.artist.split(/,|&|\bfeat\.?\b|\bft\.?\b/i)[0] || track.artist
  )
    .replace(/\s*-\s*topic$/i, '')
    .trim();

  const queries: string[] = [];
  const pushUnique = (q: string) => {
    const normalized = q.replace(/\s+/g, ' ').trim();
    if (normalized.length >= 2 && !queries.includes(normalized)) {
      queries.push(normalized);
    }
  };

  if (cleanTitle && primaryArtist && primaryArtist.toLowerCase() !== 'unknown artist') {
    pushUnique(`${cleanTitle} ${primaryArtist}`);
  }
  if (cleanTitle) {
    pushUnique(cleanTitle);
  }
  return queries;
}

function tokenizeMeaningful(text: string): string[] {
  return cleanTrackQueryText(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !JUNK_WORDS.has(token));
}

export function scoreFallbackTrackMatch(
  sourceTrack: Pick<Track, 'title' | 'artist' | 'duration'>,
  candidateTrack: Pick<Track, 'title' | 'artist' | 'duration' | 'source' | 'isPreview'>
): number {
  if (candidateTrack.isPreview || candidateTrack.source === 'itunes') {
    return -100;
  }
  const srcTitleLower = sourceTrack.title.toLowerCase();
  const candCombinedLower = `${candidateTrack.title} ${candidateTrack.artist}`.toLowerCase();

  for (const modifier of MODIFIER_PENALTY_WORDS) {
    if (candCombinedLower.includes(modifier) && !srcTitleLower.includes(modifier)) {
      return -100;
    }
  }

  const srcTitleTokens = tokenizeMeaningful(sourceTrack.title);
  const candTitleTokens = tokenizeMeaningful(candidateTrack.title);
  if (srcTitleTokens.length === 0 || candTitleTokens.length === 0) {
    return -100;
  }

  const candTitleSet = new Set(candTitleTokens);
  let titleHits = 0;
  for (const token of srcTitleTokens) {
    if (candTitleSet.has(token)) titleHits += 1;
  }
  const titleRecall = titleHits / srcTitleTokens.length;
  const titlePrecision = titleHits / candTitleTokens.length;
  if (titleRecall < 0.5) {
    return -50;
  }

  let score = titleRecall * 60 + titlePrecision * 25;

  const srcArtistTokens = tokenizeMeaningful(sourceTrack.artist);
  const candArtistTokens = new Set(tokenizeMeaningful(`${candidateTrack.artist} ${candidateTrack.title}`));
  if (srcArtistTokens.length > 0) {
    let artistHits = 0;
    for (const token of srcArtistTokens) {
      if (candArtistTokens.has(token)) artistHits += 1;
    }
    const artistRatio = artistHits / srcArtistTokens.length;
    if (artistRatio === 0) {
      score -= 28;
    } else {
      score += artistRatio * 35;
    }
  }

  if (sourceTrack.duration > 0 && candidateTrack.duration > 0 && !candidateTrack.isPreview) {
    const diff = Math.abs(sourceTrack.duration - candidateTrack.duration);
    if (diff <= 15) score += 15;
    else if (diff <= 45) score += 6;
    else if (diff > Math.max(60, sourceTrack.duration * 0.45)) score -= 35;
  }

  // Prefer full-length streams over 30s previews when confidence is high
  if (!candidateTrack.isPreview && candidateTrack.source === 'jiosaavn') score += 18;
  else if (!candidateTrack.isPreview && candidateTrack.source === 'audius') score += 10;
  else if (candidateTrack.isPreview) score -= 5;

  return score;
}

export function pickBestFallbackTrack<T extends Pick<Track, 'title' | 'artist' | 'duration' | 'source' | 'isPreview'>>(
  sourceTrack: Pick<Track, 'title' | 'artist' | 'duration'>,
  candidates: readonly T[],
  minScore = 45
): T | null {
  let best: T | null = null;
  let bestScore = minScore - 0.001;

  for (const candidate of candidates) {
    const score = scoreFallbackTrackMatch(sourceTrack, candidate);
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }
  return best;
}
