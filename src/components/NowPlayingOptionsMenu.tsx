import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ListPlus,
  MoreVertical,
  Sliders,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { ACCENT_THEMES, type AccentThemeId } from '../lib/theme';
import type { AudioQualityMode } from '../lib/youtube';
import type { ThemeMode } from '../lib/format';
import {
  PALETTE_STYLE_OPTIONS,
  SLIDER_STYLE_OPTIONS,
  type AppearanceSettings,
  type ArtworkLayout,
  type ArtworkMotion,
  type ExpandedArtworkSize,
  type ExpandedBackdrop,
} from '../lib/appearance';

interface NowPlayingOptionsMenuProps {
  inRoom: boolean;
  autoplay: boolean;
  audioQuality: AudioQualityMode;
  theme: ThemeMode;
  accentTheme: AccentThemeId;
  appearance: AppearanceSettings;
  triggerVariant?: 'pill' | 'circle';
  circleSize?: 'md' | 'sm';
  menuPlacement?: 'top' | 'bottom';
  onToggleAutoplay: () => void;
  onQueueSimilar: () => void;
  onChangeAudioQuality: (mode: AudioQualityMode) => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangeAccentTheme: (accent: AccentThemeId) => void;
  onChangeAppearance: (patch: Partial<AppearanceSettings>) => void;
  onOpenEqualizerSettings: () => void;
}

