export const EQ_FREQUENCIES = [60, 230, 910, 3600, 14000] as const;
export const EQ_LABELS = ['60Hz', '230Hz', '910Hz', '3.6kHz', '14kHz'] as const;

export type EqualizerBands = [number, number, number, number, number];

export type EqualizerPresetId =
  | 'flat'
  | 'bass'
  | 'vocal'
  | 'bollywood'
  | 'electronic'
  | 'rock'
  | 'late-night'
  | 'custom';

export interface EqualizerPreset {
  id: Exclude<EqualizerPresetId, 'custom'>;
  label: string;
  bands: EqualizerBands;
  bassBoost: number;
}

export const EQUALIZER_PRESETS: readonly EqualizerPreset[] = [
  { id: 'flat', label: 'Flat', bands: [0, 0, 0, 0, 0], bassBoost: 0 },
  { id: 'bass', label: 'Heavy Bass', bands: [7, 4, 0, 1, 2], bassBoost: 65 },
  { id: 'bollywood', label: 'Bollywood', bands: [4, 2, 1, 3, 4], bassBoost: 35 },
  { id: 'vocal', label: 'Vocal', bands: [-2, 1, 5, 4, 2], bassBoost: 10 },
  { id: 'electronic', label: 'Electronic', bands: [6, 3, -1, 3, 5], bassBoost: 50 },
  { id: 'rock', label: 'Rock', bands: [5, 2, -1, 3, 4], bassBoost: 30 },
  { id: 'late-night', label: 'Late Night', bands: [2, 1, 2, -1, -2], bassBoost: 20 },
];

export interface EqualizerSettings {
  enabled: boolean;
  preset: EqualizerPresetId;
  bands: EqualizerBands;
  bassBoost: number; // 0..100
}

export const DEFAULT_EQUALIZER_SETTINGS: EqualizerSettings = {
  enabled: false,
  preset: 'flat',
  bands: [0, 0, 0, 0, 0],
  bassBoost: 0,
};

const STORAGE_KEY = 'mplay_equalizer_v1';

export function clampEqGain(db: number): number {
  if (!Number.isFinite(db)) return 0;
  return Math.max(-12, Math.min(12, Math.round(db * 10) / 10));
}

export function clampBassBoost(level: number): number {
  if (!Number.isFinite(level)) return 0;
  return Math.max(0, Math.min(100, Math.round(level)));
}

export function getPresetSettings(presetId: Exclude<EqualizerPresetId, 'custom'>): EqualizerSettings {
  const found = EQUALIZER_PRESETS.find((p) => p.id === presetId) ?? EQUALIZER_PRESETS[0];
  return {
    enabled: true,
    preset: found.id,
    bands: [...found.bands] as EqualizerBands,
    bassBoost: found.bassBoost,
  };
}

export function normalizeEqualizerSettings(raw: unknown): EqualizerSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_EQUALIZER_SETTINGS, bands: [...DEFAULT_EQUALIZER_SETTINGS.bands] };
  }
  const obj = raw as Record<string, unknown>;
  const enabled = typeof obj.enabled === 'boolean' ? obj.enabled : DEFAULT_EQUALIZER_SETTINGS.enabled;
  const presetRaw = typeof obj.preset === 'string' ? obj.preset : 'flat';
  const validPreset =
    presetRaw === 'custom' || EQUALIZER_PRESETS.some((p) => p.id === presetRaw)
      ? (presetRaw as EqualizerPresetId)
      : 'flat';

  const rawBands = Array.isArray(obj.bands) ? obj.bands : DEFAULT_EQUALIZER_SETTINGS.bands;
  const bands: EqualizerBands = [
    clampEqGain(Number(rawBands[0] ?? 0)),
    clampEqGain(Number(rawBands[1] ?? 0)),
    clampEqGain(Number(rawBands[2] ?? 0)),
    clampEqGain(Number(rawBands[3] ?? 0)),
    clampEqGain(Number(rawBands[4] ?? 0)),
  ];

  const bassBoost = clampBassBoost(Number(obj.bassBoost ?? DEFAULT_EQUALIZER_SETTINGS.bassBoost));

  return {
    enabled,
    preset: validPreset,
    bands,
    bassBoost,
  };
}

