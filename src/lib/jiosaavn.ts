import type { Track } from '../types/music.ts';

const SAAVN_ID_RE = /^[a-zA-Z0-9_-]{4,24}$/;

export interface SaavnMediaItem {
  quality?: string;
  url?: string;
}

export interface SaavnArtistRef {
  name?: string;
}

export interface SaavnSongRaw {
  id?: string;
  name?: string;
  duration?: number | string;
  playCount?: number | string;
  language?: string;
  url?: string;
  album?: { name?: string };
  artists?: {
    primary?: SaavnArtistRef[];
    featured?: SaavnArtistRef[];
  };
  image?: SaavnMediaItem[];
  downloadUrl?: SaavnMediaItem[];
}

export function isValidJioSaavnId(id: unknown): id is string {
  return typeof id === 'string' && SAAVN_ID_RE.test(id);
}

export function decodeHtmlEntities(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n >= 32 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
    })
    .replace(/\s+/g, ' ')
    .trim();
}

export function isAllowedSaavnUrl(rawUrl: unknown): rawUrl is string {
  if (typeof rawUrl !== 'string' || !rawUrl.startsWith('https://')) return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return host === 'saavncdn.com' || host.endsWith('.saavncdn.com');
  } catch {
    return false;
  }
}

function parseQualityKbps(quality?: string): number {
  if (!quality) return 0;
  const match = quality.match(/(\d+)/);
  return match ? Number(match[1]) : 0;
}

export function pickBestSaavnAudioUrls(
  downloadUrl?: SaavnMediaItem[]
): { hd: string; auto: string } | null {
  if (!Array.isArray(downloadUrl) || downloadUrl.length === 0) return null;

  const valid = downloadUrl
    .filter((item): item is { quality?: string; url: string } => isAllowedSaavnUrl(item?.url))
    .map((item) => ({ url: item.url, kbps: parseQualityKbps(item.quality) }))
    .sort((a, b) => b.kbps - a.kbps);

  if (valid.length === 0) return null;

  const hd = valid[0].url;
  const preferredAuto = valid.find((v) => v.kbps >= 128 && v.kbps <= 192) || valid[0];
  return { hd, auto: preferredAuto.url };
}

export function pickBestSaavnImage(imageList?: SaavnMediaItem[], fallback = ''): string {
  if (!Array.isArray(imageList) || imageList.length === 0) return fallback;
  const valid = imageList
    .filter((item): item is { quality?: string; url: string } => isAllowedSaavnUrl(item?.url))
    .map((item) => ({ url: item.url, size: parseQualityKbps(item.quality) }))
    .sort((a, b) => b.size - a.size);
  return valid[0]?.url || fallback;
}

export function formatSaavnGenre(language?: string, defaultGenre = 'Bollywood'): string {
  if (defaultGenre && defaultGenre !== 'All Genres' && defaultGenre !== 'Music') {
    return defaultGenre;
  }
  const lang = (language || '').trim().toLowerCase();
  if (lang === 'hindi') return 'Bollywood';
  if (lang === 'punjabi') return 'Punjabi';
  if (lang === 'tamil') return 'Tamil';
  if (lang === 'telugu') return 'Telugu';
  if (lang === 'malayalam') return 'Malayalam';
  if (lang === 'kannada') return 'Kannada';
  if (lang === 'bengali') return 'Bengali';
  if (lang === 'marathi') return 'Marathi';
  if (lang === 'english') return 'Pop';
  return defaultGenre === 'All Genres' ? 'Bollywood' : defaultGenre;
}

export function mapSaavnSongToTrack(
  raw: SaavnSongRaw,
  defaultGenre: string,
  fallbackCover: string
): { track: Track; urls: { hd: string; auto: string } } | null {
  if (!raw || !isValidJioSaavnId(raw.id)) return null;
  const urls = pickBestSaavnAudioUrls(raw.downloadUrl);
  if (!urls) return null;

  const title = decodeHtmlEntities(raw.name).slice(0, 180);
  if (!title) return null;

  const primaryArtists = Array.isArray(raw.artists?.primary)
    ? raw.artists!.primary
        .map((a) => decodeHtmlEntities(a?.name))
        .filter(Boolean)
        .slice(0, 3)
    : [];
  const artist = primaryArtists.join(', ').slice(0, 140) || 'Indian Artist';

  const durationNum = Number(raw.duration);
  const duration = Number.isFinite(durationNum) && durationNum > 5 && durationNum < 14400 ? Math.round(durationNum) : 210;

  const playCountNum = Number(raw.playCount);
  const playCount = Number.isFinite(playCountNum) && playCountNum > 0 ? Math.round(playCountNum) : undefined;

  const album = raw.album?.name ? decodeHtmlEntities(raw.album.name).slice(0, 140) : undefined;
  const genre = formatSaavnGenre(raw.language, defaultGenre);
  const artworkUrl = pickBestSaavnImage(raw.image, fallbackCover);
  const permalink =
    typeof raw.url === 'string' && raw.url.startsWith('https://www.jiosaavn.com/')
      ? raw.url
      : undefined;

  const track: Track = {
    id: `jiosaavn:${raw.id}`,
    source: 'jiosaavn',
    sourceId: raw.id,
    title,
    artist,
    album,
    genre,
    duration,
    artworkUrl,
    streamUrl: `/api/tracks/jiosaavn/${raw.id}/stream`,
    downloadUrl: `/api/tracks/jiosaavn/${raw.id}/download?title=${encodeURIComponent(`${artist} - ${title}`)}`,
    downloadable: true,
    isPreview: false,
    playCount,
    permalink,
    fileExt: 'm4a',
    bitrate: '320kbps',
  };

  return { track, urls };
}

