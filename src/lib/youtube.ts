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
    if (parsed.hostname.endsWith('googleusercontent.com') && /=w\d+-h\d+/.test(str)) {
      return str.replace(/=w\d+-h\d+[^&]*/i, '=w544-h544-l90-rj');
    }
    return str;
  } catch {
    return fallbackUrl;
  }
}

export function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\0/g, '').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export function getYouTubeGenreQuery(genre: string): string {
  const normalized = genre.trim().toLowerCase();
  const map: Record<string, string> = {
    'all genres': 'top trending hindi bollywood songs india official audio',
    bollywood: 'latest bollywood hit songs 2025 official audio',
    punjabi: 'trending punjabi hit songs official audio',
    'hindi pop': 'trending hindi indie pop songs official audio',
    tamil: 'latest tamil hit songs official audio',
    telugu: 'latest telugu hit songs official audio',
    'lo-fi': 'hindi lofi chill bollywood songs slow reverb',
    'hip-hop/desi': 'indian hip hop desi rap songs official audio',
    'hip-hop/rap': 'indian hip hop desi rap songs official audio',
    sufi: 'best sufi qawwali hindi songs official audio',
    '90s bollywood': 'best 90s bollywood romantic hit songs audio',
    ghazal: 'classic hindi ghazal songs jagjit singh audio',
    devotional: 'popular hindi bhajan devotional songs audio',
    electronic: 'indian electronic remix bollywood dj songs audio',
    classical: 'indian classical music sitar flute instrumental',
    pop: 'trending indian pop hindi songs official audio',
    rock: 'best indian rock hindi band songs audio',
    jazz: 'indian fusion jazz instrumental music',
    'r&b/soul': 'hindi soul romantic acoustic songs audio',
    alternative: 'indian indie alternative hindi songs audio',
    ambient: 'indian flute ambient chill instrumental music',
    house: 'bollywood deep house remix music audio',
    latin: 'top latin music hits official audio',
    world: 'trending indian music hits official audio',
  };
  return map[normalized] || `trending ${genre.trim()} indian songs official audio`;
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
    flexColumns?: Array<{
      musicResponsiveListItemFlexColumnRenderer?: {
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

interface YTMusicPayload {
  contents?: {
    tabbedSearchResultsRenderer?: {
      tabs?: Array<{
        tabRenderer?: {
          content?: {
            sectionListRenderer?: {
              contents?: Array<{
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

  for (const section of sections) {
    const items = section?.musicShelfRenderer?.contents || [];
    for (const item of items) {
      if (tracks.length >= limit) return tracks;
      const renderer = item?.musicResponsiveListItemRenderer;
      const videoId = renderer?.playlistItemData?.videoId;
      if (!isValidYouTubeId(videoId) || seen.has(videoId)) continue;

      const titleRuns = renderer?.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
      const title = titleRuns.map((r) => r.text || '').join('').trim();
      if (!title) continue;

      const metaRuns = renderer?.flexColumns?.[1]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs || [];
      const metaParts = metaRuns
        .map((r) => (r.text || '').trim())
        .filter((t) => t && t !== '•' && t !== '·');

      let durationSec = 0;
      const textParts: string[] = [];
      for (const part of metaParts) {
        const parsedDur = parseDurationText(part);
        if (parsedDur > 0 && durationSec === 0) {
          durationSec = parsedDur;
        } else if (!/^\d+(\.\d+)?[KMB]?\s+(views?|plays?)$/i.test(part)) {
          textParts.push(part);
        }
      }

      // Skip "Song" / "Video" prefix tokens if present
      const cleanedMeta = textParts.filter(
        (p) => !/^(song|video|single|ep|episode|podcast)$/i.test(p)
      );
      const artist = cleanedMeta[0] || 'YouTube Music';
      const album = cleanedMeta.length >= 2 ? cleanedMeta[cleanedMeta.length - 1] : undefined;

      const thumbs = renderer?.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
      const bestThumb = thumbs[thumbs.length - 1]?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

      const track = buildYouTubeTrack({
        videoId,
        title,
        artist,
        album,
        genre: defaultGenre === 'All Genres' ? 'Music' : defaultGenre,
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
