import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import dns from 'dns/promises';
import net from 'net';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { Readable } from 'stream';
import { WebSocketServer, WebSocket } from 'ws';
import type {
  ChatMessage,
  ClientToServerEvent,
  RoomMember,
  RoomState,
  RoomSummary,
  ServerToClientEvent,
  Track,
  TrackSource,
  UserProfile,
} from './src/types/music.ts';
import {
  getSkipVoteThreshold,
  pruneVotesForMembers,
  sortQueueByVotes,
  toggleUserVote,
} from './src/lib/roomVotes.ts';
import {
  extractYouTubeMusicSearchJson,
  extractYouTubeWebInitialData,
  getYouTubeGenreQueries,
  isValidYouTubeId,
  parseYouTubeMusicBrowsePlaylist,
  parseYouTubeMusicSongs,
  parseYouTubeWebVideos,
  upgradeYouTubeThumb,
} from './src/lib/youtube.ts';
import {
  decodeHtmlEntities,
  dedupeTracks,
  formatSaavnGenre,
  getSaavnGenreQueries,
  isAllowedSaavnUrl,
  isValidJioSaavnId,
  mapSaavnSongToTrack,
  pickBestSaavnAudioUrls,
  type SaavnSongRaw,
} from './src/lib/jiosaavn.ts';
import {
  GENRE_SECTIONS,
  pickQueryIndex,
  pickViralArtwork,
  rotateFreshTracks,
  type GenreArtworkItem,
} from './src/lib/discovery.ts';
import {
  normalizeArtistProfileData,
  type ArtistAlbumSummary,
  type ArtistProfileData,
  type RelatedArtistSummary,
} from './src/lib/artistProfile.ts';
import {
  createQueryTicketCode,
  validateUserQueryInput,
  type UserQueryRecord,
} from './src/lib/userQueries.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const AUDIUS_API_BASE = 'https://api.audius.co/v1';
const AUDIUS_APP_NAME = 'Soundroom';
const DATA_DIR = path.resolve(__dirname, '.data');
const ROOMS_FILE = path.join(DATA_DIR, 'rooms.json');
const QUERIES_FILE = path.join(DATA_DIR, 'queries.json');

const ALLOWED_REACTIONS = new Set(['🔥', '❤️', '🎧', '✨', '👏', '🎵']);

const GENRES = [
  'All Genres',
  'Bollywood',
  'Punjabi',
  'Internet Hits',
  'Hindi Pop',
  'Tamil',
  'Telugu',
  'Lo-Fi',
  'Hip-Hop/Desi',
  'Sufi',
  '90s Bollywood',
  'Ghazal',
  'Devotional',
  'Electronic',
  'Global Pop',
  'Indie Acoustic',
  'Party Remixes',
  'Classical',
  'Rock',
  'Pop',
  'Ambient',
  'Jazz',
];

const STARTER_COVERS = {
  lofi: '/src/assets/images/room_cover_lofi_1797769338667.jpg',
  electronic: '/src/assets/images/room_cover_electronic_1797769339341.jpg',
  jazz: '/src/assets/images/room_cover_jazz_1797769339873.jpg',
  indie: '/src/assets/images/room_cover_indie_1797769340589.jpg',
};

// ---------------------------------------------------------------------------
// Security & Validation Helpers
// ---------------------------------------------------------------------------

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const norm = ip.toLowerCase();
    if (norm === '::1' || norm === '::') return true;
    if (norm.startsWith('fc') || norm.startsWith('fd')) return true;
    if (norm.startsWith('fe80:')) return true;
    if (norm.startsWith('::ffff:')) {
      return isPrivateIp(norm.slice(7));
    }
    return false;
  }
  return true;
}

async function assertSafePublicHttpsUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Blocked non-HTTPS URL');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === 'metadata.google.internal'
  ) {
    throw new Error('Blocked local hostname');
  }
  if (net.isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      throw new Error('Blocked private IP');
    }
    return parsed;
  }
  const records = await dns.lookup(hostname, { all: true });
  if (!records.length) {
    throw new Error('DNS lookup returned no addresses');
  }
  for (const rec of records) {
    if (isPrivateIp(rec.address)) {
      throw new Error('Blocked resolved private IP');
    }
  }
  return parsed;
}

async function fetchFollowingSafeRedirects(
  initialUrl: string,
  headers: Record<string, string>,
  signal: AbortSignal,
  maxRedirects = 5
): Promise<globalThis.Response> {
  let currentUrl = initialUrl;
  for (let i = 0; i <= maxRedirects; i++) {
    const safeUrl = await assertSafePublicHttpsUrl(currentUrl);
    const response = await fetch(safeUrl.toString(), {
      method: 'GET',
      headers,
      redirect: 'manual',
      signal,
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        return response;
      }
      currentUrl = new URL(location, safeUrl).toString();
      continue;
    }
    return response;
  }
  throw new Error('Too many redirects');
}

function sanitizeFilename(input: string, ext: 'mp3' | 'm4a'): string {
  const cleaned = input
    .replace(/[\r\n\t\0<>:"/\\|?*]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 96);
  const base = cleaned || 'soundroom-track';
  return `${base}.${ext}`;
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\0/g, '').trim().slice(0, maxLen);
}

function sanitizeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const upper = raw.toUpperCase().trim().replace(/\s+/g, '');
  if (!/^[A-Z0-9-]{3,16}$/.test(upper)) return '';
  return upper;
}

function findRoomByCode(raw: unknown): InternalRoom | undefined {
  const code = sanitizeRoomCode(raw);
  if (!code) return undefined;
  const exact = rooms.get(code);
  if (exact) return exact;
  if (!code.includes('-')) {
    return rooms.get(`SR-${code}`);
  }
  return undefined;
}

function sanitizeHexColor(raw: unknown): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw)) {
    return raw;
  }
  const palette = ['#EF5A3C', '#3B82F6', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6', '#14B8A6'];
  return palette[Math.floor(Math.random() * palette.length)];
}

function validateTrack(raw: unknown): Track | null {
  if (!raw || typeof raw !== 'object') return null;
  const t = raw as Record<string, unknown>;
  const source: TrackSource | null =
    t.source === 'jiosaavn' || t.source === 'youtube' || t.source === 'audius'
      ? t.source
      : null;
  if (!source) return null;
  const sourceId = typeof t.sourceId === 'string' ? t.sourceId : '';
  if (source === 'jiosaavn' && !isValidJioSaavnId(sourceId)) return null;
  if (source === 'youtube' && !isValidYouTubeId(sourceId)) return null;
  if (source === 'audius' && !/^[a-zA-Z0-9]{1,24}$/.test(sourceId)) return null;

  const title = sanitizeText(t.title, 180);
  const artist = sanitizeText(t.artist, 140);
  if (!title || !artist) return null;

  const duration = Number(t.duration);
  const safeDuration = Number.isFinite(duration) && duration > 0 && duration < 86400 ? Math.round(duration) : 180;

  const artworkRaw = typeof t.artworkUrl === 'string' ? t.artworkUrl : '';
  let artworkUrl = STARTER_COVERS.electronic;
  if (source === 'youtube') {
    artworkUrl = upgradeYouTubeThumb(artworkRaw, STARTER_COVERS.electronic);
  } else if (source === 'jiosaavn') {
    artworkUrl = isAllowedSaavnUrl(artworkRaw) ? artworkRaw : STARTER_COVERS.electronic;
  } else if (artworkRaw.startsWith('/src/assets/')) {
    artworkUrl = artworkRaw;
  } else if (artworkRaw.startsWith('https://')) {
    try {
      const parsed = new URL(artworkRaw);
      if (parsed.protocol === 'https:') {
        artworkUrl = parsed.toString();
      }
    } catch {
      artworkUrl = STARTER_COVERS.electronic;
    }
  }

  const fileExt: 'mp3' | 'm4a' = source === 'audius' ? 'mp3' : 'm4a';
  const streamUrl =
    source === 'youtube' ? `youtube:${sourceId}` : `/api/tracks/${source}/${sourceId}/stream`;
  const downloadUrl =
    source === 'youtube'
      ? `https://www.youtube.com/watch?v=${sourceId}`
      : `/api/tracks/${source}/${sourceId}/download?title=${encodeURIComponent(
          `${artist} - ${title}`
        )}`;

  const permalinkRaw =
    source === 'youtube'
      ? `https://www.youtube.com/watch?v=${sourceId}`
      : typeof t.permalink === 'string' && t.permalink.startsWith('https://')
        ? t.permalink
        : undefined;

  return {
    id: `${source}:${sourceId}`,
    source,
    sourceId,
    title,
    artist,
    album: typeof t.album === 'string' ? sanitizeText(t.album, 140) : undefined,
    genre: sanitizeText(t.genre, 60) || 'Music',
    duration: safeDuration,
    artworkUrl,
    streamUrl,
    downloadUrl,
    downloadable: source !== 'youtube',
    isPreview: false,
    playCount: typeof t.playCount === 'number' && Number.isFinite(t.playCount) ? t.playCount : undefined,
    favoriteCount:
      typeof t.favoriteCount === 'number' && Number.isFinite(t.favoriteCount) ? t.favoriteCount : undefined,
    permalink: permalinkRaw,
    fileExt,
    bitrate: source === 'jiosaavn' ? '320kbps' : undefined,
  };
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(4);
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `SR-${suffix}`;
}

// ---------------------------------------------------------------------------
// Music Catalog Adapters (Audius Full Tracks + iTunes Previews)
// ---------------------------------------------------------------------------

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const catalogCache = new Map<string, CacheEntry<Track[]>>();
const itunesPreviewMap = new Map<string, string>();
const CACHE_TTL_MS = 90_000;

function pickFallbackCover(genre: string): string {
  const lower = genre.toLowerCase();
  if (lower.includes('jazz') || lower.includes('classical') || lower.includes('soul') || lower.includes('blues')) {
    return STARTER_COVERS.jazz;
  }
  if (lower.includes('lo-fi') || lower.includes('ambient') || lower.includes('chill')) {
    return STARTER_COVERS.lofi;
  }
  if (lower.includes('rock') || lower.includes('indie') || lower.includes('alternative') || lower.includes('folk')) {
    return STARTER_COVERS.indie;
  }
  return STARTER_COVERS.electronic;
}

interface AudiusTrackRaw {
  id?: string;
  title?: string;
  genre?: string;
  duration?: number;
  is_stream_gated?: boolean;
  is_downloadable?: boolean;
  play_count?: number;
  favorite_count?: number;
  permalink?: string;
  user?: { name?: string; handle?: string };
  artwork?: { '1000x1000'?: string; '480x480'?: string; '150x150'?: string };
}

function mapAudiusTrack(item: AudiusTrackRaw): Track | null {
  if (!item || !item.id || !item.title || item.is_stream_gated) return null;
  if (!/^[a-zA-Z0-9]{1,24}$/.test(item.id)) return null;
  const duration = Number(item.duration);
  if (!Number.isFinite(duration) || duration <= 5) return null;

  const artist = sanitizeText(item.user?.name || item.user?.handle || 'Independent Artist', 140);
  const title = sanitizeText(item.title, 180);
  const genre = sanitizeText(item.genre || 'Electronic', 60);
  const art = item.artwork?.['480x480'] || item.artwork?.['1000x1000'] || item.artwork?.['150x150'];
  const artworkUrl = art && art.startsWith('https://') ? art : pickFallbackCover(genre);
  const permalink =
    typeof item.permalink === 'string' && item.permalink.startsWith('/')
      ? `https://audius.co${item.permalink}`
      : undefined;

  return {
    id: `audius:${item.id}`,
    source: 'audius',
    sourceId: item.id,
    title,
    artist,
    genre,
    duration: Math.round(duration),
    artworkUrl,
    streamUrl: `/api/tracks/audius/${item.id}/stream`,
    downloadUrl: `/api/tracks/audius/${item.id}/download?title=${encodeURIComponent(`${artist} - ${title}`)}`,
    downloadable: true,
    isPreview: false,
    playCount: typeof item.play_count === 'number' ? item.play_count : undefined,
    favoriteCount: typeof item.favorite_count === 'number' ? item.favorite_count : undefined,
    permalink,
    fileExt: 'mp3',
  };
}

