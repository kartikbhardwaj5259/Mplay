export type GlassIntensity = 'clear' | 'balanced' | 'frosted';
export type ArtworkLayout = 'fullscreen' | 'framed';
export type ListDensity = 'comfortable' | 'compact';
export type FontScale = 'compact' | 'default' | 'large';

export interface AppearanceSettings {
  glassIntensity: GlassIntensity;
  artworkLayout: ArtworkLayout;
  density: ListDensity;
  fontScale: FontScale;
  reducedMotion: boolean;
}

export const DEFAULT_APPEARANCE_SETTINGS: AppearanceSettings = {
  glassIntensity: 'balanced',
  artworkLayout: 'framed',
  density: 'comfortable',
  fontScale: 'default',
  reducedMotion: false,
};

const STORAGE_KEY = 'soundroom_appearance_v2';
const LEGACY_STORAGE_KEY = 'soundroom_appearance_v1';

const VALID_GLASS: ReadonlySet<string> = new Set(['clear', 'balanced', 'frosted']);
const VALID_ARTWORK: ReadonlySet<string> = new Set(['fullscreen', 'framed']);
const VALID_DENSITY: ReadonlySet<string> = new Set(['comfortable', 'compact']);
const VALID_FONT_SCALE: ReadonlySet<string> = new Set(['compact', 'default', 'large']);

export function normalizeAppearanceSettings(raw: unknown): AppearanceSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_APPEARANCE_SETTINGS };
  }
  const obj = raw as Record<string, unknown>;
  return {
    glassIntensity:
      typeof obj.glassIntensity === 'string' && VALID_GLASS.has(obj.glassIntensity)
        ? (obj.glassIntensity as GlassIntensity)
        : DEFAULT_APPEARANCE_SETTINGS.glassIntensity,
    artworkLayout:
      typeof obj.artworkLayout === 'string' && VALID_ARTWORK.has(obj.artworkLayout)
        ? (obj.artworkLayout as ArtworkLayout)
        : DEFAULT_APPEARANCE_SETTINGS.artworkLayout,
    density:
      typeof obj.density === 'string' && VALID_DENSITY.has(obj.density)
        ? (obj.density as ListDensity)
        : DEFAULT_APPEARANCE_SETTINGS.density,
    fontScale:
      typeof obj.fontScale === 'string' && VALID_FONT_SCALE.has(obj.fontScale)
        ? (obj.fontScale as FontScale)
        : DEFAULT_APPEARANCE_SETTINGS.fontScale,
    reducedMotion:
      typeof obj.reducedMotion === 'boolean'
        ? obj.reducedMotion
        : DEFAULT_APPEARANCE_SETTINGS.reducedMotion,
  };
}

export function loadAppearanceSettings(): AppearanceSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return normalizeAppearanceSettings(JSON.parse(raw));
    }
    const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const migrated = normalizeAppearanceSettings(JSON.parse(legacyRaw));
      return { ...migrated, artworkLayout: DEFAULT_APPEARANCE_SETTINGS.artworkLayout };
    }
    return { ...DEFAULT_APPEARANCE_SETTINGS };
  } catch {
    return { ...DEFAULT_APPEARANCE_SETTINGS };
  }
}

export function saveAppearanceSettings(settings: AppearanceSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function applyAppearanceToDocument(
  settings: AppearanceSettings,
  root: HTMLElement | null = typeof document !== 'undefined' ? document.documentElement : null,
): void {
  if (!root) return;
  root.dataset.glass = settings.glassIntensity;
  root.dataset.density = settings.density;
  root.dataset.fontScale = settings.fontScale;
  if (settings.reducedMotion) {
    root.dataset.reducedMotion = 'true';
  } else {
    delete root.dataset.reducedMotion;
  }
}