function normalizeTrackTitleForDedupe(title: string): string {
  return title
    .toLowerCase()
    .replace(/\s*\(from\s+["'“”]?[^)]*["'“”]?\)/gi, '')
    .replace(/\s*\[from\s+["'“”]?[^\]]*["'“”]?\]/gi, '')
    .replace(/\s*-\s*title\s*track\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function dedupeTracks(tracks: Track[]): Track[] {
  const seenIds = new Set<string>();
  const seenTitleKeys = new Set<string>();
  const result: Track[] = [];
  for (const t of tracks) {
    const baseTitle = normalizeTrackTitleForDedupe(t.title) || t.title.toLowerCase().trim();
    const artistTokens = t.artist
      .toLowerCase()
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean);
    const hasOverlap =
      seenTitleKeys.has(baseTitle) &&
      result.some(
        (existing) =>
          (normalizeTrackTitleForDedupe(existing.title) || existing.title.toLowerCase().trim()) ===
            baseTitle &&
          (existing.artist
            .toLowerCase()
            .split(',')
            .map((a) => a.trim())
            .some((ea) => artistTokens.includes(ea)) ||
            Math.abs(existing.duration - t.duration) <= 3)
      );
    if (seenIds.has(t.id) || hasOverlap) continue;
    seenIds.add(t.id);
    seenTitleKeys.add(baseTitle);
    result.push(t);
  }
  return result;
}

export function getSaavnGenreQueries(genre: string): string[] {
  const normalized = genre.trim().toLowerCase();
  const map: Record<string, string[]> = {
    'all genres': [
      'bollywood hits 2025',
      'arijit singh hits',
      'pritam bollywood hits',
      'diljit dosanjh hits',
      'shreya ghoshal hits',
      'sachin jigar hits',
      'vishal shekhar hits',
      'ar rahman hindi hits',
    ],
    bollywood: [
      'bollywood hits 2025',
      'arijit singh bollywood',
      'pritam amitabh bhattacharya',
      'vishal mishra bollywood hits',
    ],
    punjabi: [
      'diljit dosanjh karan aujla punjabi hits',
      'latest punjabi songs 2025',
      'ap dhillon shubh punjabi hits',
      'punjabi party bhangra hits',
    ],
    'hindi pop': [
      'anuv jain',
      'prateek kuhad',
      'darshan raval',
      'armaan malik',
    ],
    tamil: [
      'anirudh tamil hits',
      'latest tamil songs 2025',
      'ar rahman tamil classics',
      'tamil romantic melodies',
    ],
    telugu: [
      'telugu blockbuster hits',
      'latest telugu songs 2025',
      'devi sri prasad thaman telugu hits',
      'telugu melody songs',
    ],
    'lo-fi': [
      'hindi lofi bollywood chill',
      'bollywood slow reverb lofi',
      'rainy night hindi lofi',
      'chill acoustic bollywood',
    ],
    'hip-hop/desi': [
      'divine seedhe maut desi hip hop',
      'krsna raftaar desi rap',
      'emiway mc stan hindi rap',
      'indian underground hip hop',
    ],
    'hip-hop/rap': [
      'divine desi hip hop',
      'indian hip hop hits',
    ],
    sufi: [
      'sufi hits',
      'rahat fateh ali khan',
      'nusrat fateh ali khan',
      'kailash kher',
    ],
    '90s bollywood': [
      'kumar sanu 90s',
      'udit narayan alka yagnik',
      '90s bollywood hits',
      'sonu nigam 90s',
    ],
    ghazal: [
      'jagjit singh best ghazals',
      'pankaj udhas ghazal hits',
      'mehdi hassan classic ghazals',
    ],
    devotional: [
      'hindi bhajan devotional hits',
      'shiva bhajan calm devotional',
      'hanuman chalisa morning bhajan',
    ],
    electronic: [
      'ritviz',
      'nucleya',
      'kshmr',
      'indian edm',
    ],
    classical: [
      'indian classical sitar flute',
      'hindustani classical instrumental',
    ],
    rock: [
      'indian rock band hindi',
      'local train indian ocean rock',
    ],
    pop: [
      'indian pop trending hindi',
      'english pop hits 2025',
    ],
    ambient: [
      'indian instrumental flute ambient',
      'calm bansuri meditation music',
    ],
    jazz: [
      'indian jazz fusion instrumental',
      'smooth evening jazz instrumental',
    ],
    'internet hits': [
      'viral trending instagram reels songs',
      'trending viral hindi english songs 2025',
      'popular viral internet hits',
    ],
    'global pop': [
      'english pop top hits billboard',
      'global viral english pop songs',
    ],
    'indie acoustic': [
      'anuv jain aditya rikhari indie',
      'indian acoustic unplugged hits',
    ],
    'party remixes': [
      'bollywood dj party remix hits',
      'punjabi club dance mashup songs',
    ],
  };
  return map[normalized] || [`${genre.trim()} hindi hits`, `best ${genre.trim()} songs`];
}

export function getSaavnGenreQuery(genre: string): string {
  return getSaavnGenreQueries(genre)[0];
}