interface ItunesTrackRaw {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  primaryGenreName?: string;
  trackTimeMillis?: number;
  artworkUrl100?: string;
  previewUrl?: string;
  trackViewUrl?: string;
}

function mapItunesTrack(item: ItunesTrackRaw): Track | null {
  if (!item || !item.trackId || !item.trackName || !item.previewUrl) return null;
  const sourceId = String(item.trackId);
  if (!/^[0-9]{1,20}$/.test(sourceId)) return null;
  if (!item.previewUrl.startsWith('https://')) return null;

  // Cache trusted preview URL by track ID so download/stream never accepts arbitrary URLs
  itunesPreviewMap.set(sourceId, item.previewUrl);

  const artist = sanitizeText(item.artistName || 'Artist', 140);
  const title = sanitizeText(item.trackName, 180);
  const genre = sanitizeText(item.primaryGenreName || 'Pop', 60);
  const artworkUrl =
    typeof item.artworkUrl100 === 'string' && item.artworkUrl100.startsWith('https://')
      ? item.artworkUrl100.replace('100x100bb', '600x600bb')
      : pickFallbackCover(genre);

  return {
    id: `itunes:${sourceId}`,
    source: 'itunes',
    sourceId,
    title,
    artist,
    album: sanitizeText(item.collectionName || '', 140) || undefined,
    genre,
    duration: 30,
    artworkUrl,
    streamUrl: `/api/tracks/itunes/${sourceId}/stream`,
    downloadUrl: `/api/tracks/itunes/${sourceId}/download?title=${encodeURIComponent(`${artist} - ${title}`)}`,
    downloadable: true,
    isPreview: true,
    permalink:
      typeof item.trackViewUrl === 'string' && item.trackViewUrl.startsWith('https://')
        ? item.trackViewUrl
        : undefined,
    fileExt: 'm4a',
  };
}

async function fetchAudiusTrending(genre: string, limit: number): Promise<Track[]> {
  const safeLimit = Math.min(Math.max(limit, 1), 50);
  const cacheKey = `trending:${genre}:${safeLimit}`;
  const cached = catalogCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  let url: string;
  if (genre && genre !== 'All Genres') {
    if (genre === 'Lo-Fi') {
      url = `${AUDIUS_API_BASE}/tracks/search?query=${encodeURIComponent('lofi chill')}&limit=${safeLimit}&app_name=${AUDIUS_APP_NAME}`;
    } else {
      url = `${AUDIUS_API_BASE}/tracks/trending?genre=${encodeURIComponent(genre)}&limit=${safeLimit}&app_name=${AUDIUS_APP_NAME}`;
    }
  } else {
    url = `${AUDIUS_API_BASE}/tracks/trending?limit=${safeLimit}&app_name=${AUDIUS_APP_NAME}`;
  }

  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) {
    throw new Error(`Catalog upstream error (${res.status})`);
  }
  const json = (await res.json()) as { data?: AudiusTrackRaw[] };
  const tracks = (json.data || [])
    .map(mapAudiusTrack)
    .filter((t): t is Track => t !== null)
    .slice(0, safeLimit);

  catalogCache.set(cacheKey, { value: tracks, expiresAt: Date.now() + CACHE_TTL_MS });
  return tracks;
}

async function searchAudius(query: string, limit: number): Promise<Track[]> {
  const safeLimit = Math.min(Math.max(limit, 1), 40);
  const url = `${AUDIUS_API_BASE}/tracks/search?query=${encodeURIComponent(query)}&limit=${safeLimit}&app_name=${AUDIUS_APP_NAME}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) {
    throw new Error(`Audius search error (${res.status})`);
  }
  const json = (await res.json()) as { data?: AudiusTrackRaw[] };
  return (json.data || []).map(mapAudiusTrack).filter((t): t is Track => t !== null);
}

async function searchItunes(query: string, limit: number): Promise<Track[]> {
  const safeLimit = Math.min(Math.max(limit, 1), 35);
  const url = `https://itunes.apple.com/search?media=music&entity=song&limit=${safeLimit}&term=${encodeURIComponent(query)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) {
    throw new Error(`iTunes search error (${res.status})`);
  }
  const json = (await res.json()) as { results?: ItunesTrackRaw[] };
  return (json.results || []).map(mapItunesTrack).filter((t): t is Track => t !== null);
}