export function NowPlayingOptionsMenu({
  inRoom,
  autoplay,
  audioQuality,
  theme,
  accentTheme,
  appearance,
  triggerVariant = 'pill',
  circleSize = 'md',
  menuPlacement = 'top',
  onToggleAutoplay,
  onQueueSimilar,
  onChangeAudioQuality,
  onChangeTheme,
  onChangeAccentTheme,
  onChangeAppearance,
  onOpenEqualizerSettings,
}: NowPlayingOptionsMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const isDarkLike = theme === 'dark' || theme === 'oled';

  return (
    <div ref={containerRef} className="relative shrink-0">
      {triggerVariant === 'circle' ? (
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label="More playback and player customization options"
          title="Customize & options"
          className={`flex ${
            circleSize === 'sm' ? 'h-10 w-10' : 'h-12 w-12'
          } items-center justify-center rounded-full border backdrop-blur-md transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-white ${
            open
              ? 'border-white/40 bg-white/25 text-white'
              : 'border-white/15 bg-white/14 text-white hover:bg-white/22'
          }`}
        >
          <MoreVertical size={circleSize === 'sm' ? 18 : 20} />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label="More playback and player customization options"
          title="Customize & options"
          className={`flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-all active:scale-95 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-accent ${
            open
              ? 'border-accent/40 bg-accent-soft text-accent'
              : 'border-line bg-panel text-ink-muted hover:bg-surface-hover hover:text-ink'
          }`}
        >
          <SlidersHorizontal size={14} />
          <span className="hidden sm:inline">Options</span>
        </button>
      )}

      {open && (
        <div
          role="menu"
          aria-label="Playback and player customization options"
          className={`animate-popup-in absolute right-0 z-50 w-[296px] overflow-y-auto rounded-2xl border border-line-strong bg-panel p-3.5 shadow-2xl ${
            menuPlacement === 'bottom'
              ? 'top-full mt-2 max-h-[58dvh]'
              : 'bottom-full mb-3 max-h-[75dvh]'
          }`}
        >
          {/* Auto-Queue & Smart Add */}
          {!inRoom && (
            <div className="flex flex-col gap-1 border-b border-line pb-2.5">
              <p className="px-1 pb-0.5 text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
                Queue
              </p>
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={autoplay}
                onClick={onToggleAutoplay}
                className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-xs font-semibold text-ink transition-colors hover:bg-surface"
              >
                <span className="flex items-center gap-2">
                  <Sparkles size={14} className={autoplay ? 'text-accent' : 'text-ink-subtle'} />
                  <span>Auto-queue related</span>
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    autoplay ? 'bg-accent-soft text-accent' : 'bg-surface text-ink-subtle'
                  }`}
                >
                  {autoplay ? 'On' : 'Off'}
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onQueueSimilar();
                  setOpen(false);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-semibold text-ink transition-colors hover:bg-surface"
              >
                <ListPlus size={14} className="text-ink-muted" />
                <span>Add related songs to queue</span>
              </button>
            </div>
          )}

          {/* Expanded Player Style */}
          <div className={`flex flex-col gap-2 py-2.5 ${!inRoom ? '' : 'pt-0.5'} border-b border-line`}>
            <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
              Expanded Player Style
            </p>
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-surface p-1">
              {([
                { id: 'framed', label: 'Framed' },
                { id: 'immersive', label: 'Immersive' },
                { id: 'apple', label: 'Apple Music' },
                { id: 'fullscreen', label: 'Full Screen' },
              ] as Array<{ id: ArtworkLayout; label: string }>).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={appearance.artworkLayout === opt.id}
                  onClick={() => onChangeAppearance({ artworkLayout: opt.id })}
                  className={`rounded-xl px-2 py-1.5 text-[11px] font-semibold transition-all whitespace-nowrap ${
                    appearance.artworkLayout === opt.id
                      ? 'glass-tab-active text-accent'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1 rounded-full bg-surface p-1">
              {([
                { id: 'large', label: 'Large Art' },
                { id: 'max', label: 'XL Max Art' },
              ] as Array<{ id: ExpandedArtworkSize; label: string }>).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={appearance.expandedArtworkSize === opt.id}
                  onClick={() => onChangeAppearance({ expandedArtworkSize: opt.id })}
                  className={`rounded-full px-2 py-1 text-[11px] font-semibold transition-all ${
                    appearance.expandedArtworkSize === opt.id
                      ? 'glass-tab-active text-accent'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-4 gap-1 rounded-full bg-surface p-1">
              {([
                { id: 'ambient', label: 'Glow' },
                { id: 'vivid', label: 'Vivid' },
                { id: 'black', label: 'Black' },
                { id: 'minimal', label: 'Clean' },
              ] as Array<{ id: ExpandedBackdrop; label: string }>).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={appearance.expandedBackdrop === opt.id}
                  onClick={() => onChangeAppearance({ expandedBackdrop: opt.id })}
                  className={`rounded-full px-1.5 py-1 text-[10.5px] font-semibold transition-all ${
                    appearance.expandedBackdrop === opt.id
                      ? 'glass-tab-active text-accent'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-full bg-surface p-1">
              {([
                { id: 'steady', label: 'Steady' },
                { id: 'breathe', label: 'Breathe' },
                { id: 'vinyl', label: 'Vinyl' },
              ] as Array<{ id: ArtworkMotion; label: string }>).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={appearance.artworkMotion === opt.id}
                  onClick={() => onChangeAppearance({ artworkMotion: opt.id })}
                  className={`rounded-full px-2 py-1 text-[10.5px] font-semibold transition-all ${
                    appearance.artworkMotion === opt.id
                      ? 'glass-tab-active text-accent'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <p className="px-1 pt-1 text-[10px] font-bold uppercase tracking-wider text-ink-subtle">
              Seek Slider Style
            </p>
            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-surface p-1">
              {SLIDER_STYLE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={appearance.sliderStyle === opt.id}
                  onClick={() => onChangeAppearance({ sliderStyle: opt.id })}
                  className={`rounded-xl px-1.5 py-1 text-[10.5px] font-semibold transition-all ${
                    appearance.sliderStyle === opt.id
                      ? 'glass-tab-active text-accent'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Audio Quality & Equalizer */}
          <div className="flex flex-col gap-2 border-b border-line py-2.5">
            <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
              Audio & Equalizer
            </p>
            <div className="grid grid-cols-2 gap-1 rounded-full bg-surface p-1">
              <button
                type="button"
                role="menuitemradio"
                aria-checked={audioQuality === 'hd'}
                onClick={() => onChangeAudioQuality('hd')}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                  audioQuality === 'hd' ? 'glass-tab-active text-accent' : 'text-ink-muted hover:text-ink'
                }`}
              >
                HD 320k
              </button>
              <button
                type="button"
                role="menuitemradio"
                aria-checked={audioQuality === 'auto'}
                onClick={() => onChangeAudioQuality('auto')}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                  audioQuality === 'auto' ? 'glass-tab-active text-ink' : 'text-ink-muted hover:text-ink'
                }`}
              >
                Auto 160k
              </button>
            </div>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onOpenEqualizerSettings();
              }}
              className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-xs font-semibold text-ink transition-colors hover:bg-surface"
            >
              <span className="flex items-center gap-2">
                <Sliders size={14} className="text-accent" />
                <span>Open Audio Equalizer</span>
              </span>
              <span className="text-[10.5px] font-semibold text-ink-muted">Settings</span>
            </button>
          </div>

          {/* Surface Mode & Theme Color */}
          <div className="flex flex-col gap-2 pt-2.5">
            <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-ink-subtle">
              Theme & Accent
            </p>
            <div className="grid grid-cols-3 gap-1 rounded-full bg-surface p-1">
              {([
                { id: 'light', label: 'Light' },
                { id: 'dark', label: 'Dark' },
                { id: 'oled', label: 'Pure Black' },
              ] as Array<{ id: ThemeMode; label: string }>).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={theme === opt.id}
                  onClick={() => onChangeTheme(opt.id)}
                  className={`rounded-full px-2 py-1 text-[10.5px] font-semibold transition-all whitespace-nowrap ${
                    theme === opt.id ? 'glass-tab-active text-accent' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-1 px-0.5 pt-1">
              {ACCENT_THEMES.map((option) => {
                const selected = accentTheme === option.id;
                const swatch = isDarkLike ? option.swatchDark : option.swatchLight;
                const checkColor = isDarkLike ? 'text-[#0D0E10]' : 'text-white';
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={selected}
                    aria-label={`${option.label} theme color`}
                    title={option.label}
                    onClick={() => onChangeAccentTheme(option.id)}
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-transform hover:scale-110 ${checkColor} ${
                      selected ? 'ring-2 ring-ink ring-offset-2 ring-offset-panel scale-105' : ''
                    }`}
                    style={{ backgroundColor: swatch }}
                  >
                    {selected && <Check size={11} strokeWidth={3} />}
                  </button>
                );
              })}
            </div>

            <p className="px-1 pt-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-subtle">
              Palette Style
            </p>
            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-surface p-1">
              {PALETTE_STYLE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={appearance.paletteStyle === opt.id}
                  onClick={() => onChangeAppearance({ paletteStyle: opt.id })}
                  className={`rounded-xl px-1.5 py-1 text-[10.5px] font-semibold transition-all ${
                    appearance.paletteStyle === opt.id
                      ? 'glass-tab-active text-accent'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
