import type { Track } from '../types/music';

export type GenreIconKey =
  | 'film'
  | 'flame'
  | 'sparkles'
  | 'headphones'
  | 'music'
  | 'radio'
  | 'mic'
  | 'moon'
  | 'disc'
  | 'feather'
  | 'sun'
  | 'zap'
  | 'globe';

export interface GenreSectionItem {
  id: string;
  label: string;
  subtitle: string;
  icon: GenreIconKey;
  gradient: string;
}

export const GENRE_SECTIONS: GenreSectionItem[] = [
  {
    id: 'Bollywood',
    label: 'Bollywood',
    subtitle: 'Hindi cinema & chart hits',
    icon: 'film',
    gradient: 'from-rose-500/85 via-pink-500/75 to-fuchsia-600/85',
  },
  {
    id: 'Punjabi',
    label: 'Punjabi',
    subtitle: 'Urban bhangra & beats',
    icon: 'flame',
    gradient: 'from-amber-500/90 via-orange-500/80 to-red-500/85',
  },
  {
    id: 'Internet Hits',
    label: 'Internet Hits',
    subtitle: 'Viral reels & trending songs',
    icon: 'globe',
    gradient: 'from-fuchsia-600/90 via-rose-500/80 to-orange-500/85',
  },
  {
    id: 'Hindi Pop',
    label: 'Hindi Pop',
    subtitle: 'Indie vocals & fresh pop',
    icon: 'sparkles',
    gradient: 'from-violet-500/85 via-indigo-500/80 to-blue-600/85',
  },
  {
    id: 'Lo-Fi',
    label: 'Lo-Fi',
    subtitle: 'Chill beats & late nights',
    icon: 'headphones',
    gradient: 'from-teal-500/85 via-cyan-600/80 to-sky-700/85',
  },
  {
    id: 'Tamil',
    label: 'Tamil',
    subtitle: 'Kollywood anthems & OST',
    icon: 'music',
    gradient: 'from-emerald-500/85 via-teal-500/80 to-cyan-600/85',
  },
  {
    id: 'Telugu',
    label: 'Telugu',
    subtitle: 'Tollywood blockbusters',
    icon: 'radio',
    gradient: 'from-orange-500/85 via-amber-500/80 to-yellow-600/85',
  },
  {
    id: 'Hip-Hop/Desi',
    label: 'Hip-Hop/Desi',
    subtitle: 'Street bars & rap flows',
    icon: 'mic',
    gradient: 'from-slate-700/90 via-zinc-700/85 to-stone-800/90',
  },
  {
    id: 'Sufi',
    label: 'Sufi',
    subtitle: 'Soulful qawwali & acoustic',
    icon: 'moon',
    gradient: 'from-indigo-600/85 via-purple-600/80 to-violet-700/85',
  },
  {
    id: '90s Bollywood',
    label: '90s Bollywood',
    subtitle: 'Golden era classics',
    icon: 'disc',
    gradient: 'from-pink-600/85 via-rose-500/80 to-orange-500/85',
  },
  {
    id: 'Ghazal',
    label: 'Ghazal',
    subtitle: 'Timeless poetry & melody',
    icon: 'feather',
    gradient: 'from-amber-700/85 via-stone-600/80 to-neutral-700/85',
  },
  {
    id: 'Devotional',
    label: 'Devotional',
    subtitle: 'Bhajans & peaceful chants',
    icon: 'sun',
    gradient: 'from-yellow-500/90 via-orange-500/80 to-amber-600/85',
  },
  {
    id: 'Electronic',
    label: 'Electronic',
    subtitle: 'Club remixes & bass',
    icon: 'zap',
    gradient: 'from-cyan-500/85 via-blue-600/80 to-indigo-700/85',
  },
  {
    id: 'Global Pop',
    label: 'Global Pop',
    subtitle: 'Worldwide chartbusters',
    icon: 'sparkles',
    gradient: 'from-sky-500/85 via-blue-600/80 to-violet-600/85',
  },
  {
    id: 'Indie Acoustic',
    label: 'Indie Acoustic',
    subtitle: 'Unplugged & warm vocals',
    icon: 'feather',
    gradient: 'from-emerald-600/85 via-green-600/80 to-teal-700/85',
  },
  {
    id: 'Party Remixes',
    label: 'Party Remixes',
    subtitle: 'DJ mashups & floor fillers',
    icon: 'flame',
    gradient: 'from-red-600/85 via-rose-600/80 to-amber-500/85',
  },
];

const SEEN_TRACKS_STORAGE_KEY = 'soundroom_seen_suggestions_v1';
const MAX_SEEN_TRACKS = 120;

export function createRefreshSeed(): number {
  const randomPart = Math.floor(Math.random() * 1_000_000);
  return Math.abs((Date.now() ^ randomPart) >>> 0) || 1;
}

export function pickQueryIndex(seed: number, poolLength: number): number {
  if (poolLength <= 0) return 0;
  const safeSeed = Number.isFinite(seed) ? Math.abs(Math.floor(seed)) : 0;
  return safeSeed % poolLength;
}