async function resolveItunesPreviewUrl(sourceId: string): Promise<string | null> {
  const cached = itunesPreviewMap.get(sourceId);
  if (cached) return cached;
  const res = await fetch(`https://itunes.apple.com/lookup?id=${encodeURIComponent(sourceId)}&entity=song`, {
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { results?: ItunesTrackRaw[] };
  const match = json.results?.find((r) => String(r.trackId) === sourceId);
  if (match?.previewUrl && match.previewUrl.startsWith('https://')) {
    itunesPreviewMap.set(sourceId, match.previewUrl);
    return match.previewUrl;
  }
  return null;
}

const JIOSAAVN_API_BASE = 'https://saavn.sumit.co/api';
const JIOSAAVN_OFFICIAL_API_BASE = 'https://www.jiosaavn.com/api.php';
const JIOSAAVN_CACHE_TTL_MS = 5 * 60_000;
const jiosaavnStreamMap = new Map<string, { hd: string; auto: string }>();
const saavnEncryptedUrlMap = new Map<string, string>();
const saavnInFlight = new Map<string, Promise<Track[]>>();
const saavnStaleCache = new Map<string, Track[]>();
let saavnRateLimitedUntil = 0;

interface OfficialSaavnResultRaw {
  id?: string;
  title?: string;
  subtitle?: string;
  image?: string;
  perma_url?: string;
  more_info?: {
    album?: string;
    duration?: string | number;
    language?: string;
    encrypted_media_url?: string;
    artistMap?: {
      primary_artists?: Array<{ name?: string }>;
    };
  };
}

function mapOfficialSaavnSongToTrack(
  raw: OfficialSaavnResultRaw,
  defaultGenre: string,
  fallbackCover: string
): Track | null {
  if (!raw || !isValidJioSaavnId(raw.id)) return null;
  const encUrl = raw.more_info?.encrypted_media_url;
  if (typeof encUrl !== 'string' || encUrl.trim().length < 8) return null;

  const title = decodeHtmlEntities(raw.title).slice(0, 180);
  if (!title) return null;

  saavnEncryptedUrlMap.set(raw.id, encUrl.trim());

  const primaryArtists = Array.isArray(raw.more_info?.artistMap?.primary_artists)
    ? raw.more_info!.artistMap!.primary_artists
        .map((a) => decodeHtmlEntities(a?.name))
        .filter(Boolean)
        .slice(0, 3)
    : [];
  const subtitleFallback =
    primaryArtists.length === 0 && typeof raw.subtitle === 'string'
      ? decodeHtmlEntities(raw.subtitle.split(' - ')[0]).slice(0, 140)
      : '';
  const artist = primaryArtists.join(', ').slice(0, 140) || subtitleFallback || 'Indian Artist';

  const durationNum = Number(raw.more_info?.duration);
  const duration =
    Number.isFinite(durationNum) && durationNum > 5 && durationNum < 14400
      ? Math.round(durationNum)
      : 210;

  const album = raw.more_info?.album
    ? decodeHtmlEntities(raw.more_info.album).slice(0, 140)
    : undefined;
  const genre = formatSaavnGenre(raw.more_info?.language, defaultGenre);
  const rawImg =
    typeof raw.image === 'string'
      ? raw.image.replace('-150x150.', '-500x500.').replace('-50x50.', '-500x500.')
      : '';
  const artworkUrl = isAllowedSaavnUrl(rawImg) ? rawImg : fallbackCover;
  const permalink =
    typeof raw.perma_url === 'string' && raw.perma_url.startsWith('https://www.jiosaavn.com/')
      ? raw.perma_url
      : undefined;

  return {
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
    permalink,
    fileExt: 'm4a',
    bitrate: '320kbps',
  };
}

async function searchOfficialJioSaavn(
  query: string,
  defaultGenre = 'All Genres'
): Promise<Track[]> {
  try {
    const url = `${JIOSAAVN_OFFICIAL_API_BASE}?__call=search.getResults&_format=json&_marker=0&api_version=4&ctx=web6dot0&n=24&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': YT_USER_AGENT,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { results?: OfficialSaavnResultRaw[] };
    const rawList = Array.isArray(json?.results) ? json.results : [];
    const mapped: Track[] = [];
    for (const item of rawList) {
      const track = mapOfficialSaavnSongToTrack(item, defaultGenre, STARTER_COVERS.electronic);
      if (track) mapped.push(track);
    }
    return dedupeTracks(mapped);
  } catch {
    return [];
  }
}

async function resolveOfficialSaavnAudioUrls(
  sourceId: string
): Promise<{ hd: string; auto: string } | null> {
  try {
    let encUrl = saavnEncryptedUrlMap.get(sourceId);
    if (!encUrl) {
      const detailsUrl = `${JIOSAAVN_OFFICIAL_API_BASE}?__call=song.getDetails&_format=json&_marker=0&api_version=4&ctx=web6dot0&pids=${encodeURIComponent(sourceId)}`;
      const detailRes = await fetch(detailsUrl, {
        headers: {
          'User-Agent': YT_USER_AGENT,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(8_000),
      });
      if (detailRes.ok) {
        const detailJson = (await detailRes.json()) as {
          songs?: OfficialSaavnResultRaw[];
          [key: string]: unknown;
        };
        const songObj =
          detailJson?.songs?.[0] ??
          ((detailJson?.[sourceId] as OfficialSaavnResultRaw | undefined) || undefined);
        const foundEnc = songObj?.more_info?.encrypted_media_url;
        if (typeof foundEnc === 'string' && foundEnc.trim().length > 8) {
          encUrl = foundEnc.trim();
          saavnEncryptedUrlMap.set(sourceId, encUrl);
        }
      }
    }
    if (!encUrl) return null;

    const authApiUrl = `${JIOSAAVN_OFFICIAL_API_BASE}?__call=song.generateAuthToken&url=${encodeURIComponent(encUrl)}&bitrate=320&api_version=4&_format=json&ctx=web6dot0&_marker=0`;
    const authRes = await fetch(authApiUrl, {
      headers: {
        'User-Agent': YT_USER_AGENT,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(8_000),
    });
    if (!authRes.ok) return null;
    const authJson = (await authRes.json()) as { auth_url?: string };
    const rawAuthUrl = typeof authJson?.auth_url === 'string' ? authJson.auth_url.trim() : '';
    if (!rawAuthUrl.startsWith('https://')) return null;

    const cleanedHd = rawAuthUrl
      .split('?')[0]
      .replace(/^https:\/\/web\.saavncdn\.com\//i, 'https://aac.saavncdn.com/');
    if (!isAllowedSaavnUrl(cleanedHd)) return null;

    const autoCandidate = cleanedHd.replace(/_320\.mp4$/i, '_160.mp4');
    return {
      hd: cleanedHd,
      auto: isAllowedSaavnUrl(autoCandidate) ? autoCandidate : cleanedHd,
    };
  } catch {
    return null;
  }
}

function formatSaavnTracksForRequest(
  rawTracks: Track[],
  safeLimit: number,
  defaultGenre: string
): Track[] {
  const fullLength = rawTracks.filter((t) => t.duration >= 90);
  const pool = fullLength.length >= Math.min(safeLimit, 6) ? fullLength : rawTracks;
  return pool.slice(0, safeLimit).map((t) =>
    defaultGenre && defaultGenre !== 'All Genres' && t.genre !== defaultGenre
      ? { ...t, genre: defaultGenre }
      : t
  );
}

async function searchJioSaavn(
  query: string,
  limit = 24,
  defaultGenre = 'Bollywood'
): Promise<Track[]> {
  const safeLimit = Math.min(Math.max(limit, 1), 40);
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) return [];

  const cacheKey = `saavn:raw:${normalizedQuery}`;
  const cached = catalogCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return formatSaavnTracksForRequest(cached.value, safeLimit, defaultGenre);
  }

  const existingInFlight = saavnInFlight.get(cacheKey);
  if (existingInFlight) {
    const rawTracks = await existingInFlight;
    return formatSaavnTracksForRequest(rawTracks, safeLimit, defaultGenre);
  }

  const task = (async (): Promise<Track[]> => {
    try {
      let deduped: Track[] = [];
      if (Date.now() >= saavnRateLimitedUntil) {
        const url = `${JIOSAAVN_API_BASE}/search/songs?query=${encodeURIComponent(query)}&limit=40`;
        const res = await fetch(url, { signal: AbortSignal.timeout(8_000) });
        if (res.status === 429) {
          const retryAfterSec = Number(res.headers.get('retry-after'));
          const cooldownMs =
            Number.isFinite(retryAfterSec) && retryAfterSec > 0
              ? Math.min(Math.max(retryAfterSec * 1000, 15_000), 120_000)
              : 45_000;
          saavnRateLimitedUntil = Date.now() + cooldownMs;
        } else if (res.ok) {
          const json = (await res.json()) as { data?: { results?: SaavnSongRaw[] } };
          const rawList = Array.isArray(json?.data?.results) ? json.data.results : [];
          const mapped: Track[] = [];
          for (const item of rawList) {
            const resItem = mapSaavnSongToTrack(item, 'All Genres', STARTER_COVERS.electronic);
            if (!resItem) continue;
            jiosaavnStreamMap.set(resItem.track.sourceId, resItem.urls);
            mapped.push(resItem.track);
          }
          deduped = dedupeTracks(mapped);
        }
      }

      if (deduped.length === 0) {
        deduped = await searchOfficialJioSaavn(query, 'All Genres');
      }

      if (deduped.length > 0) {
        catalogCache.set(cacheKey, {
          value: deduped,
          expiresAt: Date.now() + JIOSAAVN_CACHE_TTL_MS,
        });
        saavnStaleCache.set(cacheKey, deduped);
        return deduped;
      }
      return saavnStaleCache.get(cacheKey) ?? [];
    } catch {
      const officialFallback = await searchOfficialJioSaavn(query, 'All Genres');
      if (officialFallback.length > 0) {
        catalogCache.set(cacheKey, {
          value: officialFallback,
          expiresAt: Date.now() + JIOSAAVN_CACHE_TTL_MS,
        });
        saavnStaleCache.set(cacheKey, officialFallback);
        return officialFallback;
      }
      return saavnStaleCache.get(cacheKey) ?? [];
    } finally {
      saavnInFlight.delete(cacheKey);
    }
  })();

  saavnInFlight.set(cacheKey, task);
  const rawTracks = await task;
  return formatSaavnTracksForRequest(rawTracks, safeLimit, defaultGenre);
}

async function fetchJioSaavnTrending(
  genre: string,
  limit = 24,
  seed?: number,
  excludeIds?: ReadonlySet<string>
): Promise<Track[]> {
  const queries = getSaavnGenreQueries(genre);
  const safeLimit = Math.min(Math.max(limit, 1), 60);
  const targetGenre = genre === 'All Genres' ? 'All Genres' : genre;

  if (seed !== undefined && queries.length > 1) {
    const primaryIdx = pickQueryIndex(seed, queries.length);
    const secondaryIdx = pickQueryIndex(seed + 1, queries.length);
    const chosenQueries =
      primaryIdx === secondaryIdx ? [queries[primaryIdx]] : [queries[primaryIdx], queries[secondaryIdx]];
    const settled = await Promise.allSettled(
      chosenQueries.map((q) => searchJioSaavn(q, Math.max(safeLimit, 20), targetGenre))
    );
    const combined: Track[] = [];
    for (const item of settled) {
      if (item.status === 'fulfilled') combined.push(...item.value);
    }
    const deduped = dedupeTracks(combined);
    if (deduped.length > 0) {
      return rotateFreshTracks({
        tracks: deduped,
        seenIds: excludeIds ?? new Set<string>(),
        seed,
        limit: safeLimit,
      });
    }
  }

  return searchJioSaavn(queries[0], safeLimit, targetGenre);
}

async function resolveSaavnAudioUrl(
  sourceId: string,
  quality: 'hd' | 'auto'
): Promise<string | null> {
  if (!isValidJioSaavnId(sourceId)) return null;
  const cached = jiosaavnStreamMap.get(sourceId);
  if (cached) {
    const candidate = quality === 'auto' ? cached.auto : cached.hd;
    if (isAllowedSaavnUrl(candidate)) return candidate;
  }

  let urls: { hd: string; auto: string } | null = null;
  if (!saavnEncryptedUrlMap.has(sourceId) && Date.now() >= saavnRateLimitedUntil) {
    try {
      const res = await fetch(`${JIOSAAVN_API_BASE}/songs/${encodeURIComponent(sourceId)}`, {
        signal: AbortSignal.timeout(8_000),
      });
      if (res.status === 429) {
        saavnRateLimitedUntil = Date.now() + 45_000;
      } else if (res.ok) {
        const json = (await res.json()) as { data?: SaavnSongRaw[] };
        const song = Array.isArray(json?.data) ? json.data[0] : null;
        urls = pickBestSaavnAudioUrls(song?.downloadUrl);
      }
    } catch {
      // Fall back to official JioSaavn token resolution below
    }
  }

  if (!urls) {
    urls = await resolveOfficialSaavnAudioUrls(sourceId);
  }
  if (!urls) return null;

  jiosaavnStreamMap.set(sourceId, urls);
  const chosen = quality === 'auto' ? urls.auto : urls.hd;
  return isAllowedSaavnUrl(chosen) ? chosen : null;
}

const YT_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const YT_SONGS_FILTER_PARAMS = 'EgWKAQIIAWoKEAMQBBAJEAoQBQ%3D%3D';

let ytMusicApiBlockedUntil = 0;
let ytWebApiBlockedUntil = 0;

const YT_CHART_PLAYLIST_BY_GENRE: Record<string, string> = {};

async function fetchYouTubeMusicPlaylist(
  browseId: string,
  defaultGenre = 'Music',
  limit = 24
): Promise<Track[]> {
  const safeLimit = Math.min(Math.max(limit, 1), 40);
  const cacheKey = `yt:browse:${browseId}:${defaultGenre}:${safeLimit}`;
  const cached = catalogCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  try {
    const res = await fetch('https://music.youtube.com/youtubei/v1/browse', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': YT_USER_AGENT,
        'Accept-Language': 'en-US,en;q=0.9',
        Origin: 'https://music.youtube.com',
        Referer: 'https://music.youtube.com/',
      },
      body: JSON.stringify({
        context: {
          client: {
            clientName: 'WEB_REMIX',
            clientVersion: '1.20250101.01.00',
            hl: 'en',
            gl: 'IN',
          },
        },
        browseId,
      }),
      signal: AbortSignal.timeout(7_000),
    });
    if (!res.ok) return [];
    const json = (await res.json()) as unknown;
    const tracks = parseYouTubeMusicBrowsePlaylist(
      json,
      defaultGenre,
      pickFallbackCover,
      safeLimit
    );
    if (tracks.length > 0) {
      catalogCache.set(cacheKey, { value: tracks, expiresAt: Date.now() + 300_000 });
    }
    return tracks;
  } catch {
    return [];
  }
}

async function searchYouTubeMusic(
  query: string,
  limit = 24,
  defaultGenre = 'Music',
  allowWebFallback = true
): Promise<Track[]> {
  const safeLimit = Math.min(Math.max(limit, 1), 40);
  const cacheKey = `yt:search:${query.toLowerCase()}:${defaultGenre}:${safeLimit}:${allowWebFallback ? 1 : 0}`;
  const cached = catalogCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  const tracks: Track[] = [];
  const seenIds = new Set<string>();
  const appendUnique = (items: Track[]) => {
    for (const item of items) {
      if (!seenIds.has(item.id) && tracks.length < safeLimit) {
        seenIds.add(item.id);
        tracks.push(item);
      }
    }
  };

  // Tier 1: YouTube Music Songs catalog POST API (official album art + metadata)
  if (Date.now() > ytMusicApiBlockedUntil) {
    try {
      const res = await fetch('https://music.youtube.com/youtubei/v1/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': YT_USER_AGENT,
          'Accept-Language': 'en-US,en;q=0.9',
          Origin: 'https://music.youtube.com',
          Referer: 'https://music.youtube.com/',
        },
        body: JSON.stringify({
          context: {
            client: {
              clientName: 'WEB_REMIX',
              clientVersion: '1.20250101.01.00',
              hl: 'en',
              gl: 'IN',
            },
          },
          query,
          params: YT_SONGS_FILTER_PARAMS,
        }),
        signal: AbortSignal.timeout(6_000),
      });

      if (res.status === 403 || res.status === 429) {
        ytMusicApiBlockedUntil = Date.now() + 5 * 60_000;
      } else if (res.ok) {
        const ctype = res.headers.get('content-type') || '';
        if (ctype.includes('json')) {
          const json = (await res.json()) as unknown;
          appendUnique(parseYouTubeMusicSongs(json, defaultGenre, pickFallbackCover, safeLimit));
        } else {
          ytMusicApiBlockedUntil = Date.now() + 5 * 60_000;
        }
      }
    } catch {
      // Fall through cleanly to Tier 2 HTML
    }
  }

  // Tier 2 + Tier 3 in parallel: YouTube Music web search initialData + YouTube official audio results
  if (tracks.length < Math.min(8, safeLimit)) {
    const fetchYtmHtml = async (): Promise<Track[]> => {
      try {
        const res = await fetch(
          `https://music.youtube.com/search?q=${encodeURIComponent(query)}`,
          {
            headers: {
              'User-Agent': YT_USER_AGENT,
              'Accept-Language': 'en-US,en;q=0.9',
            },
            signal: AbortSignal.timeout(6_000),
          }
        );
        if (!res.ok) return [];
        const html = await res.text();
        const initialJson = extractYouTubeMusicSearchJson(html);
        return initialJson
          ? parseYouTubeMusicSongs(initialJson, defaultGenre, pickFallbackCover, safeLimit)
          : [];
      } catch {
        return [];
      }
    };

    const fetchYtWebHtml = async (): Promise<Track[]> => {
      if (!allowWebFallback) return [];
      try {
        const res = await fetch(
          `https://www.youtube.com/results?search_query=${encodeURIComponent(
            `${query} official audio`
          )}&sp=EgIQAQ%253D%253D`,
          {
            headers: {
              'User-Agent': YT_USER_AGENT,
              'Accept-Language': 'en-US,en;q=0.9',
            },
            signal: AbortSignal.timeout(6_000),
          }
        );
        if (!res.ok) return [];
        const html = await res.text();
        const initialData = extractYouTubeWebInitialData(html);
        return initialData
          ? parseYouTubeWebVideos(initialData, defaultGenre, pickFallbackCover, safeLimit)
          : [];
      } catch {
        return [];
      }
    };

    const [ytmHtmlTracks, ytWebHtmlTracks] = await Promise.all([
      fetchYtmHtml(),
      fetchYtWebHtml(),
    ]);

    // Prefer crisp square YouTube Music album tracks before general video results
    const albumTracks = ytmHtmlTracks.filter((t) =>
      t.artworkUrl.includes('googleusercontent.com')
    );
    const otherYtmTracks = ytmHtmlTracks.filter(
      (t) => !t.artworkUrl.includes('googleusercontent.com')
    );
    appendUnique(albumTracks);
    appendUnique(otherYtmTracks);
    appendUnique(ytWebHtmlTracks);
  }

  tracks.sort(
    (a, b) =>
      (b.artworkUrl.includes('googleusercontent.com') ? 1 : 0) -
      (a.artworkUrl.includes('googleusercontent.com') ? 1 : 0)
  );

  if (tracks.length > 0) {
    catalogCache.set(cacheKey, { value: tracks, expiresAt: Date.now() + 180_000 });
  }
  return tracks;
}

