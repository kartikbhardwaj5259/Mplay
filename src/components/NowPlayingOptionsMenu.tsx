import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ListPlus,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { ACCENT_THEMES, type AccentThemeId } from '../lib/theme';
import type { AudioQualityMode } from '../lib/youtube';
import type { ThemeMode } from '../lib/format';

interface NowPlayingOptionsMenuProps {
  inRoom: boolean;
  autoplay: boolean;
  audioQuality: AudioQualityMode;
  theme: ThemeMode;
  accentTheme: AccentThemeId;
  onToggleAutoplay: () => void;
  onQueueSimilar: () => void;
  onChangeAudioQuality: (mode: AudioQualityMode) => void;
  onChangeAccentTheme: (accent: AccentThemeId) => void;
}

export function NowPlayingOptionsMenu({
  inRoom,
  autoplay,
  audioQuality,
  theme,
  accentTheme,
  onToggleAutoplay,
  onQueueSimilar,
  onChangeAudioQuality,
  onChangeAccentTheme,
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

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="More playback options"
        title="More options"
        className={`glass-dock flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-accent ${
          open ? 'text-accent ring-1 ring-accent/35' : 'text-ink-muted hover:text-ink'
        }`}
      >
        <SlidersHorizontal size={14} />
        <span className="hidden sm:inline">Options</span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Playback and theme options"
          className="absolute right-0 bottom-full z-50 mb-3 w-[272px] overflow-hidden rounded-2xl border border-line-strong bg-panel p-3 shadow-2xl"
        >
          {/* Auto-Queue & Smart Add */}
          {!inRoom && (
            <div className="flex flex-col gap-1 border-b border-line pb-2.5">
              <p className="px-1 pb-0.5 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                Queue
              </p>
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={autoplay}
                onClick={onToggleAutoplay}
                className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-surface"
              >
                <span className="flex items-center gap-2">
                  <Sparkles size={14} className={autoplay ? 'text-accent' : 'text-ink-subtle'} />
                  <span>Auto-queue related</span>
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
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
                className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-xs font-medium text-ink transition-colors hover:bg-surface"
              >
                <ListPlus size={14} className="text-ink-muted" />
                <span>Add related songs to queue</span>
              </button>
            </div>
          )}

          {/* Audio Quality */}
          <div className={`flex flex-col gap-2 py-2.5 ${!inRoom ? '' : 'pt-0.5'} border-b border-line`}>
            <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
              Audio Quality
            </p>
            <div className="grid grid-cols-2 gap-1 rounded-full bg-surface p-1">
              <button
                type="button"
                role="menuitemradio"
                aria-checked={audioQuality === 'hd'}
                onClick={() => onChangeAudioQuality('hd')}
                className={`rounded-full px-2.5 py-1.5 text-[11px] font-medium transition-all ${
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
                className={`rounded-full px-2.5 py-1.5 text-[11px] font-medium transition-all ${
                  audioQuality === 'auto' ? 'glass-tab-active text-ink' : 'text-ink-muted hover:text-ink'
                }`}
              >
                Auto 160k
              </button>
            </div>
          </div>

          {/* Theme Color Picker */}
          <div className="flex flex-col gap-2 pt-2.5">
            <p className="px-1 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
              Full Theme Color
            </p>
            <div className="flex items-center justify-between gap-1 px-0.5">
              {ACCENT_THEMES.map((option) => {
                const selected = accentTheme === option.id;
                const swatch = theme === 'dark' ? option.swatchDark : option.swatchLight;
                const checkColor = theme === 'dark' ? 'text-[#0D0E10]' : 'text-white';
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
          </div>
        </div>
      )}
    </div>
  );
}
