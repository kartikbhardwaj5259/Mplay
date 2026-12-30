import { Capacitor, CapacitorHttp } from '@capacitor/core';
import type { Track } from '../types/music.ts';
import { apiUrl, getApiBaseUrl } from './api.ts';
import {
  GENRE_SECTIONS,
  pickQueryIndex,
  pickViralArtwork,
  rotateFreshTracks,
  type GenreArtworkItem,
} from './discovery.ts';
import {
  dedupeTracks,
  getSaavnGenreQueries,
  isAllowedSaavnUrl,
  isValidJioSaavnId,
  mapSaavnSongToTrack,
  pickBestSaavnAudioUrls,
  type SaavnSongRaw,
} from './jiosaavn.ts';
import {
  getYouTubeGenreQueries,
  parseYouTubeMusicSongs,
  type AudioQualityMode,
} from './youtube.ts';
import {
  buildArtistProfileFallback,
  getPrimaryArtistName,
  normalizeArtistProfileData,
  type ArtistProfileData,
} from './artistProfile.ts';
import {
  createQueryTicketCode,
  loadLocalUserQueries,
  mergeUserQueries,
  saveLocalUserQueries,
  validateUserQueryInput,
  type UserQueryCategory,
  type UserQueryRecord,
} from './userQueries.ts';
import {
  buildFallbackSearchQueries,
  pickBestFallbackTrack,
} from './trackFallback.ts';

const JIOSAAVN_API_BASE = 'https://saavn.sumit.co/api';
const AUDIUS_API_BASE = 'https://api.audius.co/v1';
const AUDIUS_APP_NAME = 'Mplay';

const YT_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const YT_SONGS_FILTER_PARAMS = 'EgWKAQIIAWoKEAMQBBAJEAoQBQ%3D%3D';

const DEFAULT_FALLBACK_COVER = '/src/assets/images/room_cover_electronic_1797769339341.jpg';

const directStreamCache = new Map<string, { hd: string; auto: string }>();
const catalogResponseCache = new Map<string, { tracks: Track[]; expiresAt: number }>();

let backendUnavailable = false;

export function isNativeCapacitorApp(): boolean {
  try {
    return (
      typeof Capacitor !== 'undefined' &&
      typeof Capacitor.isNativePlatform === 'function' &&
      Capacitor.isNativePlatform()
    );
  } catch {
    return false;
  }
}

export function isAiStudioPreviewHost(baseUrl: string = getApiBaseUrl()): boolean {
  if (!baseUrl) return false;
  try {
    const host = new URL(baseUrl).hostname.toLowerCase();
    return host.startsWith('ais-pre-') || host.startsWith('ais-dev-');
  } catch {
    return false;
  }
}

export function isBackendCatalogFallbackActive(): boolean {
  return backendUnavailable || (isNativeCapacitorApp() && isAiStudioPreviewHost());
}

export function resetMobileCatalogStateForTests(): void {
  backendUnavailable = false;
  directStreamCache.clear();
  catalogResponseCache.clear();
}

export function cacheDirectTrackStreams(trackId: string, urls: { hd: string; auto: string }): void {
  if (trackId && urls.hd) {
    directStreamCache.set(trackId, urls);
  }
}

export function invalidateCachedTrackStream(trackId: string): void {
  if (trackId) {
    directStreamCache.delete(trackId);
  }
}

async function tryBackendJson<T>(path: string, signal?: AbortSignal): Promise<T | null> {
  if (isBackendCatalogFallbackActive()) {
    return null;
  }

  try {
    const res = await fetch(apiUrl(path), {
      signal,
      cache: 'no-store',
    });
    const contentType = res.headers.get('content-type') || '';
    const isJson = contentType.toLowerCase().includes('application/json');
    if (!isJson) {
      backendUnavailable = true;
      return null;
    }
    if (!res.ok) {
      // Backend responded with JSON error (e.g. upstream 502); backend itself is still reachable.
      return null;
    }
    return (await res.json()) as T;
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') {
      throw err;
    }
    backendUnavailable = true;
    return null;
  }
}

