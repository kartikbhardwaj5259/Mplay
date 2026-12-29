import type { Track } from '../types/music.ts';

export type AudioQualityMode = 'hd' | 'auto';

const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

const ALLOWED_THUMB_HOSTS = new Set([
  'yt3.googleusercontent.com',
  'lh3.googleusercontent.com',
  'i.ytimg.com',
  'img.youtube.com',
  'yt3.ggpht.com',
]);

export function isValidYouTubeId(id: unknown): id is string {
  return typeof id === 'string' && YOUTUBE_ID_RE.test(id);
}

export function parseDurationText(raw?: string | null): number {
  if (!raw || typeof raw !== 'string') return 0;
  const trimmed = raw.trim();
  if (!/^\d{1,2}(:\d{2}){1,2}$/.test(trimmed)) return 0;
  const parts = trimmed.split(':').map(Number);
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return parts[0] * 3600 + parts[1] * 60 + parts[2];
}

export function upgradeYouTubeThumb(rawUrl?: string | null, fallbackUrl = ''): string {
  if (!rawUrl || typeof rawUrl !== 'string') return fallbackUrl;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' || !ALLOWED_THUMB_HOSTS.has(parsed.hostname.toLowerCase())) {
      return fallbackUrl;
    }
    const str = parsed.toString();
    const host = parsed.hostname.toLowerCase();
    if (host.endsWith('googleusercontent.com') || host === 'yt3.ggpht.com') {
      if (/=w\d+-h\d+/i.test(str)) {
        return str.replace(/=w\d+-h\d+[^&]*/i, '=w1200-h1200-l95-rj');
      }
      if (/=s\d+/i.test(str)) {
        return str.replace(/=s\d+[^&]*/i, '=s1200-l95-rj');
      }
    }
    if ((host === 'i.ytimg.com' || host === 'img.youtube.com') && /\/(mq|hq)default\.jpg/i.test(parsed.pathname)) {
      parsed.pathname = parsed.pathname.replace(/\/(mq|hq)default\.jpg/i, '/sddefault.jpg');
      parsed.search = '';
      return parsed.toString();
    }
    return str;
  } catch {
    return fallbackUrl;
  }
}

