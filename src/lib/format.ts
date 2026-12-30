import type { DownloadRecord, HistoryRecord, Track, UserProfile } from '../types/music';
import type { RepeatMode, VisualizerMode } from './playback';
import type { AudioQualityMode } from './youtube';
import { DEFAULT_ACCENT_THEME, normalizeAccentTheme, type AccentThemeId } from './theme';
import { DEFAULT_SEARCH_SOURCE, normalizeSearchSource, type SearchSource } from './searchSource';

export const HERO_STUDIO_IMAGE = '/src/assets/images/hero_listening_studio_1797769337710.jpg';
export const COVER_LOFI = '/src/assets/images/room_cover_lofi_1797769338667.jpg';
export const COVER_ELECTRONIC = '/src/assets/images/room_cover_electronic_1797769339341.jpg';
export const COVER_JAZZ = '/src/assets/images/room_cover_jazz_1797769339873.jpg';
export const COVER_INDIE = '/src/assets/images/room_cover_indie_1797769340589.jpg';

export type ThemeMode = 'light' | 'dark' | 'oled';

export const AVATAR_COLORS = [
  '#1D4ED8',
  '#0F766E',
  '#B45309',
  '#BE123C',
  '#6D28D9',
  '#0369A1',
  '#374151',
];

export const QUICK_REACTIONS = ['🔥', '❤️', '🎧', '✨', '👏', '🎵'] as const;

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatCompactCount(count?: number): string {
  if (!count || count <= 0) return '';
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(1)}M`;
  if (count >= 1_000) return `${(count / 1_000).toFixed(1)}K`;
  return String(count);
}

export function formatMessageTime(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function formatDownloadDate(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleDateString([], {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

const STORAGE_KEYS = {
  profile: 'soundroom_profile_v1',
  liked: 'soundroom_liked_v1',
  downloads: 'soundroom_downloads_v1',
  history: 'soundroom_history_v1',
  volume: 'soundroom_volume_v1',
  theme: 'soundroom_theme_v2',
  shuffle: 'soundroom_shuffle_v1',
  repeat: 'soundroom_repeat_v1',
  visualizer: 'soundroom_visualizer_v1',
  audioQuality: 'soundroom_audio_quality_v1',
  accentTheme: 'soundroom_accent_theme_v1',
  autoplay: 'soundroom_autoplay_v1',
  searchSource: 'soundroom_search_source_v1',
};

function generateClientId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `u-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function loadUserProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.profile);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserProfile>;
      if (parsed.id && parsed.name && parsed.color) {
        return { id: parsed.id, name: parsed.name.slice(0, 32), color: parsed.color };
      }
    }
  } catch {
    // Ignore storage errors
  }
  const suffix = Math.floor(100 + Math.random() * 900);
  const profile: UserProfile = {
    id: generateClientId(),
    name: `Listener ${suffix}`,
    color: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
  };
  saveUserProfile(profile);
  return profile;
}

export function saveUserProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}

export function loadLikedTracks(): Track[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.liked);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLikedTracks(tracks: Track[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.liked, JSON.stringify(tracks));
  } catch {
    // Ignore storage errors
  }
}

export function loadDownloads(): DownloadRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.downloads);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveDownloads(records: DownloadRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.downloads, JSON.stringify(records));
  } catch {
    // Ignore storage errors
  }
}

export function loadVolume(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.volume);
    if (raw === null) return 0.85;
    const val = Number(raw);
    if (Number.isFinite(val) && val >= 0 && val <= 1) return val;
  } catch {
    // Ignore storage errors
  }
  return 0.85;
}

export function saveVolume(volume: number): void {
  try {
    localStorage.setItem(STORAGE_KEYS.volume, String(volume));
  } catch {
    // Ignore storage errors
  }
}

export function loadTheme(): ThemeMode {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.theme);
    if (raw === 'dark' || raw === 'light' || raw === 'oled') return raw;
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(STORAGE_KEYS.theme, theme);
  } catch {
    // Ignore storage errors
  }
}

export function loadShuffle(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS.shuffle) === 'true';
  } catch {
    return false;
  }
}

export function saveShuffle(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.shuffle, String(enabled));
  } catch {
    // Ignore storage errors
  }
}

export function loadRepeatMode(): RepeatMode {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.repeat);
    if (raw === 'off' || raw === 'all' || raw === 'one') return raw;
  } catch {
    // Ignore storage errors
  }
  return 'off';
}

export function saveRepeatMode(mode: RepeatMode): void {
  try {
    localStorage.setItem(STORAGE_KEYS.repeat, mode);
  } catch {
    // Ignore storage errors
  }
}

export function loadVisualizerMode(): VisualizerMode {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.visualizer);
    if (raw === 'bars' || raw === 'wave' || raw === 'mirror') return raw;
  } catch {
    // Ignore storage errors
  }
  return 'mirror';
}

export function saveVisualizerMode(mode: VisualizerMode): void {
  try {
    localStorage.setItem(STORAGE_KEYS.visualizer, mode);
  } catch {
    // Ignore storage errors
  }
}

export function loadAudioQuality(): AudioQualityMode {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.audioQuality);
    if (raw === 'hd' || raw === 'auto') return raw;
  } catch {
    // Ignore storage errors
  }
  return 'hd';
}

export function saveAudioQuality(mode: AudioQualityMode): void {
  try {
    localStorage.setItem(STORAGE_KEYS.audioQuality, mode);
  } catch {
    // Ignore storage errors
  }
}

export function loadSearchSource(): SearchSource {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.searchSource);
    return raw ? normalizeSearchSource(raw) : DEFAULT_SEARCH_SOURCE;
  } catch {
    return DEFAULT_SEARCH_SOURCE;
  }
}

export function saveSearchSource(source: SearchSource): void {
  try {
    localStorage.setItem(STORAGE_KEYS.searchSource, normalizeSearchSource(source));
  } catch {
    // Ignore storage errors
  }
}

export function loadAccentTheme(): AccentThemeId {
  try {
    return normalizeAccentTheme(localStorage.getItem(STORAGE_KEYS.accentTheme));
  } catch {
    return DEFAULT_ACCENT_THEME;
  }
}

export function saveAccentTheme(theme: AccentThemeId): void {
  try {
    localStorage.setItem(STORAGE_KEYS.accentTheme, theme);
  } catch {
    // Ignore storage errors
  }
}

export function loadAutoplay(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.autoplay);
    if (raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function saveAutoplay(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.autoplay, String(enabled));
  } catch {
    // Ignore storage errors
  }
}

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 16);
}

export function filterTracks(tracks: Track[], query: string): Track[] {
  const q = query.trim().toLowerCase();
  if (!q) return tracks;
  return tracks.filter(
    (t) =>
      t.title.toLowerCase().includes(q) ||
      t.artist.toLowerCase().includes(q) ||
      t.genre.toLowerCase().includes(q)
  );
}

export function loadHistory(): HistoryRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.history);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHistory(records: HistoryRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(records));
  } catch {
    // Ignore storage errors
  }
}

export function recordHistoryEntry(
  existing: HistoryRecord[],
  track: Track,
  playedAt = Date.now(),
  maxEntries = 100
): HistoryRecord[] {
  const entry: HistoryRecord = {
    id: `${track.id}-${playedAt}`,
    track,
    playedAt,
  };
  return [entry, ...existing.filter((item) => item.track.id !== track.id)].slice(0, maxEntries);
}