async function externalJsonRequest<T>(
  url: string,
  options?: {
    method?: 'GET' | 'POST';
    headers?: Record<string, string>;
    body?: unknown;
    signal?: AbortSignal;
    timeoutMs?: number;
  }
): Promise<T | null> {
  if (options?.signal?.aborted) return null;
  const method = options?.method ?? 'GET';
  const timeoutMs = options?.timeoutMs ?? 8_000;

  if (isNativeCapacitorApp() && typeof CapacitorHttp !== 'undefined') {
    try {
      const response = await CapacitorHttp.request({
        url,
        method,
        headers: options?.headers,
        data: options?.body,
        connectTimeout: timeoutMs,
        readTimeout: timeoutMs,
      });
      if (response.status >= 200 && response.status < 300) {
        if (typeof response.data === 'string') {
          return JSON.parse(response.data) as T;
        }
        return response.data as T;
      }
      return null;
    } catch {
      // Fall through cleanly to fetch
    }
  }

  try {
    const controller = new AbortController();
    const timer = globalThis.setTimeout(() => controller.abort(), timeoutMs);
    const onExternalAbort = () => controller.abort();
    options?.signal?.addEventListener('abort', onExternalAbort, { once: true });

    try {
      const res = await fetch(url, {
        method,
        headers: options?.headers,
        body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });
      if (!res.ok) return null;
      return (await res.json()) as T;
    } finally {
      globalThis.clearTimeout(timer);
      options?.signal?.removeEventListener('abort', onExternalAbort);
    }
  } catch {
    return null;
  }
}

interface AudiusRaw {
  id?: string;
  title?: string;
  genre?: string;
  duration?: number;
  is_stream_gated?: boolean;
  play_count?: number;
  favorite_count?: number;
  permalink?: string;
  user?: { name?: string; handle?: string };
  artwork?: { '1000x1000'?: string; '480x480'?: string; '150x150'?: string };
}

function mapDirectAudiusTrack(item: AudiusRaw): Track | null {
  if (!item || !item.id || !item.title || item.is_stream_gated) return null;
  if (!/^[a-zA-Z0-9]{1,24}$/.test(item.id)) return null;
  const duration = Number(item.duration);
  if (!Number.isFinite(duration) || duration <= 5) return null;

  const artist = (item.user?.name || item.user?.handle || 'Independent Artist').trim().slice(0, 140);
  const title = item.title.trim().slice(0, 180);
  const genre = (item.genre || 'Electronic').trim().slice(0, 60);
  const art = item.artwork?.['480x480'] || item.artwork?.['1000x1000'] || item.artwork?.['150x150'];
  const artworkUrl = art && art.startsWith('https://') ? art : DEFAULT_FALLBACK_COVER;
  const streamHttps = `${AUDIUS_API_BASE}/tracks/${item.id}/stream?app_name=${AUDIUS_APP_NAME}`;

  directStreamCache.set(`audius:${item.id}`, { hd: streamHttps, auto: streamHttps });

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
    permalink:
      typeof item.permalink === 'string' && item.permalink.startsWith('/')
        ? `https://audius.co${item.permalink}`
        : undefined,
    fileExt: 'mp3',
  };
}

interface ItunesRaw {
  trackId?: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  primaryGenreName?: string;
  artworkUrl100?: string;
  previewUrl?: string;
  trackViewUrl?: string;
}

