import type { Track } from '../types/music.ts';

export interface ArtistAlbumSummary {
  id: string;
  title: string;
  year?: string;
  artworkUrl: string;
  trackCount?: number;
  language?: string;
}

export interface RelatedArtistSummary {
  id: string;
  name: string;
  artworkUrl: string;
  followers?: number;
}

export interface ArtistProfileData {
  name: string;
  verified: boolean;
  artworkUrl: string;
  bannerUrl?: string;
  monthlyListeners?: number;
  followerCount?: number;
  genres: string[];
  origin?: string;
  bio: string;
  topTracks: Track[];
  albums: ArtistAlbumSummary[];
  relatedArtists: RelatedArtistSummary[];
}

const DISALLOWED_PLATFORM_REGEX = /\bspotify\b/gi;

export function stripDisallowedPlatformMentions(input: string): string {
  if (!input) return '';
  return input
    .replace(DISALLOWED_PLATFORM_REGEX, 'streaming platforms')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseArtistNames(rawArtist: string): string[] {
  if (!rawArtist || typeof rawArtist !== 'string') return [];
  const cleaned = stripDisallowedPlatformMentions(rawArtist)
    .replace(/\s*\((?:feat\.?|ft\.?|featuring|with)[^)]*\)/gi, '')
    .replace(/\b(?:feat|ft|featuring)\.?/gi, ',')
    .replace(/\s*&\s*/g, ',')
    .replace(/\s+[x×]\s+/gi, ',');

  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of cleaned.split(',')) {
    const trimmed = part.trim().replace(/^[-–—:]+|[-–—:]+$/g, '').trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

export function getPrimaryArtistName(rawArtist: string): string {
  const parsed = parseArtistNames(rawArtist);
  return parsed[0] || stripDisallowedPlatformMentions(rawArtist) || 'Artist';
}

export function sanitizeArtistBio(rawBio: string, artistName: string): string {
  if (!rawBio || typeof rawBio !== 'string') return '';
  const withoutTags = rawBio
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!withoutTags) return '';

  const scrubbed = withoutTags
    .replace(/\bon\s+spotify\b/gi, 'worldwide')
    .replace(/\bspotify'?s\b/gi, 'global')
    .replace(DISALLOWED_PLATFORM_REGEX, 'major streaming charts')
    .replace(/\s+/g, ' ')
    .trim();

  if (!scrubbed) {
    return `${artistName} featured artist catalog and top tracks.`;
  }
  return scrubbed.slice(0, 650);
}

export function formatListenerMetric(
  count: number | undefined,
  unit: 'monthly listeners' | 'followers' = 'monthly listeners'
): string {
  if (typeof count !== 'number' || !Number.isFinite(count) || count <= 0) {
    return unit === 'monthly listeners' ? 'Popular on Mplay' : '';
  }
  if (count >= 1_000_000) {
    const val = (count / 1_000_000).toFixed(count >= 10_000_000 ? 1 : 2).replace(/\.0+$/, '');
    return `${val}M ${unit}`;
  }
  if (count >= 1_000) {
    const val = (count / 1_000).toFixed(count >= 100_000 ? 0 : 1).replace(/\.0$/, '');
    return `${val}K ${unit}`;
  }
  return `${Math.round(count).toLocaleString()} ${unit}`;
}

export function estimateMonthlyListeners(tracks: Track[], explicitCount?: number): number {
  if (typeof explicitCount === 'number' && Number.isFinite(explicitCount) && explicitCount > 1000) {
    return Math.round(explicitCount);
  }
  let maxPlays = 0;
  for (const t of tracks) {
    if (typeof t.playCount === 'number' && t.playCount > maxPlays) {
      maxPlays = t.playCount;
    }
  }
  if (maxPlays > 10_000) {
    return Math.round(maxPlays * 1.15);
  }
  return Math.max(420_000, tracks.length * 185_000);
}

export function matchTracksByArtist(artistName: string, tracks: Track[]): Track[] {
  const needle = getPrimaryArtistName(artistName).toLowerCase();
  if (!needle) return [];
  const exact: Track[] = [];
  const partial: Track[] = [];
  const seenIds = new Set<string>();

  for (const track of tracks) {
    if (!track || seenIds.has(track.id)) continue;
    const artists = parseArtistNames(track.artist).map((a) => a.toLowerCase());
    if (artists.some((a) => a === needle)) {
      seenIds.add(track.id);
      exact.push(track);
    } else if (track.artist.toLowerCase().includes(needle)) {
      seenIds.add(track.id);
      partial.push(track);
    }
  }

  return [...exact, ...partial];
}

export function normalizeArtistProfileData(raw: Partial<ArtistProfileData> & { name: string }): ArtistProfileData {
  const safeName = stripDisallowedPlatformMentions(raw.name) || 'Artist';
  const topTracks = Array.isArray(raw.topTracks)
    ? raw.topTracks.filter((t): t is Track => Boolean(t && t.id && t.title))
    : [];

  const dedupedTracks: Track[] = [];
  const seenKeys = new Set<string>();
  for (const t of topTracks) {
    const key = `${t.title.toLowerCase().trim()}::${getPrimaryArtistName(t.artist).toLowerCase()}`;
    if (seenKeys.has(key) || seenKeys.has(t.id)) continue;
    seenKeys.add(key);
    seenKeys.add(t.id);
    dedupedTracks.push(t);
  }

  const genres: string[] = [];
  const seenGenres = new Set<string>();
  const rawGenres = [
    ...(Array.isArray(raw.genres) ? raw.genres : []),
    ...dedupedTracks.map((t) => t.genre),
  ];
  for (const g of rawGenres) {
    const clean = stripDisallowedPlatformMentions(String(g || '')).trim();
    if (!clean || clean.toLowerCase() === 'all genres' || clean.toLowerCase() === 'music') continue;
    const key = clean.toLowerCase();
    if (!seenGenres.has(key)) {
      seenGenres.add(key);
      genres.push(clean);
    }
  }

  const artworkUrl =
    raw.artworkUrl ||
    dedupedTracks[0]?.artworkUrl ||
    '/src/assets/images/room_cover_electronic_1797769339341.jpg';

  const seenAlbums = new Set<string>();
  const albums: ArtistAlbumSummary[] = [];
  for (const alb of raw.albums || []) {
    if (!alb?.title) continue;
    const cleanTitle = stripDisallowedPlatformMentions(alb.title);
    const key = cleanTitle.toLowerCase();
    if (seenAlbums.has(key)) continue;
    seenAlbums.add(key);
    albums.push({
      id: alb.id || key,
      title: cleanTitle,
      year: alb.year ? stripDisallowedPlatformMentions(alb.year) : undefined,
      artworkUrl: alb.artworkUrl || artworkUrl,
      trackCount: alb.trackCount,
      language: alb.language ? stripDisallowedPlatformMentions(alb.language) : undefined,
    });
  }

  if (albums.length === 0) {
    for (const track of dedupedTracks) {
      if (!track.album) continue;
      const cleanTitle = stripDisallowedPlatformMentions(track.album);
      const key = cleanTitle.toLowerCase();
      if (seenAlbums.has(key)) continue;
      seenAlbums.add(key);
      albums.push({
        id: `alb-${key}`,
        title: cleanTitle,
        artworkUrl: track.artworkUrl || artworkUrl,
      });
      if (albums.length >= 6) break;
    }
  }

  const relatedMap = new Map<string, RelatedArtistSummary>();
  for (const rel of raw.relatedArtists || []) {
    const cleanName = stripDisallowedPlatformMentions(rel.name || '');
    if (!cleanName || cleanName.toLowerCase() === safeName.toLowerCase()) continue;
    const key = cleanName.toLowerCase();
    if (!relatedMap.has(key)) {
      relatedMap.set(key, {
        id: rel.id || key,
        name: cleanName,
        artworkUrl: rel.artworkUrl || artworkUrl,
        followers: rel.followers,
      });
    }
  }

  if (relatedMap.size < 4) {
    for (const track of dedupedTracks) {
      for (const coArtist of parseArtistNames(track.artist)) {
        const key = coArtist.toLowerCase();
        if (key === safeName.toLowerCase() || relatedMap.has(key)) continue;
        relatedMap.set(key, {
          id: `rel-${key}`,
          name: coArtist,
          artworkUrl: track.artworkUrl || artworkUrl,
        });
        if (relatedMap.size >= 8) break;
      }
      if (relatedMap.size >= 8) break;
    }
  }

  const cleanBio = sanitizeArtistBio(raw.bio || '', safeName);
  const followerCount =
    typeof raw.followerCount === 'number' && Number.isFinite(raw.followerCount)
      ? raw.followerCount
      : undefined;
  const monthlyListeners = estimateMonthlyListeners(
    dedupedTracks,
    raw.monthlyListeners ?? (followerCount ? Math.round(followerCount * 1.45) : undefined)
  );

  return {
    name: safeName,
    verified: raw.verified !== false,
    artworkUrl,
    bannerUrl: raw.bannerUrl || dedupedTracks[0]?.artworkUrl || artworkUrl,
    monthlyListeners,
    followerCount,
    genres: genres.slice(0, 4),
    origin: raw.origin ? stripDisallowedPlatformMentions(raw.origin) : undefined,
    bio:
      cleanBio ||
      `${safeName} brings popular tracks, top releases, and curated favorites ready to stream anytime on Mplay.`,
    topTracks: dedupedTracks.slice(0, 15),
    albums: albums.slice(0, 8),
    relatedArtists: Array.from(relatedMap.values()).slice(0, 8),
  };
}

export function buildArtistProfileFallback(
  artistName: string,
  seedTracks: Track[]
): ArtistProfileData {
  const safeName = getPrimaryArtistName(artistName);
  const matched = matchTracksByArtist(safeName, seedTracks);
  return normalizeArtistProfileData({
    name: safeName,
    verified: true,
    artworkUrl: matched[0]?.artworkUrl || '/src/assets/images/room_cover_electronic_1797769339341.jpg',
    topTracks: matched,
    bio:
      matched.length > 0
        ? `Listen to popular tracks from ${safeName}, including ${matched
            .slice(0, 3)
            .map((t) => t.title)
            .join(', ')}.`
        : `Explore featured music and top songs by ${safeName} on Mplay.`,
  });
}

export interface SearchArtistSummary {
  name: string;
  artworkUrl: string;
  genre: string;
  trackCount: number;
  sampleTrack?: Track;
}

const DEFAULT_FEATURED_ARTISTS: Array<{ name: string; genre: string }> = [
  { name: 'Arijit Singh', genre: 'Bollywood' },
  { name: 'Diljit Dosanjh', genre: 'Punjabi' },
  { name: 'Sidhu Moose Wala', genre: 'Punjabi' },
  { name: 'A.R. Rahman', genre: 'Bollywood' },
  { name: 'Shreya Ghoshal', genre: 'Bollywood' },
  { name: 'AP Dhillon', genre: 'Punjabi' },
  { name: 'Anirudh Ravichander', genre: 'Kollywood' },
  { name: 'Pritam', genre: 'Bollywood' },
];

const IS_CHANNEL_OR_LABEL_REGEX =
  /\b(t-series|sony\s*music|sonymusicindia|yrf|yash\s*raj|zee\s*music|saregama|tips\s*official|speed\s*records|white\s*hill|venus|eros\s*now|shemaroo|7clouds|vevo|lyrical|lyrics|jukebox|official|records|soundtrack|topic|unknown\s*artist|various\s*artists)\b/i;

export function extractSearchArtists(params: {
  query: string;
  searchResults: Track[];
  seedTracks: Track[];
  limit?: number;
}): SearchArtistSummary[] {
  const { query, searchResults, seedTracks, limit = 8 } = params;
  const trimmedQuery = stripDisallowedPlatformMentions(query).trim().toLowerCase();
  const sourceTracks = trimmedQuery && searchResults.length > 0 ? searchResults : seedTracks;

  const stats = new Map<
    string,
    {
      name: string;
      artworkUrl: string;
      genre: string;
      trackCount: number;
      queryScore: number;
      sampleTrack?: Track;
    }
  >();

  for (const track of sourceTracks) {
    if (!track || !track.artist) continue;
    const names = parseArtistNames(track.artist);
    for (const rawName of names) {
      const cleanName = stripDisallowedPlatformMentions(rawName).trim();
      if (!cleanName || cleanName.length < 2) continue;
      if (IS_CHANNEL_OR_LABEL_REGEX.test(cleanName)) continue;
      const key = cleanName.toLowerCase();
      let score = 0;
      if (trimmedQuery) {
        if (key === trimmedQuery) score = 100;
        else if (key.startsWith(trimmedQuery)) score = 70;
        else if (key.includes(trimmedQuery)) score = 50;
        else if (trimmedQuery.includes(key)) score = 40;
      }

      const existing = stats.get(key);
      if (existing) {
        existing.trackCount += 1;
        if (score > existing.queryScore) existing.queryScore = score;
        if (!existing.artworkUrl && track.artworkUrl) existing.artworkUrl = track.artworkUrl;
      } else {
        stats.set(key, {
          name: cleanName,
          artworkUrl: track.artworkUrl || '',
          genre: stripDisallowedPlatformMentions(track.genre || 'Music'),
          trackCount: 1,
          queryScore: score,
          sampleTrack: track,
        });
      }
    }
  }

  if (!trimmedQuery && stats.size < limit) {
    for (const featured of DEFAULT_FEATURED_ARTISTS) {
      const key = featured.name.toLowerCase();
      if (stats.has(key)) continue;
      const seedMatch = seedTracks.find((t) =>
        parseArtistNames(t.artist).some((a) => a.toLowerCase() === key)
      );
      stats.set(key, {
        name: featured.name,
        artworkUrl: seedMatch?.artworkUrl || '',
        genre: featured.genre,
        trackCount: seedMatch ? 1 : 0,
        queryScore: 0,
        sampleTrack: seedMatch,
      });
      if (stats.size >= limit) break;
    }
  }

  const sorted = Array.from(stats.values()).sort((a, b) => {
    if (b.queryScore !== a.queryScore) return b.queryScore - a.queryScore;
    if (b.trackCount !== a.trackCount) return b.trackCount - a.trackCount;
    return a.name.localeCompare(b.name);
  });

  return sorted.slice(0, Math.max(1, limit)).map(({ name, artworkUrl, genre, trackCount, sampleTrack }) => ({
    name,
    artworkUrl,
    genre,
    trackCount,
    sampleTrack,
  }));
}