async function fetchYouTubeTrending(
  genre: string,
  limit = 24,
  seed?: number,
  excludeIds?: ReadonlySet<string>
): Promise<Track[]> {
  const safeLimit = Math.min(Math.max(limit, 1), 60);
  const normalized = genre.trim().toLowerCase();

  if (normalized === 'all genres') {
    const featuredGenres = ['Bollywood', 'Punjabi', 'Internet Hits', 'Hindi Pop', 'Lo-Fi', 'Global Pop'];
    const rotation = pickQueryIndex(seed ?? 0, 3);
    const chosenGenres = [
      'Bollywood',
      'Punjabi',
      'Internet Hits',
      featuredGenres[(3 + rotation) % featuredGenres.length],
    ];
    const perGenreTarget = Math.max(10, Math.ceil(safeLimit / chosenGenres.length) + 2);

    const settled = await Promise.allSettled(
      chosenGenres.map(async (g) => {
        const queries = getYouTubeGenreQueries(g);
        const q = queries[pickQueryIndex(seed ?? 0, queries.length)];
        const items = await searchYouTubeMusic(q, perGenreTarget, g, true);
        return items.slice(0, perGenreTarget);
      })
    );

    const collected: Track[] = [];
    for (const r of settled) {
      if (r.status === 'fulfilled') collected.push(...r.value);
    }

    const deduped = dedupeTracks(collected);
    if (deduped.length === 0) return [];

    if (seed !== undefined) {
      return rotateFreshTracks({
        tracks: deduped,
        seenIds: excludeIds ?? new Set<string>(),
        seed,
        limit: safeLimit,
      });
    }
    return deduped.slice(0, safeLimit);
  }

  const queries = getYouTubeGenreQueries(genre);
  const defaultGenre = genre;
  const startIdx = pickQueryIndex(seed ?? 0, queries.length);
  const secondIdx = pickQueryIndex((seed ?? 0) + 1, queries.length);
  const primaryQuery = queries[startIdx];
  const secondaryQuery = queries.length > 1 && secondIdx !== startIdx ? queries[secondIdx] : null;
  const chartPlaylistId = YT_CHART_PLAYLIST_BY_GENRE[normalized];

  const tasks: Array<Promise<Track[]>> = [
    searchYouTubeMusic(primaryQuery, Math.min(28, safeLimit), defaultGenre, true),
  ];
  if (secondaryQuery) {
    tasks.push(searchYouTubeMusic(secondaryQuery, 20, defaultGenre, true));
  }
  if (chartPlaylistId) {
    tasks.push(fetchYouTubeMusicPlaylist(chartPlaylistId, defaultGenre, Math.min(28, safeLimit)));
  }

  const settled = await Promise.allSettled(tasks);
  const collected: Track[] = [];
  for (const r of settled) {
    if (r.status === 'fulfilled') collected.push(...r.value);
  }

  const deduped = dedupeTracks(collected);
  if (deduped.length === 0) return [];

  if (seed !== undefined) {
    return rotateFreshTracks({
      tracks: deduped,
      seenIds: excludeIds ?? new Set<string>(),
      seed,
      limit: safeLimit,
    });
  }
  return deduped.slice(0, safeLimit);
}

// ---------------------------------------------------------------------------
// Real-Time Listening Rooms State (Server as Source of Truth)
// ---------------------------------------------------------------------------

interface PersistedRoom {
  code: string;
  name: string;
  description: string;
  coverUrl: string;
  hostOnlyControls: boolean;
  isPublic: boolean;
  createdAt: number;
  playback: RoomState['playback'];
  queue: Track[];
  history: Track[];
  messages: ChatMessage[];
}

interface InternalRoom extends PersistedRoom {
  members: Map<string, RoomMember>;
  sockets: Set<ConnectedClient>;
  queueVotes: Record<string, string[]>;
  skipVotes: string[];
}

interface ConnectedClient {
  ws: WebSocket;
  user: UserProfile | null;
  roomCode: string | null;
  lastReactionAt: number;
  lastChatAt: number;
}

const rooms = new Map<string, InternalRoom>();
const clients = new Set<ConnectedClient>();

function createStarterRooms(): void {
  const now = Date.now();
  const starters: Array<{ code: string; name: string; description: string; coverUrl: string }> = [
    {
      code: 'SR-LOFI',
      name: 'Hindi Lo-Fi Lounge',
      description: 'Slowed Bollywood beats, midnight study grooves, and mellow Indian vibes.',
      coverUrl: STARTER_COVERS.lofi,
    },
    {
      code: 'SR-CLUB',
      name: 'Desi Beats Club',
      description: 'Trending Punjabi, Bollywood remixes, and Desi hip-hop played in sync.',
      coverUrl: STARTER_COVERS.electronic,
    },
    {
      code: 'SR-JAZZ',
      name: 'Sufi & Unplugged',
      description: 'Soulful Sufi nights, classic ghazals, and warm acoustic sessions.',
      coverUrl: STARTER_COVERS.jazz,
    },
  ];
  for (const s of starters) {
    if (!rooms.has(s.code)) {
      rooms.set(s.code, {
        code: s.code,
        name: s.name,
        description: s.description,
        coverUrl: s.coverUrl,
        hostOnlyControls: false,
        isPublic: true,
        createdAt: now,
        playback: {
          currentTrack: null,
          isPlaying: false,
          positionSec: 0,
          serverUpdatedAt: now,
        },
        queue: [],
        queueVotes: {},
        skipVotes: [],
        history: [],
        messages: [],
        members: new Map(),
        sockets: new Set(),
      });
    }
  }
}

