import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Disc3,
  Download,
  ExternalLink,
  Layers,
  LayoutGrid,
  MessageSquarePlus,
  Moon,
  Palette,
  RefreshCw,
  RotateCcw,
  Send,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { UserProfile } from '../types/music';
import { AVATAR_COLORS, getInitials, type ThemeMode } from '../lib/format';
import type { AudioQualityMode } from '../lib/youtube';
import {
  SLEEP_TIMER_PRESETS,
  formatSleepTimerCountdown,
  type SleepTimerMinutes,
} from '../lib/sleepTimer';
import { ACCENT_THEMES, getAccentThemeOption, type AccentThemeId } from '../lib/theme';
import {
  DEFAULT_APPEARANCE_SETTINGS,
  PALETTE_STYLE_OPTIONS,
  SLIDER_STYLE_OPTIONS,
  type AppearanceSettings,
  type ArtworkLayout,
  type ArtworkMotion,
  type BottomNavStyle,
  type CardCorners,
  type ExpandedArtworkSize,
  type ExpandedBackdrop,
  type ExpandedCorners,
  type FontFamilyMode,
  type FontScale,
  type FontWeightMode,
  type GlassIntensity,
  type ListDensity,
  type MiniPlayerBg,
  type MiniPlayerShape,
  type PaletteStyle,
  type SliderStyle,
  type UiMotion,
} from '../lib/appearance';
import { EQUALIZER_PRESETS, type EqualizerSettings } from '../lib/equalizer';
import {
  SETTINGS_DECKS,
  getAdjacentSettingsDeck,
  type SettingsDeckId,
} from '../lib/settingsDecks';
import {
  SEARCH_SOURCE_OPTIONS,
  getSearchSourceLabel,
  type SearchSource,
} from '../lib/searchSource';
import {
  APP_VERSION,
  SUPPORT_INSTAGRAM_LINE,
  SUPPORT_INSTAGRAM_URL,
  checkForAppUpdate,
  loadSavedUpdateRepo,
  saveUpdateRepo,
  type AppUpdateCheckResult,
} from '../lib/version';
import {
  fetchUserQueriesSmart,
  isNativeCapacitorApp,
  submitUserQuerySmart,
} from '../lib/mobileCatalog';
import { openExternalAppUrl } from '../lib/nativeMediaControls';
import {
  USER_QUERY_CATEGORIES,
  formatQueryTimestamp,
  getQueryCategoryLabel,
  type UserQueryCategory,
  type UserQueryRecord,
} from '../lib/userQueries';
import { EqualizerPanel } from './EqualizerPanel';

interface SettingsViewProps {
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  accentTheme: AccentThemeId;
  onChangeAccentTheme: (accent: AccentThemeId) => void;
  appearance: AppearanceSettings;
  onChangeAppearance: (patch: Partial<AppearanceSettings>) => void;
  onResetAppearance: () => void;
  equalizer: EqualizerSettings;
  onChangeEqualizer: (next: EqualizerSettings) => void;
  audioQuality: AudioQualityMode;
  onChangeAudioQuality: (mode: AudioQualityMode) => void;
  searchSource: SearchSource;
  onChangeSearchSource: (source: SearchSource) => void;
  autoplay: boolean;
  onToggleAutoplay: () => void;
  sleepTimerMinutes: SleepTimerMinutes | null;
  sleepTimerRemainingSec: number;
  onSetSleepTimer: (minutes: SleepTimerMinutes | null) => void;
  profile: UserProfile;
  onSaveProfile: (name: string, color: string) => void;
  volume: number;
  isMuted: boolean;
  onVolumeChange: (volume: number) => void;
  onToggleMute: () => void;
  likedCount: number;
  historyCount: number;
  downloadsCount: number;
  onClearHistory: () => void;
  onClearDownloads: () => void;
  requestedDeck?: { deck: SettingsDeckId; nonce: number } | null;
}

function DeckIcon({ id, size = 17 }: { id: SettingsDeckId; size?: number }) {
  switch (id) {
    case 'theme':
      return <Palette size={size} />;
    case 'players':
      return <Disc3 size={size} />;
    case 'equalizer':
      return <Sliders size={size} />;
    case 'display':
      return <LayoutGrid size={size} />;
    case 'playback':
      return <Volume2 size={size} />;
    case 'account':
      return <User size={size} />;
  }
}