function mulberry32(seed: number): () => number {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle<T>(items: T[], seed: number): T[] {
  const result = [...items];
  const rand = mulberry32(seed);
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}

export function rotateFreshTracks(params: {
  tracks: Track[];
  seenIds: ReadonlySet<string>;
  seed: number;
  limit: number;
}): Track[] {
  const { tracks, seenIds, seed, limit } = params;
  if (tracks.length === 0 || limit <= 0) return [];

  const unique: Track[] = [];
  const addedIds = new Set<string>();
  for (const track of tracks) {
    if (!track?.id || addedIds.has(track.id)) continue;
    addedIds.add(track.id);
    unique.push(track);
  }

  const unseen = seededShuffle(
    unique.filter((t) => !seenIds.has(t.id)),
    seed
  );
  const seen = seededShuffle(
    unique.filter((t) => seenIds.has(t.id)),
    seed + 97
  );

  return [...unseen, ...seen].slice(0, limit);
}

export function mergeSeenTrackIds(
  previous: string[],
  newlyShown: string[],
  max = MAX_SEEN_TRACKS
): string[] {
  const combined: string[] = [];
  const seen = new Set<string>();
  // Put newly shown IDs at the front so older ones roll off naturally when max is reached
  for (const id of [...newlyShown, ...previous]) {
    if (!id || seen.has(id)) continue;
    seen.add(id);
    combined.push(id);
    if (combined.length >= max) break;
  }
  return combined;
}

export function loadSeenTrackIds(): string[] {
  try {
    const raw = window.localStorage.getItem(SEEN_TRACKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string' && id.length > 0).slice(0, MAX_SEEN_TRACKS);
  } catch {
    return [];
  }
}

export function saveSeenTrackIds(ids: string[]): void {
  try {
    window.localStorage.setItem(SEEN_TRACKS_STORAGE_KEY, JSON.stringify(ids.slice(0, MAX_SEEN_TRACKS)));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

export interface GenreArtworkItem {
  genre: string;
  artworkUrl: string;
  title?: string;
  artist?: string;
}

export function pickMostFamousArtwork(
  genre: string,
  tracks: Track[],
  usedArtworkUrls?: ReadonlySet<string>
): GenreArtworkItem | null {
  const candidates = tracks.filter(
    (t) =>
      typeof t?.artworkUrl === 'string' &&
      (t.artworkUrl.startsWith('https://') || t.artworkUrl.startsWith('http://'))
  );
  if (candidates.length === 0) return null;

  // Prefer unused iconic artworks so neighboring genre cards show distinct sleeves
  const preferredPool = usedArtworkUrls
    ? candidates.filter((t) => !usedArtworkUrls.has(t.artworkUrl))
    : candidates;
  const pool = preferredPool.length > 0 ? preferredPool : candidates;

  let best = pool[0];
  let bestPlays = typeof best.playCount === 'number' && Number.isFinite(best.playCount) ? best.playCount : -1;

  for (let i = 1; i < pool.length; i += 1) {
    const candidate = pool[i];
    const plays =
      typeof candidate.playCount === 'number' && Number.isFinite(candidate.playCount)
        ? candidate.playCount
        : -1;
    if (plays > bestPlays) {
      best = candidate;
      bestPlays = plays;
    }
  }

  return {
    genre,
    artworkUrl: best.artworkUrl,
    title: best.title,
    artist: best.artist,
  };
}

const SEEN_GENRE_ART_STORAGE_KEY = 'soundroom_seen_genre_thumbs_v1';
const MAX_SEEN_GENRE_ART = 24;

export function loadSeenGenreArtworks(): string[] {
  try {
    const raw = window.localStorage.getItem(SEEN_GENRE_ART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((u): u is string => typeof u === 'string' && u.startsWith('http'))
      .slice(0, MAX_SEEN_GENRE_ART);
  } catch {
    return [];
  }
}

export function saveSeenGenreArtworks(urls: string[]): void {
  try {
    window.localStorage.setItem(
      SEEN_GENRE_ART_STORAGE_KEY,
      JSON.stringify(urls.slice(0, MAX_SEEN_GENRE_ART))
    );
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

export function pickViralArtwork(params: {
  genre: string;
  tracks: Track[];
  seed?: number;
  usedArtworkUrls?: ReadonlySet<string>;
  excludeArtworkUrls?: ReadonlySet<string>;
  topPoolSize?: number;
}): GenreArtworkItem | null {
  const {
    genre,
    tracks,
    seed = 0,
    usedArtworkUrls,
    excludeArtworkUrls,
    topPoolSize = 10,
  } = params;

  // Keep highest-playCount track per distinct artwork URL
  const byArtwork = new Map<string, Track>();
  for (const track of tracks) {
    const url = track?.artworkUrl;
    if (typeof url !== 'string' || (!url.startsWith('https://') && !url.startsWith('http://'))) {
      continue;
    }
    const existing = byArtwork.get(url);
    const plays =
      typeof track.playCount === 'number' && Number.isFinite(track.playCount) ? track.playCount : -1;
    const existingPlays =
      existing && typeof existing.playCount === 'number' && Number.isFinite(existing.playCount)
        ? existing.playCount
        : -1;
    if (!existing || plays > existingPlays) {
      byArtwork.set(url, track);
    }
  }

  if (byArtwork.size === 0) return null;

  // Sort descending by playCount to isolate the top viral songs in this genre
  const viralSorted = [...byArtwork.values()]
    .sort((a, b) => (b.playCount ?? -1) - (a.playCount ?? -1))
    .slice(0, Math.max(1, topPoolSize));

  // Prefer artwork not used by another genre card AND not shown on the previous load
  const unused = usedArtworkUrls
    ? viralSorted.filter((t) => !usedArtworkUrls.has(t.artworkUrl))
    : viralSorted;
  const unusedPool = unused.length > 0 ? unused : viralSorted;

  const fresh = excludeArtworkUrls
    ? unusedPool.filter((t) => !excludeArtworkUrls.has(t.artworkUrl))
    : unusedPool;
  const finalPool = fresh.length > 0 ? fresh : unusedPool;

  const chosen = finalPool[pickQueryIndex(seed, finalPool.length)];
  return {
    genre,
    artworkUrl: chosen.artworkUrl,
    title: chosen.title,
    artist: chosen.artist,
  };
}


