import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CircleDot,
  Clock,
  Download,
  Heart,
  Moon,
  Play,
  Radio,
  RefreshCw,
  Settings,
  Shuffle,
  Sun,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type {
  ClientToServerEvent,
  ClientView,
  DownloadRecord,
  HistoryRecord,
  RightPanelTab,
  RoomReaction,
  RoomState,
  RoomSummary,
  ServerToClientEvent,
  Track,
  UserProfile,
} from './types/music';
import {
  filterTracks,
  formatDownloadDate,
  formatDuration,
  loadAccentTheme,
  loadAudioQuality,
  loadAutoplay,
  loadDownloads,
  loadHistory,
  loadLikedTracks,
  loadRepeatMode,
  loadSearchSource,
  loadShuffle,
  loadTheme,
  loadUserProfile,
  loadVolume,
  recordHistoryEntry,
  saveAccentTheme,
  saveAudioQuality,
  saveAutoplay,
  saveDownloads,
  saveHistory,
  saveLikedTracks,
  saveRepeatMode,
  saveSearchSource,
  saveShuffle,
  saveTheme,
  saveUserProfile,
  saveVolume,
  type ThemeMode,
} from './lib/format';
import type { AudioQualityMode } from './lib/youtube';
import {
  getNextRepeatMode,
  resolveNextSoloTrack,
  shouldIgnoreGlobalShortcut,
  type RepeatMode,
} from './lib/playback';
import {
  EMPTY_SLEEP_TIMER,
  createSleepTimer,
  getSleepTimerRemainingSec,
  isSleepTimerExpired,
  type SleepTimerMinutes,
  type SleepTimerState,
} from './lib/sleepTimer';
import { getAccentThemeOption, type AccentThemeId } from './lib/theme';
import { apiUrl, getWsUrl } from './lib/api';
import {
  DEFAULT_APPEARANCE_SETTINGS,
  applyAppearanceToDocument,
  loadAppearanceSettings,
  saveAppearanceSettings,
  type AppearanceSettings,
} from './lib/appearance';
import { getRelatedSearchQuery, mergeRelatedQueue, pickAutoQueueTracks } from './lib/autoplay';
import { rankRecommendedTracks } from './lib/recommendations';
import {
  createRefreshSeed,
  loadSeenGenreArtworks,
  loadSeenTrackIds,
  mergeSeenTrackIds,
  saveSeenGenreArtworks,
  saveSeenTrackIds,
  type GenreArtworkItem,
} from './lib/discovery';
import {
  CLASSIFICATION_OPTIONS,
  classifyTopTracks,
  getDefaultClassificationMode,
  type TrackClassificationMode,
} from './lib/trackClassification';
import { CoverArt } from './components/CoverArt';
import { GenreShelf } from './components/GenreShelf';
import { TrackCard } from './components/TrackCard';
import { TrackRow } from './components/TrackRow';
import { TopTracksShelf } from './components/TopTracksShelf';
import { PlayerBar } from './components/PlayerBar';
import { RightPanel } from './components/RightPanel';
import { RoomStage } from './components/RoomStage';
import { RoomsDirectory } from './components/RoomsDirectory';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';
import { BottomGlassNav } from './components/BottomGlassNav';
import { NowPlayingOverlay } from './components/NowPlayingOverlay';
import { QueueOverlay } from './components/QueueOverlay';
import { ProfileModal } from './components/ProfileModal';
import { CreateRoomModal } from './components/CreateRoomModal';
import { ArtistProfileModal } from './components/ArtistProfileModal';
import { YouTubePlayer } from './components/YouTubePlayer';
import { SearchView } from './components/SearchView';
import { getSearchSourceLabel, type SearchSource } from './lib/searchSource';
import {
  loadSearchHistory,
  recordSearchHistory,
  removeSearchHistoryEntry,
  saveSearchHistory,
  type SearchHistoryEntry,
} from './lib/searchHistory';
import type { SettingsDeckId } from './lib/settingsDecks';
import {
  applyLocalRoomEvent,
  createLocalRoomRecord,
  findLocalRoomByCode,
  loadLocalRooms,
  saveLocalRooms,
  toLocalRoomSummary,
} from './lib/localRooms';
import {
  fetchGenreThumbnailsSmart,
  fetchTrendingTracksSmart,
  getCachedPlayableAudioUrl,
  invalidateCachedTrackStream,
  isBackendCatalogFallbackActive,
  isNativeCapacitorApp,
  resolveDownloadAudioUrl,
  resolveMultiSourceFallbackTrack,
  resolvePlayableAudioUrl,
  searchTracksSmart,
} from './lib/mobileCatalog';
import {
  classifyAudioPauseEvent,
  clampSeekSeconds,
  createSilentKeepaliveWavDataUri,
  evaluateWatchdogAction,
  getActiveAudioEngine,
  resolvePlaybackErrorAction,
  shouldApplyPlaybackEpoch,
  shouldAttemptYoutubeBackgroundHandoff,
} from './lib/playbackStability';

const SILENT_KEEPALIVE_WAV_URI = createSilentKeepaliveWavDataUri();
import {
  buildNativeMediaPayload,
  shouldSyncPositionUpdate,
  subscribeNativeMediaActions,
  syncNativeEqualizer,
  syncNativeMediaPosition,
  syncNativeMediaState,
  upgradeArtworkToHd,
} from './lib/nativeMediaControls';
import {
  computeDynamicPaletteTokens,
  sampleArtworkPalette,
  warmArtworkBatch,
  warmArtworkUrls,
} from './lib/artworkPreload';
import {
  getPlaybackClockSnapshot,
  setPlaybackClockBuffered,
  setPlaybackClockDuration,
  setPlaybackClockTime,
  subscribePlaybackClock,
} from './lib/playbackClock';
import {
  createWebAudioEqualizer,
  loadEqualizerSettings,
  saveEqualizerSettings,
  type EqualizerSettings,
  type WebAudioEqualizerEngine,
} from './lib/equalizer';

function SoundroomMark({ isPlaying = false }: { isPlaying?: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
      <rect
        x="2"
        y="9"
        width="3"
        height="6"
        rx="1.5"
        style={{ transformOrigin: '3.5px 12px' }}
        className={`fill-accent ${isPlaying ? 'eq-bar-1' : ''}`}
      />
      <rect
        x="7.5"
        y="4"
        width="3"
        height="16"
        rx="1.5"
        style={{ transformOrigin: '9px 12px' }}
        className={`fill-ink ${isPlaying ? 'eq-bar-2' : ''}`}
      />
      <rect
        x="13"
        y="7"
        width="3"
        height="10"
        rx="1.5"
        style={{ transformOrigin: '14.5px 12px' }}
        className={`fill-accent ${isPlaying ? 'eq-bar-3' : ''}`}
      />
      <rect
        x="18.5"
        y="10"
        width="3"
        height="4"
        rx="1.5"
        style={{ transformOrigin: '20px 12px' }}
        className={`fill-ink ${isPlaying ? 'eq-bar-4' : ''}`}
      />
    </svg>
  );
}