function mapDirectItunesTrack(item: ItunesRaw): Track | null {
  if (!item || !item.trackId || !item.trackName || !item.previewUrl) return null;
  const sourceId = String(item.trackId);
  if (!/^[0-9]{1,20}$/.test(sourceId) || !item.previewUrl.startsWith('https://')) return null;

  const artist = (item.artistName || 'Artist').trim().slice(0, 140);
  const title = item.trackName.trim().slice(0, 180);
  const genre = (item.primaryGenreName || 'Pop').trim().slice(0, 60);
  const artworkUrl =
    typeof item.artworkUrl100 === 'string' && item.artworkUrl100.startsWith('https://')
      ? item.artworkUrl100.replace('100x100bb', '600x600bb')
      : DEFAULT_FALLBACK_COVER;

  directStreamCache.set(`itunes:${sourceId}`, { hd: item.previewUrl, auto: item.previewUrl });

  return {
    id: `itunes:${sourceId}`,
    source: 'itunes',
    sourceId,
    title,
    artist,
    album: item.collectionName?.trim().slice(0, 140) || undefined,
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

export async function searchDirectJioSaavn(
  query: string,
  limit = 24,
  defaultGenre = 'Bollywood',
  signal?: AbortSignal
): Promise<Track[]> {
  const safeLimit = Math.min(Math.max(limit, 1), 40);
  const cacheKey = `saavn:${query.toLowerCase()}:${defaultGenre}:${safeLimit}`;
  const cached = catalogResponseCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.tracks;
  }

  const url = `${JIOSAAVN_API_BASE}/search/songs?query=${encodeURIComponent(query)}&limit=40`;
  const json = await externalJsonRequest<{ data?: { results?: SaavnSongRaw[] } }>(url, { signal });
  const rawList = Array.isArray(json?.data?.results) ? json.data.results : [];
  const mapped: Track[] = [];
  for (const item of rawList) {
    const mappedItem = mapSaavnSongToTrack(item, defaultGenre, DEFAULT_FALLBACK_COVER);
    if (!mappedItem) continue;
    directStreamCache.set(mappedItem.track.id, mappedItem.urls);
    mapped.push(mappedItem.track);
  }
  const deduped = dedupeTracks(mapped);
  const fullLength = deduped.filter((t) => t.duration >= 90);
  const tracks = (fullLength.length >= Math.min(safeLimit, 6) ? fullLength : deduped).slice(
    0,
    safeLimit
  );
  if (tracks.length > 0) {
    catalogResponseCache.set(cacheKey, { tracks, expiresAt: Date.now() + 120_000 });
  }
  return tracks;
}

async function searchDirectAudius(query: string, limit = 20, signal?: AbortSignal): Promise<Track[]> {
  const safeLimit = Math.min(Math.max(limit, 1), 40);
  const url = `${AUDIUS_API_BASE}/tracks/search?query=${encodeURIComponent(query)}&limit=${safeLimit}&app_name=${AUDIUS_APP_NAME}`;
  const json = await externalJsonRequest<{ data?: AudiusRaw[] }>(url, { signal });
  return (json?.data || []).map(mapDirectAudiusTrack).filter((t): t is Track => t !== null);
}

async function fetchDirectAudiusTrending(genre: string, limit = 20, signal?: AbortSignal): Promise<Track[]> {
  const safeLimit = Math.min(Math.max(limit, 1), 40);
  const url =
    genre && genre !== 'All Genres'
      ? genre === 'Lo-Fi'
        ? `${AUDIUS_API_BASE}/tracks/search?query=${encodeURIComponent('lofi chill')}&limit=${safeLimit}&app_name=${AUDIUS_APP_NAME}`
        : `${AUDIUS_API_BASE}/tracks/trending?genre=${encodeURIComponent(genre)}&limit=${safeLimit}&app_name=${AUDIUS_APP_NAME}`
      : `${AUDIUS_API_BASE}/tracks/trending?limit=${safeLimit}&app_name=${AUDIUS_APP_NAME}`;
  const json = await externalJsonRequest<{ data?: AudiusRaw[] }>(url, { signal });
  return (json?.data || []).map(mapDirectAudiusTrack).filter((t): t is Track => t !== null);
}

async function searchDirectItunes(query: string, limit = 20, signal?: AbortSignal): Promise<Track[]> {
  const safeLimit = Math.min(Math.max(limit, 1), 35);
  const url = `https://itunes.apple.com/search?media=music&entity=song&limit=${safeLimit}&term=${encodeURIComponent(query)}`;
  const json = await externalJsonRequest<{ results?: ItunesRaw[] }>(url, { signal });
  return (json?.results || []).map(mapDirectItunesTrack).filter((t): t is Track => t !== null);
}

async function searchDirectYouTubeMusic(
  query: string,
  limit = 24,
  defaultGenre = 'Music',
  signal?: AbortSignal
): Promise<Track[]> {
  if (!isNativeCapacitorApp()) return [];
  const safeLimit = Math.min(Math.max(limit, 1), 40);
  const json = await externalJsonRequest<unknown>('https://music.youtube.com/youtubei/v1/search', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': YT_USER_AGENT,
      'Accept-Language': 'en-US,en;q=0.9',
      Origin: 'https://music.youtube.com',
      Referer: 'https://music.youtube.com/',
    },
    body: {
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
    },
    signal,
    timeoutMs: 6_500,
  });
  if (!json) return [];
  return parseYouTubeMusicSongs(json, defaultGenre, () => DEFAULT_FALLBACK_COVER, safeLimit);
}