export function SettingsView({
  theme,
  onChangeTheme,
  accentTheme,
  onChangeAccentTheme,
  appearance,
  onChangeAppearance,
  onResetAppearance,
  equalizer,
  onChangeEqualizer,
  audioQuality,
  onChangeAudioQuality,
  searchSource,
  onChangeSearchSource,
  autoplay,
  onToggleAutoplay,
  sleepTimerMinutes,
  sleepTimerRemainingSec,
  onSetSleepTimer,
  profile,
  onSaveProfile,
  volume,
  isMuted,
  onVolumeChange,
  onToggleMute,
  likedCount,
  historyCount,
  downloadsCount,
  onClearHistory,
  onClearDownloads,
  requestedDeck,
}: SettingsViewProps) {
  const [activeDeck, setActiveDeck] = useState<SettingsDeckId>('theme');
  const [showAllDecks, setShowAllDecks] = useState(false);
  const deckPanelRef = useRef<HTMLDivElement | null>(null);

  const [name, setName] = useState(profile.name);
  const [color, setColor] = useState(profile.color);

  const [updateRepo, setUpdateRepo] = useState(() => loadSavedUpdateRepo());
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateResult, setUpdateResult] = useState<AppUpdateCheckResult | null>(null);

  const [queryCategory, setQueryCategory] = useState<UserQueryCategory>('question');
  const [querySubject, setQuerySubject] = useState('');
  const [queryMessage, setQueryMessage] = useState('');
  const [queryContact, setQueryContact] = useState('');
  const [submittingQuery, setSubmittingQuery] = useState(false);
  const [queryError, setQueryError] = useState('');
  const [querySuccess, setQuerySuccess] = useState<UserQueryRecord | null>(null);
  const [submittedQueries, setSubmittedQueries] = useState<UserQueryRecord[]>([]);

  useEffect(() => {
    setName(profile.name);
    setColor(profile.color);
  }, [profile.name, profile.color]);

  useEffect(() => {
    let cancelled = false;
    void fetchUserQueriesSmart().then((items) => {
      if (!cancelled) setSubmittedQueries(items);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!requestedDeck) return;
    setActiveDeck(requestedDeck.deck);
    setShowAllDecks(false);
  }, [requestedDeck]);

  const dirty = name.trim() !== profile.name || color !== profile.color;
  const isDarkLike = theme === 'dark' || theme === 'oled';

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = name.trim().slice(0, 32);
    if (!cleaned) return;
    onSaveProfile(cleaned, color);
  };

  const handleOpenExternal = (e: React.MouseEvent<HTMLAnchorElement>, url: string) => {
    if (isNativeCapacitorApp()) {
      e.preventDefault();
      void openExternalAppUrl(url);
    }
  };

  const handleCheckUpdates = async () => {
    setCheckingUpdate(true);
    saveUpdateRepo(updateRepo);
    const result = await checkForAppUpdate(updateRepo, APP_VERSION);
    setUpdateResult(result);
    setCheckingUpdate(false);
  };

  const handleQuerySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setQueryError('');
    setQuerySuccess(null);
    setSubmittingQuery(true);
    try {
      const created = await submitUserQuerySmart({
        category: queryCategory,
        subject: querySubject,
        message: queryMessage,
        contact: queryContact,
        senderName: profile.name,
      });
      setSubmittedQueries((prev) => [
        created,
        ...prev.filter((item) => item.id !== created.id),
      ]);
      setQuerySuccess(created);
      setQuerySubject('');
      setQueryMessage('');
    } catch (err) {
      setQueryError(err instanceof Error ? err.message : 'Unable to send your query right now.');
    } finally {
      setSubmittingQuery(false);
    }
  };

  const isDefaultAppearance =
    appearance.glassIntensity === DEFAULT_APPEARANCE_SETTINGS.glassIntensity &&
    appearance.artworkLayout === DEFAULT_APPEARANCE_SETTINGS.artworkLayout &&
    appearance.density === DEFAULT_APPEARANCE_SETTINGS.density &&
    appearance.fontFamily === DEFAULT_APPEARANCE_SETTINGS.fontFamily &&
    appearance.fontScale === DEFAULT_APPEARANCE_SETTINGS.fontScale &&
    appearance.fontWeight === DEFAULT_APPEARANCE_SETTINGS.fontWeight &&
    appearance.cardCorners === DEFAULT_APPEARANCE_SETTINGS.cardCorners &&
    appearance.bottomNavStyle === DEFAULT_APPEARANCE_SETTINGS.bottomNavStyle &&
    appearance.showBottomNavLabels === DEFAULT_APPEARANCE_SETTINGS.showBottomNavLabels &&
    appearance.ambientGlow === DEFAULT_APPEARANCE_SETTINGS.ambientGlow &&
    appearance.reducedMotion === DEFAULT_APPEARANCE_SETTINGS.reducedMotion &&
    appearance.uiMotion === DEFAULT_APPEARANCE_SETTINGS.uiMotion &&
    appearance.artworkMotion === DEFAULT_APPEARANCE_SETTINGS.artworkMotion &&
    appearance.expandedArtworkSize === DEFAULT_APPEARANCE_SETTINGS.expandedArtworkSize &&
    appearance.expandedBackdrop === DEFAULT_APPEARANCE_SETTINGS.expandedBackdrop &&
    appearance.expandedCorners === DEFAULT_APPEARANCE_SETTINGS.expandedCorners &&
    appearance.showTechBadge === DEFAULT_APPEARANCE_SETTINGS.showTechBadge &&
    appearance.miniPlayerBg === DEFAULT_APPEARANCE_SETTINGS.miniPlayerBg &&
    appearance.miniPlayerShape === DEFAULT_APPEARANCE_SETTINGS.miniPlayerShape &&
    appearance.miniPlayerSeekRing === DEFAULT_APPEARANCE_SETTINGS.miniPlayerSeekRing &&
    appearance.miniPlayerCompact === DEFAULT_APPEARANCE_SETTINGS.miniPlayerCompact &&
    appearance.sliderStyle === DEFAULT_APPEARANCE_SETTINGS.sliderStyle &&
    appearance.paletteStyle === DEFAULT_APPEARANCE_SETTINGS.paletteStyle;

  const deckSummaries = useMemo<Record<SettingsDeckId, string>>(() => {
    const themeLabel = theme === 'oled' ? 'Pure Black' : theme === 'dark' ? 'Dark' : 'Light';
    const accentLabel = getAccentThemeOption(accentTheme).label;
    const paletteLabel =
      PALETTE_STYLE_OPTIONS.find((p) => p.id === appearance.paletteStyle)?.label ?? 'Monochrome';
    const sliderLabel =
      SLIDER_STYLE_OPTIONS.find((s) => s.id === appearance.sliderStyle)?.label ?? 'Squeezy';
    const miniBgLabel =
      appearance.miniPlayerBg === 'hd-art'
        ? 'HD Art'
        : appearance.miniPlayerBg === 'vivid-art'
          ? 'Vivid'
          : 'Glass';
    const expSizeLabel = appearance.expandedArtworkSize === 'max' ? 'XL Max' : 'Large';
    const eqPresetLabel =
      equalizer.preset === 'custom'
        ? 'Custom'
        : (EQUALIZER_PRESETS.find((p) => p.id === equalizer.preset)?.label ?? 'Flat');
    const eqSummary = equalizer.enabled ? `${eqPresetLabel} · On` : 'Off';
    const fontFamilyLabel = appearance.fontFamily === 'roboto' ? 'Roboto' : 'Phone Font';
    const fontWeightLabel =
      appearance.fontWeight === 'heavy'
        ? 'Heavy'
        : appearance.fontWeight === 'bold'
          ? 'Bold'
          : 'Medium';
    const motionLabel = appearance.reducedMotion
      ? 'Reduced'
      : appearance.uiMotion === 'smooth'
        ? 'Smooth'
        : 'Lively';
    const qualityLabel = audioQuality === 'hd' ? '320kbps HD' : '160kbps';
    const searchSourceLabel = getSearchSourceLabel(searchSource);
    const volLabel = isMuted ? 'Muted' : `${Math.round(volume * 100)}%`;

    return {
      theme: `${themeLabel} · ${paletteLabel} · ${accentLabel}`,
      players: `${miniBgLabel} · ${sliderLabel} · ${expSizeLabel}`,
      equalizer: eqSummary,
      display: `${fontFamilyLabel} ${fontWeightLabel} · ${motionLabel}`,
      playback: `${searchSourceLabel} · ${qualityLabel} · ${volLabel}`,
      account: `${profile.name} · v${APP_VERSION}`,
    };
  }, [
    accentTheme,
    appearance.expandedArtworkSize,
    appearance.fontFamily,
    appearance.fontWeight,
    appearance.miniPlayerBg,
    appearance.paletteStyle,
    appearance.reducedMotion,
    appearance.sliderStyle,
    appearance.uiMotion,
    audioQuality,
    equalizer.enabled,
    equalizer.preset,
    isMuted,
    profile.name,
    searchSource,
    theme,
    volume,
  ]);

  const showDeck = (id: SettingsDeckId) => showAllDecks || activeDeck === id;
  const prevDeckId = getAdjacentSettingsDeck(activeDeck, -1);
  const nextDeckId = getAdjacentSettingsDeck(activeDeck, 1);
  const prevDeckMeta = SETTINGS_DECKS.find((d) => d.id === prevDeckId)!;
  const nextDeckMeta = SETTINGS_DECKS.find((d) => d.id === nextDeckId)!;

  return (
    <div className="animate-view-in mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
      {/* Header + Deck Mode Switch */}
      <div className="flex flex-col gap-3 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            App Settings
          </h1>
          <p className="mt-1.5 text-sm font-medium text-ink-muted">
            Pick a category deck below to customize themes, players, sound, and account options.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAllDecks((prev) => !prev)}
          aria-pressed={showAllDecks}
          className={`flex h-9 items-center gap-1.5 self-start rounded-full border px-3.5 text-xs font-bold transition-all active:scale-95 whitespace-nowrap shrink-0 sm:self-auto ${
            showAllDecks
              ? 'border-accent bg-accent-soft text-accent'
              : 'border-line bg-panel/80 text-ink-muted hover:border-line-strong hover:text-ink'
          }`}
        >
          <Layers size={14} />
          <span>{showAllDecks ? 'Focus Single Deck' : 'Show All Decks'}</span>
        </button>
      </div>

      {/* Settings Category Decks Grid */}
      <nav
        aria-label="Settings category decks"
        className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3"
      >
        {SETTINGS_DECKS.map((deck) => {
          const isSelected = !showAllDecks && activeDeck === deck.id;
          return (
            <button
              key={deck.id}
              type="button"
              data-settings-deck={deck.id}
              aria-pressed={isSelected}
              onClick={() => {
                setActiveDeck(deck.id);
                setShowAllDecks(false);
                window.requestAnimationFrame(() => {
                  deckPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                });
              }}
              className={`group relative flex flex-col justify-between gap-2.5 rounded-2xl border p-3.5 text-left transition-all duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-accent ${
                isSelected
                  ? 'glass-dock border-accent bg-accent-soft/65 ring-1 ring-accent/35 shadow-[0_12px_28px_-12px_rgba(37,99,235,0.35)]'
                  : 'glass-dock border-line hover:border-line-strong hover:-translate-y-0.5'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
                    isSelected
                      ? 'bg-accent text-white shadow-xs'
                      : 'bg-surface text-ink-muted group-hover:text-ink'
                  }`}
                >
                  <DeckIcon id={deck.id} size={17} />
                </span>
                <ChevronRight
                  size={15}
                  className={`shrink-0 transition-transform duration-150 ${
                    isSelected
                      ? 'translate-x-0.5 text-accent'
                      : 'text-ink-subtle group-hover:translate-x-0.5 group-hover:text-ink-muted'
                  }`}
                />
              </div>

              <div className="min-w-0">
                <p
                  className={`font-display truncate text-sm font-bold tracking-tight ${
                    isSelected ? 'text-accent' : 'text-ink'
                  }`}
                >
                  {deck.title}
                </p>
                <p className="mt-0.5 truncate text-[11px] font-medium text-ink-muted">
                  {deckSummaries[deck.id]}
                </p>
              </div>
            </button>
          );
        })}
      </nav>

      {/* Active Category Deck Content (animated on deck switch) */}
      <div
        ref={deckPanelRef}
        key={showAllDecks ? 'all-decks' : activeDeck}
        className="animate-popup-in flex flex-col gap-5"
      >
        {/* DECK 1: Theme & Colors */}
        {showDeck('theme') && (
          <section
            data-deck-panel="theme"
            className="glass-dock flex flex-col gap-4 rounded-2xl p-5 sm:p-6"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-lg font-bold text-ink">Theme & Colors</h2>
                <p className="text-xs text-ink-muted">
                  Switch between Daylight, Obsidian Dark, and Pure Black OLED surfaces.
                </p>
              </div>
              <div
                role="group"
                aria-label="Theme mode"
                className="inline-flex flex-wrap items-center gap-1 rounded-full bg-surface p-1 self-start sm:self-auto"
              >
                <button
                  type="button"
                  aria-pressed={theme === 'light'}
                  onClick={() => onChangeTheme('light')}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    theme === 'light' ? 'glass-tab-active text-ink' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Sun size={13} />
                  <span>Light</span>
                </button>
                <button
                  type="button"
                  aria-pressed={theme === 'dark'}
                  onClick={() => onChangeTheme('dark')}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    theme === 'dark' ? 'glass-tab-active text-ink' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Moon size={13} />
                  <span>Dark</span>
                </button>
                <button
                  type="button"
                  aria-pressed={theme === 'oled'}
                  onClick={() => onChangeTheme('oled')}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                    theme === 'oled' ? 'glass-tab-active text-accent' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <CircleDot size={13} />
                  <span>Pure Black</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-line pt-4">
              <div>
                <p className="text-sm font-bold text-ink">Full Theme Color</p>
                <p className="text-xs text-ink-muted">
                  Sets the accent and glass palette across the app.
                </p>
              </div>
              <div
                role="group"
                aria-label="Theme color"
                className="grid grid-cols-4 gap-2 sm:max-w-[520px]"
              >
                {ACCENT_THEMES.map((option) => {
                  const selected = accentTheme === option.id;
                  const swatch = isDarkLike ? option.swatchDark : option.swatchLight;
                  const checkColor = isDarkLike ? 'text-[#0D0E10]' : 'text-white';
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => onChangeAccentTheme(option.id)}
                      aria-label={`${option.label} theme color`}
                      aria-pressed={selected}
                      title={option.label}
                      className={`flex h-9 items-center justify-center gap-2 rounded-full border px-3 text-xs font-semibold transition-all sm:justify-start ${
                        selected
                          ? 'border-accent bg-accent-soft text-accent'
                          : 'border-line bg-panel/70 text-ink-muted hover:border-line-strong hover:text-ink'
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${checkColor}`}
                        style={{ backgroundColor: swatch }}
                      >
                        {selected && <Check size={10} strokeWidth={3} />}
                      </span>
                      <span className="hidden sm:inline">{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-line pt-4">
              <div>
                <p className="text-sm font-bold text-ink">Palette Style</p>
                <p className="text-xs text-ink-muted">
                  Switch between Modern, Expressive, Monochrome, Dynamic (song artwork), Vibrant, or Pastel palettes.
                </p>
              </div>
              <div
                role="group"
                aria-label="Palette style"
                className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:max-w-[540px]"
              >
                {PALETTE_STYLE_OPTIONS.map((item: { id: PaletteStyle; label: string; description: string }) => {
                  const selected = appearance.paletteStyle === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onChangeAppearance({ paletteStyle: item.id })}
                      className={`flex flex-col items-start rounded-2xl border px-3 py-2 text-left transition-all ${
                        selected
                          ? 'border-accent bg-accent-soft text-accent'
                          : 'border-line bg-panel/70 text-ink-muted hover:border-line-strong hover:text-ink'
                      }`}
                    >
                      <span className="text-xs font-bold">{item.label}</span>
                      <span className="mt-0.5 text-[10.5px] opacity-80">{item.description}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-ink">Liquid Glass Material</p>
                <p className="text-xs text-ink-muted">
                  Adjust translucency and blur across docks and floating consoles.
                </p>
              </div>
              <div
                role="group"
                aria-label="Liquid glass intensity"
                className="inline-flex items-center gap-1 rounded-full bg-surface p-1 self-start sm:self-auto"
              >
                {([
                  { id: 'clear', label: 'Clear' },
                  { id: 'balanced', label: 'Balanced' },
                  { id: 'frosted', label: 'Frosted' },
                ] as Array<{ id: GlassIntensity; label: string }>).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={appearance.glassIntensity === item.id}
                    onClick={() => onChangeAppearance({ glassIntensity: item.id })}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      appearance.glassIntensity === item.id
                        ? 'glass-tab-active text-accent'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-ink">Ambient Color Glow</p>
                <p className="text-xs text-ink-muted">
                  Blend subtle accent lighting into the background canvas.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={appearance.ambientGlow}
                onClick={() => onChangeAppearance({ ambientGlow: !appearance.ambientGlow })}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                  appearance.ambientGlow ? 'bg-accent' : 'bg-surface-hover border border-line-strong'
                }`}
              >
                <span className="sr-only">Toggle ambient color glow</span>
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                    appearance.ambientGlow ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </section>
        )}

        {/* DECK 2: Mini Player & Expanded Player */}
        {showDeck('players') && (
          <section
            data-deck-panel="players"
            className="glass-dock flex flex-col gap-4 rounded-2xl p-5 sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-ink">
                  Mini Player & Expanded Player
                </h2>
                <p className="text-xs text-ink-muted">
                  Personalize artwork backgrounds, player proportions, rings, and visual details.
                </p>
              </div>
              <button
                type="button"
                disabled={isDefaultAppearance}
                onClick={onResetAppearance}
                className="flex h-8 items-center gap-1.5 rounded-full border border-line bg-panel/80 px-3 text-xs font-semibold text-ink-muted transition-colors hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <RotateCcw size={12} />
                <span>Reset</span>
              </button>
            </div>

            <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-ink">Mini Player Background</p>
                <p className="text-xs text-ink-muted">
                  Show HD song artwork frosted behind the mini player or pure glass.
                </p>
              </div>
              <div
                role="group"
                aria-label="Mini player background"
                className="inline-flex items-center gap-1 rounded-full bg-surface p-1 self-start sm:self-auto"
              >
                {([
                  { id: 'hd-art', label: 'HD Art' },
                  { id: 'vivid-art', label: 'Vivid Art' },
                  { id: 'glass', label: 'Glass' },
                ] as Array<{ id: MiniPlayerBg; label: string }>).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={appearance.miniPlayerBg === item.id}
                    onClick={() => onChangeAppearance({ miniPlayerBg: item.id })}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      appearance.miniPlayerBg === item.id
                        ? 'glass-tab-active text-accent'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-ink">Mini Player Shape</p>
                <p className="text-xs text-ink-muted">
                  Choose a capsule floating pill or wide rounded dock.
                </p>
              </div>
              <div
                role="group"
                aria-label="Mini player shape"
                className="inline-flex items-center gap-1 rounded-full bg-surface p-1 self-start sm:self-auto"
              >
                {([
                  { id: 'pill', label: 'Floating Pill' },
                  { id: 'docked', label: 'Rounded Dock' },
                ] as Array<{ id: MiniPlayerShape; label: string }>).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={appearance.miniPlayerShape === item.id}
                    onClick={() => onChangeAppearance({ miniPlayerShape: item.id })}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      appearance.miniPlayerShape === item.id
                        ? 'glass-tab-active text-accent'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-2">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-panel/60 px-3.5 py-2.5">
                <div>
                  <p className="text-xs font-bold text-ink">Artwork Seek Ring</p>
                  <p className="text-[11px] text-ink-muted">Interactive ring around mini cover</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={appearance.miniPlayerSeekRing}
                  onClick={() =>
                    onChangeAppearance({ miniPlayerSeekRing: !appearance.miniPlayerSeekRing })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                    appearance.miniPlayerSeekRing
                      ? 'bg-accent'
                      : 'bg-surface-hover border border-line-strong'
                  }`}
                >
                  <span className="sr-only">Toggle mini player seek ring</span>
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                      appearance.miniPlayerSeekRing ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-panel/60 px-3.5 py-2.5">
                <div>
                  <p className="text-xs font-bold text-ink">Compact Mini Bar</p>
                  <p className="text-[11px] text-ink-muted">Slimmer height on browse screens</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={appearance.miniPlayerCompact}
                  onClick={() =>
                    onChangeAppearance({ miniPlayerCompact: !appearance.miniPlayerCompact })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                    appearance.miniPlayerCompact
                      ? 'bg-accent'
                      : 'bg-surface-hover border border-line-strong'
                  }`}
                >
                  <span className="sr-only">Toggle compact mini player</span>
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                      appearance.miniPlayerCompact ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-ink">Expanded Player Layout</p>
                <p className="text-xs text-ink-muted">
                  Choose Framed studio art, Immersive edge fade, Apple Music, or Full Screen cover art.
                </p>
              </div>
              <div
                role="group"
                aria-label="Expanded player artwork layout"
                className="inline-flex flex-wrap items-center gap-1 rounded-full bg-surface p-1 self-start sm:self-auto"
              >
                {([
                  { id: 'framed', label: 'Framed' },
                  { id: 'immersive', label: 'Immersive' },
                  { id: 'apple', label: 'Apple Music' },
                  { id: 'fullscreen', label: 'Full Screen' },
                ] as Array<{ id: ArtworkLayout; label: string }>).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={appearance.artworkLayout === item.id}
                    onClick={() => onChangeAppearance({ artworkLayout: item.id })}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      appearance.artworkLayout === item.id
                        ? 'glass-tab-active text-accent'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-ink">Expanded Artwork Scale</p>
                <p className="text-xs text-ink-muted">
                  Choose large studio size or maximum oversized hero artwork.
                </p>
              </div>
              <div
                role="group"
                aria-label="Expanded artwork size"
                className="inline-flex items-center gap-1 rounded-full bg-surface p-1 self-start sm:self-auto"
              >
                {([
                  { id: 'large', label: 'Large' },
                  { id: 'max', label: 'XL Max' },
                ] as Array<{ id: ExpandedArtworkSize; label: string }>).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={appearance.expandedArtworkSize === item.id}
                    onClick={() => onChangeAppearance({ expandedArtworkSize: item.id })}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      appearance.expandedArtworkSize === item.id
                        ? 'glass-tab-active text-accent'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-ink">Expanded Backdrop & Corners</p>
                <p className="text-xs text-ink-muted">
                  Pick ambient glow, vivid color, pure black, or clean backdrop + corner radius.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Expanded player backdrop"
                  className="inline-flex items-center gap-1 rounded-full bg-surface p-1"
                >
                  {([
                    { id: 'ambient', label: 'Glow' },
                    { id: 'vivid', label: 'Vivid' },
                    { id: 'black', label: 'Black' },
                    { id: 'minimal', label: 'Clean' },
                  ] as Array<{ id: ExpandedBackdrop; label: string }>).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={appearance.expandedBackdrop === item.id}
                      onClick={() => onChangeAppearance({ expandedBackdrop: item.id })}
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-all whitespace-nowrap ${
                        appearance.expandedBackdrop === item.id
                          ? 'glass-tab-active text-accent'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div
                  role="group"
                  aria-label="Expanded artwork corners"
                  className="inline-flex items-center gap-1 rounded-full bg-surface p-1"
                >
                  {([
                    { id: 'rounded', label: 'Rounded' },
                    { id: 'sharp', label: 'Crisp' },
                  ] as Array<{ id: ExpandedCorners; label: string }>).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={appearance.expandedCorners === item.id}
                      onClick={() => onChangeAppearance({ expandedCorners: item.id })}
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-all whitespace-nowrap ${
                        appearance.expandedCorners === item.id
                          ? 'glass-tab-active text-accent'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-ink">Expanded Artwork Motion</p>
                <p className="text-xs text-ink-muted">
                  Animate album artwork with a breathing glow, spinning vinyl disc, or keep it still.
                </p>
              </div>
              <div
                role="group"
                aria-label="Expanded artwork motion"
                className="inline-flex items-center gap-1 rounded-full bg-surface p-1 self-start sm:self-auto"
              >
                {([
                  { id: 'steady', label: 'Steady' },
                  { id: 'breathe', label: 'Breathe' },
                  { id: 'vinyl', label: 'Vinyl' },
                ] as Array<{ id: ArtworkMotion; label: string }>).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={appearance.artworkMotion === item.id}
                    onClick={() => onChangeAppearance({ artworkMotion: item.id })}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      appearance.artworkMotion === item.id
                        ? 'glass-tab-active text-accent'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-line pt-4">
              <div>
                <p className="text-sm font-bold text-ink">Expanded Seek Slider Style</p>
                <p className="text-xs text-ink-muted">
                  Choose Squeezy (default), Slim, animated Wavy, Standard, or Buffer progress bar.
                </p>
              </div>
              <div
                role="group"
                aria-label="Expanded seek slider style"
                className="inline-flex flex-wrap items-center gap-1 rounded-2xl bg-surface p-1 self-start"
              >
                {SLIDER_STYLE_OPTIONS.map((item: { id: SliderStyle; label: string; description: string }) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={appearance.sliderStyle === item.id}
                    title={item.description}
                    onClick={() => onChangeAppearance({ sliderStyle: item.id })}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      appearance.sliderStyle === item.id
                        ? 'glass-tab-active text-accent'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-ink">Show Audio Quality Badge</p>
                <p className="text-xs text-ink-muted">
                  Display HD bitrate / codec label inside the expanded player console.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={appearance.showTechBadge}
                onClick={() => onChangeAppearance({ showTechBadge: !appearance.showTechBadge })}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                  appearance.showTechBadge ? 'bg-accent' : 'bg-surface-hover border border-line-strong'
                }`}
              >
                <span className="sr-only">Toggle quality badge</span>
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                    appearance.showTechBadge ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </section>
        )}

        {/* DECK 3: 5-Band Audio Equalizer */}
        {showDeck('equalizer') && (
          <div data-deck-panel="equalizer">
            <EqualizerPanel settings={equalizer} onChange={onChangeEqualizer} />
          </div>
        )}

        {/* DECK 4: UI, Display & Typography */}
        {showDeck('display') && (
          <section
            data-deck-panel="display"
            className="glass-dock flex flex-col gap-4 rounded-2xl p-5 sm:p-6"
          >
            <div>
              <h2 className="font-display text-lg font-bold text-ink">
                UI, Display & Typography
              </h2>
              <p className="text-xs text-ink-muted">
                Choose your phone font or Roboto, corner shapes, font weight, navigation dock, text scale, and list spacing.
              </p>
            </div>

            <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-ink">App Font</p>
                <p className="text-xs text-ink-muted">
                  Use your phone&apos;s system font (default) or switch to Roboto across the app.
                </p>
              </div>
              <div
                role="group"
                aria-label="App font family"
                className="inline-flex items-center gap-1 rounded-full bg-surface p-1 self-start sm:self-auto"
              >
                {([
                  { id: 'system', label: 'Phone Font' },
                  { id: 'roboto', label: 'Roboto' },
                ] as Array<{ id: FontFamilyMode; label: string }>).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={appearance.fontFamily === item.id}
                    onClick={() => onChangeAppearance({ fontFamily: item.id })}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      appearance.fontFamily === item.id
                        ? 'glass-tab-active text-accent'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-ink">Card & Artwork Corners</p>
                <p className="text-xs text-ink-muted">
                  Shape Quick Picks, genres, and track thumbnails from crisp to extra soft.
                </p>
              </div>
              <div
                role="group"
                aria-label="Card corner style"
                className="inline-flex items-center gap-1 rounded-full bg-surface p-1 self-start sm:self-auto"
              >
                {([
                  { id: 'crisp', label: 'Crisp' },
                  { id: 'rounded', label: 'Rounded' },
                  { id: 'pill', label: 'Extra Soft' },
                ] as Array<{ id: CardCorners; label: string }>).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={appearance.cardCorners === item.id}
                    onClick={() => onChangeAppearance({ cardCorners: item.id })}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      appearance.cardCorners === item.id
                        ? 'glass-tab-active text-accent'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-ink">Font Weight</p>
                <p className="text-xs text-ink-muted">
                  Tune overall typeface thickness across headings and track lists.
                </p>
              </div>
              <div
                role="group"
                aria-label="Font weight"
                className="inline-flex items-center gap-1 rounded-full bg-surface p-1 self-start sm:self-auto"
              >
                {([
                  { id: 'medium', label: 'Medium' },
                  { id: 'bold', label: 'Bold' },
                  { id: 'heavy', label: 'Heavy' },
                ] as Array<{ id: FontWeightMode; label: string }>).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={appearance.fontWeight === item.id}
                    onClick={() => onChangeAppearance({ fontWeight: item.id })}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      appearance.fontWeight === item.id
                        ? 'glass-tab-active text-accent'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-ink">Bottom Navigation Bar</p>
                <p className="text-xs text-ink-muted">
                  Switch between floating capsule dock and full-width bar.
                </p>
              </div>
              <div
                role="group"
                aria-label="Bottom navigation style"
                className="inline-flex items-center gap-1 rounded-full bg-surface p-1 self-start sm:self-auto"
              >
                {([
                  { id: 'floating', label: 'Floating Pill' },
                  { id: 'docked', label: 'Full Bar' },
                ] as Array<{ id: BottomNavStyle; label: string }>).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={appearance.bottomNavStyle === item.id}
                    onClick={() => onChangeAppearance({ bottomNavStyle: item.id })}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      appearance.bottomNavStyle === item.id
                        ? 'glass-tab-active text-accent'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-2">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-panel/60 px-3.5 py-2.5">
                <div>
                  <p className="text-xs font-bold text-ink">Navigation Labels</p>
                  <p className="text-[11px] text-ink-muted">Show text next to bottom tab icons</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={appearance.showBottomNavLabels}
                  onClick={() =>
                    onChangeAppearance({ showBottomNavLabels: !appearance.showBottomNavLabels })
                  }
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                    appearance.showBottomNavLabels
                      ? 'bg-accent'
                      : 'bg-surface-hover border border-line-strong'
                  }`}
                >
                  <span className="sr-only">Toggle navigation labels</span>
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                      appearance.showBottomNavLabels ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-panel/60 px-3.5 py-2.5">
                <div>
                  <p className="text-xs font-bold text-ink">Reduce Motion</p>
                  <p className="text-[11px] text-ink-muted">Minimize zoom and pulse animations</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={appearance.reducedMotion}
                  onClick={() => onChangeAppearance({ reducedMotion: !appearance.reducedMotion })}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                    appearance.reducedMotion
                      ? 'bg-accent'
                      : 'bg-surface-hover border border-line-strong'
                  }`}
                >
                  <span className="sr-only">Toggle reduced motion</span>
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
                      appearance.reducedMotion ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-ink">Animation Style</p>
                <p className="text-xs text-ink-muted">
                  Choose lively staggered card motion or smooth gentle transitions.
                </p>
              </div>
              <div
                role="group"
                aria-label="Animation style"
                className="inline-flex items-center gap-1 rounded-full bg-surface p-1 self-start sm:self-auto"
              >
                {([
                  { id: 'lively', label: 'Lively' },
                  { id: 'smooth', label: 'Smooth' },
                ] as Array<{ id: UiMotion; label: string }>).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={appearance.uiMotion === item.id}
                    onClick={() => onChangeAppearance({ uiMotion: item.id })}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      appearance.uiMotion === item.id
                        ? 'glass-tab-active text-accent'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-ink">Song List Density</p>
                <p className="text-xs text-ink-muted">
                  Switch between spacious rows and a compact layout showing more songs at once.
                </p>
              </div>
              <div
                role="group"
                aria-label="Song list density"
                className="inline-flex items-center gap-1 rounded-full bg-surface p-1 self-start sm:self-auto"
              >
                {([
                  { id: 'comfortable', label: 'Comfortable' },
                  { id: 'compact', label: 'Compact' },
                ] as Array<{ id: ListDensity; label: string }>).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={appearance.density === item.id}
                    onClick={() => onChangeAppearance({ density: item.id })}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      appearance.density === item.id
                        ? 'glass-tab-active text-accent'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-bold text-ink">Text Size</p>
                <p className="text-xs text-ink-muted">
                  Scale app typography for easier reading or a tighter dashboard feel.
                </p>
              </div>
              <div
                role="group"
                aria-label="Text size"
                className="inline-flex items-center gap-1 rounded-full bg-surface p-1 self-start sm:self-auto"
              >
                {([
                  { id: 'compact', label: 'Small' },
                  { id: 'default', label: 'Default' },
                  { id: 'large', label: 'Large' },
                ] as Array<{ id: FontScale; label: string }>).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={appearance.fontScale === item.id}
                    onClick={() => onChangeAppearance({ fontScale: item.id })}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      appearance.fontScale === item.id
                        ? 'glass-tab-active text-accent'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* DECK 5: Playback & Local Library */}
        {showDeck('playback') && (
          <div data-deck-panel="playback" className="flex flex-col gap-5">
            <section className="glass-dock flex flex-col gap-4 rounded-2xl p-5 sm:p-6">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-ink">Playback & Streaming</h2>
                  <p className="text-xs text-ink-muted">Default output level, quality, sleep timer & auto-queue.</p>
                </div>
                <span className="font-mono-tabular text-sm font-bold text-ink">
                  {isMuted ? 'Muted' : `${Math.round(volume * 100)}%`}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-label={isMuted || volume === 0 ? 'Unmute' : 'Mute'}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-panel/80 text-ink hover:bg-surface"
                >
                  {isMuted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => onVolumeChange(Number(e.target.value))}
                  aria-label="Default volume"
                  className="studio-slider flex-1"
                />
              </div>

              <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-ink">Streaming Audio Quality</p>
                  <p className="text-xs text-ink-muted">
                    Stream tracks at 320kbps HD or 160kbps Auto bitrate.
                  </p>
                </div>
                <div className="inline-flex items-center gap-1 rounded-full bg-surface p-1 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => onChangeAudioQuality('hd')}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      audioQuality === 'hd' ? 'glass-tab-active text-accent' : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    HD 320kbps
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeAudioQuality('auto')}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      audioQuality === 'auto' ? 'glass-tab-active text-ink' : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    Auto 160kbps
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-3 border-t border-line pt-4">
                <div>
                  <p className="text-sm font-bold text-ink">Search Source</p>
                  <p className="text-xs text-ink-muted">
                    YT Music is the default and main catalog. Change search source here anytime.
                  </p>
                </div>
                <div
                  role="group"
                  aria-label="Default search source"
                  className="inline-flex flex-wrap items-center gap-1 rounded-2xl bg-surface p-1 self-start"
                >
                  {SEARCH_SOURCE_OPTIONS.map((opt) => {
                    const selected = searchSource === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => onChangeSearchSource(opt.id)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                          selected
                            ? 'glass-tab-active text-accent'
                            : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {opt.badge ? `${opt.label} (${opt.badge})` : opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-ink">Sleep Timer</p>
                  <p className="text-xs text-ink-muted">
                    {sleepTimerMinutes !== null && sleepTimerRemainingSec > 0 ? (
                      <>
                        Playback will pause automatically in{' '}
                        <span className="font-mono-tabular font-bold text-accent">
                          {formatSleepTimerCountdown(sleepTimerRemainingSec)}
                        </span>
                        .
                      </>
                    ) : (
                      'Automatically pause music after a set duration.'
                    )}
                  </p>
                </div>
                <div
                  role="group"
                  aria-label="Sleep timer duration"
                  className="inline-flex flex-wrap items-center gap-1 rounded-full bg-surface p-1 self-start sm:self-auto"
                >
                  <button
                    type="button"
                    aria-pressed={sleepTimerMinutes === null || sleepTimerRemainingSec <= 0}
                    onClick={() => onSetSleepTimer(null)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                      sleepTimerMinutes === null || sleepTimerRemainingSec <= 0
                        ? 'glass-tab-active text-ink'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    Off
                  </button>
                  {SLEEP_TIMER_PRESETS.map((minutes) => {
                    const active = sleepTimerMinutes === minutes && sleepTimerRemainingSec > 0;
                    return (
                      <button
                        key={minutes}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onSetSleepTimer(minutes)}
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                          active ? 'glass-tab-active text-accent' : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {minutes}m
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-ink">Auto-Queue Similar Music</p>
                  <p className="text-xs text-ink-muted">
                    Automatically add matching songs to your queue when playing solo.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoplay}
                  onClick={onToggleAutoplay}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                    autoplay ? 'bg-accent' : 'bg-surface-hover border border-line-strong'
                  }`}
                >
                  <span className="sr-only">Toggle auto-queue similar music</span>
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                      autoplay ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </section>

            {/* Local Data */}
            <section className="glass-dock flex flex-col divide-y divide-line rounded-2xl px-5 sm:px-6">
              <div className="flex items-center justify-between gap-4 py-4">
                <div>
                  <p className="text-sm font-bold text-ink">Liked Songs</p>
                  <p className="text-xs text-ink-muted">
                    <span className="font-mono-tabular font-bold">{likedCount}</span> saved in your Playlist library
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 py-4">
                <div>
                  <p className="text-sm font-bold text-ink">Listening History</p>
                  <p className="text-xs text-ink-muted">
                    <span className="font-mono-tabular font-bold">{historyCount}</span> recently played tracks
                  </p>
                </div>
                <button
                  type="button"
                  disabled={historyCount === 0}
                  onClick={onClearHistory}
                  className="flex h-8 items-center gap-1.5 rounded-lg border border-line bg-panel/80 px-3 text-xs font-semibold text-ink-muted transition-colors hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <Trash2 size={13} />
                  <span>Clear</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 py-4">
                <div>
                  <p className="text-sm font-bold text-ink">Download Records</p>
                  <p className="text-xs text-ink-muted">
                    <span className="font-mono-tabular font-bold">{downloadsCount}</span> downloads logged
                  </p>
                </div>
                <button
                  type="button"
                  disabled={downloadsCount === 0}
                  onClick={onClearDownloads}
                  className="flex h-8 items-center gap-1.5 rounded-lg border border-line bg-panel/80 px-3 text-xs font-semibold text-ink-muted transition-colors hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  <Trash2 size={13} />
                  <span>Clear</span>
                </button>
              </div>
            </section>
          </div>
        )}

        {/* DECK 6: Profile, Updates & Support */}
        {showDeck('account') && (
          <div data-deck-panel="account" className="flex flex-col gap-5">
            <form
              onSubmit={handleProfileSubmit}
              className="glass-dock flex flex-col gap-5 rounded-2xl p-5 sm:p-6"
            >
              <div className="flex items-center gap-3.5">
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white shadow-sm"
                  style={{ backgroundColor: color }}
                >
                  {getInitials(name || profile.name)}
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-ink">Listener Profile</h2>
                  <p className="text-xs text-ink-muted">
                    Shown to friends inside listening rooms and live chat.
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="settings-profile-name" className="text-xs font-semibold text-ink-muted">
                  Display name
                </label>
                <input
                  id="settings-profile-name"
                  type="text"
                  maxLength={32}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your listener name"
                  className="max-w-sm rounded-lg border border-line bg-panel/80 px-3.5 py-2 text-sm font-medium text-ink placeholder-ink-subtle focus:border-accent focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-ink-muted">Avatar accent color</span>
                <div className="flex flex-wrap gap-2">
                  {AVATAR_COLORS.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => setColor(swatch)}
                      aria-label={`Select color ${swatch}`}
                      className={`h-8 w-8 rounded-full transition-transform ${
                        color === swatch
                          ? 'scale-110 ring-2 ring-ink ring-offset-2 ring-offset-panel'
                          : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: swatch }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!dirty || !name.trim()}
                  className="rounded-lg bg-accent px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Save Profile
                </button>
              </div>
            </form>

            {/* Ask Anything, Query & Complaint Box */}
            <section
              id="settings-queries"
              className="glass-dock flex flex-col gap-4 rounded-2xl p-5 sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <MessageSquarePlus size={18} />
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-bold text-ink">
                      Ask Anything & Complaints
                    </h2>
                    <p className="text-xs text-ink-muted">
                      Send questions, complaints, bug reports, or song requests directly from settings.
                    </p>
                  </div>
                </div>
              </div>

              <form onSubmit={(e) => void handleQuerySubmit(e)} className="flex flex-col gap-3.5">
                <div
                  role="group"
                  aria-label="Query type"
                  className="inline-flex flex-wrap items-center gap-1 self-start rounded-full bg-surface p-1"
                >
                  {USER_QUERY_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      aria-pressed={queryCategory === cat.id}
                      onClick={() => {
                        setQueryCategory(cat.id);
                        setQueryError('');
                      }}
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
                        queryCategory === cat.id
                          ? 'glass-tab-active text-accent'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="settings-query-subject" className="text-xs font-semibold text-ink-muted">
                      Subject (optional)
                    </label>
                    <input
                      id="settings-query-subject"
                      type="text"
                      maxLength={120}
                      value={querySubject}
                      onChange={(e) => setQuerySubject(e.target.value)}
                      placeholder="Short title or topic"
                      className="rounded-lg border border-line bg-panel/80 px-3.5 py-2 text-xs font-semibold text-ink placeholder-ink-subtle focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="settings-query-contact" className="text-xs font-semibold text-ink-muted">
                      Email or Instagram handle (optional)
                    </label>
                    <input
                      id="settings-query-contact"
                      type="text"
                      maxLength={120}
                      value={queryContact}
                      onChange={(e) => setQueryContact(e.target.value)}
                      placeholder="For follow-up reply"
                      className="rounded-lg border border-line bg-panel/80 px-3.5 py-2 text-xs font-semibold text-ink placeholder-ink-subtle focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="settings-query-message" className="text-xs font-semibold text-ink-muted">
                    Your message
                  </label>
                  <textarea
                    id="settings-query-message"
                    rows={3}
                    maxLength={1000}
                    value={queryMessage}
                    onChange={(e) => {
                      setQueryMessage(e.target.value);
                      if (queryError) setQueryError('');
                    }}
                    placeholder={
                      USER_QUERY_CATEGORIES.find((c) => c.id === queryCategory)?.placeholder ||
                      'Write your question or complaint here…'
                    }
                    className="w-full resize-y rounded-xl border border-line bg-panel/80 px-3.5 py-2.5 text-sm font-medium text-ink placeholder-ink-subtle focus:border-accent focus:outline-none"
                  />
                </div>

                {queryError && (
                  <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                    {queryError}
                  </p>
                )}

                {querySuccess && (
                  <div
                    role="status"
                    className="flex items-center gap-2 rounded-xl border border-accent/35 bg-accent-soft px-3.5 py-2.5 text-xs font-bold text-ink"
                  >
                    <CheckCircle2 size={15} className="shrink-0 text-accent" />
                    <span>
                      Submitted cleanly · Ticket{' '}
                      <span className="font-mono-tabular text-accent">{querySuccess.ticketCode}</span>
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono-tabular text-[11px] font-medium text-ink-subtle">
                    {queryMessage.trim().length}/1000
                  </span>
                  <button
                    type="submit"
                    disabled={submittingQuery || queryMessage.trim().length < 5}
                    className="inline-flex h-9 items-center gap-2 rounded-full bg-accent px-4 text-xs font-bold text-white shadow-sm transition-all hover:bg-accent-hover active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
                  >
                    <Send size={13} />
                    <span>{submittingQuery ? 'Sending…' : 'Send Query'}</span>
                  </button>
                </div>
              </form>

              {submittedQueries.length > 0 && (
                <div className="space-y-2.5 border-t border-line pt-4">
                  <p className="text-xs font-bold text-ink-muted">
                    Submitted Queries ({submittedQueries.length})
                  </p>
                  <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel/60">
                    {submittedQueries.slice(0, 8).map((item) => (
                      <div key={item.id} className="flex flex-col gap-1 px-3.5 py-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-ink-muted">
                          <span className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-accent">
                              {getQueryCategoryLabel(item.category)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-tabular">{item.ticketCode}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatQueryTimestamp(item.createdAt)}</span>
                          </span>
                          <span className="font-bold text-ink-subtle">
                            {item.status === 'received' ? 'Received' : 'Saved'}
                          </span>
                        </div>
                        <p className="text-xs font-bold text-ink">{item.subject}</p>
                        <p className="text-xs font-medium leading-relaxed text-ink-muted">
                          {item.message}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* App Version & Update Checker */}
            <section className="glass-dock flex flex-col gap-4 rounded-2xl p-5 sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-lg font-bold text-ink">App Updates</h2>
                    <span className="font-mono-tabular text-xs font-bold text-accent">
                      v{APP_VERSION}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Check GitHub Releases to verify if your Mplay build is up to date.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCheckUpdates()}
                  disabled={checkingUpdate}
                  className="flex h-9 items-center justify-center gap-2 rounded-full bg-accent px-4 text-xs font-bold text-white shadow-sm transition-all hover:bg-accent-hover active:scale-95 disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <RefreshCw size={13} className={checkingUpdate ? 'animate-spin' : ''} />
                  <span>{checkingUpdate ? 'Checking…' : 'Check for Updates'}</span>
                </button>
              </div>

              <div className="flex flex-col gap-1.5 border-t border-line pt-3.5">
                <label htmlFor="settings-update-repo" className="text-xs font-semibold text-ink-muted">
                  Release repository (owner/repo)
                </label>
                <input
                  id="settings-update-repo"
                  type="text"
                  value={updateRepo}
                  onChange={(e) => {
                    setUpdateRepo(e.target.value);
                    saveUpdateRepo(e.target.value);
                  }}
                  placeholder="username/mplay"
                  className="max-w-sm rounded-lg border border-line bg-panel/80 px-3.5 py-2 text-xs font-semibold text-ink placeholder-ink-subtle focus:border-accent focus:outline-none"
                />
              </div>

              {updateResult && (
                <div
                  role="status"
                  className={`flex flex-col gap-2 rounded-xl border p-3.5 text-xs ${
                    updateResult.status === 'update-available'
                      ? 'border-accent/40 bg-accent-soft text-ink'
                      : 'border-line bg-panel/75 text-ink'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {updateResult.status === 'update-available' ? (
                      <Sparkles size={15} className="mt-0.5 shrink-0 text-accent" />
                    ) : (
                      <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-accent" />
                    )}
                    <p className="font-bold leading-snug">{updateResult.message}</p>
                  </div>
                  {(updateResult.apkUrl || updateResult.releaseUrl) && (
                    <div className="flex flex-wrap items-center gap-2 pl-6">
                      {updateResult.apkUrl && (
                        <a
                          href={updateResult.apkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => handleOpenExternal(e, updateResult.apkUrl!)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-[11px] font-bold text-white hover:bg-accent-hover"
                        >
                          <Download size={12} />
                          <span>Download APK</span>
                        </a>
                      )}
                      {updateResult.releaseUrl && (
                        <a
                          href={updateResult.releaseUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => handleOpenExternal(e, updateResult.releaseUrl!)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-3 py-1 text-[11px] font-bold text-ink hover:bg-surface"
                        >
                          <ExternalLink size={12} />
                          <span>View Release</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {/* Quick Prev / Next Deck Pager (when viewing one deck at a time) */}
      {!showAllDecks && (
        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => setActiveDeck(prevDeckId)}
            className="flex h-9 items-center gap-1.5 rounded-full border border-line bg-panel/75 px-3.5 text-xs font-semibold text-ink-muted transition-all hover:border-line-strong hover:text-ink active:scale-95"
          >
            <ChevronLeft size={14} />
            <span className="truncate">{prevDeckMeta.title}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveDeck(nextDeckId)}
            className="flex h-9 items-center gap-1.5 rounded-full border border-line bg-panel/75 px-3.5 text-xs font-semibold text-ink-muted transition-all hover:border-line-strong hover:text-ink active:scale-95"
          >
            <span className="truncate">{nextDeckMeta.title}</span>
            <ChevronRight size={14} />
          </button>
        </div>
      )}

      {/* Support Link Footer */}
      <footer className="glass-dock flex flex-col items-center justify-center gap-2 rounded-2xl px-5 py-5 text-center">
        <a
          href={SUPPORT_INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => handleOpenExternal(e, SUPPORT_INSTAGRAM_URL)}
          className="inline-flex flex-wrap items-center justify-center gap-1.5 text-xs font-bold text-ink underline decoration-accent/45 underline-offset-4 transition-colors hover:text-accent break-all"
        >
          <span>{SUPPORT_INSTAGRAM_LINE}</span>
          <ExternalLink size={13} className="shrink-0 text-accent" />
        </a>
        <p className="text-[11px] font-medium text-ink-muted">
          Tap to message on Instagram for help, feedback, or feature requests.
        </p>
      </footer>
    </div>
  );
}