export default function App() {
  // User profile & personal library
  const [profile, setProfile] = useState<UserProfile>(() => loadUserProfile());
  const [likedTracks, setLikedTracks] = useState<Track[]>(() => loadLikedTracks());
  const [downloads, setDownloads] = useState<DownloadRecord[]>(() => loadDownloads());
  const [history, setHistory] = useState<HistoryRecord[]>(() => loadHistory());
  const [volume, setVolume] = useState<number>(() => loadVolume());
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState<boolean>(() => loadShuffle());
  const [repeatMode, setRepeatMode] = useState<RepeatMode>(() => loadRepeatMode());
  const [audioQuality, setAudioQuality] = useState<AudioQualityMode>(() => loadAudioQuality());
  const [autoplay, setAutoplay] = useState<boolean>(() => loadAutoplay());
  const [sleepTimer, setSleepTimer] = useState<SleepTimerState>(EMPTY_SLEEP_TIMER);
  const [sleepTimerRemainingSec, setSleepTimerRemainingSec] = useState(0);

  // Theme state (Light editorial default, toggleable to Obsidian dark or Pure Black + accent colors)
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [accentTheme, setAccentTheme] = useState<AccentThemeId>(() => loadAccentTheme());
  const [appearance, setAppearance] = useState<AppearanceSettings>(() => loadAppearanceSettings());
  const [equalizer, setEqualizer] = useState<EqualizerSettings>(() => loadEqualizerSettings());
  const eqEngineRef = useRef<WebAudioEqualizerEngine | null>(null);

  // Navigation & layout
  const [view, setView] = useState<ClientView>('discover');
  const [rightTab, setRightTab] = useState<RightPanelTab>('queue');
  const [rightPanelOpen, setRightPanelOpen] = useState(false);
  const [mobileRightOpen, setMobileRightOpen] = useState(false);
  const [nowPlayingOpen, setNowPlayingOpen] = useState(false);
  const [nowPlayingMounted, setNowPlayingMounted] = useState(false);
  const [queueOverlayOpen, setQueueOverlayOpen] = useState(false);
  const nowPlayingCloseTimerRef = useRef<number | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showCreateRoomModal, setShowCreateRoomModal] = useState(false);
  const [selectedArtistName, setSelectedArtistName] = useState<string | null>(null);
  const [requestedSettingsDeck, setRequestedSettingsDeck] = useState<{
    deck: SettingsDeckId;
    nonce: number;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [unreadChat, setUnreadChat] = useState(0);

  // Sync theme & accent class on document root + Android status bar theme-color
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'oled');
    if (theme === 'dark') {
      root.classList.add('dark');
    } else if (theme === 'oled') {
      root.classList.add('oled');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        theme === 'oled' ? '#000000' : theme === 'dark' ? '#0B101B' : '#EEF3FC'
      );
    }
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.accent = accentTheme;
    saveAccentTheme(accentTheme);
  }, [accentTheme]);

  useEffect(() => {
    applyAppearanceToDocument(appearance);
    saveAppearanceSettings(appearance);
  }, [appearance]);

  useEffect(() => {
    const engine = createWebAudioEqualizer();
    eqEngineRef.current = engine;
    engine.applySettings(loadEqualizerSettings());
    return () => {
      engine.destroy();
      eqEngineRef.current = null;
    };
  }, []);

  useEffect(() => {
    saveEqualizerSettings(equalizer);
    eqEngineRef.current?.applySettings(equalizer);
    if (
      equalizer.enabled &&
      !isNativeCapacitorApp() &&
      audioRef.current &&
      audioRef.current.currentSrc
    ) {
      eqEngineRef.current?.attachIfSafe(audioRef.current, audioRef.current.currentSrc);
    }
    void syncNativeEqualizer(equalizer);
  }, [equalizer]);

  const handleChangeAppearance = useCallback((patch: Partial<AppearanceSettings>) => {
    setAppearance((prev) => ({ ...prev, ...patch }));
  }, []);

  // Catalog state
  const [selectedGenre, setSelectedGenre] = useState('All Genres');
  const [genreThumbnails, setGenreThumbnails] = useState<Record<string, GenreArtworkItem>>({});
  const [topTrackSort, setTopTrackSort] = useState<'auto' | TrackClassificationMode>('auto');
  const [trendingTracks, setTrendingTracks] = useState<Track[]>([]);
  const [loadingTrending, setLoadingTrending] = useState(true);
  const [refreshingTrending, setRefreshingTrending] = useState(false);
  const [trendingError, setTrendingError] = useState('');
  const [refreshSeed, setRefreshSeed] = useState<number>(() => createRefreshSeed());
  const seenSuggestionsRef = useRef<string[]>(loadSeenTrackIds());
  const seenGenreThumbsRef = useRef<string[]>(loadSeenGenreArtworks());
  const trendingAbortRef = useRef<AbortController | null>(null);
  const trendingTracksCountRef = useRef(0);
  trendingTracksCountRef.current = trendingTracks.length;

  // Search state (YT Music is the default main source; changed only in Settings)
  const [searchQuery, setSearchQuery] = useState('');
  const [searchSource, setSearchSource] = useState<SearchSource>(() => loadSearchSource());
  const [searchHistory, setSearchHistory] = useState<SearchHistoryEntry[]>(() => loadSearchHistory());
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [likedFilter, setLikedFilter] = useState('');
  const [launchingTrackId, setLaunchingTrackId] = useState<string | null>(null);
  const launchTimerRef = useRef<number | null>(null);

  // Solo player state (used when not inside a room)
  const [soloTrack, setSoloTrack] = useState<Track | null>(null);
  const [soloPlaying, setSoloPlaying] = useState(false);
  const [soloQueue, setSoloQueue] = useState<Track[]>([]);
  const [soloHistory, setSoloHistory] = useState<Track[]>([]);

  // Real-time room state (server authoritative)
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [activeRoom, setActiveRoom] = useState<RoomState | null>(null);
  const [connectionState, setConnectionState] = useState<'connected' | 'connecting' | 'reconnecting'>('connecting');
  const [reactions, setReactions] = useState<RoomReaction[]>([]);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  // YouTube seek controller (time/duration/buffer live in playbackClock external store to avoid App re-renders)
  const [ytSeekRequest, setYtSeekRequest] = useState<{ seconds: number; nonce: number } | null>(null);
  const ytSeekNonceRef = useRef(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const keepaliveAudioRef = useRef<HTMLAudioElement | null>(null);
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const clockOffsetRef = useRef(0); // serverNow - Date.now()
  const activeRoomCodeRef = useRef<string | null>(null);
  const profileRef = useRef<UserProfile>(profile);
  const rightTabRef = useRef<RightPanelTab>(rightTab);
  const toastTimerRef = useRef<number | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef(0);
  const loadedTrackIdRef = useRef<string | null>(null);
  const playbackEpochRef = useRef(0);
  const lastEpochTrackKeyRef = useRef<string | null>(null);
  const streamRetryCountRef = useRef<Record<string, number>>({});
  const ytHandoffAttemptedRef = useRef<Set<string>>(new Set());
  const ytHandoffInFlightRef = useRef<Set<string>>(new Set());
  const pendingHandoffSeekRef = useRef<{ trackId: string; positionSec: number } | null>(null);
  const lastRecoveryAttemptMsRef = useRef(0);
  const suppressAudioPauseUntilRef = useRef(0);
  const hasStartedAudioRef = useRef(false);
  const prewarmedFallbackRef = useRef<Map<string, { track: Track; src: string }>>(new Map());
  const audioQualityRef = useRef<AudioQualityMode>(audioQuality);
  audioQualityRef.current = audioQuality;
  const pendingRoomJoinRef = useRef<string | null>(null);
  const likedTracksRef = useRef<Track[]>(likedTracks);
  likedTracksRef.current = likedTracks;
  const historyRef = useRef<HistoryRecord[]>(history);
  historyRef.current = history;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;

  const syncAudioVolumeAndUnmute = useCallback((audio: HTMLAudioElement | null) => {
    if (!audio) return;
    const muted = isMutedRef.current;
    const targetVol = muted ? 0 : Math.min(Math.max(volumeRef.current, 0), 1);
    if (audio.muted !== muted) {
      audio.muted = muted;
    }
    if (Math.abs(audio.volume - targetVol) > 0.005) {
      audio.volume = targetVol;
    }
  }, []);

  const syncKeepaliveForState = useCallback((shouldHoldFocus: boolean) => {
    const keepalive = keepaliveAudioRef.current;
    if (!keepalive) return;
    if (shouldHoldFocus && !isNativeCapacitorApp()) {
      keepalive.muted = false;
      keepalive.volume = 1;
      if (keepalive.paused) {
        void keepalive.play().catch(() => {});
      }
    } else if (!keepalive.paused) {
      keepalive.pause();
    }
  }, []);

  profileRef.current = profile;
  rightTabRef.current = rightTab;
  activeRoomCodeRef.current = activeRoom?.code ?? null;

  const likedIds = useMemo(() => new Set(likedTracks.map((t) => t.id)), [likedTracks]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  const handleResetAppearance = useCallback(() => {
    setAppearance({ ...DEFAULT_APPEARANCE_SETTINGS });
    showToast('Appearance reset to defaults');
  }, [showToast]);

  // Derive active playback metadata
  const currentTrack = activeRoom ? activeRoom.playback.currentTrack : soloTrack;
  const isPlaying = activeRoom ? activeRoom.playback.isPlaying : soloPlaying;
  const isHost = Boolean(activeRoom && activeRoom.hostId === profile.id);
  const canControl = !activeRoom || !activeRoom.hostOnlyControls || isHost;

  // Dynamic artwork-reactive palette tokens when Palette Style === 'dynamic'
  useEffect(() => {
    const root = document.documentElement;
    const clearDynamicVars = () => {
      root.style.removeProperty('--dynamic-accent-light');
      root.style.removeProperty('--dynamic-accent-hover-light');
      root.style.removeProperty('--dynamic-accent-soft-light');
      root.style.removeProperty('--dynamic-accent-dark');
      root.style.removeProperty('--dynamic-accent-hover-dark');
      root.style.removeProperty('--dynamic-accent-soft-dark');
      root.style.removeProperty('--dynamic-glow-1');
      root.style.removeProperty('--dynamic-glow-2');
    };
    if (appearance.paletteStyle !== 'dynamic') {
      clearDynamicVars();
      return;
    }

    const applyTokens = (tokens: ReturnType<typeof computeDynamicPaletteTokens>) => {
      root.style.setProperty('--dynamic-accent-light', tokens.accentLight);
      root.style.setProperty('--dynamic-accent-hover-light', tokens.accentHoverLight);
      root.style.setProperty('--dynamic-accent-soft-light', tokens.accentSoftLight);
      root.style.setProperty('--dynamic-accent-dark', tokens.accentDark);
      root.style.setProperty('--dynamic-accent-hover-dark', tokens.accentHoverDark);
      root.style.setProperty('--dynamic-accent-soft-dark', tokens.accentSoftDark);
      root.style.setProperty('--dynamic-glow-1', tokens.glow1);
      root.style.setProperty('--dynamic-glow-2', tokens.glow2);
    };

    const seed = currentTrack
      ? `${currentTrack.artworkUrl}|${currentTrack.title}|${currentTrack.artist}`
      : 'mplay-dynamic';
    applyTokens(computeDynamicPaletteTokens(seed));

    if (!currentTrack?.artworkUrl) return;
    let cancelled = false;
    void sampleArtworkPalette(currentTrack.artworkUrl, seed).then((sampled) => {
      if (!cancelled) applyTokens(sampled);
    });
    return () => {
      cancelled = true;
    };
  }, [appearance.paletteStyle, currentTrack]);

  useEffect(() => {
    setPlaybackClockBuffered(0);
  }, [currentTrack?.id]);

  // Warm artwork cache ahead of time so covers paint instantly without blocking the UI thread
  const queueTracksForWarm = activeRoom ? activeRoom.queue : soloQueue;
  useEffect(() => {
    const urls: Array<string | null | undefined> = [
      currentTrack?.artworkUrl,
      ...queueTracksForWarm.slice(0, 5).map((t) => t.artworkUrl),
      ...trendingTracks.slice(0, 12).map((t) => t.artworkUrl),
      ...searchResults.slice(0, 10).map((t) => t.artworkUrl),
      ...Object.values(genreThumbnails).map((g) => g?.artworkUrl),
    ];
    warmArtworkUrls(urls, 22);
  }, [currentTrack?.artworkUrl, genreThumbnails, queueTracksForWarm, searchResults, trendingTracks]);
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const soloPlayingRef = useRef(soloPlaying);
  soloPlayingRef.current = soloPlaying;

  const activeRoomRef = useRef<RoomState | null>(null);
  activeRoomRef.current = activeRoom;
  const localRoomCodesRef = useRef<Set<string>>(
    new Set(loadLocalRooms().map((r) => r.code.toUpperCase()))
  );
  const syncAudioToRoomRef = useRef<
    ((playback: RoomState['playback'], serverNow?: number, forceSeek?: boolean) => void) | null
  >(null);

  const sendWs = useCallback((event: ClientToServerEvent) => {
    const curRoom = activeRoomRef.current;
    if (curRoom && localRoomCodesRef.current.has(curRoom.code.toUpperCase())) {
      if (event.type === 'reaction:send') {
        const reaction: RoomReaction = {
          id: `rx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          emoji: event.emoji,
          senderName: profileRef.current.name,
          timestamp: Date.now(),
        };
        setReactions((prev) => [...prev.slice(-10), reaction]);
        window.setTimeout(() => {
          setReactions((prev) => prev.filter((r) => r.id !== reaction.id));
        }, 1700);
        return true;
      }
      if (event.type === 'room:leave') {
        return true;
      }
      const nextRoom = applyLocalRoomEvent(curRoom, event, profileRef.current);
      if (nextRoom !== curRoom) {
        setActiveRoom(nextRoom);
        const existing = loadLocalRooms().filter((r) => r.code !== nextRoom.code);
        saveLocalRooms([nextRoom, ...existing]);
        if (
          event.type === 'playback:load' ||
          event.type === 'playback:play' ||
          event.type === 'playback:pause' ||
          event.type === 'playback:seek' ||
          event.type === 'playback:next' ||
          event.type === 'playback:prev'
        ) {
          syncAudioToRoomRef.current?.(nextRoom.playback, Date.now(), true);
        }
      }
      return true;
    }

    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(event));
      return true;
    }
    return false;
  }, []);

  const syncAudioToRoom = useCallback(
    (playback: RoomState['playback'], serverNow?: number, forceSeek = false) => {
      const audio = audioRef.current;
      if (!audio) return;

      const track = playback.currentTrack;
      const roomTrackKey = track ? `room:${activeRoomCodeRef.current || ''}:${track.id}` : 'room:none';
      if (lastEpochTrackKeyRef.current !== roomTrackKey) {
        lastEpochTrackKeyRef.current = roomTrackKey;
        playbackEpochRef.current += 1;
      }
      const requestEpoch = playbackEpochRef.current;

      if (!track) {
        suppressAudioPauseUntilRef.current = Date.now() + 900;
        hasStartedAudioRef.current = false;
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
        loadedTrackIdRef.current = null;
        setPlaybackClockTime(0);
        setPlaybackClockDuration(0);
        setAutoplayBlocked(false);
        return;
      }

      const effectiveNow = serverNow ?? Date.now() + clockOffsetRef.current;
      const targetPos = playback.isPlaying
        ? Math.min(
            track.duration,
            Math.max(0, playback.positionSec + (effectiveNow - playback.serverUpdatedAt) / 1000)
          )
        : Math.min(track.duration, Math.max(0, playback.positionSec));

      // Strict engine exclusivity: stop HTMLAudio immediately when YouTube owns playback
      if (getActiveAudioEngine(track) !== 'html-audio') {
        suppressAudioPauseUntilRef.current = Date.now() + 900;
        hasStartedAudioRef.current = false;
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
        loadedTrackIdRef.current = null;
        setPlaybackClockDuration(track.duration);
        setPlaybackClockTime(targetPos);
        setAutoplayBlocked(false);
        if (forceSeek || targetPos > 1.5) {
          ytSeekNonceRef.current += 1;
          setYtSeekRequest({ seconds: targetPos, nonce: ytSeekNonceRef.current });
        }
        return;
      }

      const quality = audioQualityRef.current;
      const loadKey = `${track.id}:${quality}`;

      const applySyncedPlayback = (src?: string) => {
        if (
          !shouldApplyPlaybackEpoch({
            requestEpoch,
            currentEpoch: playbackEpochRef.current,
            requestedTrackId: track.id,
            activeTrackId: activeRoomRef.current?.playback.currentTrack?.id,
          })
        ) {
          return;
        }
        if (src && loadedTrackIdRef.current !== loadKey) {
          suppressAudioPauseUntilRef.current = Date.now() + 900;
          hasStartedAudioRef.current = false;
          audio.src = src;
          loadedTrackIdRef.current = loadKey;
          syncAudioVolumeAndUnmute(audio);
          if (!isNativeCapacitorApp()) {
            eqEngineRef.current?.attachIfSafe(audio, src);
          }
          audio.load();
        }

        const drift = Math.abs((audio.currentTime || 0) - targetPos);
        if (forceSeek || drift > 1.4 || audio.readyState >= 1) {
          if (forceSeek || drift > 1.4) {
            try {
              audio.currentTime = targetPos;
            } catch {
              // Audio not seekable yet; metadata listener will resync
            }
          }
        }
        setPlaybackClockTime(targetPos);

        if (playback.isPlaying) {
          eqEngineRef.current?.resume();
          audio
            .play()
            .then(() => setAutoplayBlocked(false))
            .catch(() => {
              setAutoplayBlocked(true);
            });
        } else {
          suppressAudioPauseUntilRef.current = Date.now() + 700;
          audio.pause();
          setAutoplayBlocked(false);
        }
      };

      if (loadedTrackIdRef.current === loadKey) {
        applySyncedPlayback();
        return;
      }

      // Immediately pause previous audio stream while fetching next track URL so songs never blend
      suppressAudioPauseUntilRef.current = Date.now() + 900;
      audio.pause();

      const cachedSrc = getCachedPlayableAudioUrl(track, quality);
      if (cachedSrc) {
        applySyncedPlayback(cachedSrc);
        return;
      }

      void resolvePlayableAudioUrl(track, quality)
        .then((resolvedSrc) => {
          if (audioQualityRef.current !== quality) return;
          applySyncedPlayback(resolvedSrc);
        })
        .catch(() => {});
    },
    []
  );

  // Sync solo audio when not in a room
  useEffect(() => {
    if (activeRoom) return;
    const audio = audioRef.current;
    if (!audio) return;

    const soloTrackKey = soloTrack ? `solo:${soloTrack.id}` : 'solo:none';
    if (lastEpochTrackKeyRef.current !== soloTrackKey) {
      lastEpochTrackKeyRef.current = soloTrackKey;
      playbackEpochRef.current += 1;
    }
    const requestEpoch = playbackEpochRef.current;

    if (!soloTrack) {
      suppressAudioPauseUntilRef.current = Date.now() + 900;
      hasStartedAudioRef.current = false;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      loadedTrackIdRef.current = null;
      setPlaybackClockTime(0);
      setPlaybackClockDuration(0);
      return;
    }

    // Strict engine exclusivity: stop HTMLAudio cleanly when switching to YouTube
    if (getActiveAudioEngine(soloTrack) !== 'html-audio') {
      suppressAudioPauseUntilRef.current = Date.now() + 900;
      hasStartedAudioRef.current = false;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      loadedTrackIdRef.current = null;
      setPlaybackClockDuration(soloTrack.duration);
      setPlaybackClockTime(0);
      setAutoplayBlocked(false);
      return;
    }

    let cancelled = false;
    let activeRestoreHandler: (() => void) | null = null;
    const loadKey = `${soloTrack.id}:${audioQuality}`;

    const attachRestoreHandler = (targetPos: number) => {
      if (activeRestoreHandler) {
        audio.removeEventListener('loadedmetadata', activeRestoreHandler);
      }
      const restore = () => {
        audio.removeEventListener('loadedmetadata', restore);
        if (activeRestoreHandler === restore) activeRestoreHandler = null;
        if (cancelled || playbackEpochRef.current !== requestEpoch) return;
        try {
          audio.currentTime = targetPos;
        } catch {
          // Ignore seek failure before metadata ready
        }
      };
      activeRestoreHandler = restore;
      audio.addEventListener('loadedmetadata', restore);
    };

    const attemptPlay = () => {
      if (
        cancelled ||
        !shouldApplyPlaybackEpoch({
          requestEpoch,
          currentEpoch: playbackEpochRef.current,
          requestedTrackId: soloTrack.id,
          activeTrackId: soloTrackRef.current?.id,
        })
      ) {
        return;
      }
      eqEngineRef.current?.resume();
      const playPromise = audio.play();
      if (!playPromise) return;
      playPromise
        .then(() => {
          if (!cancelled) setAutoplayBlocked(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          const name = (err as { name?: string })?.name;
          if (name === 'AbortError') {
            return;
          }
          if (name === 'NotAllowedError') {
            if (typeof document === 'undefined' || document.visibilityState === 'visible') {
              setAutoplayBlocked(true);
            } else {
              const retryInBg = () => {
                audio.removeEventListener('canplay', retryInBg);
                if (
                  !cancelled &&
                  soloPlayingRef.current &&
                  shouldApplyPlaybackEpoch({
                    requestEpoch,
                    currentEpoch: playbackEpochRef.current,
                    requestedTrackId: soloTrack.id,
                    activeTrackId: soloTrackRef.current?.id,
                  })
                ) {
                  syncAudioVolumeAndUnmute(audio);
                  eqEngineRef.current?.resume();
                  void audio.play().catch(() => {});
                }
              };
              audio.addEventListener('canplay', retryInBg, { once: true });
            }
            return;
          }
          // Transient buffer failure on slow CDN edge: retry once when ready
          const retryOnReady = () => {
            audio.removeEventListener('canplay', retryOnReady);
            if (
              !cancelled &&
              soloPlayingRef.current &&
              shouldApplyPlaybackEpoch({
                requestEpoch,
                currentEpoch: playbackEpochRef.current,
                requestedTrackId: soloTrack.id,
                activeTrackId: soloTrackRef.current?.id,
              })
            ) {
              eqEngineRef.current?.resume();
              void audio.play().then(() => setAutoplayBlocked(false)).catch(() => {});
            }
          };
          audio.addEventListener('canplay', retryOnReady, { once: true });
        });
    };

    const applySoloSrcAndPlayback = (src?: string) => {
      if (
        cancelled ||
        !shouldApplyPlaybackEpoch({
          requestEpoch,
          currentEpoch: playbackEpochRef.current,
          requestedTrackId: soloTrack.id,
          activeTrackId: soloTrackRef.current?.id,
        })
      ) {
        return;
      }
      if (src && loadedTrackIdRef.current !== loadKey) {
        suppressAudioPauseUntilRef.current = Date.now() + 1000;
        hasStartedAudioRef.current = false;
        const handoffSeek =
          pendingHandoffSeekRef.current?.trackId === soloTrack.id
            ? pendingHandoffSeekRef.current.positionSec
            : 0;
        const preservePos =
          handoffSeek > 1
            ? handoffSeek
            : loadedTrackIdRef.current?.startsWith(`${soloTrack.id}:`)
              ? audio.currentTime || 0
              : 0;
        if (pendingHandoffSeekRef.current?.trackId === soloTrack.id) {
          pendingHandoffSeekRef.current = null;
        }
        audio.src = src;
        loadedTrackIdRef.current = loadKey;
        syncAudioVolumeAndUnmute(audio);
        if (!isNativeCapacitorApp()) {
          eqEngineRef.current?.attachIfSafe(audio, src);
        }
        if (preservePos > 0.5) {
          setPlaybackClockDuration(soloTrack.duration || 0);
          if (audio.readyState >= 1) {
            try {
              audio.currentTime = preservePos;
            } catch {
              attachRestoreHandler(preservePos);
            }
          } else {
            attachRestoreHandler(preservePos);
          }
        } else {
          setPlaybackClockDuration(soloTrack.duration || 0);
          setPlaybackClockTime(0);
        }
      }
      if (soloPlaying) {
        attemptPlay();
      } else {
        suppressAudioPauseUntilRef.current = Date.now() + 700;
        audio.pause();
      }
    };

    if (loadedTrackIdRef.current === loadKey) {
      applySoloSrcAndPlayback();
      return () => {
        cancelled = true;
        if (activeRestoreHandler) {
          audio.removeEventListener('loadedmetadata', activeRestoreHandler);
        }
      };
    }

    const syncSrc = getCachedPlayableAudioUrl(soloTrack, audioQuality);
    if (syncSrc) {
      applySoloSrcAndPlayback(syncSrc);
      return () => {
        cancelled = true;
        if (activeRestoreHandler) {
          audio.removeEventListener('loadedmetadata', activeRestoreHandler);
        }
      };
    }

    // Pause old stream while resolving next URL, without calling removeAttribute/load which breaks background audio focus
    suppressAudioPauseUntilRef.current = Date.now() + 1000;
    hasStartedAudioRef.current = false;
    audio.pause();
    loadedTrackIdRef.current = null;

    void resolvePlayableAudioUrl(soloTrack, audioQuality)
      .then((resolvedSrc) => {
        applySoloSrcAndPlayback(resolvedSrc);
      })
      .catch(() => {
        if (cancelled) return;
        void resolveMultiSourceFallbackTrack(soloTrack)
          .then((alt) => {
            if (
              cancelled ||
              !alt ||
              !shouldApplyPlaybackEpoch({
                requestEpoch,
                currentEpoch: playbackEpochRef.current,
                requestedTrackId: soloTrack.id,
                activeTrackId: soloTrackRef.current?.id,
              })
            ) {
              return;
            }
            setPlaybackClockDuration(alt.duration || 0);
            setPlaybackClockTime(0);
            setSoloTrack(alt);
            setSoloPlaying(true);
          })
          .catch(() => {});
      });

    return () => {
      cancelled = true;
      if (activeRestoreHandler) {
        audio.removeEventListener('loadedmetadata', activeRestoreHandler);
      }
    };
  }, [activeRoom, soloTrack, soloPlaying, audioQuality]);

  // Keep volume and unmute state synchronized
  useEffect(() => {
    syncAudioVolumeAndUnmute(audioRef.current);
  }, [volume, isMuted, syncAudioVolumeAndUnmute]);

  // Audio element events & resilient background recovery
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const recoverAudioPlay = () => {
      const now = Date.now();
      if (now - lastRecoveryAttemptMsRef.current < 900) return;
      lastRecoveryAttemptMsRef.current = now;

      const attemptImmediateRecovery = () => {
        const cur = activeRoomRef.current
          ? activeRoomRef.current.playback.currentTrack
          : soloTrackRef.current;
        if (
          getActiveAudioEngine(cur) === 'html-audio' &&
          isPlayingRef.current &&
          audio.paused &&
          !audio.ended &&
          Boolean(audio.currentSrc)
        ) {
          syncAudioVolumeAndUnmute(audio);
          eqEngineRef.current?.resume();
          void audio.play().catch(() => {});
        }
      };

      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        attemptImmediateRecovery();
      }
      window.setTimeout(attemptImmediateRecovery, 180);
    };

    const syncBuffered = () => {
      try {
        if (audio.buffered && audio.buffered.length > 0) {
          const cur = audio.currentTime || 0;
          let maxEnd = cur;
          for (let i = 0; i < audio.buffered.length; i++) {
            const start = audio.buffered.start(i);
            const end = audio.buffered.end(i);
            if (cur >= start - 1 && end > maxEnd) {
              maxEnd = end;
            }
          }
          setPlaybackClockBuffered(maxEnd);
        } else {
          setPlaybackClockBuffered(0);
        }
      } catch {
        // Ignore buffered read errors
      }
    };

    const handleTimeUpdate = () => {
      setPlaybackClockTime(audio.currentTime || 0);
      syncBuffered();
    };
    const handlePlaying = () => {
      hasStartedAudioRef.current = true;
      setAutoplayBlocked(false);
      syncAudioVolumeAndUnmute(audio);
    };
    const handleExternalPause = () => {
      const decision = classifyAudioPauseEvent({
        inRoom: Boolean(activeRoomRef.current),
        expectedPlaying: isPlayingRef.current,
        hasStarted: hasStartedAudioRef.current,
        currentTime: audio.currentTime || 0,
        seeking: audio.seeking,
        ended: audio.ended,
        hasCurrentSrc: Boolean(audio.currentSrc),
        readyState: audio.readyState,
        suppressedUntilMs: suppressAudioPauseUntilRef.current,
        nowMs: Date.now(),
        visibilityState: typeof document !== 'undefined' ? document.visibilityState : 'visible',
      });
      if (decision === 'accept-external-pause') {
        setSoloPlaying(false);
      } else if (decision === 'recover-playback') {
        recoverAudioPlay();
      }
    };
    const handleStalled = () => {
      if (isPlayingRef.current && !audio.ended) {
        recoverAudioPlay();
      }
    };
    const handleLoadedMetadata = () => {
      syncAudioVolumeAndUnmute(audio);
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setPlaybackClockDuration(audio.duration);
      }
      if (activeRoomCodeRef.current && activeRoomRef.current) {
        const pb = activeRoomRef.current.playback;
        if (pb.currentTrack && pb.isPlaying) {
          const target = Math.min(
            pb.currentTrack.duration,
            Math.max(0, pb.positionSec + (Date.now() + clockOffsetRef.current - pb.serverUpdatedAt) / 1000)
          );
          if (Math.abs(audio.currentTime - target) > 1.2) {
            try {
              audio.currentTime = target;
            } catch {
              // Ignore
            }
          }
        }
      }
    };
    const handleEnded = () => {
      handlePlaybackEndedRef.current();
    };
    const handleError = () => {
      const cur = activeRoomRef.current
        ? activeRoomRef.current.playback.currentTrack
        : soloTrackRef.current;
      if (!cur || getActiveAudioEngine(cur) !== 'html-audio') return;

      const retries = streamRetryCountRef.current[cur.id] ?? 0;
      const hasNext = activeRoomRef.current
        ? activeRoomRef.current.queue.length > 0 && canControlRef.current
        : soloQueueRef.current.length > 0;
      const action = resolvePlaybackErrorAction({
        retryCount: retries,
        maxRetries: 1,
        hasNextTrack: hasNext,
        autoplayEnabled: !activeRoomRef.current && autoplayRef.current,
      });

      if (action === 'retry-stream') {
        streamRetryCountRef.current[cur.id] = retries + 1;
        const requestEpoch = playbackEpochRef.current;
        const resumeAt = audio.currentTime || 0;
        invalidateCachedTrackStream(cur.id);
        loadedTrackIdRef.current = null;
        void resolvePlayableAudioUrl(cur, audioQualityRef.current)
          .then((freshSrc) => {
            const activeTrack = activeRoomRef.current
              ? activeRoomRef.current.playback.currentTrack
              : soloTrackRef.current;
            if (
              !freshSrc ||
              !shouldApplyPlaybackEpoch({
                requestEpoch,
                currentEpoch: playbackEpochRef.current,
                requestedTrackId: cur.id,
                activeTrackId: activeTrack?.id,
              })
            ) {
              return;
            }
            suppressAudioPauseUntilRef.current = Date.now() + 900;
            audio.src = freshSrc;
            loadedTrackIdRef.current = `${cur.id}:${audioQualityRef.current}`;
            audio.load();
            if (resumeAt > 0.5) {
              const restore = () => {
                try {
                  audio.currentTime = resumeAt;
                } catch {
                  // Ignore
                }
                audio.removeEventListener('loadedmetadata', restore);
              };
              audio.addEventListener('loadedmetadata', restore);
            }
            if (isPlayingRef.current) {
              eqEngineRef.current?.resume();
              void audio.play().catch(() => {});
            }
          })
          .catch(() => {
            if (hasNext || (!activeRoomRef.current && autoplayRef.current)) {
              handlePlaybackEndedRef.current();
            } else {
              showToast('Could not stream this track. Try another track.');
            }
          });
        return;
      }

      if (action === 'advance-next') {
        showToast('Stream interrupted — skipping to next track.');
        handlePlaybackEndedRef.current();
        return;
      }

      showToast('Could not stream this track. Try another track.');
      if (!activeRoomRef.current) {
        setSoloPlaying(false);
      }
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('progress', syncBuffered);
    audio.addEventListener('playing', handlePlaying);
    audio.addEventListener('pause', handleExternalPause);
    audio.addEventListener('stalled', handleStalled);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);
    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('progress', syncBuffered);
      audio.removeEventListener('playing', handlePlaying);
      audio.removeEventListener('pause', handleExternalPause);
      audio.removeEventListener('stalled', handleStalled);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
    };
  }, [showToast]);

  const handlePlaybackEnded = useCallback(() => {
    if (activeRoomCodeRef.current) {
      if (canControlRef.current) {
        sendWs({ type: 'playback:next' });
      }
      return;
    }
    const result = resolveNextSoloTrack({
      currentTrack: soloTrackRef.current,
      queue: soloQueueRef.current,
      history: soloHistoryRef.current,
      repeatMode: repeatModeRef.current,
      shuffle: shuffleRef.current,
      isManualSkip: false,
    });
    if (result.action === 'repeat-one') {
      const cur = soloTrackRef.current;
      setPlaybackClockTime(0);
      if (cur?.source === 'youtube') {
        ytSeekNonceRef.current += 1;
        setYtSeekRequest({ seconds: 0, nonce: ytSeekNonceRef.current });
      } else if (audioRef.current) {
        audioRef.current.currentTime = 0;
        void audioRef.current.play().catch(() => setAutoplayBlocked(true));
      }
    } else if (result.action === 'play' && result.nextTrack) {
      const finished = soloTrackRef.current;
      if (finished) {
        setSoloHistory((h) => [finished, ...h.filter((t) => t.id !== finished.id)].slice(0, 40));
      }
      const nextCandidate =
        typeof document !== 'undefined' &&
        document.visibilityState === 'hidden' &&
        result.nextTrack.source === 'youtube'
          ? prewarmedFallbackRef.current.get(result.nextTrack.id)?.track ?? result.nextTrack
          : result.nextTrack;
      setSoloQueue(result.remainingQueue);
      setSoloTrack(nextCandidate);
      setSoloPlaying(true);
    } else if (autoplayRef.current && soloTrackRef.current) {
      const finished = soloTrackRef.current;
      const autoPicked = pickAutoQueueTracks({
        currentTrack: finished,
        candidates: autoQueueCandidatesRef.current,
        queue: [],
        history: [finished, ...soloHistoryRef.current],
        limit: 5,
      });
      if (autoPicked.length > 0) {
        const [rawNext, ...rest] = autoPicked;
        const nextTrack =
          typeof document !== 'undefined' &&
          document.visibilityState === 'hidden' &&
          rawNext.source === 'youtube'
            ? prewarmedFallbackRef.current.get(rawNext.id)?.track ?? rawNext
            : rawNext;
        autoQueuedIdsRef.current = new Set(rest.map((t) => t.id));
        autoQueuedForTrackRef.current = null;
        setSoloHistory((h) => [finished, ...h.filter((t) => t.id !== finished.id)].slice(0, 40));
        setSoloQueue(rest);
        setSoloTrack(nextTrack);
        setSoloPlaying(true);
      } else {
        // Fetch related tracks asynchronously when local candidates are exhausted
        const requestEpoch = playbackEpochRef.current;
        void fetchRelatedTracksRef.current(finished, [], 6)
          .then((fetched) => {
            if (
              playbackEpochRef.current !== requestEpoch ||
              soloTrackRef.current?.id !== finished.id ||
              fetched.length === 0
            ) {
              if (fetched.length === 0) setSoloPlaying(false);
              return;
            }
            const [rawNext, ...rest] = fetched;
            const nextTrack =
              typeof document !== 'undefined' &&
              document.visibilityState === 'hidden' &&
              rawNext.source === 'youtube'
                ? prewarmedFallbackRef.current.get(rawNext.id)?.track ?? rawNext
                : rawNext;
            autoQueuedIdsRef.current = new Set(rest.map((t) => t.id));
            autoQueuedForTrackRef.current = null;
            setSoloHistory((h) => [finished, ...h.filter((t) => t.id !== finished.id)].slice(0, 40));
            setSoloQueue(rest);
            setSoloTrack(nextTrack);
            setSoloPlaying(true);
          })
          .catch(() => {
            setSoloPlaying(false);
          });
      }
    } else {
      setSoloPlaying(false);
    }
  }, [sendWs]);

  const handlePlaybackEndedRef = useRef(handlePlaybackEnded);
  handlePlaybackEndedRef.current = handlePlaybackEnded;

  const embedFallbackAttemptedRef = useRef<Set<string>>(new Set());
  const embedFallbackInFlightRef = useRef<Set<string>>(new Set());

  const handleYouTubeError = useCallback(
    (code: number) => {
      const restricted = code === 101 || code === 150 || code === 100 || code === 153;
      const room = activeRoomRef.current;
      const activeTrack = room ? room.playback.currentTrack : soloTrackRef.current;

      if (activeTrack && activeTrack.source === 'youtube') {
        if (embedFallbackInFlightRef.current.has(activeTrack.id)) {
          return;
        }
        if (!embedFallbackAttemptedRef.current.has(activeTrack.id)) {
          embedFallbackAttemptedRef.current.add(activeTrack.id);
          embedFallbackInFlightRef.current.add(activeTrack.id);
          const requestEpoch = playbackEpochRef.current;

          void resolveMultiSourceFallbackTrack(activeTrack)
            .then((alt) => {
              embedFallbackInFlightRef.current.delete(activeTrack.id);
              const currentActive = activeRoomRef.current
                ? activeRoomRef.current.playback.currentTrack
                : soloTrackRef.current;
              if (!currentActive || currentActive.id !== activeTrack.id) return;

              if (alt) {
                if (activeRoomRef.current) {
                  if (canControlRef.current) {
                    sendWs({ type: 'playback:load', track: alt, autoPlay: true });
                    return;
                  }
                } else if (playbackEpochRef.current === requestEpoch) {
                  setPlaybackClockDuration(alt.duration || 0);
                  setPlaybackClockTime(0);
                  setSoloTrack(alt);
                  setSoloPlaying(true);
                  return;
                }
              }

              const hasNext = activeRoomRef.current
                ? activeRoomRef.current.queue.length > 0 && canControlRef.current
                : soloQueueRef.current.length > 0;
              if (hasNext) {
                showToast('Could not play this YouTube stream — skipping to next.');
                handlePlaybackEnded();
              } else {
                showToast('This YouTube track could not be played. Try another song.');
                if (!activeRoomRef.current) {
                  setSoloPlaying(false);
                }
              }
            })
            .catch(() => {
              embedFallbackInFlightRef.current.delete(activeTrack.id);
              if (!activeRoomRef.current) {
                setSoloPlaying(false);
              }
            });
          return;
        }
      }

      const hasNext = activeRoomRef.current
        ? activeRoomRef.current.queue.length > 0 && canControlRef.current
        : soloQueueRef.current.length > 0;
      if (hasNext) {
        showToast(
          restricted
            ? 'This YouTube track blocks embedding — skipping to next.'
            : 'Playback error — skipping to next track.'
        );
        handlePlaybackEnded();
      } else {
        showToast(
          restricted
            ? 'This YouTube track blocks embedding. Try another song.'
            : 'Could not stream this YouTube track.'
        );
        if (!activeRoomRef.current) {
          setSoloPlaying(false);
        }
      }
    },
    [handlePlaybackEnded, sendWs, showToast]
  );

  const canControlRef = useRef(canControl);
  canControlRef.current = canControl;
  const soloTrackRef = useRef<Track | null>(soloTrack);
  soloTrackRef.current = soloTrack;
  const soloQueueRef = useRef<Track[]>(soloQueue);
  soloQueueRef.current = soloQueue;
  const soloHistoryRef = useRef<Track[]>(soloHistory);
  soloHistoryRef.current = soloHistory;
  const repeatModeRef = useRef<RepeatMode>(repeatMode);
  repeatModeRef.current = repeatMode;
  const shuffleRef = useRef<boolean>(shuffle);
  shuffleRef.current = shuffle;
  const autoplayRef = useRef<boolean>(autoplay);
  autoplayRef.current = autoplay;
  const autoQueueCandidates = useMemo(
    () => [
      ...trendingTracks,
      ...searchResults,
      ...likedTracks,
      ...history.map((item) => item.track),
    ],
    [trendingTracks, searchResults, likedTracks, history]
  );
  const autoQueueCandidatesRef = useRef<Track[]>(autoQueueCandidates);
  autoQueueCandidatesRef.current = autoQueueCandidates;
  const autoQueuedForTrackRef = useRef<string | null>(null);
  const autoQueuedIdsRef = useRef<Set<string>>(new Set());

  const fetchRelatedTracks = useCallback(
    async (track: Track, existingQueue: Track[], limit = 6): Promise<Track[]> => {
      const pool: Track[] = [];
      const query = getRelatedSearchQuery(track);

      if (query) {
        try {
          const tracks = await searchTracksSmart({
            query,
            source: track.source,
            limit: 16,
          });
          pool.push(...tracks);
        } catch {
          // Ignore search error and fall back to trending/local candidates
        }
      }

      if (pool.length < 6) {
        try {
          const genre = track.genre?.trim() || 'All Genres';
          const trending = await fetchTrendingTracksSmart({
            genre,
            limit: 16,
          });
          pool.push(...trending);
        } catch {
          // Ignore trending error and fall back to local candidates
        }
      }

      // Include local catalog candidates as fallback/enrichment
      pool.push(...autoQueueCandidatesRef.current);

      return pickAutoQueueTracks({
        currentTrack: track,
        candidates: pool,
        queue: existingQueue,
        history: soloHistoryRef.current,
        limit,
      });
    },
    []
  );
  const fetchRelatedTracksRef = useRef(fetchRelatedTracks);
  fetchRelatedTracksRef.current = fetchRelatedTracks;

  // WebSocket lifecycle with auto-reconnect + clock sync
  useEffect(() => {
    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      const wsUrl = getWsUrl();
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (unmounted) return;
        reconnectAttemptRef.current = 0;
        setConnectionState('connected');
        ws.send(JSON.stringify({ type: 'ping', clientTime: Date.now() }));

        const joinTarget = pendingRoomJoinRef.current || activeRoomCodeRef.current;
        if (joinTarget) {
          pendingRoomJoinRef.current = null;
          ws.send(
            JSON.stringify({
              type: 'room:join',
              roomCode: joinTarget,
              user: profileRef.current,
            } satisfies ClientToServerEvent)
          );
        }
      };

      ws.onmessage = (event) => {
        let msg: ServerToClientEvent;
        try {
          msg = JSON.parse(event.data) as ServerToClientEvent;
        } catch {
          return;
        }

        switch (msg.type) {
          case 'pong': {
            const rtt = Date.now() - msg.clientTime;
            clockOffsetRef.current = msg.serverNow + rtt / 2 - Date.now();
            break;
          }
          case 'rooms:updated': {
            setRooms(msg.rooms);
            break;
          }
          case 'room:state': {
            setActiveRoom(msg.room);
            setUnreadChat(0);
            syncAudioToRoom(msg.room.playback, msg.serverNow, true);
            const url = new URL(window.location.href);
            url.searchParams.set('room', msg.room.code);
            window.history.replaceState({}, '', url.toString());
            break;
          }
          case 'room:left': {
            setActiveRoom(null);
            const url = new URL(window.location.href);
            url.searchParams.delete('room');
            window.history.replaceState({}, '', url.toString());
            break;
          }
          case 'room:error': {
            showToast(msg.message);
            break;
          }
          case 'members:updated': {
            setActiveRoom((prev) =>
              prev ? { ...prev, members: msg.members, hostId: msg.hostId } : prev
            );
            break;
          }
          case 'playback:updated': {
            setActiveRoom((prev) =>
              prev ? { ...prev, playback: msg.playback } : prev
            );
            syncAudioToRoom(msg.playback, msg.serverNow, true);
            break;
          }
          case 'queue:updated': {
            setActiveRoom((prev) =>
              prev
                ? {
                    ...prev,
                    queue: msg.queue,
                    queueVotes: msg.queueVotes ?? prev.queueVotes,
                  }
                : prev
            );
            break;
          }
          case 'votes:updated': {
            setActiveRoom((prev) =>
              prev
                ? {
                    ...prev,
                    queueVotes: msg.queueVotes,
                    skipVotes: msg.skipVotes,
                  }
                : prev
            );
            break;
          }
          case 'history:updated': {
            setActiveRoom((prev) => (prev ? { ...prev, history: msg.history } : prev));
            break;
          }
          case 'chat:message': {
            setActiveRoom((prev) => {
              if (!prev) return prev;
              // Idempotency guard against reconnect/duplicate broadcasts
              if (prev.messages.some((m) => m.id === msg.message.id)) return prev;
              return { ...prev, messages: [...prev.messages, msg.message].slice(-150) };
            });
            if (rightTabRef.current !== 'chat' && msg.message.type !== 'system') {
              setUnreadChat((c) => c + 1);
            }
            break;
          }
          case 'reaction:event': {
            setReactions((prev) => [...prev.slice(-10), msg.reaction]);
            window.setTimeout(() => {
              setReactions((prev) => prev.filter((r) => r.id !== msg.reaction.id));
            }, 1700);
            break;
          }
          case 'room:settings': {
            setActiveRoom((prev) =>
              prev
                ? {
                    ...prev,
                    hostOnlyControls: msg.hostOnlyControls,
                    isPublic: msg.isPublic,
                    name: msg.name,
                    description: msg.description,
                  }
                : prev
            );
            break;
          }
        }
      };

      ws.onclose = () => {
        if (unmounted) return;
        setConnectionState('reconnecting');
        const delay = Math.min(8000, 800 * Math.pow(1.6, reconnectAttemptRef.current));
        reconnectAttemptRef.current += 1;
        reconnectTimerRef.current = window.setTimeout(connect, delay);
      };
    };

    // Check URL query param ?room=CODE for direct invite links
    const initialRoomCode = new URLSearchParams(window.location.search).get('room');
    if (initialRoomCode) {
      pendingRoomJoinRef.current = initialRoomCode.toUpperCase();
      setView('room');
      setRightTab('chat');
      setRightPanelOpen(true);
    }

    connect();

    const pingInterval = window.setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'ping', clientTime: Date.now() }));
      }
    }, 30_000);

    return () => {
      unmounted = true;
      window.clearInterval(pingInterval);
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      wsRef.current?.close();
    };
  }, [syncAudioToRoom, showToast]);

  // Fetch initial room list
  useEffect(() => {
    fetch(apiUrl('/api/rooms'))
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (Array.isArray(data?.rooms)) {
          setRooms(data.rooms);
        }
      })
      .catch(() => {});
  }, []);

  // Rotate genre card thumbnails to fresh viral songs on every refresh / new picks
  useEffect(() => {
    const controller = new AbortController();

    fetchGenreThumbnailsSmart({
      seed: refreshSeed,
      excludeUrls: seenGenreThumbsRef.current.slice(0, 24),
      signal: controller.signal,
    })
      .then(async (thumbnails) => {
        if (controller.signal.aborted || !thumbnails || typeof thumbnails !== 'object') {
          return;
        }
        const newUrls = Object.values(thumbnails)
          .map((item) => item.artworkUrl)
          .filter(Boolean);
        if (newUrls.length > 0) {
          await warmArtworkBatch(newUrls, {
            limit: 10,
            timeoutMs: 700,
            signal: controller.signal,
          });
          if (controller.signal.aborted) return;
        }
        if (Object.keys(thumbnails).length > 0) {
          setGenreThumbnails(thumbnails);
          if (newUrls.length > 0) {
            const nextSeen = [...new Set([...newUrls, ...seenGenreThumbsRef.current])].slice(0, 24);
            seenGenreThumbsRef.current = nextSeen;
            saveSeenGenreArtworks(nextSeen);
          }
        }
      })
      .catch(() => {});

    return () => {
      controller.abort();
    };
  }, [refreshSeed]);

  // Fetch fresh trending/suggested tracks whenever genre or refresh seed changes
  const fetchTrending = useCallback(async (genre: string, seedValue: number) => {
    trendingAbortRef.current?.abort();
    const controller = new AbortController();
    trendingAbortRef.current = controller;

    const hasExisting = trendingTracksCountRef.current > 0;
    if (hasExisting) {
      setRefreshingTrending(true);
    } else {
      setLoadingTrending(true);
    }
    setTrendingError('');

    try {
      const nextTracks = await fetchTrendingTracksSmart({
        genre,
        limit: 55,
        seed: seedValue,
        excludeIds: seenSuggestionsRef.current.slice(0, 48),
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;

      const curatedTracks = rankRecommendedTracks({
        tracks: nextTracks,
        likedTracks: likedTracksRef.current,
        history: historyRef.current,
        seenIds: new Set(seenSuggestionsRef.current),
        seed: seedValue,
        limit: 55,
        currentTrack: currentTrackRef.current,
      });

      if (curatedTracks.length > 0) {
        await warmArtworkBatch(
          curatedTracks.slice(0, 14).map((t) => t.artworkUrl),
          { limit: 14, timeoutMs: 850, signal: controller.signal },
        );
        if (controller.signal.aborted) return;
      }

      setTrendingTracks(curatedTracks);
      if (curatedTracks.length > 0) {
        warmArtworkUrls(
          curatedTracks.slice(14, 34).map((t) => t.artworkUrl),
          20,
        );
        const nextSeen = mergeSeenTrackIds(
          seenSuggestionsRef.current,
          curatedTracks.map((t) => t.id)
        );
        seenSuggestionsRef.current = nextSeen;
        saveSeenTrackIds(nextSeen);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setTrendingError(err instanceof Error ? err.message : 'Unable to load tracks.');
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoadingTrending(false);
        setRefreshingTrending(false);
      }
    }
  }, []);

  useEffect(() => {
    void fetchTrending(selectedGenre, refreshSeed);
    return () => {
      trendingAbortRef.current?.abort();
    };
  }, [selectedGenre, refreshSeed, fetchTrending]);

  const handleRefreshSuggestions = useCallback(() => {
    setRefreshSeed(createRefreshSeed());
  }, []);

  // Debounced search
  useEffect(() => {
    if (view !== 'search') return;
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setLoadingSearch(false);
      setSearchError('');
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoadingSearch(true);
      setSearchError('');
      try {
        const tracks = await searchTracksSmart({
          query: trimmed,
          source: searchSource,
          limit: 28,
          signal: controller.signal,
        });
        if (!controller.signal.aborted && tracks.length > 0) {
          await warmArtworkBatch(
            tracks.slice(0, 12).map((t) => t.artworkUrl),
            { limit: 12, timeoutMs: 750, signal: controller.signal },
          );
        }
        if (!controller.signal.aborted) {
          setSearchResults(tracks);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setSearchError(err instanceof Error ? err.message : 'Search failed.');
        }
      } finally {
        if (!controller.signal.aborted) setLoadingSearch(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery, searchSource, view]);

  useEffect(() => {
    return () => {
      if (launchTimerRef.current) window.clearTimeout(launchTimerRef.current);
    };
  }, []);

  const commitSearchHistory = useCallback(
    (rawQuery: string, source: SearchSource = searchSource) => {
      setSearchHistory((prev) => {
        const next = recordSearchHistory(prev, rawQuery, source);
        if (next !== prev) saveSearchHistory(next);
        return next;
      });
    },
    [searchSource]
  );

  const handleChangeSearchSource = useCallback(
    (nextSource: SearchSource) => {
      setSearchSource(nextSource);
      saveSearchSource(nextSource);
      showToast(`Search source set to ${getSearchSourceLabel(nextSource)}`);
    },
    [showToast]
  );

  const handleSelectSearchHistory = useCallback(
    (entry: SearchHistoryEntry) => {
      setSearchQuery(entry.query);
      commitSearchHistory(entry.query, searchSource);
    },
    [commitSearchHistory, searchSource]
  );

  const handleRemoveSearchHistory = useCallback((queryToRemove: string) => {
    setSearchHistory((prev) => {
      const next = removeSearchHistoryEntry(prev, queryToRemove);
      saveSearchHistory(next);
      return next;
    });
  }, []);

  const handleClearSearchHistory = useCallback(() => {
    setSearchHistory([]);
    saveSearchHistory([]);
  }, []);

  // Record played track into listening history whenever current track changes
  const recordTrackPlayed = useCallback((track: Track) => {
    setHistory((prev) => {
      const next = recordHistoryEntry(prev, track);
      saveHistory(next);
      return next;
    });
  }, []);

  // Track room playback changes into history too
  const lastRecordedTrackIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!currentTrack) return;
    if (lastRecordedTrackIdRef.current === currentTrack.id) return;
    lastRecordedTrackIdRef.current = currentTrack.id;
    recordTrackPlayed(currentTrack);
  }, [currentTrack, recordTrackPlayed]);

  // Smart auto-queue: fetch related songs for the currently playing track while preserving manual queue items
  useEffect(() => {
    if (activeRoom || !autoplay || !soloTrack) return;
    if (autoQueuedForTrackRef.current === soloTrack.id) return;

    const trackForFetch = soloTrack;
    autoQueuedForTrackRef.current = trackForFetch.id;
    let cancelled = false;

    const manualOnly = soloQueueRef.current.filter(
      (t) => t.id !== trackForFetch.id && !autoQueuedIdsRef.current.has(t.id)
    );
    const targetCount = 6;

    // Fetch real related tracks matching the currently playing song's artist/album/genre
    fetchRelatedTracks(trackForFetch, manualOnly, targetCount)
      .then((related) => {
        if (
          cancelled ||
          activeRoomRef.current ||
          !autoplayRef.current ||
          soloTrackRef.current?.id !== trackForFetch.id
        ) {
          return;
        }
        if (related.length === 0) return;

        setSoloQueue((prev) => {
          const { nextQueue, nextAutoQueuedIds } = mergeRelatedQueue({
            existingQueue: prev,
            autoQueuedIds: autoQueuedIdsRef.current,
            newRelatedTracks: related,
            currentTrackId: trackForFetch.id,
          });
          autoQueuedIdsRef.current = nextAutoQueuedIds;
          return nextQueue;
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [activeRoom, autoplay, soloTrack, fetchRelatedTracks]);

  const triggerSongLaunch = useCallback((trackId: string) => {
    setLaunchingTrackId(trackId);
    if (launchTimerRef.current) window.clearTimeout(launchTimerRef.current);
    launchTimerRef.current = window.setTimeout(() => {
      setLaunchingTrackId((cur) => (cur === trackId ? null : cur));
    }, 460);
  }, []);

  const handleOpenNowPlaying = useCallback(() => {
    if (nowPlayingCloseTimerRef.current) {
      window.clearTimeout(nowPlayingCloseTimerRef.current);
      nowPlayingCloseTimerRef.current = null;
    }
    setNowPlayingMounted(true);
    setNowPlayingOpen(true);
  }, []);

  const handleNowPlayingExitComplete = useCallback(() => {
    if (nowPlayingCloseTimerRef.current) {
      window.clearTimeout(nowPlayingCloseTimerRef.current);
      nowPlayingCloseTimerRef.current = null;
    }
    setNowPlayingMounted(false);
  }, []);

  const handleCloseNowPlaying = useCallback(() => {
    setNowPlayingOpen(false);
    if (nowPlayingCloseTimerRef.current) {
      window.clearTimeout(nowPlayingCloseTimerRef.current);
      nowPlayingCloseTimerRef.current = null;
    }
    const prefersReduced =
      appearance.reducedMotion ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    if (prefersReduced) {
      setNowPlayingMounted(false);
      return;
    }
    nowPlayingCloseTimerRef.current = window.setTimeout(() => {
      nowPlayingCloseTimerRef.current = null;
      setNowPlayingMounted(false);
    }, 360);
  }, [appearance.reducedMotion]);

  useEffect(() => {
    return () => {
      if (nowPlayingCloseTimerRef.current) {
        window.clearTimeout(nowPlayingCloseTimerRef.current);
      }
    };
  }, []);

  // Playback handlers
  const handlePlayTrack = useCallback(
    (track: Track) => {
      eqEngineRef.current?.resume();
      triggerSongLaunch(track.id);
      recordTrackPlayed(track);
      if (activeRoom) {
        if (!canControl) {
          sendWs({ type: 'queue:add', track });
          showToast(`Added "${track.title}" to room queue`);
          return;
        }
        if (activeRoom.playback.currentTrack?.id === track.id) {
          const curSec = getPlaybackClockSnapshot().currentTime;
          if (activeRoom.playback.isPlaying) {
            sendWs({ type: 'playback:pause', positionSec: curSec });
          } else {
            sendWs({ type: 'playback:play', positionSec: curSec });
            handleOpenNowPlaying();
          }
          return;
        }
        sendWs({ type: 'playback:load', track, autoPlay: true });
        handleOpenNowPlaying();
      } else {
        if (soloTrack?.id === track.id) {
          suppressAudioPauseUntilRef.current = Date.now() + 900;
          const willPlay = !soloPlayingRef.current;
          setSoloPlaying((p) => !p);
          if (willPlay) {
            handleOpenNowPlaying();
          }
          return;
        }
        suppressAudioPauseUntilRef.current = Date.now() + 900;
        syncKeepaliveForState(track.source === 'youtube');
        setSoloTrack((cur) => {
          if (cur) setSoloHistory((h) => [cur, ...h.filter((t) => t.id !== cur.id)].slice(0, 40));
          return track;
        });
        setSoloPlaying(true);
        handleOpenNowPlaying();
      }
    },
    [
      activeRoom,
      canControl,
      handleOpenNowPlaying,
      recordTrackPlayed,
      sendWs,
      showToast,
      soloTrack,
      syncKeepaliveForState,
      triggerSongLaunch,
    ]
  );

  const handleTogglePlay = useCallback(() => {
    if (!currentTrack) return;
    eqEngineRef.current?.resume();
    if (activeRoom) {
      if (!canControl) return;
      const curSec = getPlaybackClockSnapshot().currentTime;
      if (activeRoom.playback.isPlaying) {
        syncKeepaliveForState(false);
        sendWs({ type: 'playback:pause', positionSec: curSec });
      } else {
        syncKeepaliveForState(currentTrack.source === 'youtube');
        sendWs({ type: 'playback:play', positionSec: curSec });
      }
    } else {
      suppressAudioPauseUntilRef.current = Date.now() + 900;
      const willPlay = !soloPlayingRef.current;
      syncKeepaliveForState(willPlay && currentTrack.source === 'youtube');
      setSoloPlaying((p) => !p);
    }
  }, [activeRoom, canControl, currentTrack, sendWs, syncKeepaliveForState]);

  const handleNext = useCallback(() => {
    if (activeRoom) {
      if (!canControl) return;
      sendWs({ type: 'playback:next' });
    } else {
      const result = resolveNextSoloTrack({
        currentTrack: soloTrack,
        queue: soloQueue,
        history: soloHistory,
        repeatMode,
        shuffle,
        isManualSkip: true,
      });
      if (result.action === 'play' && result.nextTrack) {
        if (soloTrack) {
          setSoloHistory((h) => [soloTrack, ...h.filter((t) => t.id !== soloTrack.id)].slice(0, 40));
        }
        setSoloQueue(result.remainingQueue);
        setSoloTrack(result.nextTrack);
        setSoloPlaying(true);
      }
    }
  }, [activeRoom, canControl, repeatMode, sendWs, shuffle, soloHistory, soloQueue, soloTrack]);

  const handlePrev = useCallback(() => {
    if (activeRoom) {
      if (!canControl) return;
      sendWs({ type: 'playback:prev' });
    } else {
      if (getPlaybackClockSnapshot().currentTime > 4 || soloHistory.length === 0) {
        if (soloTrack?.source === 'youtube') {
          ytSeekNonceRef.current += 1;
          setYtSeekRequest({ seconds: 0, nonce: ytSeekNonceRef.current });
        } else if (audioRef.current) {
          audioRef.current.currentTime = 0;
        }
        setPlaybackClockTime(0);
        return;
      }
      const [prev, ...rest] = soloHistory;
      setSoloHistory(rest);
      if (soloTrack) setSoloQueue((q) => [soloTrack, ...q]);
      setSoloTrack(prev);
      setSoloPlaying(true);
    }
  }, [activeRoom, canControl, sendWs, soloHistory, soloTrack]);

  const handleSeek = useCallback(
    (seconds: number) => {
      if (!currentTrack) return;
      const snapDur = getPlaybackClockSnapshot().duration;
      const maxDur = snapDur > 0 ? snapDur : currentTrack.duration;
      const clampedSec = clampSeekSeconds(seconds, maxDur);
      suppressAudioPauseUntilRef.current = Date.now() + 1200;

      if (activeRoom) {
        if (!canControl) return;
        setPlaybackClockTime(clampedSec);
        if (currentTrack.source === 'youtube') {
          ytSeekNonceRef.current += 1;
          setYtSeekRequest({ seconds: clampedSec, nonce: ytSeekNonceRef.current });
        } else if (audioRef.current && audioRef.current.readyState >= 1) {
          try {
            audioRef.current.currentTime = clampedSec;
          } catch {
            // Ignore transient seek before metadata ready
          }
        }
        sendWs({ type: 'playback:seek', positionSec: clampedSec });
      } else {
        if (currentTrack.source === 'youtube') {
          ytSeekNonceRef.current += 1;
          setYtSeekRequest({ seconds: clampedSec, nonce: ytSeekNonceRef.current });
        } else if (audioRef.current && audioRef.current.readyState >= 1) {
          try {
            audioRef.current.currentTime = clampedSec;
          } catch {
            // Ignore transient seek before metadata ready
          }
        }
        setPlaybackClockTime(clampedSec);
      }

      if (
        typeof navigator !== 'undefined' &&
        'mediaSession' in navigator &&
        maxDur > 0 &&
        typeof navigator.mediaSession.setPositionState === 'function'
      ) {
        try {
          navigator.mediaSession.setPositionState({
            duration: maxDur,
            playbackRate: isPlayingRef.current ? 1 : 0,
            position: clampedSec,
          });
        } catch {
          // Ignore browsers rejecting transient position updates
        }
      }
    },
    [activeRoom, canControl, currentTrack, sendWs]
  );

  const handleAddToQueue = useCallback(
    (track: Track) => {
      if (activeRoom) {
        sendWs({ type: 'queue:add', track });
        showToast(`Queued "${track.title}" in ${activeRoom.name}`);
      } else {
        if (!soloTrack) {
          setSoloTrack(track);
          setSoloPlaying(true);
          showToast(`Playing "${track.title}"`);
        } else {
          // Treat explicitly added tracks as manual so auto-queue never replaces them
          autoQueuedIdsRef.current.delete(track.id);
          setSoloQueue((prev) => [...prev, track]);
          showToast(`Added "${track.title}" to queue`);
        }
      }
    },
    [activeRoom, sendWs, showToast, soloTrack]
  );

  const handleRemoveQueueItem = useCallback(
    (trackId: string, index: number) => {
      if (activeRoom) {
        sendWs({ type: 'queue:remove', trackId, index });
      } else {
        autoQueuedIdsRef.current.delete(trackId);
        setSoloQueue((prev) => prev.filter((_, i) => i !== index));
      }
    },
    [activeRoom, sendWs]
  );

  const handleMoveQueueItem = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (activeRoom) {
        sendWs({ type: 'queue:move', fromIndex, toIndex });
      } else {
        setSoloQueue((prev) => {
          const next = [...prev];
          const [item] = next.splice(fromIndex, 1);
          next.splice(toIndex, 0, item);
          return next;
        });
      }
    },
    [activeRoom, sendWs]
  );

  const handleClearQueue = useCallback(() => {
    if (activeRoom) {
      sendWs({ type: 'queue:clear' });
    } else {
      autoQueuedIdsRef.current.clear();
      setSoloQueue([]);
    }
  }, [activeRoom, sendWs]);

  const handleUpvoteQueueItem = useCallback(
    (trackId: string) => {
      if (!activeRoom) return;
      sendWs({ type: 'queue:upvote', trackId });
    },
    [activeRoom, sendWs]
  );

  const handleVoteSkip = useCallback(() => {
    if (!activeRoom || !activeRoom.playback.currentTrack) return;
    sendWs({ type: 'playback:voteskip' });
  }, [activeRoom, sendWs]);

  const handleToggleShuffle = useCallback(() => {
    setShuffle((prev) => {
      const next = !prev;
      saveShuffle(next);
      showToast(next ? 'Shuffle on' : 'Shuffle off');
      return next;
    });
  }, [showToast]);

  const handleCycleRepeat = useCallback(() => {
    setRepeatMode((prev) => {
      const next = getNextRepeatMode(prev);
      saveRepeatMode(next);
      showToast(
        next === 'off' ? 'Repeat off' : next === 'all' ? 'Repeat all' : 'Repeat current track'
      );
      return next;
    });
  }, [showToast]);

  const handleToggleAutoplay = useCallback(() => {
    setAutoplay((prev) => {
      const next = !prev;
      saveAutoplay(next);
      if (next) {
        autoQueuedForTrackRef.current = null;
      }
      showToast(next ? 'Auto-queue related songs on' : 'Auto-queue turned off');
      return next;
    });
  }, [showToast]);

  const handleQueueSimilarNow = useCallback(async () => {
    if (!currentTrack || activeRoom) return;
    const additions = await fetchRelatedTracks(currentTrack, soloQueueRef.current, 6);
    if (additions.length > 0) {
      let addedCount = 0;
      setSoloQueue((prev) => {
        const existingIds = new Set(prev.map((t) => t.id));
        const filtered = additions.filter(
          (t) => !existingIds.has(t.id) && t.id !== currentTrack.id
        );
        addedCount = filtered.length;
        for (const t of filtered) {
          autoQueuedIdsRef.current.add(t.id);
        }
        return filtered.length > 0 ? [...prev, ...filtered] : prev;
      });
      if (addedCount > 0) {
        showToast(`Added ${addedCount} related songs to queue`);
      } else {
        showToast('Related songs are already in your queue');
      }
    } else {
      showToast('No additional related songs found right now');
    }
  }, [activeRoom, currentTrack, fetchRelatedTracks, showToast]);

  const handleChangeAccentTheme = useCallback(
    (next: AccentThemeId) => {
      setAccentTheme(next);
      saveAccentTheme(next);
      const label = getAccentThemeOption(next).label;
      showToast(`Theme color set to ${label}`);
    },
    [showToast]
  );

  const handleChangeAudioQuality = useCallback(
    (mode: AudioQualityMode) => {
      setAudioQuality(mode);
      saveAudioQuality(mode);
      showToast(mode === 'hd' ? 'Streaming quality set to HD Audio' : 'Streaming quality set to Auto');
    },
    [showToast]
  );

  const handleSetSleepTimer = useCallback(
    (minutes: SleepTimerMinutes | null) => {
      if (minutes === null) {
        setSleepTimer(EMPTY_SLEEP_TIMER);
        setSleepTimerRemainingSec(0);
        showToast('Sleep timer turned off');
        return;
      }
      const next = createSleepTimer(minutes);
      setSleepTimer(next);
      setSleepTimerRemainingSec(getSleepTimerRemainingSec(next));
      showToast(`Sleep timer set for ${minutes} minutes`);
    },
    [showToast]
  );

  // Sleep timer countdown and automatic pause
  useEffect(() => {
    if (sleepTimer.endsAt === null) {
      setSleepTimerRemainingSec(0);
      return;
    }

    const pauseForSleepTimer = () => {
      setSleepTimer(EMPTY_SLEEP_TIMER);
      setSleepTimerRemainingSec(0);
      if (activeRoomRef.current) {
        if (activeRoomRef.current.playback.isPlaying) {
          if (canControlRef.current) {
            sendWs({ type: 'playback:pause', positionSec: getPlaybackClockSnapshot().currentTime });
            showToast('Sleep timer ended — playback paused');
          } else {
            setIsMuted(true);
            showToast('Sleep timer ended — room audio muted');
          }
        } else {
          showToast('Sleep timer ended');
        }
      } else if (isPlayingRef.current) {
        setSoloPlaying(false);
        audioRef.current?.pause();
        showToast('Sleep timer ended — playback paused');
      } else {
        showToast('Sleep timer ended');
      }
    };

    const tick = () => {
      const now = Date.now();
      if (isSleepTimerExpired(sleepTimer, now)) {
        pauseForSleepTimer();
        return;
      }
      setSleepTimerRemainingSec(getSleepTimerRemainingSec(sleepTimer, now));
    };

    tick();
    const intervalId = window.setInterval(tick, 1000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        tick();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [sleepTimer, sendWs, showToast]);

  // Global keyboard shortcuts (Space, ArrowLeft/Right, M, F, Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (queueOverlayOpen) {
          setQueueOverlayOpen(false);
          return;
        }
        if (selectedArtistName) {
          setSelectedArtistName(null);
          return;
        }
        if (nowPlayingOpen) {
          handleCloseNowPlaying();
          return;
        }
        if (showCreateRoomModal) {
          setShowCreateRoomModal(false);
          return;
        }
        if (showProfileModal) {
          setShowProfileModal(false);
          return;
        }
        if (mobileRightOpen) {
          setMobileRightOpen(false);
          return;
        }
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (shouldIgnoreGlobalShortcut(e.target)) return;

      if (e.code === 'Space' && currentTrack && canControl) {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'ArrowRight' && currentTrack && canControl) {
        e.preventDefault();
        const snap = getPlaybackClockSnapshot();
        const maxDur = snap.duration > 0 ? snap.duration : currentTrack.duration;
        handleSeek(Math.min(maxDur, snap.currentTime + 10));
      } else if (e.key === 'ArrowLeft' && currentTrack && canControl) {
        e.preventDefault();
        handleSeek(Math.max(0, getPlaybackClockSnapshot().currentTime - 10));
      } else if (e.key.toLowerCase() === 'm') {
        setIsMuted((m) => !m);
      } else if (e.key.toLowerCase() === 'f' && currentTrack) {
        if (nowPlayingOpen) {
          handleCloseNowPlaying();
        } else {
          handleOpenNowPlaying();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    canControl,
    currentTrack,
    handleCloseNowPlaying,
    handleOpenNowPlaying,
    handleSeek,
    handleTogglePlay,
    mobileRightOpen,
    nowPlayingOpen,
    queueOverlayOpen,
    selectedArtistName,
    showCreateRoomModal,
    showProfileModal,
  ]);

  // Native Android Foreground Service & Control Panel (Notification Shade / Lock Screen)
  const nativePositionSyncMsRef = useRef(0);
  const currentTrackRef = useRef(currentTrack);
  currentTrackRef.current = currentTrack;
  const handleTogglePlayRef = useRef(handleTogglePlay);
  handleTogglePlayRef.current = handleTogglePlay;
  const handleNextRef = useRef(handleNext);
  handleNextRef.current = handleNext;
  const handlePrevRef = useRef(handlePrev);
  handlePrevRef.current = handlePrev;
  const handleSeekRef = useRef(handleSeek);
  handleSeekRef.current = handleSeek;

  useEffect(() => {
    if (!currentTrack) {
      nativePositionSyncMsRef.current = 0;
      void syncNativeMediaState(null);
      return;
    }
    const snap = getPlaybackClockSnapshot();
    nativePositionSyncMsRef.current = Date.now();
    void syncNativeMediaState(
      buildNativeMediaPayload(currentTrack, isPlaying, snap.duration, snap.currentTime)
    );
  }, [currentTrack, isPlaying]);

  useEffect(() => {
    if (!currentTrack || !isPlaying) return;
    return subscribePlaybackClock(() => {
      const now = Date.now();
      if (!shouldSyncPositionUpdate(nativePositionSyncMsRef.current, now)) return;
      nativePositionSyncMsRef.current = now;
      const snap = getPlaybackClockSnapshot();
      void syncNativeMediaPosition({
        isPlaying: true,
        durationSec: snap.duration > 0 ? snap.duration : currentTrack.duration,
        positionSec: snap.currentTime,
      });
    });
  }, [currentTrack, isPlaying]);

  useEffect(() => {
    return subscribeNativeMediaActions((event) => {
      if (!currentTrackRef.current || !canControlRef.current) return;
      switch (event.action) {
        case 'play':
          if (activeRoomRef.current) {
            if (!isPlayingRef.current) handleTogglePlayRef.current();
          } else {
            setSoloPlaying(true);
          }
          break;
        case 'pause':
          if (activeRoomRef.current) {
            if (isPlayingRef.current) handleTogglePlayRef.current();
          } else {
            suppressAudioPauseUntilRef.current = Date.now() + 600;
            setSoloPlaying(false);
          }
          break;
        case 'toggle':
          handleTogglePlayRef.current();
          break;
        case 'next':
          handleNextRef.current();
          break;
        case 'previous':
          handlePrevRef.current();
          break;
        case 'seek':
          if (typeof event.positionSec === 'number') {
            nativePositionSyncMsRef.current = Date.now();
            handleSeekRef.current(event.positionSec);
            void syncNativeMediaPosition({
              isPlaying: isPlayingRef.current,
              durationSec: getPlaybackClockSnapshot().duration || currentTrackRef.current.duration,
              positionSec: event.positionSec,
            });
          }
          break;
      }
    });
  }, []);

  // Synchronize silent WAV keepalive audio focus while YouTube Music is playing
  useEffect(() => {
    syncKeepaliveForState(isPlaying && getActiveAudioEngine(currentTrack) === 'youtube');
  }, [currentTrack, isPlaying, syncKeepaliveForState]);

  // Quietly pre-warm direct HTML-audio fallbacks for playing & queued YT Music tracks while in foreground
  useEffect(() => {
    if (activeRoom || !soloTrack) return;
    let cancelled = false;
    const targets: Track[] = [];
    if (soloTrack.source === 'youtube' && !prewarmedFallbackRef.current.has(soloTrack.id)) {
      targets.push(soloTrack);
    }
    for (const nextQueued of soloQueue.slice(0, 2)) {
      if (
        nextQueued &&
        nextQueued.source === 'youtube' &&
        !prewarmedFallbackRef.current.has(nextQueued.id)
      ) {
        targets.push(nextQueued);
      }
    }
    if (targets.length === 0) return;

    const controller = new AbortController();
    void (async () => {
      for (const ytTrack of targets) {
        if (cancelled) return;
        const alt = await resolveMultiSourceFallbackTrack(ytTrack, controller.signal).catch(() => null);
        if (cancelled || !alt) continue;
        const resolvedUrl = await resolvePlayableAudioUrl(alt, audioQualityRef.current).catch(() => '');
        if (cancelled || !resolvedUrl) continue;
        prewarmedFallbackRef.current.set(ytTrack.id, { track: alt, src: resolvedUrl });
        if (prewarmedFallbackRef.current.size > 24) {
          const oldestKey = prewarmedFallbackRef.current.keys().next().value;
          if (oldestKey) prewarmedFallbackRef.current.delete(oldestKey);
        }
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activeRoom, soloTrack, soloQueue]);

  // Keep playback continuous in background: resume WebAudio, recover stalled <audio>, and handoff YouTube tracks instantaneously
  useEffect(() => {
    const onVisibilityChange = () => {
      eqEngineRef.current?.resume();

      if (document.visibilityState === 'visible') {
        const audio = audioRef.current;
        syncAudioVolumeAndUnmute(audio);
        const activeTrack = activeRoomRef.current
          ? activeRoomRef.current.playback.currentTrack
          : soloTrackRef.current;
        if (activeTrack?.source === 'youtube') {
          ytHandoffAttemptedRef.current.delete(activeTrack.id);
        }
        if (
          audio &&
          getActiveAudioEngine(activeTrack) === 'html-audio' &&
          isPlayingRef.current &&
          audio.paused &&
          !audio.ended &&
          Boolean(audio.currentSrc)
        ) {
          void audio.play().catch(() => {});
        }
        return;
      }

      const cur = soloTrackRef.current;
      if (
        !cur ||
        ytHandoffInFlightRef.current.has(cur.id) ||
        !shouldAttemptYoutubeBackgroundHandoff({
          inRoom: Boolean(activeRoomRef.current),
          isPlaying: isPlayingRef.current,
          trackSource: cur.source,
          visibilityState: document.visibilityState,
          alreadyAttemptedForTrack: ytHandoffAttemptedRef.current.has(cur.id),
        })
      ) {
        return;
      }

      const resumeAt = getPlaybackClockSnapshot().currentTime;
      const prewarmed = prewarmedFallbackRef.current.get(cur.id);
      if (prewarmed) {
        ytHandoffAttemptedRef.current.add(cur.id);
        const alt = prewarmed.track;
        const shouldSeek = resumeAt > 2 && resumeAt < alt.duration;
        // Synchronously prime <audio> inside visibilitychange while the audio session is active
        const audio = audioRef.current;
        if (audio && prewarmed.src) {
          suppressAudioPauseUntilRef.current = Date.now() + 1200;
          audio.src = prewarmed.src;
          loadedTrackIdRef.current = `${alt.id}:${audioQualityRef.current}`;
          syncAudioVolumeAndUnmute(audio);
          if (shouldSeek) {
            const restoreOnHandoff = () => {
              audio.removeEventListener('loadedmetadata', restoreOnHandoff);
              try {
                audio.currentTime = resumeAt;
              } catch {
                // Ignore
              }
            };
            audio.addEventListener('loadedmetadata', restoreOnHandoff);
          }
          eqEngineRef.current?.resume();
          void audio.play().catch(() => {});
        } else if (shouldSeek) {
          pendingHandoffSeekRef.current = { trackId: alt.id, positionSec: resumeAt };
        }
        syncKeepaliveForState(false);
        setPlaybackClockDuration(alt.duration || 0);
        setSoloTrack(alt);
        setSoloPlaying(true);
        return;
      }

      ytHandoffInFlightRef.current.add(cur.id);
      const requestEpoch = playbackEpochRef.current;
      void resolveMultiSourceFallbackTrack(cur)
        .then(async (alt) => {
          if (
            playbackEpochRef.current !== requestEpoch ||
            soloTrackRef.current?.id !== cur.id ||
            !isPlayingRef.current ||
            !alt
          ) {
            return;
          }
          const resolvedSrc = await resolvePlayableAudioUrl(alt, audioQualityRef.current).catch(() => '');
          if (
            playbackEpochRef.current !== requestEpoch ||
            soloTrackRef.current?.id !== cur.id ||
            !isPlayingRef.current
          ) {
            return;
          }
          ytHandoffAttemptedRef.current.add(cur.id);
          if (resolvedSrc) {
            prewarmedFallbackRef.current.set(cur.id, { track: alt, src: resolvedSrc });
          }
          if (resumeAt > 2 && resumeAt < alt.duration) {
            pendingHandoffSeekRef.current = { trackId: alt.id, positionSec: resumeAt };
          }
          syncKeepaliveForState(false);
          setPlaybackClockDuration(alt.duration || 0);
          setSoloTrack(alt);
          setSoloPlaying(true);
        })
        .catch(() => {})
        .finally(() => {
          ytHandoffInFlightRef.current.delete(cur.id);
        });
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [syncAudioVolumeAndUnmute, syncKeepaliveForState]);

  // Playback Stabilizer Watchdog + Wake Lock so background audio never silently freezes or stalls
  useEffect(() => {
    if (!isPlaying) return;
    let wakeSentinel: { release?: () => Promise<void> } | null = null;
    const navWithWake = navigator as Navigator & {
      wakeLock?: { request?: (type: 'screen') => Promise<{ release?: () => Promise<void> }> };
    };
    if (navWithWake.wakeLock?.request) {
      void navWithWake.wakeLock
        .request('screen')
        .then((sentinel) => {
          wakeSentinel = sentinel;
        })
        .catch(() => {});
    }

    let lastObservedTime = audioRef.current?.currentTime ?? 0;
    let stalledTicks = 0;

    const watchdog = window.setInterval(() => {
      const activeTrack = activeRoomRef.current
        ? activeRoomRef.current.playback.currentTrack
        : soloTrackRef.current;
      const audio = audioRef.current;
      if (!audio) return;
      syncAudioVolumeAndUnmute(audio);

      const curTime = audio.currentTime || 0;
      const evalResult = evaluateWatchdogAction({
        isPlaying: isPlayingRef.current,
        engine: getActiveAudioEngine(activeTrack),
        audioPaused: audio.paused,
        audioEnded: audio.ended,
        audioSeeking: audio.seeking,
        hasSrc: Boolean(audio.currentSrc),
        readyState: audio.readyState,
        currentTime: curTime,
        lastObservedTime,
        stalledTicks,
        suppressedUntilMs: suppressAudioPauseUntilRef.current,
        nowMs: Date.now(),
      });
      lastObservedTime = curTime;
      stalledTicks = evalResult.nextStalledTicks;

      if (evalResult.action === 'resume-play') {
        eqEngineRef.current?.resume();
        void audio.play().catch(() => {});
      } else if (evalResult.action === 'recover-buffer' && activeTrack) {
        const resumeAt = curTime;
        const retries = streamRetryCountRef.current[activeTrack.id] ?? 0;
        if (retries < 2) {
          streamRetryCountRef.current[activeTrack.id] = retries + 1;
          suppressAudioPauseUntilRef.current = Date.now() + 1400;
          eqEngineRef.current?.resume();
          const currentSrc = audio.currentSrc;
          if (currentSrc) {
            audio.load();
            if (resumeAt > 0.5) {
              const restorePos = () => {
                audio.removeEventListener('loadedmetadata', restorePos);
                try {
                  audio.currentTime = resumeAt;
                } catch {
                  // Ignore
                }
              };
              audio.addEventListener('loadedmetadata', restorePos);
            }
            void audio.play().catch(() => {});
          }
        }
      }
    }, 2500);

    return () => {
      window.clearInterval(watchdog);
      void wakeSentinel?.release?.().catch(() => {});
    };
  }, [isPlaying]);

  // Android / OS Media Session controls (browser & PWA lock-screen, notification shade, Bluetooth headsets)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;

    if (!currentTrack) {
      ms.metadata = null;
      ms.playbackState = 'none';
      return;
    }

    if (typeof MediaMetadata !== 'undefined') {
      const hdArt = upgradeArtworkToHd(currentTrack.artworkUrl);
      ms.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album || 'Mplay',
        artwork: hdArt
          ? [
              { src: hdArt, sizes: '256x256', type: 'image/jpeg' },
              { src: hdArt, sizes: '512x512', type: 'image/jpeg' },
            ]
          : [],
      });
    }
    ms.playbackState = isPlaying ? 'playing' : 'paused';

    const snap = getPlaybackClockSnapshot();
    const effectiveDuration = snap.duration > 0 ? snap.duration : currentTrack.duration;
    if (effectiveDuration > 0 && typeof ms.setPositionState === 'function') {
      try {
        ms.setPositionState({
          duration: effectiveDuration,
          playbackRate: isPlaying ? 1 : 0,
          position: Math.min(effectiveDuration, Math.max(0, snap.currentTime)),
        });
      } catch {
        // Ignore browsers rejecting transient position state
      }
    }
  }, [currentTrack, isPlaying]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;

    const safeSetHandler = (
      action: MediaSessionAction,
      handler: MediaSessionActionHandler | null
    ) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Unsupported action on this WebView/browser
      }
    };

    if (!currentTrack) {
      safeSetHandler('play', null);
      safeSetHandler('pause', null);
      safeSetHandler('previoustrack', null);
      safeSetHandler('nexttrack', null);
      safeSetHandler('seekto', null);
      safeSetHandler('seekbackward', null);
      safeSetHandler('seekforward', null);
      return;
    }

    safeSetHandler('play', () => {
      if (!canControlRef.current) return;
      if (activeRoomRef.current) {
        if (!isPlayingRef.current) handleTogglePlay();
      } else {
        setSoloPlaying(true);
      }
    });
    safeSetHandler('pause', () => {
      if (!canControlRef.current) return;
      if (activeRoomRef.current) {
        if (isPlayingRef.current) handleTogglePlay();
      } else {
        suppressAudioPauseUntilRef.current = Date.now() + 600;
        setSoloPlaying(false);
      }
    });
    safeSetHandler('previoustrack', () => {
      if (canControl) handlePrev();
    });
    safeSetHandler('nexttrack', () => {
      if (canControl) handleNext();
    });
    safeSetHandler('seekto', (details) => {
      if (canControl && typeof details.seekTime === 'number') {
        handleSeek(Math.max(0, details.seekTime));
      }
    });
    safeSetHandler('seekbackward', (details) => {
      if (canControl) {
        const offset = details.seekOffset ?? 10;
        handleSeek(Math.max(0, getPlaybackClockSnapshot().currentTime - offset));
      }
    });
    safeSetHandler('seekforward', (details) => {
      if (canControl) {
        const offset = details.seekOffset ?? 10;
        const snap = getPlaybackClockSnapshot();
        const maxDur = snap.duration > 0 ? snap.duration : currentTrack.duration;
        handleSeek(Math.min(maxDur, snap.currentTime + offset));
      }
    });

    return () => {
      safeSetHandler('play', null);
      safeSetHandler('pause', null);
      safeSetHandler('previoustrack', null);
      safeSetHandler('nexttrack', null);
      safeSetHandler('seekto', null);
      safeSetHandler('seekbackward', null);
      safeSetHandler('seekforward', null);
    };
  }, [
    canControl,
    currentTrack,
    handleNext,
    handlePrev,
    handleSeek,
    handleTogglePlay,
    isPlaying,
  ]);

  // Android hardware back button: dismiss open overlays/modals cleanly instead of exiting app
  const overlayHistoryPushedRef = useRef(false);
  const suppressNextPopRef = useRef(false);
  const hasOpenOverlay =
    Boolean(selectedArtistName) ||
    nowPlayingOpen ||
    mobileRightOpen ||
    showCreateRoomModal ||
    showProfileModal;

  useEffect(() => {
    if (!isNativeCapacitorApp()) return;
    if (hasOpenOverlay && !overlayHistoryPushedRef.current) {
      window.history.pushState({ mplayOverlay: true }, '');
      overlayHistoryPushedRef.current = true;
    } else if (!hasOpenOverlay && overlayHistoryPushedRef.current) {
      overlayHistoryPushedRef.current = false;
      suppressNextPopRef.current = true;
      window.history.back();
    }
  }, [hasOpenOverlay]);

  useEffect(() => {
    const onPopState = () => {
      if (suppressNextPopRef.current) {
        suppressNextPopRef.current = false;
        return;
      }
      if (!hasOpenOverlay) return;
      overlayHistoryPushedRef.current = false;
      if (selectedArtistName) {
        setSelectedArtistName(null);
      } else if (showCreateRoomModal) {
        setShowCreateRoomModal(false);
      } else if (showProfileModal) {
        setShowProfileModal(false);
      } else if (mobileRightOpen) {
        setMobileRightOpen(false);
      } else if (nowPlayingOpen) {
        handleCloseNowPlaying();
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [
    handleCloseNowPlaying,
    hasOpenOverlay,
    mobileRightOpen,
    nowPlayingOpen,
    selectedArtistName,
    showCreateRoomModal,
    showProfileModal,
  ]);

  // Likes & Downloads
  const handleToggleLike = useCallback(
    (track: Track) => {
      setLikedTracks((prev) => {
        const exists = prev.some((t) => t.id === track.id);
        const next = exists ? prev.filter((t) => t.id !== track.id) : [track, ...prev];
        saveLikedTracks(next);
        showToast(exists ? 'Removed from Liked Songs' : `Saved "${track.title}" to Liked Songs`);
        return next;
      });
    },
    [showToast]
  );

  const handleDownload = useCallback(
    (track: Track) => {
      if (!track.downloadable) {
        showToast('Direct download is available for HD, Audius & iTunes tracks');
        return;
      }

      void resolveDownloadAudioUrl(track, audioQuality)
        .then((resolvedUrl) => {
          const link = document.createElement('a');
          link.href = resolvedUrl;
          link.download = `${track.artist} - ${track.title}.${track.fileExt}`;
          document.body.appendChild(link);
          link.click();
          link.remove();

          setDownloads((prev) => {
            const next: DownloadRecord[] = [
              { id: `${track.id}-${Date.now()}`, track, downloadedAt: Date.now() },
              ...prev.filter((d) => d.track.id !== track.id),
            ].slice(0, 100);
            saveDownloads(next);
            return next;
          });
          showToast(`Downloading "${track.title}" (${track.fileExt.toUpperCase()})`);
        })
        .catch(() => {
          showToast('Could not download this track right now.');
        });
    },
    [audioQuality, showToast]
  );

  // Keep syncAudioToRoomRef fresh for local standalone rooms
  syncAudioToRoomRef.current = syncAudioToRoom;

  // Room management
  const handleJoinRoom = useCallback(
    (code: string) => {
      const clean = code.toUpperCase().trim();
      if (!clean) return;

      const wsOpen = wsRef.current?.readyState === WebSocket.OPEN;
      if (wsOpen) {
        wsRef.current!.send(
          JSON.stringify({ type: 'room:join', roomCode: clean, user: profile } satisfies ClientToServerEvent)
        );
        setView('room');
        setRightTab('chat');
        setRightPanelOpen(true);
        return;
      }

      const localMatch = findLocalRoomByCode(loadLocalRooms(), clean);
      if (localMatch) {
        localRoomCodesRef.current.add(localMatch.code.toUpperCase());
        setActiveRoom(localMatch);
        syncAudioToRoom(localMatch.playback, Date.now(), true);
        setView('room');
        setRightTab('chat');
        setRightPanelOpen(true);
        return;
      }

      pendingRoomJoinRef.current = clean;
      setView('room');
      setRightTab('chat');
      setRightPanelOpen(true);
    },
    [profile, syncAudioToRoom]
  );

  const postRoomRequest = useCallback(
    async (
      endpoint: string,
      payload: {
        name: string;
        description: string;
        isPublic: boolean;
        hostOnlyControls: boolean;
        initialTrack?: Track | null;
      }
    ): Promise<RoomState | null> => {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...payload,
            hostName: profile.name,
          }),
          signal: controller.signal,
        });
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.toLowerCase().includes('application/json')) {
          return null;
        }
        const data = (await res.json()) as { room?: RoomState; error?: string };
        if (!res.ok) {
          throw new Error(data?.error || 'Could not create room');
        }
        return data?.room?.code ? data.room : null;
      } finally {
        window.clearTimeout(timeoutId);
      }
    },
    [profile.name]
  );

  const handleCreateRoom = useCallback(
    async (payload: {
      name: string;
      description: string;
      isPublic: boolean;
      hostOnlyControls: boolean;
      initialTrack?: Track | null;
    }) => {
      // 1. Try real backend HTTP when available
      if (!isBackendCatalogFallbackActive()) {
        const primaryUrl = apiUrl('/api/rooms');
        const endpoints =
          !isNativeCapacitorApp() && primaryUrl !== '/api/rooms'
            ? [primaryUrl, '/api/rooms']
            : [primaryUrl];

        for (const endpoint of endpoints) {
          try {
            const created = await postRoomRequest(endpoint, payload);
            if (created?.code) {
              localRoomCodesRef.current.delete(created.code.toUpperCase());
              handleJoinRoom(created.code);
              showToast(`Room ready · Code ${created.code}`);
              return;
            }
          } catch (err) {
            // Re-throw explicit 4xx validation errors, otherwise try next transport
            if (
              err instanceof Error &&
              err.message !== 'Failed to fetch' &&
              err.name !== 'AbortError' &&
              !err.message.toLowerCase().includes('network')
            ) {
              throw err;
            }
          }
        }
      }

      // 2. Try creating room directly over active WebSocket
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(
          JSON.stringify({
            type: 'room:create',
            name: payload.name,
            description: payload.description,
            isPublic: payload.isPublic,
            hostOnlyControls: payload.hostOnlyControls,
            initialTrack: payload.initialTrack,
            user: profile,
          } satisfies ClientToServerEvent)
        );
        setView('room');
        setRightTab('chat');
        setRightPanelOpen(true);
        showToast('Room created');
        return;
      }

      // 3. Standalone/offline local room fallback (prevents "Failed to fetch" in standalone APK or offline mode)
      const existing = loadLocalRooms();
      const localRoom = createLocalRoomRecord({
        ...payload,
        host: profile,
        existingRooms: existing,
      });
      localRoomCodesRef.current.add(localRoom.code.toUpperCase());
      saveLocalRooms([localRoom, ...existing]);
      if (localRoom.isPublic) {
        setRooms((prev) => [
          toLocalRoomSummary(localRoom),
          ...prev.filter((r) => r.code !== localRoom.code),
        ]);
      }
      setActiveRoom(localRoom);
      syncAudioToRoom(localRoom.playback, Date.now(), true);
      setView('room');
      setRightTab('chat');
      setRightPanelOpen(true);
      showToast(`Room ready · Code ${localRoom.code}`);
    },
    [handleJoinRoom, postRoomRequest, profile, showToast, syncAudioToRoom]
  );

  const handleQuickCreateRoom = useCallback(async () => {
    try {
      await handleCreateRoom({
        name: `${profile.name}'s Room`,
        description: '',
        isPublic: false,
        hostOnlyControls: false,
        initialTrack: currentTrack,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to create room.');
    }
  }, [currentTrack, handleCreateRoom, profile.name, showToast]);

  const handleLeaveRoom = useCallback(() => {
    sendWs({ type: 'room:leave' });
    setActiveRoom(null);
    setView('rooms');
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());
    showToast('Left listening room');
  }, [sendWs, showToast]);

  const handleCopyRoomCode = useCallback(() => {
    if (!activeRoom) return;
    navigator.clipboard?.writeText(activeRoom.code).catch(() => {});
    showToast(`Copied room code ${activeRoom.code}`);
  }, [activeRoom, showToast]);

  const handleCopyInvite = useCallback(() => {
    if (!activeRoom) return;
    const url = new URL(window.location.href);
    url.searchParams.set('room', activeRoom.code);
    navigator.clipboard?.writeText(url.toString()).catch(() => {});
    showToast(`Copied invite link for ${activeRoom.code}`);
  }, [activeRoom, showToast]);

  const handleSendChat = useCallback(
    (text: string, track?: Track) => {
      if (!activeRoom) return;
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `m-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      sendWs({ type: 'chat:send', id, text, track });
    },
    [activeRoom, sendWs]
  );

  const handleShareTrackToChat = useCallback(
    (track: Track) => {
      if (!activeRoom) return;
      handleSendChat(`Check out ${track.title} by ${track.artist}`, track);
      setRightTab('chat');
      setRightPanelOpen(true);
      setUnreadChat(0);
      showToast('Shared track in room chat');
    },
    [activeRoom, handleSendChat, showToast]
  );

  const handleSendReaction = useCallback(
    (emoji: string) => {
      if (!activeRoom) return;
      sendWs({ type: 'reaction:send', emoji });
    },
    [activeRoom, sendWs]
  );

  const handleResync = useCallback(() => {
    if (!activeRoom) return;
    sendWs({ type: 'ping', clientTime: Date.now() });
    syncAudioToRoom(activeRoom.playback, undefined, true);
    showToast('Synced with room playback');
  }, [activeRoom, sendWs, showToast, syncAudioToRoom]);

  const handleSaveProfile = useCallback(
    (name: string, color: string) => {
      const updated: UserProfile = { ...profile, name, color };
      setProfile(updated);
      saveUserProfile(updated);
      if (activeRoom) {
        sendWs({ type: 'user:update', user: { name, color } });
      }
      showToast(`Profile updated to ${name}`);
    },
    [activeRoom, profile, sendWs, showToast]
  );

  const handleVolumeChange = useCallback((val: number) => {
    setVolume(val);
    setIsMuted(val === 0);
    saveVolume(val);
  }, []);

  const handleToggleMute = useCallback(() => {
    setIsMuted((m) => !m);
  }, []);

  const handleOpenPanelFromOverlay = useCallback(() => {
    setRightTab('queue');
    if (window.innerWidth < 1024) {
      setMobileRightOpen(true);
    } else {
      setRightPanelOpen(true);
    }
  }, []);

  const handleOpenEqualizerSettings = useCallback(() => {
    handleCloseNowPlaying();
    setRequestedSettingsDeck({ deck: 'equalizer', nonce: Date.now() });
    setView('settings');
    window.setTimeout(() => {
      document.getElementById('settings-equalizer')?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 120);
  }, [handleCloseNowPlaying]);

  const handlePlayAllLiked = () => {
    if (likedTracks.length === 0) return;
    const [first, ...rest] = likedTracks;
    handlePlayTrack(first);
    if (activeRoom) {
      rest.slice(0, 20).forEach((t) => sendWs({ type: 'queue:add', track: t }));
    } else {
      setSoloQueue(rest);
    }
    showToast(`Playing ${likedTracks.length} liked songs`);
  };

  const handleShuffleLiked = () => {
    if (likedTracks.length === 0) return;
    const pool = [...likedTracks];
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const [first, ...rest] = pool;
    setShuffle(true);
    saveShuffle(true);
    handlePlayTrack(first);
    if (activeRoom) {
      rest.slice(0, 20).forEach((t) => sendWs({ type: 'queue:add', track: t }));
    } else {
      setSoloQueue(rest);
    }
    showToast(`Shuffling ${likedTracks.length} liked songs`);
  };

  const handleCycleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'light' ? 'dark' : prev === 'dark' ? 'oled' : 'light';
      const label = next === 'oled' ? 'Pure Black' : next === 'dark' ? 'Dark' : 'Light';
      showToast(`Theme: ${label}`);
      return next;
    });
  }, [showToast]);

  const filteredLiked = useMemo(() => filterTracks(likedTracks, likedFilter), [likedFilter, likedTracks]);

  const quickPickTracks = useMemo(
    () =>
      rankRecommendedTracks({
        tracks: trendingTracks,
        likedTracks,
        history: historyRef.current,
        seenIds: new Set(),
        seed: refreshSeed,
        limit: 6,
      }),
    [trendingTracks, likedTracks, refreshSeed]
  );

  const handlePlayQuickPicks = useCallback(() => {
    const picks = quickPickTracks.slice(0, 6);
    if (picks.length === 0) return;
    const [first, ...rest] = picks;
    if (activeRoom) {
      if (!canControl) {
        picks.forEach((t) => sendWs({ type: 'queue:add', track: t }));
        showToast(`Queued ${picks.length} Quick Picks`);
        return;
      }
      sendWs({ type: 'playback:load', track: first, autoPlay: true });
      rest.forEach((t) => sendWs({ type: 'queue:add', track: t }));
    } else {
      autoQueuedIdsRef.current.clear();
      setSoloQueue(rest);
      setSoloTrack(first);
      setSoloPlaying(true);
    }
    showToast(`Playing ${picks.length} Quick Picks`);
  }, [activeRoom, canControl, quickPickTracks, sendWs, showToast]);

  const handleSelectArtist = useCallback((artistName: string) => {
    const cleaned = artistName.trim();
    if (!cleaned) return;
    setSelectedArtistName(cleaned);
  }, []);

  const handlePlayArtistTracks = useCallback(
    (tracks: Track[], shuffled = false) => {
      if (tracks.length === 0) return;
      const pool = [...tracks];
      if (shuffled) {
        for (let i = pool.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        setShuffle(true);
        saveShuffle(true);
      }
      const [first, ...rest] = pool;
      if (activeRoom) {
        if (!canControl) {
          pool.slice(0, 15).forEach((t) => sendWs({ type: 'queue:add', track: t }));
          showToast(`Queued ${pool.length} artist songs`);
          return;
        }
        sendWs({ type: 'playback:load', track: first, autoPlay: true });
        rest.slice(0, 15).forEach((t) => sendWs({ type: 'queue:add', track: t }));
      } else {
        autoQueuedIdsRef.current.clear();
        setSoloQueue(rest.slice(0, 20));
        setSoloTrack(first);
        setSoloPlaying(true);
      }
      showToast(
        shuffled ? `Shuffling ${first.artist}` : `Playing top songs by ${first.artist}`
      );
    },
    [activeRoom, canControl, sendWs, showToast]
  );
  const activeClassificationMode = useMemo<TrackClassificationMode>(
    () => (topTrackSort === 'auto' ? getDefaultClassificationMode(trendingTracks) : topTrackSort),
    [topTrackSort, trendingTracks]
  );
  const classifiedTopTracks = useMemo(
    () => classifyTopTracks(trendingTracks, activeClassificationMode),
    [trendingTracks, activeClassificationMode]
  );
  const isLibraryView = view === 'liked' || view === 'downloads';

  const topRightTabs: Array<{
    id: ClientView;
    label: string;
    active: boolean;
    icon: React.ReactNode;
    onClick: () => void;
  }> = [
    {
      id: 'rooms',
      label: 'Room',
      active: view === 'rooms' || view === 'room',
      icon: <Radio size={17} />,
      onClick: () => handleSelectNav(activeRoom ? 'room' : 'rooms'),
    },
    {
      id: 'history',
      label: 'History',
      active: view === 'history',
      icon: <Clock size={17} />,
      onClick: () => handleSelectNav('history'),
    },
    {
      id: 'settings',
      label: 'Settings',
      active: view === 'settings',
      icon: <Settings size={17} />,
      onClick: () => handleSelectNav('settings'),
    },
  ];

  const handleSelectNav = useCallback((id: ClientView) => {
    setView(id);
  }, []);

  useEffect(() => {
    mainScrollRef.current?.scrollTo({ top: 0 });
  }, [view]);

  const handleYouTubeTimeUpdate = useCallback((sec: number) => {
    const active = activeRoomRef.current
      ? activeRoomRef.current.playback.currentTrack
      : soloTrackRef.current;
    if (active?.source === 'youtube') {
      setPlaybackClockTime(sec);
    }
  }, []);

  const handleYouTubeDurationChange = useCallback((dur: number) => {
    const active = activeRoomRef.current
      ? activeRoomRef.current.playback.currentTrack
      : soloTrackRef.current;
    if (active?.source === 'youtube' && Number.isFinite(dur) && dur > 0) {
      setPlaybackClockDuration(dur);
    }
  }, []);

  return (
    <div className="glass-ambient flex h-dvh flex-col overflow-hidden bg-canvas text-ink">
      {/* Hidden Real Audio Element (Audius / JioSaavn direct streams) */}
      <audio ref={audioRef} preload="metadata" className="hidden" />
      <audio
        ref={keepaliveAudioRef}
        src={SILENT_KEEPALIVE_WAV_URI}
        loop
        preload="auto"
        aria-hidden="true"
        className="hidden"
      />

      {/* Hidden Official YouTube HD Audio Player Engine */}
      <YouTubePlayer
        videoId={currentTrack?.source === 'youtube' ? currentTrack.sourceId : null}
        isPlaying={currentTrack?.source === 'youtube' ? isPlaying : false}
        volume={volume}
        isMuted={isMuted}
        seekRequest={ytSeekRequest}
        audioQuality={audioQuality}
        onTimeUpdate={handleYouTubeTimeUpdate}
        onDurationChange={handleYouTubeDurationChange}
        onEnded={handlePlaybackEnded}
        onError={handleYouTubeError}
        onAutoplayBlocked={setAutoplayBlocked}
      />

      {/* Glass Single-Row Top Bar: Brand Left + Round Glass Icon Buttons Top Right */}
      <header className="glass-bar z-30 flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-line px-3 pt-[env(safe-area-inset-top,0px)] sm:gap-3 sm:px-4 md:min-h-16 lg:px-8">
        <button
          type="button"
          onClick={() => handleSelectNav('discover')}
          className="flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-accent sm:gap-2.5"
        >
          <SoundroomMark isPlaying={isPlaying} />
          <span className="font-display text-base font-bold tracking-tight text-ink sm:text-lg">
            Mplay
          </span>
        </button>

        {/* Top-Right Round Glass Icon Buttons */}
        <nav
          aria-label="Theme, room, history, and settings"
          className="flex items-center gap-2"
        >
          <button
            type="button"
            onClick={handleCycleTheme}
            aria-label={`Switch theme (current: ${theme === 'oled' ? 'Pure Black' : theme})`}
            title={`Theme: ${theme === 'oled' ? 'Pure Black' : theme === 'dark' ? 'Dark' : 'Light'} — tap to switch`}
            className="glass-dock flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition-all duration-150 hover:text-ink active:scale-[0.93] shrink-0 focus-visible:outline-2 focus-visible:outline-accent"
          >
            {theme === 'light' ? (
              <Sun size={16} />
            ) : theme === 'dark' ? (
              <Moon size={16} />
            ) : (
              <CircleDot size={16} className="text-accent" />
            )}
          </button>
          {topRightTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={tab.onClick}
              aria-label={tab.label}
              title={tab.label}
              aria-current={tab.active ? 'page' : undefined}
              className={`glass-dock flex h-9 w-9 items-center justify-center rounded-full transition-all duration-150 active:scale-[0.93] shrink-0 focus-visible:outline-2 focus-visible:outline-accent ${
                tab.active
                  ? 'glass-tab-active text-accent ring-1 ring-accent/35'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {tab.icon}
            </button>
          ))}
        </nav>
      </header>

      {/* Autoplay unblock prompt when joining a playing room or if browser blocks unmuted start */}
      {autoplayBlocked && (activeRoom || soloTrack) && (
        <div className="flex items-center justify-between gap-3 border-b border-line bg-accent-soft px-4 py-2.5 text-xs text-ink lg:px-8">
          <span className="flex items-center gap-2">
            <Volume2 size={14} className="text-accent" />
            <span>
              {activeRoom
                ? `Audio is playing live in ${activeRoom.name}. Tap to listen in sync.`
                : 'Tap to start audio playback.'}
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              if (activeRoom) {
                handleResync();
              } else if (audioRef.current) {
                void audioRef.current.play().then(() => setAutoplayBlocked(false)).catch(() => {});
              }
            }}
            className="rounded-md bg-accent px-3 py-1 text-xs font-semibold text-white hover:bg-accent-hover whitespace-nowrap shrink-0"
          >
            Enable Audio
          </button>
        </div>
      )}

      {/* Main Content + Contextual Right Drawer */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          <main ref={mainScrollRef} className="smooth-scroll-area min-h-0 flex-1 overflow-y-auto pb-24 sm:pb-28">
          {/* DISCOVER VIEW */}
          {view === 'discover' && (
            <div className="animate-view-in mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
              {/* Personalized 3x2 Quick Picks First */}
              <section className="flex flex-col gap-5">
                {loadingTrending ? (
                  <div className="space-y-6">
                    <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-3 sm:gap-4">
                      {[0, 1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="space-y-2">
                          <div className="ui-card-radius aspect-square w-full animate-pulse bg-surface" />
                          <div className="h-3 w-3/4 animate-pulse rounded bg-surface" />
                          <div className="h-2.5 w-1/2 animate-pulse rounded bg-surface" />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : trendingError ? (
                  <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-line bg-panel py-12 text-center">
                    <p className="text-sm font-medium text-ink">{trendingError}</p>
                    <button
                      type="button"
                      onClick={() => void fetchTrending(selectedGenre, refreshSeed)}
                      className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover active:scale-95"
                    >
                      Try Again
                    </button>
                  </div>
                ) : (
                  quickPickTracks.length > 0 && (
                    <div
                      className={`flex flex-col gap-3.5 transition-opacity duration-200 ${
                        refreshingTrending ? 'opacity-60' : 'opacity-100'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="min-w-0">
                          <h2 className="font-display text-xl font-bold tracking-tight text-ink">
                            {selectedGenre === 'All Genres' ? 'Quick Picks' : `Quick ${selectedGenre} Picks`}
                          </h2>
                          <p className="text-xs font-medium text-ink-muted">
                            {likedTracks.length > 0 || history.length > 0
                              ? 'Tailored to your listening history & likes'
                              : 'Handpicked picks for your session'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={handlePlayQuickPicks}
                            aria-label="Play all Quick Picks"
                            className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-xs font-bold text-white shadow-xs transition-all hover:bg-accent-hover active:scale-95 whitespace-nowrap shrink-0"
                          >
                            <Play size={12} fill="currentColor" />
                            <span>Play all</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleRefreshSuggestions}
                            disabled={refreshingTrending}
                            aria-label="Suggest new songs"
                            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel/80 px-3 py-1.5 text-xs font-bold text-ink transition-all hover:border-accent/40 hover:text-accent active:scale-95 disabled:opacity-60 whitespace-nowrap shrink-0"
                          >
                            <RefreshCw
                              size={12}
                              className={refreshingTrending ? 'animate-spin text-accent' : ''}
                            />
                            <span>New picks</span>
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-3 sm:gap-4">
                        {quickPickTracks.slice(0, 6).map((track, index) => (
                          <TrackCard
                            key={`${refreshSeed}-${track.id}`}
                            size="lg"
                            hideMeta
                            staggerIndex={index}
                            track={track}
                            isCurrent={currentTrack?.id === track.id}
                            isPlaying={isPlaying}
                            isLiked={likedIds.has(track.id)}
                            isLaunching={launchingTrackId === track.id}
                            onPlay={handlePlayTrack}
                            onToggleLike={handleToggleLike}
                            onAddToQueue={handleAddToQueue}
                            onDownload={handleDownload}
                            onSelectArtist={handleSelectArtist}
                          />
                        ))}
                      </div>
                    </div>
                  )
                )}
              </section>

              {/* Classified Top Tracks */}
              {!loadingTrending && !trendingError && (
                <section
                  className={`flex flex-col gap-5 border-t border-line pt-5 transition-opacity duration-200 ${
                    refreshingTrending ? 'opacity-60' : 'opacity-100'
                  }`}
                >
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
                      <div className="flex items-baseline gap-2.5">
                        <h2 className="font-display text-xl font-bold tracking-tight text-ink">
                          Top Tracks
                        </h2>
                        <span className="font-mono-tabular text-xs font-bold text-ink-muted">
                          {trendingTracks.length} songs
                        </span>
                      </div>

                      <div
                        role="group"
                        aria-label="Classify top tracks by"
                        className="flex flex-nowrap items-center gap-1 rounded-lg bg-surface p-1"
                      >
                        {CLASSIFICATION_OPTIONS.map((opt) => {
                          const selected = activeClassificationMode === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setTopTrackSort(opt.id)}
                              aria-pressed={selected}
                              className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors whitespace-nowrap ${
                                selected
                                  ? 'bg-panel text-ink shadow-xs'
                                  : 'text-ink-muted hover:text-ink'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <TopTracksShelf
                      groups={classifiedTopTracks}
                      currentTrackId={currentTrack?.id}
                      isPlaying={isPlaying}
                      likedIds={likedIds}
                      inRoom={Boolean(activeRoom)}
                      launchingTrackId={launchingTrackId}
                      onPlay={handlePlayTrack}
                      onToggleLike={handleToggleLike}
                      onAddToQueue={handleAddToQueue}
                      onDownload={handleDownload}
                      onShareToChat={activeRoom ? handleShareTrackToChat : undefined}
                      onSelectArtist={handleSelectArtist}
                    />
                  </div>
                </section>
              )}

              {/* Browse Genres Last After Songs */}
              <div className="border-t border-line pt-5 pb-6">
                <GenreShelf
                  selectedGenre={selectedGenre}
                  onSelectGenre={setSelectedGenre}
                  thumbnails={genreThumbnails}
                />
              </div>
            </div>
          )}

          {/* SEARCH VIEW */}
          {view === 'search' && (
            <SearchView
              searchQuery={searchQuery}
              searchHistory={searchHistory}
              searchResults={searchResults}
              loadingSearch={loadingSearch}
              searchError={searchError}
              currentTrackId={currentTrack?.id ?? null}
              isPlaying={isPlaying}
              likedIds={likedIds}
              inRoom={Boolean(activeRoom)}
              launchingTrackId={launchingTrackId}
              onChangeQuery={setSearchQuery}
              onCommitSearch={commitSearchHistory}
              onSelectHistory={handleSelectSearchHistory}
              onRemoveHistory={handleRemoveSearchHistory}
              onClearHistory={handleClearSearchHistory}
              onPlayTrack={handlePlayTrack}
              onToggleLike={handleToggleLike}
              onAddToQueue={handleAddToQueue}
              onDownload={handleDownload}
              onShareToChat={activeRoom ? handleShareTrackToChat : undefined}
              onSelectArtist={handleSelectArtist}
            />
          )}

          {/* ROOMS DIRECTORY */}
          {view === 'rooms' && (
            <RoomsDirectory
              rooms={rooms}
              activeRoomCode={activeRoom?.code ?? null}
              onJoinRoom={handleJoinRoom}
              onQuickCreateRoom={handleQuickCreateRoom}
              onOpenCreateRoom={() => setShowCreateRoomModal(true)}
            />
          )}

          {/* LIVE ROOM STAGE */}
          {view === 'room' && activeRoom && (
            <RoomStage
              room={activeRoom}
              userId={profile.id}
              isPlaying={isPlaying}
              isHost={isHost}
              canControl={canControl}
              connectionState={connectionState}
              reactions={reactions}
              likedIds={likedIds}
              onTogglePlay={handleTogglePlay}
              onNext={handleNext}
              onVoteSkip={handleVoteSkip}
              onExpandNowPlaying={handleOpenNowPlaying}
              onResync={handleResync}
              onPlayTrack={handlePlayTrack}
              onAddToQueue={handleAddToQueue}
              onToggleLike={handleToggleLike}
              onDownload={handleDownload}
              onShareTrack={handleShareTrackToChat}
              onSendReaction={handleSendReaction}
              onCopyCode={handleCopyRoomCode}
              onCopyInvite={handleCopyInvite}
              onToggleHostOnly={() =>
                sendWs({
                  type: 'room:settings',
                  hostOnlyControls: !activeRoom.hostOnlyControls,
                })
              }
              onLeaveRoom={handleLeaveRoom}
            />
          )}

          {view === 'room' && !activeRoom && (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
              <p className="text-sm font-medium text-ink">Joining listening room…</p>
              <button
                type="button"
                onClick={() => setView('rooms')}
                className="rounded-lg border border-line bg-panel px-4 py-2 text-xs font-medium text-ink hover:bg-surface"
              >
                Back to Rooms
              </button>
            </div>
          )}

          {/* UNIFIED PLAYLIST VIEW (Liked Songs + Downloads) */}
          {isLibraryView && (
            <div className="animate-view-in mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
              <div className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                    Playlist
                  </h1>
                  <p className="mt-1.5 text-sm text-ink-muted">
                    {view === 'liked'
                      ? `${likedTracks.length} liked songs ready to play or download.`
                      : `${downloads.length} saved downloads on this device.`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1 rounded-lg bg-surface p-1">
                    <button
                      type="button"
                      onClick={() => setView('liked')}
                      className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        view === 'liked'
                          ? 'bg-panel text-ink shadow-xs'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      Liked Songs · <span className="font-mono-tabular">{likedTracks.length}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setView('downloads')}
                      className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        view === 'downloads'
                          ? 'bg-panel text-ink shadow-xs'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      Downloads · <span className="font-mono-tabular">{downloads.length}</span>
                    </button>
                  </div>

                  {view === 'liked' && likedTracks.length > 0 && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={handleShuffleLiked}
                        className="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-panel px-3.5 text-xs font-semibold text-ink transition-all hover:bg-surface active:scale-95 whitespace-nowrap shrink-0"
                      >
                        <Shuffle size={13} />
                        <span>Shuffle</span>
                      </button>
                      <button
                        type="button"
                        onClick={handlePlayAllLiked}
                        className="flex h-9 items-center gap-2 rounded-lg bg-accent px-4 text-xs font-semibold text-white transition-all hover:bg-accent-hover active:scale-95 whitespace-nowrap shrink-0"
                      >
                        <Play size={13} fill="currentColor" />
                        <span>Play All</span>
                      </button>
                    </div>
                  )}

                  {view === 'downloads' && downloads.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setDownloads([]);
                        saveDownloads([]);
                        showToast('Cleared download history');
                      }}
                      className="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-panel px-3.5 text-xs font-medium text-ink-muted hover:bg-surface hover:text-ink whitespace-nowrap shrink-0"
                    >
                      <Trash2 size={13} />
                      <span>Clear History</span>
                    </button>
                  )}
                </div>
              </div>

              {view === 'liked' && (
                likedTracks.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-line bg-panel py-16 text-center">
                    <Heart size={26} strokeWidth={1.5} className="text-ink-subtle" />
                    <p className="text-sm font-medium text-ink">No liked songs yet</p>
                    <p className="max-w-xs text-xs text-ink-muted">
                      Tap the heart icon on any track while listening to build your collection.
                    </p>
                    <button
                      type="button"
                      onClick={() => setView('discover')}
                      className="mt-1 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
                    >
                      Discover Music
                    </button>
                  </div>
                ) : (
                  <>
                    <input
                      type="text"
                      value={likedFilter}
                      onChange={(e) => setLikedFilter(e.target.value)}
                      placeholder="Filter liked songs…"
                      className="max-w-xs rounded-lg border border-line bg-panel px-3.5 py-2 text-xs text-ink placeholder-ink-subtle focus:border-accent focus:outline-none"
                    />
                    <div className="divide-y divide-line pb-6">
                      {filteredLiked.map((track, index) => (
                        <TrackRow
                          key={track.id}
                          track={track}
                          staggerIndex={index}
                          isCurrent={currentTrack?.id === track.id}
                          isPlaying={isPlaying}
                          isLiked={true}
                          inRoom={Boolean(activeRoom)}
                          isLaunching={launchingTrackId === track.id}
                          onPlay={handlePlayTrack}
                          onToggleLike={handleToggleLike}
                          onAddToQueue={handleAddToQueue}
                          onDownload={handleDownload}
                          onShareToChat={activeRoom ? handleShareTrackToChat : undefined}
                          onSelectArtist={handleSelectArtist}
                        />
                      ))}
                    </div>
                  </>
                )
              )}

              {view === 'downloads' && (
                downloads.length === 0 ? (
                  <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-line bg-panel py-16 text-center">
                    <Download size={26} strokeWidth={1.5} className="text-ink-subtle" />
                    <p className="text-sm font-medium text-ink">No downloads yet</p>
                    <p className="max-w-xs text-xs text-ink-muted">
                      Click the download button on any track to save an MP3 or M4A file directly to your device.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-line rounded-xl border border-line bg-panel">
                    {downloads.map((rec) => (
                      <div
                        key={rec.id}
                        className="flex items-center gap-3 px-4 py-3 hover:bg-surface/40"
                      >
                        <button
                          type="button"
                          onClick={() => handlePlayTrack(rec.track)}
                          className="h-10 w-10 shrink-0 overflow-hidden rounded border border-line"
                        >
                          <CoverArt src={rec.track.artworkUrl} alt={rec.track.title} className="h-10 w-10" iconSize={16} />
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-ink">{rec.track.title}</p>
                          <p className="truncate text-xs text-ink-muted">
                            {rec.track.artist} · {rec.track.fileExt.toUpperCase()} ·{' '}
                            <span className="font-mono-tabular">{formatDuration(rec.track.duration)}</span> ·{' '}
                            {formatDownloadDate(rec.downloadedAt)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handlePlayTrack(rec.track)}
                            className="flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:bg-surface hover:text-ink"
                            aria-label={`Play ${rec.track.title}`}
                          >
                            <Play size={14} fill="currentColor" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownload(rec.track)}
                            className="flex h-8 items-center gap-1.5 rounded-md border border-line bg-panel px-3 text-xs font-medium text-ink hover:bg-surface whitespace-nowrap shrink-0"
                          >
                            <Download size={13} />
                            <span>Save Again</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              )}
            </div>
          )}

          {/* LISTENING HISTORY */}
          {view === 'history' && (
            <HistoryView
              records={history}
              currentTrackId={currentTrack?.id ?? null}
              likedIds={likedIds}
              onPlay={handlePlayTrack}
              onToggleLike={handleToggleLike}
              onAddToQueue={handleAddToQueue}
              onDownload={handleDownload}
              onClearHistory={() => {
                setHistory([]);
                saveHistory([]);
                showToast('Cleared listening history');
              }}
              onExplore={() => setView('discover')}
              onSelectArtist={handleSelectArtist}
            />
          )}

          {/* APP SETTINGS */}
          {view === 'settings' && (
            <SettingsView
              theme={theme}
              onChangeTheme={setTheme}
              accentTheme={accentTheme}
              onChangeAccentTheme={handleChangeAccentTheme}
              appearance={appearance}
              onChangeAppearance={handleChangeAppearance}
              onResetAppearance={handleResetAppearance}
              equalizer={equalizer}
              onChangeEqualizer={setEqualizer}
              audioQuality={audioQuality}
              onChangeAudioQuality={handleChangeAudioQuality}
              searchSource={searchSource}
              onChangeSearchSource={handleChangeSearchSource}
              autoplay={autoplay}
              onToggleAutoplay={handleToggleAutoplay}
              sleepTimerMinutes={sleepTimer.durationMinutes}
              sleepTimerRemainingSec={sleepTimerRemainingSec}
              onSetSleepTimer={handleSetSleepTimer}
              profile={profile}
              onSaveProfile={handleSaveProfile}
              volume={volume}
              isMuted={isMuted}
              onVolumeChange={handleVolumeChange}
              onToggleMute={() => setIsMuted((m) => !m)}
              likedCount={likedTracks.length}
              historyCount={history.length}
              downloadsCount={downloads.length}
              onClearHistory={() => {
                setHistory([]);
                saveHistory([]);
                showToast('Cleared listening history');
              }}
              onClearDownloads={() => {
                setDownloads([]);
                saveDownloads([]);
                showToast('Cleared download history');
              }}
              requestedDeck={requestedSettingsDeck}
            />
          )}
          </main>

          {/* Persistent Floating Liquid-Glass Audio Player */}
          <PlayerBar
            track={currentTrack}
            isPlaying={isPlaying}
            volume={volume}
            isMuted={isMuted}
            isLiked={currentTrack ? likedIds.has(currentTrack.id) : false}
            inRoom={Boolean(activeRoom)}
            roomName={activeRoom?.name}
            canControl={canControl}
            shuffle={shuffle}
            repeatMode={repeatMode}
            miniPlayerBg={appearance.miniPlayerBg}
            miniPlayerShape={appearance.miniPlayerShape}
            miniPlayerSeekRing={appearance.miniPlayerSeekRing}
            miniPlayerCompact={appearance.miniPlayerCompact}
            onTogglePlay={handleTogglePlay}
            onPrev={handlePrev}
            onNext={handleNext}
            onSeek={handleSeek}
            onVolumeChange={handleVolumeChange}
            onToggleMute={handleToggleMute}
            onToggleShuffle={handleToggleShuffle}
            onCycleRepeat={handleCycleRepeat}
            onToggleLike={handleToggleLike}
            onDownload={handleDownload}
            onResync={activeRoom ? handleResync : undefined}
            onOpenNowPlaying={handleOpenNowPlaying}
          />
        </div>

        {/* Contextual Desktop Right Panel (Queue / Chat / People) */}
        {rightPanelOpen && (
          <div className="hidden h-full shrink-0 lg:flex">
            <RightPanel
              activeTab={rightTab}
              onTabChange={(tab) => {
                setRightTab(tab);
                if (tab === 'chat') setUnreadChat(0);
              }}
              room={activeRoom}
              localQueue={soloQueue}
              suggestedTracks={autoQueueCandidates}
              currentTrack={currentTrack}
              user={profile}
              canControl={canControl}
              connectionState={connectionState}
              unreadCount={unreadChat}
              onSendChat={handleSendChat}
              onSendReaction={handleSendReaction}
              onPlayTrack={handlePlayTrack}
              onAddToQueue={handleAddToQueue}
              onUpvoteQueueItem={handleUpvoteQueueItem}
              onVoteSkip={handleVoteSkip}
              onRemoveQueueItem={handleRemoveQueueItem}
              onMoveQueueItem={handleMoveQueueItem}
              onClearQueue={handleClearQueue}
              onCopyInvite={handleCopyInvite}
              onOpenRooms={() => setView('rooms')}
              onOpenCreateRoom={() => setShowCreateRoomModal(true)}
              onOpenSearch={() => setView('search')}
              onClose={() => setRightPanelOpen(false)}
            />
          </div>
        )}

        {/* Mobile Right Panel Slide-over */}
        {mobileRightOpen && (
          <div
            className="fixed inset-0 z-40 flex justify-end bg-black/50 backdrop-blur-xs lg:hidden"
            onClick={() => setMobileRightOpen(false)}
          >
            <div
              className="h-full w-[340px] max-w-[92vw]"
              onClick={(e) => e.stopPropagation()}
            >
              <RightPanel
                activeTab={rightTab}
                onTabChange={(tab) => {
                  setRightTab(tab);
                  if (tab === 'chat') setUnreadChat(0);
                }}
                room={activeRoom}
                localQueue={soloQueue}
                suggestedTracks={autoQueueCandidates}
                currentTrack={currentTrack}
                user={profile}
                canControl={canControl}
                connectionState={connectionState}
                unreadCount={unreadChat}
                onSendChat={handleSendChat}
                onSendReaction={handleSendReaction}
                onPlayTrack={handlePlayTrack}
                onAddToQueue={handleAddToQueue}
                onUpvoteQueueItem={handleUpvoteQueueItem}
                onVoteSkip={handleVoteSkip}
                onRemoveQueueItem={handleRemoveQueueItem}
                onMoveQueueItem={handleMoveQueueItem}
                onClearQueue={handleClearQueue}
                onCopyInvite={handleCopyInvite}
                onOpenRooms={() => {
                  setMobileRightOpen(false);
                  setView('rooms');
                }}
                onOpenCreateRoom={() => {
                  setMobileRightOpen(false);
                  setShowCreateRoomModal(true);
                }}
                onOpenSearch={() => {
                  setMobileRightOpen(false);
                  setView('search');
                }}
                onClose={() => setMobileRightOpen(false)}
              />
            </div>
          </div>
        )}
      </div>

      {/* Frosted Glass Bottom Navigation Tabs: Home, Search, Playlist */}
      <BottomGlassNav
        view={view}
        likedCount={likedTracks.length}
        navStyle={appearance.bottomNavStyle}
        showLabels={appearance.showBottomNavLabels}
        onSelect={handleSelectNav}
      />

      {/* Expandable Full-Screen Now Playing View */}
      {nowPlayingMounted && currentTrack && (
        <NowPlayingOverlay
          track={currentTrack}
          isPlaying={isPlaying}
          volume={volume}
          isMuted={isMuted}
          isLiked={likedIds.has(currentTrack.id)}
          shuffle={shuffle}
          repeatMode={repeatMode}
          sleepTimerMinutes={sleepTimer.durationMinutes}
          sleepTimerRemainingSec={sleepTimerRemainingSec}
          autoplay={autoplay}
          audioQuality={audioQuality}
          theme={theme}
          accentTheme={accentTheme}
          appearance={appearance}
          room={activeRoom}
          userId={profile.id}
          canControl={canControl}
          queueCount={activeRoom ? activeRoom.queue.length : soloQueue.length}
          reactions={reactions}
          closing={!nowPlayingOpen}
          onExitComplete={handleNowPlayingExitComplete}
          onClose={handleCloseNowPlaying}
          onTogglePlay={handleTogglePlay}
          onPrev={handlePrev}
          onNext={handleNext}
          onSeek={handleSeek}
          onVolumeChange={handleVolumeChange}
          onToggleMute={handleToggleMute}
          onToggleShuffle={handleToggleShuffle}
          onCycleRepeat={handleCycleRepeat}
          onSetSleepTimer={handleSetSleepTimer}
          onToggleAutoplay={handleToggleAutoplay}
          onQueueSimilar={handleQueueSimilarNow}
          onChangeAudioQuality={handleChangeAudioQuality}
          onChangeTheme={setTheme}
          onChangeAccentTheme={handleChangeAccentTheme}
          onChangeAppearance={handleChangeAppearance}
          onOpenEqualizerSettings={handleOpenEqualizerSettings}
          onToggleLike={handleToggleLike}
          onDownload={handleDownload}
          onVoteSkip={handleVoteSkip}
          onSendReaction={handleSendReaction}
          onShareTrack={handleShareTrackToChat}
          onResync={handleResync}
          onOpenPanel={handleOpenPanelFromOverlay}
          onOpenQueue={() => setQueueOverlayOpen(true)}
          onSelectArtist={handleSelectArtist}
        />
      )}

      {/* Photo 1 Full-Screen Queue Sheet */}
      <QueueOverlay
        open={queueOverlayOpen}
        currentTrack={currentTrack}
        queue={activeRoom ? activeRoom.queue : soloQueue}
        suggestedTracks={autoQueueCandidates}
        isPlaying={isPlaying}
        canControl={canControl}
        inRoom={Boolean(activeRoom)}
        likedIds={likedIds}
        shuffle={shuffle}
        repeatMode={repeatMode}
        sleepTimerMinutes={sleepTimer.durationMinutes}
        sleepTimerRemainingSec={sleepTimerRemainingSec}
        onClose={() => setQueueOverlayOpen(false)}
        onPlayTrack={handlePlayTrack}
        onAddToQueue={handleAddToQueue}
        onRemoveQueueItem={handleRemoveQueueItem}
        onMoveQueueItem={handleMoveQueueItem}
        onClearQueue={handleClearQueue}
        onToggleLike={handleToggleLike}
        onToggleShuffle={handleToggleShuffle}
        onCycleRepeat={handleCycleRepeat}
        onSetSleepTimer={handleSetSleepTimer}
      />

      {/* Singer / Artist Profile Modal */}
      {selectedArtistName && (
        <ArtistProfileModal
          artistName={selectedArtistName}
          seedTracks={autoQueueCandidates}
          currentTrackId={currentTrack?.id ?? null}
          isPlaying={isPlaying}
          likedIds={likedIds}
          inRoom={Boolean(activeRoom)}
          launchingTrackId={launchingTrackId}
          onSelectArtist={handleSelectArtist}
          onPlayTrack={handlePlayTrack}
          onPlayAll={handlePlayArtistTracks}
          onToggleLike={handleToggleLike}
          onAddToQueue={handleAddToQueue}
          onDownload={handleDownload}
          onShareToChat={activeRoom ? handleShareTrackToChat : undefined}
          onClose={() => setSelectedArtistName(null)}
        />
      )}

      {/* Modals */}
      {showProfileModal && (
        <ProfileModal
          profile={profile}
          onSave={handleSaveProfile}
          onClose={() => setShowProfileModal(false)}
        />
      )}

      {showCreateRoomModal && (
        <CreateRoomModal
          initialTrack={currentTrack}
          defaultHostName={profile.name}
          onCreate={handleCreateRoom}
          onClose={() => setShowCreateRoomModal(false)}
        />
      )}

      {/* Subtle Toast Notification */}
      {toast && (
        <button
          type="button"
          onClick={() => setToast(null)}
          role="status"
          aria-live="polite"
          className="animate-toast-in glass-dock fixed bottom-[146px] left-1/2 z-50 max-w-[calc(100vw-2rem)] -translate-x-1/2 truncate whitespace-nowrap rounded-full px-4 py-2 text-xs font-semibold text-ink shadow-lg transition-transform active:scale-95 sm:bottom-[156px]"
        >
          {toast}
        </button>
      )}
    </div>
  );
}
