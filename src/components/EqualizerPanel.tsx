import { RotateCcw, Sliders } from 'lucide-react';
import {
  DEFAULT_EQUALIZER_SETTINGS,
  EQ_LABELS,
  EQUALIZER_PRESETS,
  getPresetSettings,
  type EqualizerPresetId,
  type EqualizerSettings,
} from '../lib/equalizer';

interface EqualizerPanelProps {
  settings: EqualizerSettings;
  onChange: (next: EqualizerSettings) => void;
}

export function EqualizerPanel({ settings, onChange }: EqualizerPanelProps) {
  const handleToggle = () => {
    onChange({ ...settings, enabled: !settings.enabled });
  };

  const handleSelectPreset = (presetId: Exclude<EqualizerPresetId, 'custom'>) => {
    onChange(getPresetSettings(presetId));
  };

  const handleBandChange = (index: number, db: number) => {
    const nextBands = [...settings.bands] as EqualizerSettings['bands'];
    nextBands[index] = db;
    onChange({
      ...settings,
      enabled: true,
      preset: 'custom',
      bands: nextBands,
    });
  };

  const handleBassBoostChange = (level: number) => {
    onChange({
      ...settings,
      enabled: true,
      preset: 'custom',
      bassBoost: level,
    });
  };

  const handleReset = () => {
    onChange({
      ...DEFAULT_EQUALIZER_SETTINGS,
      bands: [...DEFAULT_EQUALIZER_SETTINGS.bands],
    });
  };

  return (
    <section
      id="settings-equalizer"
      className="glass-dock flex flex-col gap-4 rounded-2xl p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <Sliders size={17} />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-ink">Audio Equalizer</h2>
            <p className="text-xs text-ink-muted">
              5-band frequency tuning and bass boost for speakers and headphones.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset equalizer"
            className="flex h-8 items-center gap-1.5 rounded-full border border-line bg-panel/80 px-3 text-xs font-semibold text-ink-muted transition-colors hover:bg-surface hover:text-ink whitespace-nowrap shrink-0"
          >
            <RotateCcw size={12} />
            <span>Reset</span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={settings.enabled}
            aria-label="Toggle audio equalizer"
            onClick={handleToggle}
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
              settings.enabled ? 'bg-accent' : 'bg-surface-hover border border-line-strong'
            }`}
          >
            <span className="sr-only">Toggle equalizer</span>
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                settings.enabled ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap gap-1.5 border-t border-line pt-4">
        {EQUALIZER_PRESETS.map((preset) => {
          const active = settings.enabled && settings.preset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={active}
              onClick={() => handleSelectPreset(preset.id)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                active
                  ? 'bg-accent text-white shadow-xs'
                  : 'border border-line bg-panel/75 text-ink-muted hover:border-line-strong hover:text-ink'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
        {settings.enabled && settings.preset === 'custom' && (
          <span className="rounded-full border border-accent/40 bg-accent-soft px-3 py-1.5 text-xs font-bold text-accent">
            Custom
          </span>
        )}
      </div>

      {/* 5-Band Sliders */}
      <div className="grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-5 sm:gap-4">
        {EQ_LABELS.map((label, idx) => {
          const value = settings.bands[idx] ?? 0;
          return (
            <div
              key={label}
              className="flex items-center gap-3 rounded-xl border border-line bg-panel/60 px-3 py-2.5 sm:flex-col sm:items-stretch sm:gap-2 sm:py-3"
            >
              <div className="flex w-20 items-center justify-between sm:w-full">
                <span className="text-[11px] font-bold text-ink">{label}</span>
                <span className="font-mono-tabular text-[11px] font-bold text-accent">
                  {value > 0 ? `+${value}` : value}dB
                </span>
              </div>
              <input
                type="range"
                min={-12}
                max={12}
                step={0.5}
                value={value}
                onChange={(e) => handleBandChange(idx, Number(e.target.value))}
                aria-label={`${label} equalizer gain`}
                className="studio-slider flex-1"
              />
            </div>
          );
        })}
      </div>

      {/* Bass Boost */}
      <div className="flex flex-col gap-2 border-t border-line pt-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold text-ink">Bass Boost</span>
          <span className="font-mono-tabular text-xs font-bold text-accent">
            {settings.bassBoost}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={1}
          value={settings.bassBoost}
          onChange={(e) => handleBassBoostChange(Number(e.target.value))}
          aria-label="Bass boost level"
          className="studio-slider w-full"
        />
      </div>
    </section>
  );
}