function loadPersistedRooms(): void {
  createStarterRooms();
  try {
    if (!fs.existsSync(ROOMS_FILE)) return;
    const raw = fs.readFileSync(ROOMS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as PersistedRoom[];
    if (!Array.isArray(parsed)) return;
    for (const item of parsed) {
      const code = sanitizeRoomCode(item.code);
      if (!code) continue;
      const now = Date.now();
      rooms.set(code, {
        code,
        name: sanitizeText(item.name, 60) || 'Listening Room',
        description: sanitizeText(item.description, 160),
        coverUrl:
          typeof item.coverUrl === 'string' &&
          (item.coverUrl.startsWith('/src/assets/') || item.coverUrl.startsWith('https://'))
            ? item.coverUrl
            : STARTER_COVERS.indie,
        hostOnlyControls: Boolean(item.hostOnlyControls),
        isPublic: item.isPublic !== false,
        createdAt: Number(item.createdAt) || now,
        playback: {
          currentTrack: validateTrack(item.playback?.currentTrack),
          isPlaying: false,
          positionSec:
            Number.isFinite(item.playback?.positionSec) && (item.playback?.positionSec ?? 0) >= 0
              ? item.playback.positionSec
              : 0,
          serverUpdatedAt: now,
        },
        queue: Array.isArray(item.queue)
          ? item.queue.map(validateTrack).filter((t): t is Track => t !== null).slice(0, 100)
          : [],
        queueVotes: {},
        skipVotes: [],
        history: Array.isArray(item.history)
          ? item.history.map(validateTrack).filter((t): t is Track => t !== null).slice(0, 40)
          : [],
        messages: Array.isArray(item.messages) ? item.messages.slice(-150) : [],
        members: new Map(),
        sockets: new Set(),
      });
    }
  } catch (err) {
    console.warn('Could not load persisted rooms:', err);
  }
}

let persistTimer: NodeJS.Timeout | null = null;
function schedulePersistRooms(): void {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      const data: PersistedRoom[] = Array.from(rooms.values()).map((r) => ({
        code: r.code,
        name: r.name,
        description: r.description,
        coverUrl: r.coverUrl,
        hostOnlyControls: r.hostOnlyControls,
        isPublic: r.isPublic,
        createdAt: r.createdAt,
        playback: r.playback,
        queue: r.queue.slice(0, 100),
        history: r.history.slice(0, 40),
        messages: r.messages.slice(-150),
      }));
      const tmpPath = `${ROOMS_FILE}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
      fs.renameSync(tmpPath, ROOMS_FILE);
    } catch (err) {
      console.warn('Could not persist rooms:', err);
    }
  }, 800);
}

function getRoomHostId(room: InternalRoom): string | null {
  for (const m of room.members.values()) {
    if (m.isHost) return m.id;
  }
  return null;
}

function computeLivePosition(room: InternalRoom, now = Date.now()): number {
  const { currentTrack, isPlaying, positionSec, serverUpdatedAt } = room.playback;
  if (!currentTrack) return 0;
  if (!isPlaying) return Math.min(Math.max(0, positionSec), currentTrack.duration);
  const elapsed = (now - serverUpdatedAt) / 1000;
  return Math.min(Math.max(0, positionSec + elapsed), currentTrack.duration);
}

function toRoomState(room: InternalRoom): RoomState {
  const members = Array.from(room.members.values()).sort((a, b) => a.joinedAt - b.joinedAt);
  return {
    code: room.code,
    name: room.name,
    description: room.description,
    coverUrl: room.coverUrl,
    hostId: getRoomHostId(room),
    hostOnlyControls: room.hostOnlyControls,
    isPublic: room.isPublic,
    createdAt: room.createdAt,
    playback: room.playback,
    queue: room.queue,
    queueVotes: room.queueVotes,
    skipVotes: room.skipVotes,
    history: room.history,
    members,
    messages: room.messages,
  };
}

function getPublicRoomSummaries(): RoomSummary[] {
  return Array.from(rooms.values())
    .filter((r) => r.isPublic)
    .map((r) => ({
      code: r.code,
      name: r.name,
      description: r.description,
      coverUrl: r.playback.currentTrack?.artworkUrl || r.coverUrl,
      listenerCount: r.members.size,
      currentTrack: r.playback.currentTrack,
      isPlaying: r.playback.isPlaying,
      hostOnlyControls: r.hostOnlyControls,
      createdAt: r.createdAt,
    }))
    .sort((a, b) => b.listenerCount - a.listenerCount || b.createdAt - a.createdAt);
}

function sendJson(ws: WebSocket, event: ServerToClientEvent): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(event));
  }
}

function broadcastToRoom(room: InternalRoom, event: ServerToClientEvent): void {
  const payload = JSON.stringify(event);
  for (const client of room.sockets) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload);
    }
  }
}

function broadcastRoomSummaries(): void {
  const event: ServerToClientEvent = { type: 'rooms:updated', rooms: getPublicRoomSummaries() };
  const payload = JSON.stringify(event);
  for (const client of clients) {
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload);
    }
  }
}

function pushSystemMessage(room: InternalRoom, text: string): void {
  const msg: ChatMessage = {
    id: crypto.randomUUID(),
    type: 'system',
    senderName: 'Soundroom',
    text,
    timestamp: Date.now(),
  };
  room.messages.push(msg);
  if (room.messages.length > 150) {
    room.messages = room.messages.slice(-150);
  }
  broadcastToRoom(room, { type: 'chat:message', message: msg });
  schedulePersistRooms();
}

function canControlPlayback(room: InternalRoom, client: ConnectedClient): boolean {
  if (!room.hostOnlyControls) return true;
  const hostId = getRoomHostId(room);
  return !hostId || client.user?.id === hostId;
}

function removeClientFromCurrentRoom(client: ConnectedClient): void {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;

  room.sockets.delete(client);
  if (!client.user) return;

  // Check if user still has another tab/socket connected to this room
  const stillConnected = Array.from(room.sockets).some((c) => c.user?.id === client.user?.id);
  if (!stillConnected) {
    const existingMember = room.members.get(client.user.id);
    const wasHost = existingMember?.isHost;
    room.members.delete(client.user.id);

    if (wasHost && room.members.size > 0) {
      const nextHost = Array.from(room.members.values()).sort((a, b) => a.joinedAt - b.joinedAt)[0];
      if (nextHost) {
        nextHost.isHost = true;
      }
    }

    // Prune votes belonging to the departed listener
    const activeIds = new Set(room.members.keys());
    const queueIds = new Set(room.queue.map((t) => t.id));
    const pruned = pruneVotesForMembers(room.skipVotes, room.queueVotes, activeIds, queueIds);
    room.skipVotes = pruned.skipVotes;
    room.queueVotes = pruned.queueVotes;
    room.queue = sortQueueByVotes(room.queue, room.queueVotes);

    // Pause automatically if everyone left the room
    if (room.members.size === 0 && room.playback.isPlaying) {
      const now = Date.now();
      room.playback = {
        ...room.playback,
        positionSec: computeLivePosition(room, now),
        isPlaying: false,
        serverUpdatedAt: now,
      };
      schedulePersistRooms();
    }

    broadcastToRoom(room, {
      type: 'members:updated',
      members: Array.from(room.members.values()).sort((a, b) => a.joinedAt - b.joinedAt),
      hostId: getRoomHostId(room),
    });
    broadcastToRoom(room, {
      type: 'queue:updated',
      queue: room.queue,
      queueVotes: room.queueVotes,
    });
    broadcastToRoom(room, {
      type: 'votes:updated',
      queueVotes: room.queueVotes,
      skipVotes: room.skipVotes,
    });
    pushSystemMessage(room, `${client.user.name} left the room`);
    broadcastRoomSummaries();
  }
}

function advanceTrackInRoom(room: InternalRoom, actorName?: string): void {
  const now = Date.now();
  if (room.playback.currentTrack) {
    room.history = [
      room.playback.currentTrack,
      ...room.history.filter((t) => t.id !== room.playback.currentTrack?.id),
    ].slice(0, 40);
    broadcastToRoom(room, { type: 'history:updated', history: room.history });
  }

  const next = room.queue.shift() || null;
  if (next) {
    delete room.queueVotes[next.id];
  }
  room.skipVotes = [];
  broadcastToRoom(room, { type: 'queue:updated', queue: room.queue, queueVotes: room.queueVotes });
  broadcastToRoom(room, { type: 'votes:updated', queueVotes: room.queueVotes, skipVotes: room.skipVotes });
  room.playback = {
    currentTrack: next,
    isPlaying: Boolean(next),
    positionSec: 0,
    serverUpdatedAt: now,
  };
  broadcastToRoom(room, { type: 'playback:updated', playback: room.playback, serverNow: now, actorName });
  broadcastRoomSummaries();
  schedulePersistRooms();
}

// Periodically check active rooms for track end so auto-advance is server-authoritative
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (!room.playback.isPlaying || !room.playback.currentTrack) continue;
    const pos = computeLivePosition(room, now);
    if (pos >= room.playback.currentTrack.duration + 1.5) {
      if (room.queue.length > 0) {
        advanceTrackInRoom(room);
      } else {
        room.playback = {
          ...room.playback,
          isPlaying: false,
          positionSec: room.playback.currentTrack.duration,
          serverUpdatedAt: now,
        };
        broadcastToRoom(room, { type: 'playback:updated', playback: room.playback, serverNow: now });
        broadcastRoomSummaries();
        schedulePersistRooms();
      }
    }
  }
}, 2000);

// ---------------------------------------------------------------------------
// Express App & Routes
// ---------------------------------------------------------------------------

loadPersistedRooms();

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

const ALLOWED_ORIGINS = new Set([
  'https://localhost',
  'http://localhost',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5173',
  'capacitor://localhost',
]);

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Range');
    res.setHeader(
      'Access-Control-Expose-Headers',
      'Content-Length, Content-Range, Accept-Ranges'
    );
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
  }
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/api/tracks/genres', (_req, res) => {
  res.json({ genres: GENRES });
});

let genreViralPoolsCache: {
  pools: Record<string, Track[]>;
  expiresAt: number;
} | null = null;
let genreViralPoolsInFlight: Promise<Record<string, Track[]>> | null = null;
const GENRE_VIRAL_POOL_TTL_MS = 30 * 60 * 1000;

async function getGenreViralPools(): Promise<Record<string, Track[]>> {
  if (genreViralPoolsCache && genreViralPoolsCache.expiresAt > Date.now()) {
    return genreViralPoolsCache.pools;
  }
  if (genreViralPoolsInFlight) {
    return genreViralPoolsInFlight;
  }

  genreViralPoolsInFlight = (async () => {
    const pools: Record<string, Track[]> = {};
    // Gentle batches of 3 with 1 primary YouTube Music lookup per genre to avoid rate limits
    for (let i = 0; i < GENRE_SECTIONS.length; i += 3) {
      const batch = GENRE_SECTIONS.slice(i, i + 3);
      const settled = await Promise.allSettled(
        batch.map(async (section) => {
          const chartId = YT_CHART_PLAYLIST_BY_GENRE[section.id.trim().toLowerCase()];
          let combined: Track[] = chartId
            ? await fetchYouTubeMusicPlaylist(chartId, section.id, 14)
            : [];
          if (combined.length < 6) {
            const ytQuery = getYouTubeGenreQueries(section.id)[0];
            const ytTracks = await searchYouTubeMusic(ytQuery, 14, section.id, true);
            combined = [...combined, ...ytTracks];
          }
          if (combined.length === 0) {
            const saavnQuery = getSaavnGenreQueries(section.id)[0];
            const saavnTracks = await searchJioSaavn(saavnQuery, 14, section.id);
            combined = saavnTracks;
          }
          return { genreId: section.id, tracks: dedupeTracks(combined) };
        })
      );

      for (const result of settled) {
        if (result.status !== 'fulfilled') continue;
        if (result.value.tracks.length > 0) {
          pools[result.value.genreId] = result.value.tracks;
        }
      }
    }

    const loadedCount = Object.keys(pools).length;
    if (loadedCount > 0) {
      const ttl = loadedCount >= GENRE_SECTIONS.length ? GENRE_VIRAL_POOL_TTL_MS : 60 * 1000;
      genreViralPoolsCache = {
        pools,
        expiresAt: Date.now() + ttl,
      };
    }
    return pools;
  })();

  try {
    return await genreViralPoolsInFlight;
  } finally {
    genreViralPoolsInFlight = null;
  }
}

app.get('/api/tracks/genre-thumbnails', async (req: Request, res: Response) => {
  const rawSeed = req.query.seed;
  const seed =
    typeof rawSeed === 'string' && rawSeed.trim() !== '' && Number.isFinite(Number(rawSeed))
      ? Math.abs(Math.floor(Number(rawSeed)))
      : Math.floor(Date.now() / 1000);
  const rawExclude = typeof req.query.exclude === 'string' ? req.query.exclude : '';
  const excludeUrls = new Set<string>(
    rawExclude
      .split(',')
      .map((u) => u.trim())
      .filter((u) => u.startsWith('https://') || u.startsWith('http://'))
      .slice(0, 48)
  );

  res.setHeader('Cache-Control', 'no-store');

  try {
    const pools = await getGenreViralPools();
    const usedUrls = new Set<string>();
    const thumbnails: Record<string, GenreArtworkItem> = {};

    GENRE_SECTIONS.forEach((section, idx) => {
      const tracks = pools[section.id];
      if (!tracks || tracks.length === 0) return;
      const picked = pickViralArtwork({
        genre: section.id,
        tracks,
        seed: seed + idx * 17,
        usedArtworkUrls: usedUrls,
        excludeArtworkUrls: excludeUrls,
        topPoolSize: 10,
      });
      if (picked) {
        thumbnails[section.id] = picked;
        usedUrls.add(picked.artworkUrl);
      }
    });

    res.json({ thumbnails });
  } catch (err) {
    console.error('Genre thumbnails fetch failed:', err);
    res.status(502).json({ error: 'Unable to load genre artwork right now.' });
  }
});

app.get('/api/tracks/trending', async (req: Request, res: Response) => {
  const genre = sanitizeText(req.query.genre, 60) || 'All Genres';
  const limit = Number(req.query.limit) || 24;
  const rawSeed = req.query.seed;
  const parsedSeed =
    typeof rawSeed === 'string' && rawSeed.trim() !== '' && Number.isFinite(Number(rawSeed))
      ? Math.abs(Math.floor(Number(rawSeed)))
      : undefined;
  const rawExclude = typeof req.query.exclude === 'string' ? req.query.exclude : '';
  const excludeIds = new Set<string>(
    rawExclude
      .split(',')
      .map((id) => sanitizeText(id, 64))
      .filter(Boolean)
      .slice(0, 120)
  );

  if (parsedSeed !== undefined) {
    res.setHeader('Cache-Control', 'no-store');
  }

  try {
    const saavnTracks = await fetchJioSaavnTrending(genre, limit, parsedSeed, excludeIds);
    if (saavnTracks.length > 0) {
      res.json({ tracks: saavnTracks });
      return;
    }
  } catch (err) {
    console.warn('JioSaavn trending unavailable, falling back:', err);
  }
  try {
    const ytTracks = await fetchYouTubeTrending(genre, limit, parsedSeed, excludeIds);
    if (ytTracks.length > 0) {
      res.json({ tracks: ytTracks });
      return;
    }
  } catch (err) {
    console.warn('YouTube Music trending fallback unavailable:', err);
  }
  try {
    const fallbackTracks = await fetchAudiusTrending(genre, limit);
    if (fallbackTracks.length > 0) {
      res.json({
        tracks:
          parsedSeed !== undefined
            ? rotateFreshTracks({ tracks: fallbackTracks, seenIds: excludeIds, seed: parsedSeed, limit })
            : fallbackTracks,
      });
      return;
    }
  } catch (err) {
    console.warn('Audius trending fallback unavailable:', err);
  }
  res.json({ tracks: [] });
});

app.get('/api/tracks/search', async (req: Request, res: Response) => {
  try {
    const query = sanitizeText(req.query.q, 120);
    const source = sanitizeText(req.query.source, 20) || 'youtube';
    const limit = Number(req.query.limit) || 28;

    if (!query) {
      const genre = sanitizeText(req.query.genre, 60) || 'All Genres';
      const ytTracks = await fetchYouTubeTrending(genre, limit);
      if (ytTracks.length > 0) {
        res.json({ tracks: ytTracks });
        return;
      }
      const saavnTracks = await fetchJioSaavnTrending(genre, limit);
      res.json({
        tracks: saavnTracks.length ? saavnTracks : await fetchAudiusTrending(genre, limit),
      });
      return;
    }

    if (source === 'youtube') {
      const tracks = await searchYouTubeMusic(query, limit);
      res.json({ tracks });
      return;
    }

    if (source === 'jiosaavn') {
      const tracks = await searchJioSaavn(query, limit, 'All Genres');
      res.json({ tracks });
      return;
    }

    if (source === 'audius') {
      const tracks = await searchAudius(query, limit);
      res.json({ tracks });
      return;
    }

    if (source === 'all') {
      const [ytTracks, saavnTracks, audiusTracks] = await Promise.allSettled([
        searchYouTubeMusic(query, Math.ceil(limit * 0.6)),
        searchJioSaavn(query, Math.ceil(limit * 0.3), 'All Genres'),
        searchAudius(query, Math.ceil(limit * 0.15)),
      ]);
      const combined: Track[] = [
        ...(ytTracks.status === 'fulfilled' ? ytTracks.value : []),
        ...(saavnTracks.status === 'fulfilled' ? saavnTracks.value : []),
        ...(audiusTracks.status === 'fulfilled' ? audiusTracks.value : []),
      ];
      res.json({ tracks: dedupeTracks(combined) });
      return;
    }

    const tracks = await searchYouTubeMusic(query, limit);
    res.json({ tracks });
  } catch (err) {
    console.error('Search failed:', err);
    if (req.query.optional === '1') {
      res.json({ tracks: [] });
      return;
    }
    res.status(502).json({ error: 'Music search failed. Please try again.' });
  }
});

// ---------------------------------------------------------------------------
// Artist / Singer Profile & User Queries Endpoints
// ---------------------------------------------------------------------------

interface SaavnImageItem {
  quality?: string;
  url?: string;
}

interface SaavnArtistSearchItem {
  id?: string;
  name?: string;
  image?: SaavnImageItem[] | string;
}

interface SaavnArtistDetailsRaw {
  id?: string;
  name?: string;
  isVerified?: boolean;
  followerCount?: number | string;
  fanCount?: number | string;
  dominantLanguage?: string;
  dominantType?: string;
  bio?: Array<{ title?: string; text?: string }> | string;
  image?: SaavnImageItem[] | string;
  topSongs?: SaavnSongRaw[];
  topAlbums?: Array<{
    id?: string;
    name?: string;
    year?: string | number;
    songCount?: number | string;
    language?: string;
    image?: SaavnImageItem[] | string;
  }>;
  similarArtists?: Array<{
    id?: string;
    name?: string;
    followers?: number | string;
    image?: SaavnImageItem[] | string;
  }>;
}

function pickBestSaavnImage(raw: SaavnImageItem[] | string | undefined): string {
  if (typeof raw === 'string') {
    return isAllowedSaavnUrl(raw) ? raw : '';
  }
  if (!Array.isArray(raw)) return '';
  for (const preferred of ['500x500', '150x150', '50x50']) {
    const match = raw.find((item) => item?.quality === preferred && item.url && isAllowedSaavnUrl(item.url));
    if (match?.url) return match.url;
  }
  const anyValid = [...raw].reverse().find((item) => item?.url && isAllowedSaavnUrl(item.url));
  return anyValid?.url || '';
}

function extractSaavnArtistBio(rawBio: SaavnArtistDetailsRaw['bio']): string {
  if (typeof rawBio === 'string') return rawBio;
  if (Array.isArray(rawBio)) {
    return rawBio
      .map((section) => section?.text || '')
      .filter(Boolean)
      .join(' ');
  }
  return '';
}

async function fetchWikipediaArtistBio(artistName: string): Promise<{ bio: string; thumbnail?: string }> {
  try {
    const slug = encodeURIComponent(artistName.trim().replace(/\s+/g, '_'));
    const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`, {
      headers: {
        'User-Agent': 'MplayMusicApp/1.0',
      },
      signal: AbortSignal.timeout(3_500),
    });
    if (!res.ok) return { bio: '' };
    const data = (await res.json()) as {
      type?: string;
      description?: string;
      extract?: string;
      thumbnail?: { source?: string };
      originalimage?: { source?: string };
    };
    if (data.type === 'disambiguation') return { bio: '' };
    const desc = (data.description || '').toLowerCase();
    const extract = data.extract || '';
    const looksMusical =
      !desc ||
      /singer|musician|composer|rapper|band|artist|vocalist|playback|songwriter|dj|producer|music/.test(
        `${desc} ${extract.slice(0, 220).toLowerCase()}`
      );
    if (!looksMusical) return { bio: '' };
    const img =
      data.originalimage?.source?.startsWith('https://')
        ? data.originalimage.source
        : data.thumbnail?.source?.startsWith('https://')
          ? data.thumbnail.source
          : undefined;
    return { bio: extract, thumbnail: img };
  } catch {
    return { bio: '' };
  }
}