export function getNextYouTubeThumbFallback(currentUrl?: string | null): string | null {
  if (!currentUrl || typeof currentUrl !== 'string') return null;
  try {
    const parsed = new URL(currentUrl);
    const host = parsed.hostname.toLowerCase();
    if (host !== 'i.ytimg.com' && host !== 'img.youtube.com') {
      return null;
    }
    if (/\/maxresdefault\.jpg/i.test(parsed.pathname)) {
      parsed.pathname = parsed.pathname.replace(/\/maxresdefault\.jpg/i, '/sddefault.jpg');
      return parsed.toString();
    }
    if (/\/sddefault\.jpg/i.test(parsed.pathname)) {
      parsed.pathname = parsed.pathname.replace(/\/sddefault\.jpg/i, '/hqdefault.jpg');
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\0/g, '').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

const COMPILATION_TITLE_RE =
  /\b(jukebox|non[- ]?stop|full\s+album|megamix|back\s+to\s+back|super\s*hit\s+songs|best\s+of\s+.*songs|\d+\s+hours?)\b/i;

export function isCompilationTitle(title: string): boolean {
  return COMPILATION_TITLE_RE.test(title);
}

export function getYouTubeGenreQueries(genre: string): string[] {
  const normalized = genre.trim().toLowerCase();
  const map: Record<string, string[]> = {
    'all genres': [
      'Arijit Singh Pritam Hindi hit songs',
      'trending Hindi Bollywood top chart songs',
      'Anirudh Vishal Mishra latest Hindi songs',
      'Pritam Sachin Jigar popular Bollywood tracks',
    ],
    bollywood: [
      'Arijit Singh Shreya Ghoshal Bollywood romantic songs',
      'latest Hindi movie hit songs Pritam',
      'Bollywood blockbuster songs Vishal Shekhar',
    ],
    punjabi: [
      'Diljit Dosanjh Karan Aujla Punjabi hit songs',
      'AP Dhillon Shubh trending Punjabi songs',
      'Sidhu Moose Wala Harrdy Sandhu Punjabi tracks',
    ],
    'hindi pop': [
      'Anuv Jain Prateek Kuhad Hindi indie pop',
      'King Zaeden Darshan Raval Hindi pop hits',
      'trending Indian indie pop acoustic songs',
    ],
    tamil: [
      'Anirudh Ravichander Tamil hit songs',
      'AR Rahman Tamil blockbuster songs',
      'Yuvan Shankar Raja latest Tamil tracks',
    ],
    telugu: [
      'Devi Sri Prasad Thaman S Telugu hit songs',
      'Anirudh Telugu movie blockbuster songs',
      'Sid Sriram Telugu melody hits',
    ],
    'lo-fi': [
      'Hindi lofi chill aesthetic remix songs',
      'slowed reverb Bollywood lofi songs',
      'Indian chill acoustic midnight lofi tracks',
    ],
    'hip-hop/desi': [
      'Divine Raftaar KR$NA Indian hip hop',
      'Hanumankind Seedhe Maut desi rap songs',
      'King Emiway Bantai Indian rap hits',
    ],
    'hip-hop/rap': [
      'Divine Raftaar KR$NA Indian hip hop',
      'Hanumankind Seedhe Maut desi rap songs',
    ],
    sufi: [
      'Rahat Fateh Ali Khan Sufi songs',
      'Nusrat Fateh Ali Khan Qawwali hits',
      'A.R. Rahman Kun Faya Kun Sufi songs',
    ],
    '90s bollywood': [
      'Kumar Sanu Alka Yagnik 90s Bollywood hits',
      'Udit Narayan Sonu Nigam 90s romantic songs',
      'AR Rahman Lata Mangeshkar 90s classics',
    ],
    ghazal: [
      'Jagjit Singh classic Hindi ghazals',
      'Pankaj Udhas Ghulam Ali ghazal songs',
    ],
    devotional: [
      'Jubin Nautiyal Hindi devotional bhajan songs',
      'Hariharan Shankar Mahadevan Shiv Krishna bhajan',
    ],
    electronic: [
      'Nucleya Ritviz Indian electronic dance music',
      'KSHMR Indian EDM dance tracks',
    ],
    classical: [
      'Pandit Ravi Shankar Zakir Hussain Indian classical',
      'Hariprasad Chaurasia flute instrumental classical',
    ],
    pop: [
      'trending global pop songs Weeknd Dua Lipa',
      'Indian pop hits Armaan Malik Jonita Gandhi',
    ],
    rock: [
      'Local Train Parvaaz Indian indie rock songs',
      'Agnee Euphoria Indian rock band tracks',
    ],
    jazz: [
      'Indian fusion jazz instrumental music',
      'smooth midnight jazz instrumental tracks',
    ],
    'r&b/soul': [
      'Hindi soul romantic acoustic songs',
      'modern R&B soul hits Weeknd SZA',
    ],
    alternative: [
      'Peter Cat Recording Co Lifafa Indian indie',
      'indian indie alternative hindi songs',
    ],
    ambient: [
      'indian flute ambient chill instrumental music',
      'peaceful ambient meditation instrumental',
    ],
    house: [
      'melodic deep house electronic dance tracks',
      'bollywood deep house remix tracks',
    ],
    latin: ['top latin pop reggaeton hit songs'],
    world: ['trending Indian global fusion songs'],
    'internet hits': [
      'viral trending reels songs Hindi English 2025 2026',
      'most popular viral internet songs right now',
      'trending Instagram reels music global viral hits',
      'top viral songs on YouTube internet chart',
    ],
    'global pop': [
      'Billie Eilish Sabrina Carpenter Weeknd global pop hits',
      'Dua Lipa Bruno Mars Taylor Swift top chart songs',
    ],
    'indie acoustic': [
      'Anuv Jain Prateek Kuhad Zaeden acoustic songs',
      'Aditya Rikhari Mitraz indie acoustic Hindi hits',
    ],
    'party remixes': [
      'DJ Chetas Bollywood party remix mashup songs',
      'trending club dance remix Hindi Punjabi songs',
    ],
  };
  return (
    map[normalized] || [
      `${genre.trim()} trending hit songs`,
      `best ${genre.trim()} popular tracks`,
    ]
  );
}

export function getYouTubeGenreQuery(genre: string): string {
  return getYouTubeGenreQueries(genre)[0];
}

export function buildYouTubeTrack(params: {
  videoId: string;
  title: string;
  artist: string;
  album?: string;
  genre: string;
  durationSec: number;
  artworkUrl: string;
  fallbackCover: string;
}): Track | null {
  if (!isValidYouTubeId(params.videoId)) return null;
  const title = cleanText(params.title, 180);
  const artist = cleanText(params.artist, 140) || 'YouTube Music';
  if (!title) return null;

  const duration =
    Number.isFinite(params.durationSec) && params.durationSec >= 15 && params.durationSec < 14400
      ? Math.round(params.durationSec)
      : 210;

  const artworkUrl = upgradeYouTubeThumb(params.artworkUrl, params.fallbackCover);
  const permalink = `https://www.youtube.com/watch?v=${params.videoId}`;

  return {
    id: `youtube:${params.videoId}`,
    source: 'youtube',
    sourceId: params.videoId,
    title,
    artist,
    album: params.album ? cleanText(params.album, 140) : undefined,
    genre: cleanText(params.genre, 60) || 'Music',
    duration,
    artworkUrl,
    streamUrl: `youtube:${params.videoId}`,
    downloadUrl: permalink,
    downloadable: false,
    isPreview: false,
    permalink,
    fileExt: 'm4a',
  };
}

interface TextRun {
  text?: string;
}

interface YTMusicItem {
  musicResponsiveListItemRenderer?: {
    playlistItemData?: { videoId?: string };
    overlay?: {
      musicItemThumbnailOverlayRenderer?: {
        content?: {
          musicPlayButtonRenderer?: {
            playNavigationEndpoint?: { watchEndpoint?: { videoId?: string } };
          };
        };
      };
    };
    flexColumns?: Array<{
      musicResponsiveListItemFlexColumnRenderer?: {
        text?: { runs?: TextRun[] };
      };
    }>;
    fixedColumns?: Array<{
      musicResponsiveListItemFixedColumnRenderer?: {
        text?: { runs?: TextRun[] };
      };
    }>;
    thumbnail?: {
      musicThumbnailRenderer?: {
        thumbnail?: { thumbnails?: Array<{ url?: string; width?: number }> };
      };
    };
  };
}

interface YTMusicCardShelf {
  title?: { runs?: Array<TextRun & { navigationEndpoint?: { watchEndpoint?: { videoId?: string } } }> };
  subtitle?: { runs?: TextRun[] };
  onTap?: { watchEndpoint?: { videoId?: string } };
  thumbnail?: {
    musicThumbnailRenderer?: {
      thumbnail?: { thumbnails?: Array<{ url?: string; width?: number }> };
    };
  };
}

interface YTMusicPayload {
  contents?: {
    tabbedSearchResultsRenderer?: {
      tabs?: Array<{
        tabRenderer?: {
          content?: {
            sectionListRenderer?: {
              contents?: Array<{
                musicCardShelfRenderer?: YTMusicCardShelf;
                musicShelfRenderer?: {
                  contents?: YTMusicItem[];
                };
              }>;
            };
          };
        };
      }>;
    };
  };
}

function parseMetaPartsToSongFields(metaParts: string[]): {
  durationSec: number;
  artist: string;
  album?: string;
  isNonSongVideo: boolean;
} {
  let durationSec = 0;
  let isNonSongVideo = false;
  const textParts: string[] = [];

  for (const part of metaParts) {
    if (/^video$/i.test(part)) {
      isNonSongVideo = true;
      continue;
    }
    const parsedDur = parseDurationText(part);
    if (parsedDur > 0 && durationSec === 0) {
      durationSec = parsedDur;
    } else if (!/^\d+(\.\d+)?[KMB]?\s+(views?|plays?)$/i.test(part)) {
      textParts.push(part);
    }
  }

  const cleanedMeta = textParts.filter(
    (p) => !/^(song|video|single|ep|episode|podcast)$/i.test(p)
  );
  const artist = cleanedMeta[0] || 'YouTube Music';
  const album = cleanedMeta.length >= 2 ? cleanedMeta[cleanedMeta.length - 1] : undefined;
  return { durationSec, artist, album, isNonSongVideo };
}

export function extractYouTubeMusicSearchJson(html: string): unknown | null {
  if (!html || typeof html !== 'string') return null;
  const idx = html.indexOf("path: '\\/search'");
  if (idx < 0) return null;
  const startData = html.indexOf("data: '", idx);
  if (startData < 0) return null;
  const endData = html.indexOf("'});", startData);
  if (endData <= startData) return null;

  try {
    const rawHex = html.slice(startData + 7, endData);
    const decoded = rawHex
      .replace(/\\x([0-9a-fA-F]{2})/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)))
      .replace(/\\'/g, "'")
      .replace(/\\\\/g, '\\');
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

export function extractYouTubeWebInitialData(html: string): unknown | null {
  if (!html || typeof html !== 'string') return null;
  const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
  if (!match?.[1]) return null;
  try {
    return JSON.parse(match[1]);
  } catch {
    return null;
  }
}

export function parseYouTubeMusicSongs(
  payload: unknown,
  defaultGenre: string,
  fallbackCoverForGenre: (genre: string) => string,
  limit = 24
): Track[] {
  const data = payload as YTMusicPayload | null | undefined;
  const sections =
    data?.contents?.tabbedSearchResultsRenderer?.tabs?.[0]?.tabRenderer?.content?.sectionListRenderer
      ?.contents || [];

  const tracks: Track[] = [];
  const seen = new Set<string>();
  const resolvedGenre = defaultGenre === 'All Genres' ? 'Music' : defaultGenre;

  for (const section of sections) {
    // Include Top Result Song card when present
    const card = section?.musicCardShelfRenderer;
    if (card && tracks.length < limit) {
      const cardVid =
        card.onTap?.watchEndpoint?.videoId ||
        card.title?.runs?.find((r) => r.navigationEndpoint?.watchEndpoint?.videoId)
          ?.navigationEndpoint?.watchEndpoint?.videoId;
      const cardTitle = (card.title?.runs || []).map((r) => r.text || '').join('').trim();
      const subtitleParts = (card.subtitle?.runs || [])
        .map((r) => (r.text || '').trim())
        .filter((t) => t && t !== '•' && t !== '·');
      const { durationSec, artist, album } = parseMetaPartsToSongFields(subtitleParts);
      if (isValidYouTubeId(cardVid) && !seen.has(cardVid) && cardTitle && durationSec <= 660) {
        const thumbs = card.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
        const bestThumb =
          thumbs[thumbs.length - 1]?.url || `https://i.ytimg.com/vi/${cardVid}/hqdefault.jpg`;
        const track = buildYouTubeTrack({
          videoId: cardVid,
          title: cardTitle,
          artist,
          album,
          genre: resolvedGenre,
          durationSec,
          artworkUrl: bestThumb,
          fallbackCover: fallbackCoverForGenre(defaultGenre),
        });
        if (track) {
          seen.add(cardVid);
          tracks.push(track);
        }
      }
    }

    const items = section?.musicShelfRenderer?.contents || [];
    for (const item of items) {
      if (tracks.length >= limit) return tracks;
      const renderer = item?.musicResponsiveListItemRenderer;
      const videoId =
        renderer?.playlistItemData?.videoId ||
        renderer?.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer
          ?.playNavigationEndpoint?.watchEndpoint?.videoId;
      if (!isValidYouTubeId(videoId) || seen.has(videoId)) continue;

      const titleRuns = renderer?.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
      const title = titleRuns.map((r) => r.text || '').join('').trim();
      if (!title || isCompilationTitle(title)) continue;

      const metaRuns = renderer?.flexColumns?.[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
      const metaParts = metaRuns
        .map((r) => (r.text || '').trim())
        .filter((t) => t && t !== '•' && t !== '·');

      const fixedDurText =
        renderer?.fixedColumns?.[0]?.musicResponsiveListItemFixedColumnRenderer?.text?.runs?.[0]?.text;
      if (fixedDurText) metaParts.push(fixedDurText.trim());

      const { durationSec, artist, album, isNonSongVideo } = parseMetaPartsToSongFields(metaParts);

      // Skip long DJ megamixes / full album jukeboxes (> 11 min) and undated video clips
      if (durationSec > 660 || (isNonSongVideo && durationSec === 0)) continue;

      const thumbs = renderer?.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
      const bestThumb = thumbs[thumbs.length - 1]?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

      const track = buildYouTubeTrack({
        videoId,
        title,
        artist,
        album,
        genre: resolvedGenre,
        durationSec,
        artworkUrl: bestThumb,
        fallbackCover: fallbackCoverForGenre(defaultGenre),
      });

      if (track) {
        seen.add(videoId);
        tracks.push(track);
      }
    }
  }

  return tracks;
}

export function parseYouTubeMusicBrowsePlaylist(
  payload: unknown,
  defaultGenre: string,
  fallbackCoverForGenre: (genre: string) => string,
  limit = 24
): Track[] {
  const tracks: Track[] = [];
  const seen = new Set<string>();
  const resolvedGenre = defaultGenre === 'All Genres' ? 'Music' : defaultGenre;

  function walk(node: unknown): void {
    if (!node || typeof node !== 'object' || tracks.length >= limit) return;
    const obj = node as Record<string, unknown>;
    if (obj.musicResponsiveListItemRenderer && typeof obj.musicResponsiveListItemRenderer === 'object') {
      const renderer = obj.musicResponsiveListItemRenderer as YTMusicItem['musicResponsiveListItemRenderer'];
      const videoId =
        renderer?.playlistItemData?.videoId ||
        renderer?.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer
          ?.playNavigationEndpoint?.watchEndpoint?.videoId;
      if (isValidYouTubeId(videoId) && !seen.has(videoId)) {
        const title = (renderer?.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [])
          .map((r) => r.text || '')
          .join('')
          .trim();
        const metaParts = (
          renderer?.flexColumns?.[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || []
        )
          .map((r) => (r.text || '').trim())
          .filter((t) => t && t !== '•' && t !== '·');
        const fixedDur =
          renderer?.fixedColumns?.[0]?.musicResponsiveListItemFixedColumnRenderer?.text?.runs?.[0]?.text;
        if (fixedDur) metaParts.push(fixedDur.trim());
        const { durationSec, artist, album } = parseMetaPartsToSongFields(metaParts);
        if (title && durationSec <= 660) {
          const thumbs = renderer?.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
          const bestThumb =
            thumbs[thumbs.length - 1]?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
          const track = buildYouTubeTrack({
            videoId,
            title,
            artist,
            album,
            genre: resolvedGenre,
            durationSec,
            artworkUrl: bestThumb,
            fallbackCover: fallbackCoverForGenre(defaultGenre),
          });
          if (track) {
            seen.add(videoId);
            tracks.push(track);
          }
        }
      }
    }
    if (Array.isArray(node)) {
      for (const child of node) {
        if (tracks.length >= limit) break;
        walk(child);
      }
    } else {
      for (const val of Object.values(obj)) {
        if (tracks.length >= limit) break;
        walk(val);
      }
    }
  }

  walk(payload);
  return tracks;
}

interface YTWebPayload {
  contents?: {
    twoColumnSearchResultsRenderer?: {
      primaryContents?: {
        sectionListRenderer?: {
          contents?: Array<{
            itemSectionRenderer?: {
              contents?: Array<{
                videoRenderer?: {
                  videoId?: string;
                  title?: { runs?: TextRun[] };
                  ownerText?: { runs?: TextRun[] };
                  longBylineText?: { runs?: TextRun[] };
                  lengthText?: { simpleText?: string };
                  thumbnail?: { thumbnails?: Array<{ url?: string }> };
                };
              }>;
            };
          }>;
        };
      };
    };
  };
}

export function parseYouTubeWebVideos(
  payload: unknown,
  defaultGenre: string,
  fallbackCoverForGenre: (genre: string) => string,
  limit = 24
): Track[] {
  const data = payload as YTWebPayload | null | undefined;
  const sections =
    data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];

  const tracks: Track[] = [];
  const seen = new Set<string>();

  for (const section of sections) {
    const items = section?.itemSectionRenderer?.contents || [];
    for (const item of items) {
      if (tracks.length >= limit) return tracks;
      const v = item?.videoRenderer;
      if (!v || !isValidYouTubeId(v.videoId) || seen.has(v.videoId)) continue;

      const durationSec = parseDurationText(v.lengthText?.simpleText);
      // Skip livestreams (no duration) and super-long compilations (> 20 min) in general search
      if (durationSec <= 0 || durationSec > 1200) continue;

      const title = (v.title?.runs || []).map((r) => r.text || '').join('').trim();
      if (!title || isCompilationTitle(title)) continue;
      const artist = (v.ownerText?.runs || v.longBylineText?.runs || [])
        .map((r) => r.text || '')
        .join('')
        .replace(/\s*-\s*Topic$/i, '')
        .trim();

      const thumbs = v.thumbnail?.thumbnails || [];
      const bestThumb = thumbs[thumbs.length - 1]?.url || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`;

      const track = buildYouTubeTrack({
        videoId: v.videoId,
        title,
        artist: artist || 'YouTube Music',
        genre: defaultGenre === 'All Genres' ? 'Music' : defaultGenre,
        durationSec,
        artworkUrl: bestThumb,
        fallbackCover: fallbackCoverForGenre(defaultGenre),
      });

      if (track) {
        seen.add(v.videoId);
        tracks.push(track);
      }
    }
  }

  return tracks;
}

export function formatTrackQualityLabel(track: Pick<Track, 'source' | 'isPreview'>): string {
  if (track.source === 'jiosaavn') return 'HD 320kbps';
  if (track.source === 'youtube') return 'YouTube HD';
  if (track.isPreview) return '30s Preview';
  return 'Full Track';
}