export function loadEqualizerSettings(): EqualizerSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_EQUALIZER_SETTINGS, bands: [...DEFAULT_EQUALIZER_SETTINGS.bands] };
    }
    return normalizeEqualizerSettings(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_EQUALIZER_SETTINGS, bands: [...DEFAULT_EQUALIZER_SETTINGS.bands] };
  }
}

export function saveEqualizerSettings(settings: EqualizerSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Check whether an audio element URL can safely be routed into WebAudio without
 * hitting cross-origin CORS output zeroing.
 */
export function isSameOriginStreamUrl(src: string | null | undefined, pageOrigin: string): boolean {
  if (!src || !pageOrigin) return false;
  if (src.startsWith('/')) return true;
  try {
    return new URL(src, pageOrigin).origin === pageOrigin;
  } catch {
    return false;
  }
}

export interface WebAudioEqualizerEngine {
  attachIfSafe: (audio: HTMLAudioElement, currentSrc: string) => void;
  applySettings: (settings: EqualizerSettings) => void;
  resume: () => void;
  destroy: () => void;
}

export function createWebAudioEqualizer(): WebAudioEqualizerEngine {
  let ctx: AudioContext | null = null;
  let filters: BiquadFilterNode[] = [];
  let bassNode: BiquadFilterNode | null = null;
  let connectedAudio: HTMLAudioElement | null = null;
  let latestSettings: EqualizerSettings = { ...DEFAULT_EQUALIZER_SETTINGS };

  const applyGains = () => {
    if (!ctx || filters.length !== EQ_FREQUENCIES.length) return;
    const active = latestSettings.enabled;
    filters.forEach((filter, i) => {
      filter.gain.value = active ? clampEqGain(latestSettings.bands[i] ?? 0) : 0;
    });
    if (bassNode) {
      bassNode.gain.value = active ? Math.round((clampBassBoost(latestSettings.bassBoost) / 100) * 9 * 10) / 10 : 0;
    }
  };

  const attachIfSafe = (audio: HTMLAudioElement, currentSrc: string) => {
    if (typeof window === 'undefined') return;
    if (!latestSettings.enabled) return;
    if (connectedAudio === audio) return;
    // Never bind WebAudio while tab/app is backgrounded; Chromium creates the
    // AudioContext in 'suspended' state without a foreground gesture, muting audio.
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      return;
    }
    // CRITICAL: Never bind createMediaElementSource to cross-origin CDN streams without CORS;
    // doing so permanently silences audio on that element in Chromium.
    if (!isSameOriginStreamUrl(currentSrc, window.location.origin)) {
      return;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      ctx = new AudioCtx();
      ctx.onstatechange = () => {
        if (ctx && ctx.state === 'suspended' && connectedAudio && !connectedAudio.paused) {
          void ctx.resume().catch(() => {});
        }
      };
      const source = ctx.createMediaElementSource(audio);
      filters = EQ_FREQUENCIES.map((freq, index) => {
        const node = ctx!.createBiquadFilter();
        node.type = index === 0 ? 'lowshelf' : index === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
        node.frequency.value = freq;
        node.Q.value = 1.1;
        node.gain.value = 0;
        return node;
      });
      bassNode = ctx.createBiquadFilter();
      bassNode.type = 'lowshelf';
      bassNode.frequency.value = 85;
      bassNode.gain.value = 0;

      let prev: AudioNode = source;
      for (const node of filters) {
        prev.connect(node);
        prev = node;
      }
      prev.connect(bassNode);
      bassNode.connect(ctx.destination);
      connectedAudio = audio;
      applyGains();
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
    } catch {
      // Leave playback unaffected if WebAudio fails to attach
    }
  };

  return {
    attachIfSafe,
    applySettings(settings: EqualizerSettings) {
      latestSettings = normalizeEqualizerSettings(settings);
      applyGains();
    },
    resume() {
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
    },
    destroy() {
      if (ctx) {
        void ctx.close().catch(() => {});
        ctx = null;
      }
      filters = [];
      bassNode = null;
      connectedAudio = null;
    },
  };
}