const artistProfileCache = new Map<string, CacheEntry<ArtistProfileData>>();

app.get('/api/artists/profile', async (req: Request, res: Response) => {
  const artistName = sanitizeText(req.query.name, 100);
  if (!artistName) {
    res.status(400).json({ error: 'Artist name is required' });
    return;
  }

  const cacheKey = artistName.toLowerCase();
  const cached = artistProfileCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.json({ profile: cached.value });
    return;
  }

  try {
    const [saavnArtistSearch, saavnSongsRes, ytSongsRes, wikiRes] = await Promise.allSettled([
      fetch(`${JIOSAAVN_API_BASE}/search/artists?query=${encodeURIComponent(artistName)}&limit=5`, {
        signal: AbortSignal.timeout(5_500),
      }).then((r) => (r.ok ? r.json() : null)),
      searchJioSaavn(artistName, 16, 'All Genres'),
      searchYouTubeMusic(`${artistName} songs`, 14, 'All Genres', false),
      fetchWikipediaArtistBio(artistName),
    ]);

    let matchedArtistId = '';
    let matchedArtistArt = '';
    let matchedArtistName = artistName;
    if (saavnArtistSearch.status === 'fulfilled' && saavnArtistSearch.value) {
      const results = (saavnArtistSearch.value as { data?: { results?: SaavnArtistSearchItem[] } })?.data
        ?.results;
      if (Array.isArray(results) && results.length > 0) {
        const lowerTarget = artistName.toLowerCase();
        const exact =
          results.find((a) => (a.name || '').trim().toLowerCase() === lowerTarget) ||
          results.find((a) => (a.name || '').trim().toLowerCase().includes(lowerTarget)) ||
          results[0];
        if (exact?.id) {
          matchedArtistId = exact.id;
          matchedArtistName = exact.name?.trim() || artistName;
          matchedArtistArt = pickBestSaavnImage(exact.image);
        }
      }
    }

    let details: SaavnArtistDetailsRaw | null = null;
    if (matchedArtistId && /^[a-zA-Z0-9_-]{1,32}$/.test(matchedArtistId)) {
      try {
        const detailRes = await fetch(
          `${JIOSAAVN_API_BASE}/artists/${encodeURIComponent(matchedArtistId)}?songCount=15&albumCount=8`,
          { signal: AbortSignal.timeout(5_500) }
        );
        if (detailRes.ok) {
          const detailJson = (await detailRes.json()) as { data?: SaavnArtistDetailsRaw };
          details = detailJson?.data || null;
        }
      } catch {
        // Proceed with search + wiki data cleanly
      }
    }

    const detailSongs: Track[] = [];
    for (const rawSong of details?.topSongs || []) {
      const mapped = mapSaavnSongToTrack(rawSong, 'Music', STARTER_COVERS.electronic);
      if (!mapped) continue;
      jiosaavnStreamMap.set(mapped.track.sourceId, mapped.urls);
      detailSongs.push(mapped.track);
    }

    const saavnSearched = saavnSongsRes.status === 'fulfilled' ? saavnSongsRes.value : [];
    const ytSearched = ytSongsRes.status === 'fulfilled' ? ytSongsRes.value : [];
    const allTopTracks = dedupeTracks([...detailSongs, ...saavnSearched, ...ytSearched]);

    const albums: ArtistAlbumSummary[] = (details?.topAlbums || [])
      .map((alb): ArtistAlbumSummary | null => {
        if (!alb?.name) return null;
        return {
          id: alb.id || alb.name.toLowerCase(),
          title: alb.name,
          year: alb.year ? String(alb.year) : undefined,
          artworkUrl: pickBestSaavnImage(alb.image) || matchedArtistArt || allTopTracks[0]?.artworkUrl || '',
          trackCount: alb.songCount ? Number(alb.songCount) : undefined,
          language: alb.language || undefined,
        };
      })
      .filter((a): a is ArtistAlbumSummary => a !== null);

    const relatedArtists: RelatedArtistSummary[] = (details?.similarArtists || [])
      .map((rel): RelatedArtistSummary | null => {
        if (!rel?.name) return null;
        return {
          id: rel.id || rel.name.toLowerCase(),
          name: rel.name,
          artworkUrl: pickBestSaavnImage(rel.image) || matchedArtistArt || allTopTracks[0]?.artworkUrl || '',
          followers: rel.followers ? Number(rel.followers) : undefined,
        };
      })
      .filter((r): r is RelatedArtistSummary => r !== null);

    const wiki = wikiRes.status === 'fulfilled' ? wikiRes.value : { bio: '' };
    const saavnBio = extractSaavnArtistBio(details?.bio);
    const fanCountNum = Number(details?.followerCount || details?.fanCount);

    const profile = normalizeArtistProfileData({
      name: details?.name || matchedArtistName,
      verified: details?.isVerified ?? true,
      artworkUrl:
        pickBestSaavnImage(details?.image) ||
        matchedArtistArt ||
        wiki.thumbnail ||
        allTopTracks[0]?.artworkUrl ||
        STARTER_COVERS.electronic,
      bannerUrl: wiki.thumbnail || pickBestSaavnImage(details?.image) || matchedArtistArt || allTopTracks[0]?.artworkUrl,
      followerCount: Number.isFinite(fanCountNum) && fanCountNum > 0 ? fanCountNum : undefined,
      genres: details?.dominantLanguage
        ? [details.dominantLanguage.replace(/^\w/, (c) => c.toUpperCase())]
        : [],
      bio: saavnBio || wiki.bio,
      topTracks: allTopTracks,
      albums,
      relatedArtists,
    });

    artistProfileCache.set(cacheKey, {
      value: profile,
      expiresAt: Date.now() + 15 * 60 * 1000,
    });
    res.json({ profile });
  } catch (err) {
    console.error('Artist profile lookup failed:', err);
    res.status(502).json({ error: 'Unable to load artist profile right now.' });
  }
});

function loadPersistedQueries(): UserQueryRecord[] {
  try {
    if (!fs.existsSync(QUERIES_FILE)) return [];
    const raw = fs.readFileSync(QUERIES_FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as UserQueryRecord[]).slice(0, 100) : [];
  } catch {
    return [];
  }
}

let persistedQueries: UserQueryRecord[] = loadPersistedQueries();

