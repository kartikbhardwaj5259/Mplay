import { useEffect, useState } from 'react';
import { Check, Moon, RotateCcw, Sun, Trash2, Volume2, VolumeX } from 'lucide-react';
import type { UserProfile } from '../types/music';
import { AVATAR_COLORS, getInitials, type ThemeMode } from '../lib/format';
import type { AudioQualityMode } from '../lib/youtube';
import {
  SLEEP_TIMER_PRESETS,
  formatSleepTimerCountdown,
  type SleepTimerMinutes,
} from '../lib/sleepTimer';
import { ACCENT_THEMES, type AccentThemeId } from '../lib/theme';
import {
  DEFAULT_APPEARANCE_SETTINGS,
  type AppearanceSettings,
  type ArtworkLayout,
  type FontScale,
  type GlassIntensity,
  type ListDensity,
} from '../lib/appearance';

interface SettingsViewProps {
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  accentTheme: AccentThemeId;
  onChangeAccentTheme: (accent: AccentThemeId) => void;
  appearance: AppearanceSettings;
  onChangeAppearance: (patch: Partial<AppearanceSettings>) => void;
  onResetAppearance: () => void;
  audioQuality: AudioQualityMode;
  onChangeAudioQuality: (mode: AudioQualityMode) => void;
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
}