export async function fetchTrendingTracksSmart(params: {
  genre: string;
  limit?: number;
  seed?: number;
  excludeIds?: string[];
  signal?: AbortSignal;
}): Promise<Track[]> {
  const { genre, limit = 24, seed, excludeIds = [], signal } = params;
  const queryParams = new URLSearchParams({
    genre,
    limit: String(limit),
  });
  if (seed !== undefined) queryParams.set('seed', String(seed));
  if (excludeIds.length > 0) queryParams.set('exclude', excludeIds.slice(0, 48).join(','));

  const backendData = await tryBackendJson<{ tracks?: Track[] }>(
    `/api/tracks/trending?${queryParams.toString()}`,
    signal
  );
  if (backendData && Array.isArray(backendData.tracks) && backendData.tracks.length > 0) {
    return backendData.tracks;
  }

  // Direct resilient catalog lookup (used cleanly in Capacitor Android APK & offline-from-proxy builds)
  const queries = getSaavnGenreQueries(genre);
  const targetGenre = genre === 'All Genres' ? 'All Genres' : genre;
  const effectiveSeed = seed ?? Math.floor(Date.now() / 1000);
  const idxA = pickQueryIndex(effectiveSeed, queries.length);
  const idxB = pickQueryIndex(effectiveSeed + 1, queries.length);
  const chosenQueries = idxA === idxB ? [queries[idxA]] : [queries[idxA], queries[idxB]];

  const saavnSettled = await Promise.allSettled(
    chosenQueries.map((q) => searchDirectJioSaavn(q, Math.max(limit, 20), targetGenre, signal))
  );
  const saavnCombined: Track[] = [];
  for (const res of saavnSettled) {
    if (res.status === 'fulfilled') saavnCombined.push(...res.value);
  }
  const dedupedSaavn = dedupeTracks(saavnCombined);
  const seenSet = new Set(excludeIds);

  if (dedupedSaavn.length > 0) {
    return seed !== undefined
      ? rotateFreshTracks({ tracks: dedupedSaavn, seenIds: seenSet, seed, limit })
      : dedupedSaavn.slice(0, limit);
  }

  // Secondary direct fallback: YouTube Music (native Capacitor) or Audius (CORS-open)
  if (isNativeCapacitorApp()) {
    const ytQueries = getYouTubeGenreQueries(genre);
    const ytQuery = ytQueries[pickQueryIndex(effectiveSeed, ytQueries.length)];
    const ytTracks = await searchDirectYouTubeMusic(ytQuery, limit, targetGenre, signal);
    if (ytTracks.length > 0) {
      return seed !== undefined
        ? rotateFreshTracks({ tracks: ytTracks, seenIds: seenSet, seed, limit })
        : ytTracks.slice(0, limit);
    }
  }

  const audiusTracks = await fetchDirectAudiusTrending(genre, limit, signal);
  if (audiusTracks.length > 0) {
    return seed !== undefined
      ? rotateFreshTracks({ tracks: audiusTracks, seenIds: seenSet, seed, limit })
      : audiusTracks.slice(0, limit);
  }

  throw new Error('Unable to load tracks right now. Check your internet connection.');
}