function savePersistedQueries(items: UserQueryRecord[]): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = `${QUERIES_FILE}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(items.slice(0, 100), null, 2), 'utf8');
    fs.renameSync(tmpPath, QUERIES_FILE);
  } catch (err) {
    console.warn('Could not persist user queries:', err);
  }
}

app.get('/api/queries', (_req: Request, res: Response) => {
  res.json({ queries: persistedQueries.slice(0, 50) });
});

app.post('/api/queries', (req: Request, res: Response) => {
  const validated = validateUserQueryInput({
    category: req.body?.category,
    subject: req.body?.subject,
    message: req.body?.message,
    contact: req.body?.contact,
  });
  if (!validated.ok) {
    res.status(400).json({ error: validated.error });
    return;
  }

  const record: UserQueryRecord = {
    id: crypto.randomUUID(),
    ticketCode: createQueryTicketCode(),
    category: validated.category,
    subject: validated.subject,
    message: validated.message,
    contact: validated.contact,
    senderName: sanitizeText(req.body?.senderName, 32) || 'Listener',
    createdAt: Date.now(),
    status: 'received',
  };

  persistedQueries = [record, ...persistedQueries].slice(0, 100);
  savePersistedQueries(persistedQueries);
  res.status(201).json({ query: record });
});

async function handleAudioProxy(req: Request, res: Response, asDownload: boolean): Promise<void> {
  const source = req.params.source;
  const sourceId = req.params.id;
  const titleParam = sanitizeText(req.query.title, 120);

  let targetUrl: string | null = null;
  let ext: 'mp3' | 'm4a' = 'mp3';
  let fallbackMime = 'audio/mpeg';

  if (source === 'jiosaavn') {
    if (!isValidJioSaavnId(sourceId)) {
      res.status(400).json({ error: 'Invalid track ID' });
      return;
    }
    const quality = req.query.quality === 'auto' ? 'auto' : 'hd';
    targetUrl = await resolveSaavnAudioUrl(sourceId, quality);
    if (!targetUrl || !isAllowedSaavnUrl(targetUrl)) {
      res.status(404).json({ error: 'Track audio not found' });
      return;
    }
    ext = 'm4a';
    fallbackMime = 'audio/mp4';
  } else if (source === 'audius') {
    if (!/^[a-zA-Z0-9]{1,24}$/.test(sourceId)) {
      res.status(400).json({ error: 'Invalid track ID' });
      return;
    }
    targetUrl = `${AUDIUS_API_BASE}/tracks/${sourceId}/stream?app_name=${AUDIUS_APP_NAME}`;
    ext = 'mp3';
    fallbackMime = 'audio/mpeg';
  } else if (source === 'itunes') {
    if (!/^[0-9]{1,20}$/.test(sourceId)) {
      res.status(400).json({ error: 'Invalid track ID' });
      return;
    }
    targetUrl = await resolveItunesPreviewUrl(sourceId);
    ext = 'm4a';
    fallbackMime = 'audio/mp4';
  } else {
    res.status(400).json({ error: 'Invalid audio source' });
    return;
  }

  if (!targetUrl) {
    res.status(404).json({ error: 'Track audio not found' });
    return;
  }

  const abortController = new AbortController();
  const onClose = () => abortController.abort();
  req.on('close', onClose);

  try {
    const upstreamHeaders: Record<string, string> = {};
    if (!asDownload && typeof req.headers.range === 'string') {
      upstreamHeaders.Range = req.headers.range;
    }

    const upstream = await fetchFollowingSafeRedirects(targetUrl, upstreamHeaders, abortController.signal);
    if (!upstream.ok && upstream.status !== 206) {
      res.status(upstream.status === 404 ? 404 : 502).json({ error: 'Unable to stream track audio' });
      return;
    }

    const contentType = upstream.headers.get('content-type') || fallbackMime;
    if (!contentType.startsWith('audio/') && !contentType.startsWith('application/octet-stream')) {
      res.status(502).json({ error: 'Upstream returned unexpected content type' });
      return;
    }

    res.status(upstream.status);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', asDownload ? 'no-store' : 'public, max-age=300');

    const acceptRanges = upstream.headers.get('accept-ranges');
    const contentRange = upstream.headers.get('content-range');
    const contentLength = upstream.headers.get('content-length');

    if (!asDownload) {
      res.setHeader('Accept-Ranges', acceptRanges || 'bytes');
      if (contentRange) res.setHeader('Content-Range', contentRange);
    } else {
      const safeName = sanitizeFilename(titleParam || `soundroom-${sourceId}`, ext);
      res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
    }
    if (contentLength) res.setHeader('Content-Length', contentLength);

    if (!upstream.body) {
      res.end();
      return;
    }

    const nodeStream = Readable.fromWeb(upstream.body as Parameters<typeof Readable.fromWeb>[0]);
    nodeStream.on('error', () => {
      if (!res.headersSent) {
        res.status(502).end();
      } else {
        res.end();
      }
    });
    nodeStream.pipe(res);
  } catch (err) {
    if (!abortController.signal.aborted) {
      console.error('Audio proxy error:', err);
      if (!res.headersSent) {
        res.status(502).json({ error: 'Audio stream error' });
      }
    }
  } finally {
    req.off('close', onClose);
  }
}

app.get('/api/tracks/:source/:id/stream', (req, res) => {
  void handleAudioProxy(req, res, false);
});

app.get('/api/tracks/:source/:id/download', (req, res) => {
  void handleAudioProxy(req, res, true);
});

app.get('/api/rooms', (_req, res) => {
  res.json({ rooms: getPublicRoomSummaries() });
});

function createInternalRoom(payload: {
  name?: unknown;
  hostName?: unknown;
  description?: unknown;
  isPublic?: unknown;
  hostOnlyControls?: unknown;
  initialTrack?: unknown;
}): InternalRoom {
  const rawName = sanitizeText(payload?.name, 60);
  const hostName = sanitizeText(payload?.hostName, 24);
  const name = rawName.length >= 2 ? rawName : hostName ? `${hostName}'s Room` : 'Listen Together Room';
  const description = sanitizeText(payload?.description, 160);
  const isPublic = payload?.isPublic !== false;
  const hostOnlyControls = Boolean(payload?.hostOnlyControls);
  const initialTrack = validateTrack(payload?.initialTrack);

  let code = generateRoomCode();
  while (rooms.has(code)) {
    code = generateRoomCode();
  }

  const covers = Object.values(STARTER_COVERS);
  const coverUrl = initialTrack?.artworkUrl || covers[Math.floor(Math.random() * covers.length)];
  const now = Date.now();

  const room: InternalRoom = {
    code,
    name,
    description,
    coverUrl,
    hostOnlyControls,
    isPublic,
    createdAt: now,
    playback: {
      currentTrack: initialTrack,
      isPlaying: false,
      positionSec: 0,
      serverUpdatedAt: now,
    },
    queue: [],
    queueVotes: {},
    skipVotes: [],
    history: [],
    messages: [],
    members: new Map(),
    sockets: new Set(),
  };

  rooms.set(code, room);
  schedulePersistRooms();
  broadcastRoomSummaries();
  return room;
}

app.post('/api/rooms', (req: Request, res: Response) => {
  const room = createInternalRoom(req.body ?? {});
  res.status(201).json({ room: toRoomState(room) });
});

app.get('/api/rooms/:code', (req: Request, res: Response) => {
  const code = sanitizeRoomCode(req.params.code);
  if (!code) {
    res.status(400).json({ error: 'Invalid room code' });
    return;
  }
  const room = findRoomByCode(code);
  if (!room) {
    res.status(404).json({ error: 'Room not found' });
    return;
  }
  res.json({ room: toRoomState(room), serverNow: Date.now() });
});

// ---------------------------------------------------------------------------
// HTTP + WebSocket Server
// ---------------------------------------------------------------------------

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024 });