export function SettingsView({
  theme,
  onChangeTheme,
  accentTheme,
  onChangeAccentTheme,
  appearance,
  onChangeAppearance,
  onResetAppearance,
  audioQuality,
  onChangeAudioQuality,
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
}: SettingsViewProps) {
  const [name, setName] = useState(profile.name);
  const [color, setColor] = useState(profile.color);

  useEffect(() => {
    setName(profile.name);
    setColor(profile.color);
  }, [profile.name, profile.color]);

  const dirty = name.trim() !== profile.name || color !== profile.color;

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = name.trim().slice(0, 32);
    if (!cleaned) return;
    onSaveProfile(cleaned, color);
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-7 px-4 py-7 sm:px-6 lg:px-8">
      <div className="border-b border-line pb-5">
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          App Settings
        </h1>
        <p className="mt-1.5 text-sm text-ink-muted">
          Customize your listening theme, profile identity, audio level, and saved device data.
        </p>
      </div>

      {/* Appearance */}
      <section className="glass-dock flex flex-col gap-4 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">Appearance</h2>
            <p className="text-xs text-ink-muted">
              Choose between frosted daylight glass and obsidian dark glass.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 rounded-full bg-surface p-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onChangeTheme('light')}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                theme === 'light' ? 'glass-tab-active text-ink' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Sun size={13} />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTheme('dark')}
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                theme === 'dark' ? 'glass-tab-active text-ink' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Moon size={13} />
              <span>Dark</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-line pt-4">
          <div>
            <p className="text-sm font-medium text-ink">Full Theme Color</p>
            <p className="text-xs text-ink-muted">
              Replaces the background, cards, and glass bars with your chosen color palette.
            </p>
          </div>
          <div
            role="group"
            aria-label="Theme color"
            className="grid grid-cols-4 gap-2 sm:max-w-[520px]"
          >
            {ACCENT_THEMES.map((option) => {
              const selected = accentTheme === option.id;
              const swatch = theme === 'dark' ? option.swatchDark : option.swatchLight;
              const checkColor = theme === 'dark' ? 'text-[#0D0E10]' : 'text-white';
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onChangeAccentTheme(option.id)}
                  aria-label={`${option.label} theme color`}
                  aria-pressed={selected}
                  title={option.label}
                  className={`flex h-9 items-center justify-center gap-2 rounded-full border px-3 text-xs font-medium transition-all sm:justify-start ${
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

        {/* Liquid Glass Intensity */}
        <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-ink">Liquid Glass Material</p>
            <p className="text-xs text-ink-muted">
              Adjust translucency and blur across the mini player and expanded console.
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
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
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

        {/* Expanded Player Artwork Layout */}
        <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-ink">Expanded Player Artwork</p>
            <p className="text-xs text-ink-muted">
              Display song artwork edge-to-edge or inside a floating glass frame.
            </p>
          </div>
          <div
            role="group"
            aria-label="Expanded player artwork style"
            className="inline-flex items-center gap-1 rounded-full bg-surface p-1 self-start sm:self-auto"
          >
            {([
              { id: 'fullscreen', label: 'Full Screen' },
              { id: 'framed', label: 'Framed' },
            ] as Array<{ id: ArtworkLayout; label: string }>).map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={appearance.artworkLayout === item.id}
                onClick={() => onChangeAppearance({ artworkLayout: item.id })}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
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
      </section>

      {/* Personalization */}
      <section className="glass-dock flex flex-col gap-4 rounded-2xl p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">Personalization</h2>
            <p className="text-xs text-ink-muted">
              Tailor list spacing, text readability, and motion comfort to match your style.
            </p>
          </div>
          <button
            type="button"
            disabled={
              appearance.glassIntensity === DEFAULT_APPEARANCE_SETTINGS.glassIntensity &&
              appearance.artworkLayout === DEFAULT_APPEARANCE_SETTINGS.artworkLayout &&
              appearance.density === DEFAULT_APPEARANCE_SETTINGS.density &&
              appearance.fontScale === DEFAULT_APPEARANCE_SETTINGS.fontScale &&
              appearance.reducedMotion === DEFAULT_APPEARANCE_SETTINGS.reducedMotion
            }
            onClick={onResetAppearance}
            className="flex h-8 items-center gap-1.5 rounded-full border border-line bg-panel/80 px-3 text-xs font-medium text-ink-muted transition-colors hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <RotateCcw size={12} />
            <span>Reset</span>
          </button>
        </div>

        <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-ink">Song List Density</p>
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
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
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
            <p className="text-sm font-medium text-ink">Text Size</p>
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
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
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

        <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-ink">Reduce Motion</p>
            <p className="text-xs text-ink-muted">
              Minimize pulsing indicators, zoom transitions, and floating motion effects.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={appearance.reducedMotion}
            onClick={() => onChangeAppearance({ reducedMotion: !appearance.reducedMotion })}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
              appearance.reducedMotion ? 'bg-accent' : 'bg-surface-hover border border-line-strong'
            }`}
          >
            <span className="sr-only">Toggle reduced motion</span>
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                appearance.reducedMotion ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Listener Profile */}
      <form
        onSubmit={handleProfileSubmit}
        className="glass-dock flex flex-col gap-5 rounded-2xl p-5 sm:p-6"
      >
        <div className="flex items-center gap-3.5">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white shadow-sm"
            style={{ backgroundColor: color }}
          >
            {getInitials(name || profile.name)}
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">Listener Profile</h2>
            <p className="text-xs text-ink-muted">
              Shown to friends inside listening rooms and live chat.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="settings-profile-name" className="text-xs font-medium text-ink-muted">
            Display name
          </label>
          <input
            id="settings-profile-name"
            type="text"
            maxLength={32}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your listener name"
            className="max-w-sm rounded-lg border border-line bg-panel/80 px-3.5 py-2 text-sm text-ink placeholder-ink-subtle focus:border-accent focus:outline-none"
          />
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-ink-muted">Avatar accent color</span>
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
            className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            Save Profile
          </button>
        </div>
      </form>

      {/* Audio Level */}
      <section className="glass-dock flex flex-col gap-4 rounded-2xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-ink">Playback Volume</h2>
            <p className="text-xs text-ink-muted">Default output level for tracks and rooms.</p>
          </div>
          <span className="font-mono-tabular text-sm font-semibold text-ink">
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
            <p className="text-sm font-medium text-ink">Streaming Audio Quality</p>
            <p className="text-xs text-ink-muted">
              Stream Indian & global tracks at 320kbps HD or 160kbps Auto bitrate.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 rounded-full bg-surface p-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onChangeAudioQuality('hd')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                audioQuality === 'hd' ? 'glass-tab-active text-accent' : 'text-ink-muted hover:text-ink'
              }`}
            >
              HD 320kbps
            </button>
            <button
              type="button"
              onClick={() => onChangeAudioQuality('auto')}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
                audioQuality === 'auto' ? 'glass-tab-active text-ink' : 'text-ink-muted hover:text-ink'
              }`}
            >
              Auto 160kbps
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-ink">Sleep Timer</p>
            <p className="text-xs text-ink-muted">
              {sleepTimerMinutes !== null && sleepTimerRemainingSec > 0 ? (
                <>
                  Playback will pause automatically in{' '}
                  <span className="font-mono-tabular font-semibold text-accent">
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
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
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
                  className={`rounded-full px-3 py-1.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${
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
            <p className="text-sm font-medium text-ink">Auto-Queue Similar Music</p>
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
            <p className="text-sm font-medium text-ink">Liked Songs</p>
            <p className="text-xs text-ink-muted">
              <span className="font-mono-tabular">{likedCount}</span> saved in your Playlist library
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 py-4">
          <div>
            <p className="text-sm font-medium text-ink">Listening History</p>
            <p className="text-xs text-ink-muted">
              <span className="font-mono-tabular">{historyCount}</span> recently played tracks
            </p>
          </div>
          <button
            type="button"
            disabled={historyCount === 0}
            onClick={onClearHistory}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-line bg-panel/80 px-3 text-xs font-medium text-ink-muted transition-colors hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Trash2 size={13} />
            <span>Clear</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 py-4">
          <div>
            <p className="text-sm font-medium text-ink">Download Records</p>
            <p className="text-xs text-ink-muted">
              <span className="font-mono-tabular">{downloadsCount}</span> downloads logged
            </p>
          </div>
          <button
            type="button"
            disabled={downloadsCount === 0}
            onClick={onClearDownloads}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-line bg-panel/80 px-3 text-xs font-medium text-ink-muted transition-colors hover:bg-surface hover:text-ink disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Trash2 size={13} />
            <span>Clear</span>
          </button>
        </div>
      </section>
    </div>
  );
}