export async function searchTracksSmart(params: {
  query: string;
  source: 'jiosaavn' | 'all' | 'audius' | 'youtube' | 'itunes';
  limit?: number;
  signal?: AbortSignal;
  optional?: boolean;
}): Promise<Track[]> {
  const { query, source, limit = 28, signal, optional = false } = params;
  const trimmed = query.trim();
  if (!trimmed) return [];

  const optionalQs = optional ? '&optional=1' : '';
  const backendData = await tryBackendJson<{ tracks?: Track[] }>(
    `/api/tracks/search?q=${encodeURIComponent(trimmed)}&source=${encodeURIComponent(source)}&limit=${limit}${optionalQs}`,
    signal
  );
  if (backendData && Array.isArray(backendData.tracks)) {
    return backendData.tracks;
  }

  if (source === 'jiosaavn') {
    return searchDirectJioSaavn(trimmed, limit, 'All Genres', signal);
  }
  if (source === 'audius') {
    return searchDirectAudius(trimmed, limit, signal);
  }
  if (source === 'itunes') {
    return searchDirectItunes(trimmed, limit, signal);
  }
  if (source === 'youtube') {
    const yt = await searchDirectYouTubeMusic(trimmed, limit, 'Music', signal);
    return yt.length > 0 ? yt : searchDirectJioSaavn(trimmed, limit, 'All Genres', signal);
  }

  const [saavnRes, audiusRes, ytRes, itunesRes] = await Promise.allSettled([
    searchDirectJioSaavn(trimmed, Math.ceil(limit * 0.6), 'All Genres', signal),
    searchDirectAudius(trimmed, Math.ceil(limit * 0.25), signal),
    searchDirectYouTubeMusic(trimmed, Math.ceil(limit * 0.35), 'Music', signal),
    searchDirectItunes(trimmed, Math.ceil(limit * 0.15), signal),
  ]);

  const combined: Track[] = [
    ...(saavnRes.status === 'fulfilled' ? saavnRes.value : []),
    ...(ytRes.status === 'fulfilled' ? ytRes.value : []),
    ...(audiusRes.status === 'fulfilled' ? audiusRes.value : []),
    ...(itunesRes.status === 'fulfilled' ? itunesRes.value : []),
  ];
  return dedupeTracks(combined).slice(0, limit);
}

export async function fetchGenreThumbnailsSmart(params: {
  seed: number;
  excludeUrls?: string[];
  signal?: AbortSignal;
}): Promise<Record<string, GenreArtworkItem>> {
  const { seed, excludeUrls = [], signal } = params;
  const qs = new URLSearchParams({ seed: String(seed) });
  if (excludeUrls.length > 0) qs.set('exclude', excludeUrls.slice(0, 24).join(','));

  const backendData = await tryBackendJson<{ thumbnails?: Record<string, GenreArtworkItem> }>(
    `/api/tracks/genre-thumbnails?${qs.toString()}`,
    signal
  );
  if (backendData?.thumbnails && Object.keys(backendData.thumbnails).length > 0) {
    return backendData.thumbnails;
  }

  const excludeSet = new Set(excludeUrls);
  const usedUrls = new Set<string>();
  const thumbnails: Record<string, GenreArtworkItem> = {};

  for (let i = 0; i < GENRE_SECTIONS.length; i += 4) {
    if (signal?.aborted) break;
    const batch = GENRE_SECTIONS.slice(i, i + 4);
    const settled = await Promise.allSettled(
      batch.map(async (section) => {
        const q = getSaavnGenreQueries(section.id)[0];
        const tracks = await searchDirectJioSaavn(q, 14, section.id, signal);
        return { sectionId: section.id, tracks };
      })
    );

    batch.forEach((section, offset) => {
      const match = settled[offset];
      if (match?.status !== 'fulfilled' || match.value.tracks.length === 0) return;
      const picked = pickViralArtwork({
        genre: section.id,
        tracks: match.value.tracks,
        seed: seed + (i + offset) * 17,
        usedArtworkUrls: usedUrls,
        excludeArtworkUrls: excludeSet,
        topPoolSize: 10,
      });
      if (picked) {
        thumbnails[section.id] = picked;
        usedUrls.add(picked.artworkUrl);
      }
    });
  }

  return thumbnails;
}

export function getCachedPlayableAudioUrl(
  track: Track,
  audioQuality: AudioQualityMode
): string | null {
  if (track.source === 'youtube') {
    return track.streamUrl;
  }
  const cached = directStreamCache.get(track.id);
  if (cached) {
    return audioQuality === 'auto' ? cached.auto : cached.hd;
  }
  if (isBackendCatalogFallbackActive()) {
    if (track.source === 'audius') {
      const streamHttps = `${AUDIUS_API_BASE}/tracks/${track.sourceId}/stream?app_name=${AUDIUS_APP_NAME}`;
      directStreamCache.set(track.id, { hd: streamHttps, auto: streamHttps });
      return streamHttps;
    }
    return null;
  }
  if (!isBackendCatalogFallbackActive()) {
    const rawSrc =
      track.source === 'jiosaavn'
        ? `${track.streamUrl}${track.streamUrl.includes('?') ? '&' : '?'}quality=${audioQuality}`
        : track.streamUrl;
    return apiUrl(rawSrc);
  }
  return null;
}

