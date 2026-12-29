import type { Track } from '../types/music';

export type TrackClassificationMode = 'genre' | 'mood' | 'hits' | 'length';

export interface TrackGroup {
  id: string;
  label: string;
  tracks: Track[];
}

export const CLASSIFICATION_OPTIONS: { id: TrackClassificationMode; label: string }[] = [
  { id: 'genre', label: 'Genre' },
  { id: 'mood', label: 'Mood' },
  { id: 'hits', label: 'Hits' },
  { id: 'length', label: 'Length' },
];

const PARTY_RE =
  /\b(party|dance|club|bhangra|remix|dj|beat|bang|talli|swag|drip|g\.o\.a\.t|goat|peg|bass|anthem|lit|kuthu|nach|groove|patiala|peg|hip[\s-]?hop|rap|bar|non[\s-]?stop|mashup)\b/i;

const ROMANTIC_RE =
  /\b(love|ishq|dil|pyaar|pyar|tum|tera|teri|mere|mera|mohabbat|sanam|yaad|saath|khwaab|aashiqui|saiyaara|shayad|deewaana|dewana|raabta|zaalima|kesariya|romant|heart|hug|zara sa|kalank)\b/i;

const CHILL_RE =
  /\b(lo[\s-]?fi|lofi|chill|slow|reverb|rain|night|acoustic|unplugged|sufi|maula|ghazal|qawwali|calm|peace|bhajan|chalisa|mantra|devotional|kun faya|faya|meditat|flute|instrumental|bansuri|evening)\b/i;

export function getTrackMoodBucket(track: Track): string {
  const haystack = `${track.title} ${track.album || ''} ${track.genre}`.toLowerCase();
  if (CHILL_RE.test(haystack)) return 'Chill & Soulful';
  if (PARTY_RE.test(haystack)) return 'Party & Upbeat';
  if (ROMANTIC_RE.test(haystack)) return 'Romantic & Melodies';
  return 'Featured Picks';
}

export function getTrackLengthBucket(track: Track): string {
  const duration = Number.isFinite(track.duration) ? track.duration : 210;
  if (duration < 210) return 'Quick Listens (Under 3:30)';
  if (duration <= 315) return 'Standard Hits (3:30 – 5:15)';
  return 'Extended Sessions (Over 5:15)';
}

export function getDefaultClassificationMode(tracks: Track[]): TrackClassificationMode {
  const genres = new Set(
    tracks.map((t) => (t.genre || 'Other').trim().toLowerCase()).filter(Boolean)
  );
  return genres.size >= 2 ? 'genre' : 'mood';
}

function groupByOrderedKeys(tracks: Track[], getKey: (track: Track) => string, order: string[]): TrackGroup[] {
  const buckets = new Map<string, Track[]>();
  for (const track of tracks) {
    const key = getKey(track);
    const list = buckets.get(key);
    if (list) {
      list.push(track);
    } else {
      buckets.set(key, [track]);
    }
  }

  const groups: TrackGroup[] = [];
  for (const label of order) {
    const list = buckets.get(label);
    if (list && list.length > 0) {
      groups.push({
        id: label.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        label,
        tracks: list,
      });
      buckets.delete(label);
    }
  }

  for (const [label, list] of buckets.entries()) {
    if (list.length > 0) {
      groups.push({
        id: label.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        label,
        tracks: list,
      });
    }
  }

  return groups;
}

export function classifyTopTracks(
  tracks: Track[],
  mode: TrackClassificationMode
): TrackGroup[] {
  if (tracks.length === 0) return [];

  if (mode === 'genre') {
    const buckets = new Map<string, Track[]>();
    for (const track of tracks) {
      const label = (track.genre || 'Other').trim() || 'Other';
      const list = buckets.get(label);
      if (list) {
        list.push(track);
      } else {
        buckets.set(label, [track]);
      }
    }
    return [...buckets.entries()]
      .sort((a, b) => (b[1].length !== a[1].length ? b[1].length - a[1].length : a[0].localeCompare(b[0])))
      .map(([label, list]) => ({
        id: `genre-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        label,
        tracks: list,
      }));
  }

  if (mode === 'mood') {
    return groupByOrderedKeys(tracks, getTrackMoodBucket, [
      'Romantic & Melodies',
      'Party & Upbeat',
      'Chill & Soulful',
      'Featured Picks',
    ]);
  }

  if (mode === 'length') {
    return groupByOrderedKeys(tracks, getTrackLengthBucket, [
      'Quick Listens (Under 3:30)',
      'Standard Hits (3:30 – 5:15)',
      'Extended Sessions (Over 5:15)',
    ]);
  }

  // 'hits' mode: rank by playCount into Mega Hits, Popular Favorites, and Fresh Finds
  const sorted = [...tracks].sort((a, b) => (b.playCount ?? -1) - (a.playCount ?? -1));
  const third = Math.max(1, Math.ceil(sorted.length / 3));
  const mega = sorted.slice(0, third);
  const popular = sorted.slice(third, third * 2);
  const fresh = sorted.slice(third * 2);

  const groups: TrackGroup[] = [];
  if (mega.length > 0) groups.push({ id: 'hits-mega', label: 'Mega Hits', tracks: mega });
  if (popular.length > 0) groups.push({ id: 'hits-popular', label: 'Popular Favorites', tracks: popular });
  if (fresh.length > 0) groups.push({ id: 'hits-fresh', label: 'Rising Picks', tracks: fresh });
  return groups;
}

export function chunkTracksIntoColumns(tracks: Track[], rowsPerColumn = 5): Track[][] {
  if (tracks.length === 0) return [];
  const size = Math.max(1, Math.floor(rowsPerColumn));
  const columns: Track[][] = [];
  for (let i = 0; i < tracks.length; i += size) {
    columns.push(tracks.slice(i, i + size));
  }
  return columns;
}