wss.on('connection', (ws) => {
  const client: ConnectedClient = {
    ws,
    user: null,
    roomCode: null,
    lastReactionAt: 0,
    lastChatAt: 0,
  };
  clients.add(client);

  // Immediately push live room directory
  sendJson(ws, { type: 'rooms:updated', rooms: getPublicRoomSummaries() });

  ws.on('message', (rawBuffer) => {
    let msg: ClientToServerEvent;
    try {
      msg = JSON.parse(rawBuffer.toString('utf8')) as ClientToServerEvent;
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;

    const now = Date.now();

    if (msg.type === 'ping') {
      sendJson(ws, { type: 'pong', clientTime: Number(msg.clientTime) || now, serverNow: now });
      return;
    }

    if (msg.type === 'room:create') {
      const rawUser = msg.user;
      const userId = sanitizeText(rawUser?.id, 64) || crypto.randomUUID();
      const userName = sanitizeText(rawUser?.name, 32) || 'Listener';
      const userColor = sanitizeHexColor(rawUser?.color);

      const room = createInternalRoom({
        name: msg.name,
        hostName: userName,
        description: msg.description,
        isPublic: msg.isPublic,
        hostOnlyControls: msg.hostOnlyControls,
        initialTrack: msg.initialTrack,
      });

      if (client.roomCode && client.roomCode !== room.code) {
        removeClientFromCurrentRoom(client);
      }

      client.user = { id: userId, name: userName, color: userColor };
      client.roomCode = room.code;
      room.sockets.add(client);
      room.members.set(userId, {
        id: userId,
        name: userName,
        color: userColor,
        isHost: true,
        joinedAt: now,
      });

      sendJson(ws, { type: 'room:state', room: toRoomState(room), serverNow: now });
      broadcastRoomSummaries();
      return;
    }

    if (msg.type === 'room:join') {
      const room = findRoomByCode(msg.roomCode);
      const code = room?.code || sanitizeRoomCode(msg.roomCode);
      if (!room) {
        sendJson(ws, { type: 'room:error', message: `Room "${code || msg.roomCode}" was not found.` });
        return;
      }

      const rawUser = msg.user;
      const userId = sanitizeText(rawUser?.id, 64) || crypto.randomUUID();
      const userName = sanitizeText(rawUser?.name, 32) || 'Listener';
      const userColor = sanitizeHexColor(rawUser?.color);

      // Leave previous room if switching
      if (client.roomCode && client.roomCode !== code) {
        removeClientFromCurrentRoom(client);
      }

      client.user = { id: userId, name: userName, color: userColor };
      client.roomCode = code;
      room.sockets.add(client);

      const isNewMember = !room.members.has(userId);
      if (isNewMember) {
        const shouldBeHost = room.members.size === 0;
        room.members.set(userId, {
          id: userId,
          name: userName,
          color: userColor,
          isHost: shouldBeHost,
          joinedAt: now,
        });
      } else {
        const existing = room.members.get(userId)!;
        existing.name = userName;
        existing.color = userColor;
      }

      sendJson(ws, { type: 'room:state', room: toRoomState(room), serverNow: now });
      broadcastToRoom(room, {
        type: 'members:updated',
        members: Array.from(room.members.values()).sort((a, b) => a.joinedAt - b.joinedAt),
        hostId: getRoomHostId(room),
      });
      if (isNewMember) {
        pushSystemMessage(room, `${userName} joined the room`);
      }
      broadcastRoomSummaries();
      return;
    }

    if (msg.type === 'room:leave') {
      const previousCode = client.roomCode;
      removeClientFromCurrentRoom(client);
      if (previousCode) {
        sendJson(ws, { type: 'room:left', code: previousCode });
      }
      return;
    }

    if (!client.roomCode || !client.user) return;
    const room = rooms.get(client.roomCode);
    if (!room) return;

    switch (msg.type) {
      case 'user:update': {
        const newName = sanitizeText(msg.user?.name, 32) || client.user.name;
        const newColor = sanitizeHexColor(msg.user?.color);
        client.user.name = newName;
        client.user.color = newColor;
        const member = room.members.get(client.user.id);
        if (member) {
          member.name = newName;
          member.color = newColor;
        }
        broadcastToRoom(room, {
          type: 'members:updated',
          members: Array.from(room.members.values()).sort((a, b) => a.joinedAt - b.joinedAt),
          hostId: getRoomHostId(room),
        });
        break;
      }

      case 'playback:load': {
        if (!canControlPlayback(room, client)) {
          sendJson(ws, { type: 'room:error', message: 'Only the room host can change playback.' });
          return;
        }
        const track = validateTrack(msg.track);
        if (!track) return;
        if (room.playback.currentTrack && room.playback.currentTrack.id !== track.id) {
          room.history = [
            room.playback.currentTrack,
            ...room.history.filter((t) => t.id !== room.playback.currentTrack?.id),
          ].slice(0, 40);
          broadcastToRoom(room, { type: 'history:updated', history: room.history });
        }
        room.skipVotes = [];
        room.playback = {
          currentTrack: track,
          isPlaying: msg.autoPlay !== false,
          positionSec: 0,
          serverUpdatedAt: now,
        };
        broadcastToRoom(room, {
          type: 'votes:updated',
          queueVotes: room.queueVotes,
          skipVotes: room.skipVotes,
        });
        broadcastToRoom(room, {
          type: 'playback:updated',
          playback: room.playback,
          serverNow: now,
          actorName: client.user.name,
        });
        broadcastRoomSummaries();
        schedulePersistRooms();
        break;
      }

      case 'playback:play': {
        if (!canControlPlayback(room, client)) return;
        if (!room.playback.currentTrack) return;
        const pos =
          typeof msg.positionSec === 'number' && Number.isFinite(msg.positionSec)
            ? Math.min(Math.max(0, msg.positionSec), room.playback.currentTrack.duration)
            : computeLivePosition(room, now);
        room.playback = {
          ...room.playback,
          isPlaying: true,
          positionSec: pos,
          serverUpdatedAt: now,
        };
        broadcastToRoom(room, {
          type: 'playback:updated',
          playback: room.playback,
          serverNow: now,
          actorName: client.user.name,
        });
        broadcastRoomSummaries();
        schedulePersistRooms();
        break;
      }

      case 'playback:pause': {
        if (!canControlPlayback(room, client)) return;
        if (!room.playback.currentTrack) return;
        const pos =
          typeof msg.positionSec === 'number' && Number.isFinite(msg.positionSec)
            ? Math.min(Math.max(0, msg.positionSec), room.playback.currentTrack.duration)
            : computeLivePosition(room, now);
        room.playback = {
          ...room.playback,
          isPlaying: false,
          positionSec: pos,
          serverUpdatedAt: now,
        };
        broadcastToRoom(room, {
          type: 'playback:updated',
          playback: room.playback,
          serverNow: now,
          actorName: client.user.name,
        });
        broadcastRoomSummaries();
        schedulePersistRooms();
        break;
      }

      case 'playback:seek': {
        if (!canControlPlayback(room, client)) return;
        if (!room.playback.currentTrack) return;
        const pos = Number(msg.positionSec);
        if (!Number.isFinite(pos)) return;
        room.playback = {
          ...room.playback,
          positionSec: Math.min(Math.max(0, pos), room.playback.currentTrack.duration),
          serverUpdatedAt: now,
        };
        broadcastToRoom(room, {
          type: 'playback:updated',
          playback: room.playback,
          serverNow: now,
          actorName: client.user.name,
        });
        schedulePersistRooms();
        break;
      }

      case 'playback:next': {
        if (!canControlPlayback(room, client)) return;
        advanceTrackInRoom(room, client.user.name);
        break;
      }

      case 'playback:prev': {
        if (!canControlPlayback(room, client)) return;
        const currentPos = computeLivePosition(room, now);
        if (currentPos > 4 || room.history.length === 0) {
          room.playback = {
            ...room.playback,
            positionSec: 0,
            serverUpdatedAt: now,
          };
        } else {
          const prevTrack = room.history.shift()!;
          if (room.playback.currentTrack) {
            room.queue.unshift(room.playback.currentTrack);
            broadcastToRoom(room, { type: 'queue:updated', queue: room.queue, queueVotes: room.queueVotes });
          }
          broadcastToRoom(room, { type: 'history:updated', history: room.history });
          room.skipVotes = [];
          broadcastToRoom(room, {
            type: 'votes:updated',
            queueVotes: room.queueVotes,
            skipVotes: room.skipVotes,
          });
          room.playback = {
            currentTrack: prevTrack,
            isPlaying: true,
            positionSec: 0,
            serverUpdatedAt: now,
          };
        }
        broadcastToRoom(room, {
          type: 'playback:updated',
          playback: room.playback,
          serverNow: now,
          actorName: client.user.name,
        });
        broadcastRoomSummaries();
        schedulePersistRooms();
        break;
      }

      case 'playback:voteskip': {
        if (!room.playback.currentTrack) return;
        const { nextVotes } = toggleUserVote(room.skipVotes, client.user.id);
        room.skipVotes = nextVotes;
        const threshold = getSkipVoteThreshold(room.members.size);
        if (room.skipVotes.length >= threshold) {
          const trackTitle = room.playback.currentTrack.title;
          pushSystemMessage(room, `Skipped "${trackTitle}" by listener vote (${room.skipVotes.length}/${threshold})`);
          advanceTrackInRoom(room, client.user.name);
        } else {
          broadcastToRoom(room, {
            type: 'votes:updated',
            queueVotes: room.queueVotes,
            skipVotes: room.skipVotes,
          });
        }
        break;
      }

      case 'queue:add': {
        const track = validateTrack(msg.track);
        if (!track) return;
        if (!room.playback.currentTrack) {
          room.playback = {
            currentTrack: track,
            isPlaying: true,
            positionSec: 0,
            serverUpdatedAt: now,
          };
          broadcastToRoom(room, {
            type: 'playback:updated',
            playback: room.playback,
            serverNow: now,
            actorName: client.user.name,
          });
          broadcastRoomSummaries();
        } else {
          if (room.queue.length >= 100) return;
          if (msg.playNext) {
            room.queue.unshift(track);
          } else {
            room.queue.push(track);
          }
          room.queue = sortQueueByVotes(room.queue, room.queueVotes);
          broadcastToRoom(room, { type: 'queue:updated', queue: room.queue, queueVotes: room.queueVotes });
        }
        schedulePersistRooms();
        break;
      }

      case 'queue:upvote': {
        const trackId = sanitizeText(msg.trackId, 128);
        if (!trackId) return;
        const exists = room.queue.some((t) => t.id === trackId);
        if (!exists) return;
        const { nextVotes } = toggleUserVote(room.queueVotes[trackId], client.user.id);
        if (nextVotes.length > 0) {
          room.queueVotes[trackId] = nextVotes;
        } else {
          delete room.queueVotes[trackId];
        }
        room.queue = sortQueueByVotes(room.queue, room.queueVotes);
        broadcastToRoom(room, { type: 'queue:updated', queue: room.queue, queueVotes: room.queueVotes });
        broadcastToRoom(room, {
          type: 'votes:updated',
          queueVotes: room.queueVotes,
          skipVotes: room.skipVotes,
        });
        schedulePersistRooms();
        break;
      }

      case 'queue:remove': {
        if (!canControlPlayback(room, client)) return;
        const idx = Number(msg.index);
        if (!Number.isInteger(idx) || idx < 0 || idx >= room.queue.length) return;
        if (room.queue[idx].id !== msg.trackId) return;
        room.queue.splice(idx, 1);
        if (!room.queue.some((t) => t.id === msg.trackId)) {
          delete room.queueVotes[msg.trackId];
        }
        broadcastToRoom(room, { type: 'queue:updated', queue: room.queue, queueVotes: room.queueVotes });
        schedulePersistRooms();
        break;
      }

      case 'queue:move': {
        if (!canControlPlayback(room, client)) return;
        const from = Number(msg.fromIndex);
        const to = Number(msg.toIndex);
        if (
          !Number.isInteger(from) ||
          !Number.isInteger(to) ||
          from < 0 ||
          to < 0 ||
          from >= room.queue.length ||
          to >= room.queue.length ||
          from === to
        ) {
          return;
        }
        const [item] = room.queue.splice(from, 1);
        room.queue.splice(to, 0, item);
        broadcastToRoom(room, { type: 'queue:updated', queue: room.queue, queueVotes: room.queueVotes });
        schedulePersistRooms();
        break;
      }

      case 'queue:clear': {
        if (!canControlPlayback(room, client)) return;
        room.queue = [];
        room.queueVotes = {};
        broadcastToRoom(room, { type: 'queue:updated', queue: room.queue, queueVotes: room.queueVotes });
        schedulePersistRooms();
        break;
      }

      case 'chat:send': {
        if (now - client.lastChatAt < 250) return;
        client.lastChatAt = now;

        const id = sanitizeText(msg.id, 64) || crypto.randomUUID();
        if (room.messages.some((m) => m.id === id)) return; // Idempotency guard

        const text = sanitizeText(msg.text, 500);
        const attachedTrack = msg.track ? validateTrack(msg.track) : null;
        if (!text && !attachedTrack) return;

        const chatMsg: ChatMessage = {
          id,
          type: attachedTrack ? 'track' : 'user',
          senderId: client.user.id,
          senderName: client.user.name,
          senderColor: client.user.color,
          text: text || (attachedTrack ? `Shared ${attachedTrack.title}` : ''),
          track: attachedTrack || undefined,
          timestamp: now,
        };
        room.messages.push(chatMsg);
        if (room.messages.length > 150) {
          room.messages = room.messages.slice(-150);
        }
        broadcastToRoom(room, { type: 'chat:message', message: chatMsg });
        schedulePersistRooms();
        break;
      }

      case 'reaction:send': {
        if (now - client.lastReactionAt < 220) return;
        client.lastReactionAt = now;
        if (typeof msg.emoji !== 'string' || !ALLOWED_REACTIONS.has(msg.emoji)) return;
        broadcastToRoom(room, {
          type: 'reaction:event',
          reaction: {
            id: crypto.randomUUID(),
            emoji: msg.emoji,
            senderName: client.user.name,
            timestamp: now,
          },
        });
        break;
      }

      case 'room:settings': {
        const hostId = getRoomHostId(room);
        if (hostId && client.user.id !== hostId) return;
        if (typeof msg.hostOnlyControls === 'boolean') {
          room.hostOnlyControls = msg.hostOnlyControls;
        }
        if (typeof msg.isPublic === 'boolean') {
          room.isPublic = msg.isPublic;
        }
        broadcastToRoom(room, {
          type: 'room:settings',
          hostOnlyControls: room.hostOnlyControls,
          isPublic: room.isPublic,
          name: room.name,
          description: room.description,
        });
        broadcastRoomSummaries();
        schedulePersistRooms();
        break;
      }
    }
  });

  ws.on('close', () => {
    clients.delete(client);
    removeClientFromCurrentRoom(client);
  });

  ws.on('error', () => {
    clients.delete(client);
    removeClientFromCurrentRoom(client);
  });
});

// ---------------------------------------------------------------------------
// Vite Dev Middleware / Production Static Assets
// ---------------------------------------------------------------------------

async function startServer(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Soundroom server listening on http://0.0.0.0:${PORT}`);
    setTimeout(() => {
      void getGenreViralPools().catch(() => {});
    }, 800);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