export async function resolvePlayableAudioUrl(
  track: Track,
  audioQuality: AudioQualityMode
): Promise<string> {
  const syncUrl = getCachedPlayableAudioUrl(track, audioQuality);
  if (syncUrl) {
    return syncUrl;
  }

  if (track.source === 'audius') {
    const streamHttps = `${AUDIUS_API_BASE}/tracks/${track.sourceId}/stream?app_name=${AUDIUS_APP_NAME}`;
    directStreamCache.set(track.id, { hd: streamHttps, auto: streamHttps });
    return streamHttps;
  }

  if (track.source === 'jiosaavn' && isValidJioSaavnId(track.sourceId)) {
    const json = await externalJsonRequest<{ data?: SaavnSongRaw[] }>(
      `${JIOSAAVN_API_BASE}/songs/${encodeURIComponent(track.sourceId)}`
    );
    const song = Array.isArray(json?.data) ? json.data[0] : null;
    const urls = pickBestSaavnAudioUrls(song?.downloadUrl);
    if (urls) {
      directStreamCache.set(track.id, urls);
      const chosen = audioQuality === 'auto' ? urls.auto : urls.hd;
      if (isAllowedSaavnUrl(chosen)) return chosen;
    }
  }

  if (track.source === 'itunes') {
    const json = await externalJsonRequest<{ results?: ItunesRaw[] }>(
      `https://itunes.apple.com/lookup?id=${encodeURIComponent(track.sourceId)}&entity=song`
    );
    const previewUrl = json?.results?.find((r) => String(r.trackId) === track.sourceId)?.previewUrl;
    if (previewUrl && previewUrl.startsWith('https://')) {
      directStreamCache.set(track.id, { hd: previewUrl, auto: previewUrl });
      return previewUrl;
    }
  }

  const rawSrc =
    track.source === 'jiosaavn'
      ? `${track.streamUrl}${track.streamUrl.includes('?') ? '&' : '?'}quality=${audioQuality}`
      : track.streamUrl;
  return apiUrl(rawSrc);
}

function withFastTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = globalThis.setTimeout(() => resolve(fallback), ms);
    promise
      .then((val) => {
        globalThis.clearTimeout(timer);
        resolve(val);
      })
      .catch(() => {
        globalThis.clearTimeout(timer);
        resolve(fallback);
      });
  });
}

/**
 * Resolves a verified playable HTML-audio track (JioSaavn 320kbps -> Audius -> iTunes)
 * when a YouTube track is embed-restricted or fails to stream.
 */
export async function resolveMultiSourceFallbackTrack(
  track: Track,
  signal?: AbortSignal
): Promise<Track | null> {
  const queries = buildFallbackSearchQueries(track);
  if (queries.length === 0) return null;

  const primaryQuery = queries[0];
  const [saavnTracks, itunesTracks] = await Promise.all([
    withFastTimeout(
      searchTracksSmart({ query: primaryQuery, source: 'jiosaavn', limit: 6, signal, optional: true }),
      3_000,
      []
    ),
    withFastTimeout(
      searchTracksSmart({ query: primaryQuery, source: 'itunes', limit: 5, signal, optional: true }),
      3_000,
      []
    ),
  ]);

  let match = pickBestFallbackTrack(track, [...saavnTracks, ...itunesTracks]);
  if (!match) {
    const audiusTracks = await withFastTimeout(
      searchTracksSmart({ query: primaryQuery, source: 'audius', limit: 5, signal, optional: true }),
      1_800,
      []
    );
    match = pickBestFallbackTrack(track, audiusTracks);
  }

  if (!match && queries[1]) {
    const [saavn2, itunes2] = await Promise.all([
      withFastTimeout(
        searchTracksSmart({ query: queries[1], source: 'jiosaavn', limit: 6, signal, optional: true }),
        3_000,
        []
      ),
      withFastTimeout(
        searchTracksSmart({ query: queries[1], source: 'itunes', limit: 5, signal, optional: true }),
        3_000,
        []
      ),
    ]);
    match = pickBestFallbackTrack(track, [...saavn2, ...itunes2]);
  }

  if (!match) return null;
  return {
    ...match,
    artworkUrl: track.artworkUrl || match.artworkUrl,
  };
}

export async function resolveDownloadAudioUrl(
  track: Track,
  audioQuality: AudioQualityMode
): Promise<string> {
  if (!isBackendCatalogFallbackActive() && !isNativeCapacitorApp()) {
    return apiUrl(track.downloadUrl);
  }
  return resolvePlayableAudioUrl(track, audioQuality);
}

const artistProfileClientCache = new Map<string, { profile: ArtistProfileData; expiresAt: number }>();

export async function fetchArtistProfileSmart(params: {
  artistName: string;
  seedTracks?: Track[];
  signal?: AbortSignal;
}): Promise<ArtistProfileData> {
  const { artistName, seedTracks = [], signal } = params;
  const cleanName = getPrimaryArtistName(artistName);
  const cacheKey = cleanName.toLowerCase();
  const cached = artistProfileClientCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.profile;
  }

  const backendData = await tryBackendJson<{ profile?: ArtistProfileData }>(
    `/api/artists/profile?name=${encodeURIComponent(cleanName)}`,
    signal
  );
  if (backendData?.profile && backendData.profile.name) {
    const normalized = normalizeArtistProfileData({
      ...backendData.profile,
      topTracks: dedupeTracks([...(backendData.profile.topTracks || []), ...buildArtistProfileFallback(cleanName, seedTracks).topTracks]),
    });
    artistProfileClientCache.set(cacheKey, {
      profile: normalized,
      expiresAt: Date.now() + 10 * 60_000,
    });
    return normalized;
  }

  // Standalone Capacitor APK / offline fallback via JioSaavn + Wikipedia
  const [saavnArtistRes, saavnSongsRes, wikiRes] = await Promise.allSettled([
    externalJsonRequest<{
      data?: { results?: Array<{ id?: string; name?: string; image?: Array<{ quality?: string; url?: string }> }> };
    }>(`${JIOSAAVN_API_BASE}/search/artists?query=${encodeURIComponent(cleanName)}&limit=5`, { signal }),
    searchDirectJioSaavn(cleanName, 16, 'All Genres', signal),
    externalJsonRequest<{
      type?: string;
      extract?: string;
      thumbnail?: { source?: string };
      originalimage?: { source?: string };
    }>(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cleanName.replace(/\s+/g, '_'))}`, {
      signal,
      timeoutMs: 4_000,
    }),
  ]);

  let artworkUrl = '';
  let artistId = '';
  let matchedName = cleanName;
  if (saavnArtistRes.status === 'fulfilled' && saavnArtistRes.value?.data?.results?.length) {
    const list = saavnArtistRes.value.data.results;
    const exact =
      list.find((a) => (a.name || '').trim().toLowerCase() === cacheKey) || list[0];
    if (exact?.id) {
      artistId = exact.id;
      matchedName = exact.name?.trim() || cleanName;
      artworkUrl =
        exact.image?.find((i) => i.quality === '500x500')?.url ||
        exact.image?.[exact.image.length - 1]?.url ||
        '';
    }
  }

  const localFallback = buildArtistProfileFallback(matchedName, seedTracks);
  const directTracks = saavnSongsRes.status === 'fulfilled' ? saavnSongsRes.value : [];
  const wiki = wikiRes.status === 'fulfilled' ? wikiRes.value : null;
  const wikiThumb =
    wiki?.type !== 'disambiguation'
      ? wiki?.originalimage?.source || wiki?.thumbnail?.source || ''
      : '';

  const detailSongs: Track[] = [];
  let detailBio = '';
  let detailFollowers: number | undefined;

  if (artistId) {
    const detailJson = await externalJsonRequest<{
      data?: {
        followerCount?: number | string;
        fanCount?: number | string;
        bio?: Array<{ text?: string }> | string;
        topSongs?: SaavnSongRaw[];
      };
    }>(`${JIOSAAVN_API_BASE}/artists/${encodeURIComponent(artistId)}?songCount=15&albumCount=6`, {
      signal,
    });
    const d = detailJson?.data;
    if (d) {
      const f = Number(d.followerCount || d.fanCount);
      if (Number.isFinite(f) && f > 0) detailFollowers = f;
      detailBio =
        typeof d.bio === 'string'
          ? d.bio
          : Array.isArray(d.bio)
            ? d.bio.map((x) => x.text || '').filter(Boolean).join(' ')
            : '';
      for (const s of d.topSongs || []) {
        const mapped = mapSaavnSongToTrack(s, 'Music', DEFAULT_FALLBACK_COVER);
        if (!mapped) continue;
        directStreamCache.set(mapped.track.id, mapped.urls);
        detailSongs.push(mapped.track);
      }
    }
  }

  const profile = normalizeArtistProfileData({
    name: matchedName,
    verified: true,
    artworkUrl: artworkUrl || wikiThumb || detailSongs[0]?.artworkUrl || localFallback.artworkUrl,
    bannerUrl: wikiThumb || artworkUrl || detailSongs[0]?.artworkUrl || localFallback.artworkUrl,
    followerCount: detailFollowers,
    bio: detailBio || (wiki?.type !== 'disambiguation' ? wiki?.extract : '') || localFallback.bio,
    topTracks: dedupeTracks([...detailSongs, ...directTracks, ...localFallback.topTracks]),
  });

  artistProfileClientCache.set(cacheKey, {
    profile,
    expiresAt: Date.now() + 10 * 60_000,
  });
  return profile;
}

export async function fetchUserQueriesSmart(): Promise<UserQueryRecord[]> {
  const local = loadLocalUserQueries();
  if (isBackendCatalogFallbackActive()) {
    return local;
  }
  try {
    const res = await fetch(apiUrl('/api/queries'), { cache: 'no-store' });
    const ctype = res.headers.get('content-type') || '';
    if (!res.ok || !ctype.toLowerCase().includes('application/json')) {
      return local;
    }
    const data = (await res.json()) as { queries?: UserQueryRecord[] };
    const merged = mergeUserQueries(local, Array.isArray(data?.queries) ? data.queries : []);
    saveLocalUserQueries(merged);
    return merged;
  } catch {
    return local;
  }
}

export async function submitUserQuerySmart(params: {
  category: UserQueryCategory;
  subject?: string;
  message: string;
  contact?: string;
  senderName: string;
}): Promise<UserQueryRecord> {
  const validated = validateUserQueryInput(params);
  if (!validated.ok) {
    throw new Error(validated.error);
  }

  const localRecord: UserQueryRecord = {
    id:
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `qry-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    ticketCode: createQueryTicketCode(),
    category: validated.category,
    subject: validated.subject,
    message: validated.message,
    contact: validated.contact,
    senderName: params.senderName.trim() || 'Listener',
    createdAt: Date.now(),
    status: 'submitted',
  };

  if (!isBackendCatalogFallbackActive()) {
    try {
      const controller = new AbortController();
      const timer = globalThis.setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(apiUrl('/api/queries'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            category: validated.category,
            subject: validated.subject,
            message: validated.message,
            contact: validated.contact,
            senderName: localRecord.senderName,
          }),
          signal: controller.signal,
        });
        const ctype = res.headers.get('content-type') || '';
        if (res.ok && ctype.toLowerCase().includes('application/json')) {
          const data = (await res.json()) as { query?: UserQueryRecord };
          if (data?.query?.id) {
            const nextList = mergeUserQueries(loadLocalUserQueries(), [data.query]);
            saveLocalUserQueries(nextList);
            return data.query;
          }
        }
      } finally {
        globalThis.clearTimeout(timer);
      }
    } catch {
      // Fall through cleanly to local persistence so queries never fail to submit
    }
  }

  const nextList = mergeUserQueries([localRecord], loadLocalUserQueries());
  saveLocalUserQueries(nextList);
  return localRecord;
}
