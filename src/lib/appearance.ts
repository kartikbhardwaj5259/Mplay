export type GlassIntensity = 'clear' | 'balanced' | 'frosted';
export type ArtworkLayout = 'framed' | 'immersive' | 'apple' | 'fullscreen';
export type ListDensity = 'comfortable' | 'compact';
export type FontScale = 'compact' | 'default' | 'large';
export type FontFamilyMode = 'system' | 'roboto';
export type ExpandedArtworkSize = 'large' | 'max';
export type ExpandedBackdrop = 'ambient' | 'vivid' | 'black' | 'minimal';
export type ExpandedCorners = 'rounded' | 'sharp';
export type MiniPlayerBg = 'hd-art' | 'vivid-art' | 'glass';
export type MiniPlayerShape = 'pill' | 'docked';
export type CardCorners = 'crisp' | 'rounded' | 'pill';
export type FontWeightMode = 'medium' | 'bold' | 'heavy';
export type BottomNavStyle = 'floating' | 'docked';
export type ArtworkMotion = 'steady' | 'breathe' | 'vinyl';
export type UiMotion = 'lively' | 'smooth';
export type SliderStyle = 'slim' | 'wavy' | 'standard' | 'standard-buffer' | 'squeezy';
export type PaletteStyle =
  | 'modern'
  | 'expressive'
  | 'monochrome'
  | 'dynamic'
  | 'vibrant'
  | 'pastel';

export const SLIDER_STYLE_OPTIONS: ReadonlyArray<{
  id: SliderStyle;
  label: string;
  description: string;
}> = [
  { id: 'squeezy', label: 'Squeezy', description: 'Chunky expressive tactile pill' },
  { id: 'slim', label: 'Slim', description: 'Clean ultra-thin precision bar' },
  { id: 'wavy', label: 'Wavy', description: 'Animated live audio wave' },
  { id: 'standard', label: 'Standard', description: 'Classic solid progress track' },
  { id: 'standard-buffer', label: 'Buffer', description: 'Standard bar with preload buffer' },
];

export const PALETTE_STYLE_OPTIONS: ReadonlyArray<{
  id: PaletteStyle;
  label: string;
  description: string;
}> = [
  { id: 'modern', label: 'Modern', description: 'Crisp studio balance' },
  { id: 'expressive', label: 'Expressive', description: 'Rich tonal surface tint' },
  { id: 'monochrome', label: 'Monochrome', description: 'Pure editorial grayscale' },
  { id: 'dynamic', label: 'Dynamic', description: 'Adapts to song artwork' },
  { id: 'vibrant', label: 'Vibrant', description: 'High-energy chroma pop' },
  { id: 'pastel', label: 'Pastel', description: 'Soft airy daylight blend' },
];

export interface AppearanceSettings {
  glassIntensity: GlassIntensity;
  artworkLayout: ArtworkLayout;
  density: ListDensity;
  fontFamily: FontFamilyMode;
  fontScale: FontScale;
  fontWeight: FontWeightMode;
  cardCorners: CardCorners;
  bottomNavStyle: BottomNavStyle;
  showBottomNavLabels: boolean;
  ambientGlow: boolean;
  reducedMotion: boolean;
  uiMotion: UiMotion;
  artworkMotion: ArtworkMotion;
  expandedArtworkSize: ExpandedArtworkSize;
  expandedBackdrop: ExpandedBackdrop;
  expandedCorners: ExpandedCorners;
  showTechBadge: boolean;
  miniPlayerBg: MiniPlayerBg;
  miniPlayerShape: MiniPlayerShape;
  miniPlayerSeekRing: boolean;
  miniPlayerCompact: boolean;
  sliderStyle: SliderStyle;
  paletteStyle: PaletteStyle;
}

export const DEFAULT_APPEARANCE_SETTINGS: AppearanceSettings = {
  glassIntensity: 'balanced',
  artworkLayout: 'framed',
  density: 'comfortable',
  fontFamily: 'system',
  fontScale: 'default',
  fontWeight: 'bold',
  cardCorners: 'rounded',
  bottomNavStyle: 'floating',
  showBottomNavLabels: true,
  ambientGlow: true,
  reducedMotion: false,
  uiMotion: 'lively',
  artworkMotion: 'breathe',
  expandedArtworkSize: 'max',
  expandedBackdrop: 'ambient',
  expandedCorners: 'rounded',
  showTechBadge: true,
  miniPlayerBg: 'hd-art',
  miniPlayerShape: 'pill',
  miniPlayerSeekRing: true,
  miniPlayerCompact: false,
  sliderStyle: 'squeezy',
  paletteStyle: 'monochrome',
};

const STORAGE_KEY = 'soundroom_appearance_v5';
const LEGACY_V4_KEY = 'soundroom_appearance_v4';
const LEGACY_V3_KEY = 'soundroom_appearance_v3';
const LEGACY_V2_KEY = 'soundroom_appearance_v2';
const LEGACY_V1_KEY = 'soundroom_appearance_v1';

const VALID_GLASS: ReadonlySet<string> = new Set(['clear', 'balanced', 'frosted']);
const VALID_ARTWORK: ReadonlySet<string> = new Set(['framed', 'immersive', 'apple', 'fullscreen']);
const VALID_DENSITY: ReadonlySet<string> = new Set(['comfortable', 'compact']);
const VALID_FONT_FAMILY: ReadonlySet<string> = new Set(['system', 'roboto']);
const VALID_FONT_SCALE: ReadonlySet<string> = new Set(['compact', 'default', 'large']);
const VALID_FONT_WEIGHT: ReadonlySet<string> = new Set(['medium', 'bold', 'heavy']);
const VALID_CARD_CORNERS: ReadonlySet<string> = new Set(['crisp', 'rounded', 'pill']);
const VALID_NAV_STYLE: ReadonlySet<string> = new Set(['floating', 'docked']);
const VALID_UI_MOTION: ReadonlySet<string> = new Set(['lively', 'smooth']);
const VALID_ARTWORK_MOTION: ReadonlySet<string> = new Set(['steady', 'breathe', 'vinyl']);
const VALID_EXPANDED_SIZE: ReadonlySet<string> = new Set(['large', 'max']);
const VALID_EXPANDED_BACKDROP: ReadonlySet<string> = new Set(['ambient', 'vivid', 'black', 'minimal']);
const VALID_EXPANDED_CORNERS: ReadonlySet<string> = new Set(['rounded', 'sharp']);
const VALID_MINI_BG: ReadonlySet<string> = new Set(['hd-art', 'vivid-art', 'glass']);
const VALID_MINI_SHAPE: ReadonlySet<string> = new Set(['pill', 'docked']);
const VALID_SLIDER_STYLE: ReadonlySet<string> = new Set([
  'slim',
  'wavy',
  'standard',
  'standard-buffer',
  'squeezy',
]);
const VALID_PALETTE_STYLE: ReadonlySet<string> = new Set([
  'modern',
  'expressive',
  'monochrome',
  'dynamic',
  'vibrant',
  'pastel',
]);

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
    fontFamily:
      typeof obj.fontFamily === 'string' && VALID_FONT_FAMILY.has(obj.fontFamily)
        ? (obj.fontFamily as FontFamilyMode)
        : DEFAULT_APPEARANCE_SETTINGS.fontFamily,
    fontScale:
      typeof obj.fontScale === 'string' && VALID_FONT_SCALE.has(obj.fontScale)
        ? (obj.fontScale as FontScale)
        : DEFAULT_APPEARANCE_SETTINGS.fontScale,
    fontWeight:
      typeof obj.fontWeight === 'string' && VALID_FONT_WEIGHT.has(obj.fontWeight)
        ? (obj.fontWeight as FontWeightMode)
        : DEFAULT_APPEARANCE_SETTINGS.fontWeight,
    cardCorners:
      typeof obj.cardCorners === 'string' && VALID_CARD_CORNERS.has(obj.cardCorners)
        ? (obj.cardCorners as CardCorners)
        : DEFAULT_APPEARANCE_SETTINGS.cardCorners,
    bottomNavStyle:
      typeof obj.bottomNavStyle === 'string' && VALID_NAV_STYLE.has(obj.bottomNavStyle)
        ? (obj.bottomNavStyle as BottomNavStyle)
        : DEFAULT_APPEARANCE_SETTINGS.bottomNavStyle,
    showBottomNavLabels:
      typeof obj.showBottomNavLabels === 'boolean'
        ? obj.showBottomNavLabels
        : DEFAULT_APPEARANCE_SETTINGS.showBottomNavLabels,
    ambientGlow:
      typeof obj.ambientGlow === 'boolean'
        ? obj.ambientGlow
        : DEFAULT_APPEARANCE_SETTINGS.ambientGlow,
    reducedMotion:
      typeof obj.reducedMotion === 'boolean'
        ? obj.reducedMotion
        : DEFAULT_APPEARANCE_SETTINGS.reducedMotion,
    uiMotion:
      typeof obj.uiMotion === 'string' && VALID_UI_MOTION.has(obj.uiMotion)
        ? (obj.uiMotion as UiMotion)
        : DEFAULT_APPEARANCE_SETTINGS.uiMotion,
    artworkMotion:
      typeof obj.artworkMotion === 'string' && VALID_ARTWORK_MOTION.has(obj.artworkMotion)
        ? (obj.artworkMotion as ArtworkMotion)
        : DEFAULT_APPEARANCE_SETTINGS.artworkMotion,
    expandedArtworkSize:
      typeof obj.expandedArtworkSize === 'string' && VALID_EXPANDED_SIZE.has(obj.expandedArtworkSize)
        ? (obj.expandedArtworkSize as ExpandedArtworkSize)
        : DEFAULT_APPEARANCE_SETTINGS.expandedArtworkSize,
    expandedBackdrop:
      typeof obj.expandedBackdrop === 'string' && VALID_EXPANDED_BACKDROP.has(obj.expandedBackdrop)
        ? (obj.expandedBackdrop as ExpandedBackdrop)
        : DEFAULT_APPEARANCE_SETTINGS.expandedBackdrop,
    expandedCorners:
      typeof obj.expandedCorners === 'string' && VALID_EXPANDED_CORNERS.has(obj.expandedCorners)
        ? (obj.expandedCorners as ExpandedCorners)
        : DEFAULT_APPEARANCE_SETTINGS.expandedCorners,
    showTechBadge:
      typeof obj.showTechBadge === 'boolean'
        ? obj.showTechBadge
        : DEFAULT_APPEARANCE_SETTINGS.showTechBadge,
    miniPlayerBg:
      typeof obj.miniPlayerBg === 'string' && VALID_MINI_BG.has(obj.miniPlayerBg)
        ? (obj.miniPlayerBg as MiniPlayerBg)
        : DEFAULT_APPEARANCE_SETTINGS.miniPlayerBg,
    miniPlayerShape:
      typeof obj.miniPlayerShape === 'string' && VALID_MINI_SHAPE.has(obj.miniPlayerShape)
        ? (obj.miniPlayerShape as MiniPlayerShape)
        : DEFAULT_APPEARANCE_SETTINGS.miniPlayerShape,
    miniPlayerSeekRing:
      typeof obj.miniPlayerSeekRing === 'boolean'
        ? obj.miniPlayerSeekRing
        : DEFAULT_APPEARANCE_SETTINGS.miniPlayerSeekRing,
    miniPlayerCompact:
      typeof obj.miniPlayerCompact === 'boolean'
        ? obj.miniPlayerCompact
        : DEFAULT_APPEARANCE_SETTINGS.miniPlayerCompact,
    sliderStyle:
      typeof obj.sliderStyle === 'string' && VALID_SLIDER_STYLE.has(obj.sliderStyle)
        ? (obj.sliderStyle as SliderStyle)
        : DEFAULT_APPEARANCE_SETTINGS.sliderStyle,
    paletteStyle:
      typeof obj.paletteStyle === 'string' && VALID_PALETTE_STYLE.has(obj.paletteStyle)
        ? (obj.paletteStyle as PaletteStyle)
        : DEFAULT_APPEARANCE_SETTINGS.paletteStyle,
  };
}

export function loadAppearanceSettings(): AppearanceSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return normalizeAppearanceSettings(JSON.parse(raw));
    }
    const v4 = localStorage.getItem(LEGACY_V4_KEY);
    if (v4) {
      const migrated = normalizeAppearanceSettings(JSON.parse(v4));
      return { ...migrated, paletteStyle: DEFAULT_APPEARANCE_SETTINGS.paletteStyle };
    }
    const v3 = localStorage.getItem(LEGACY_V3_KEY);
    if (v3) {
      const migrated = normalizeAppearanceSettings(JSON.parse(v3));
      return {
        ...migrated,
        sliderStyle: DEFAULT_APPEARANCE_SETTINGS.sliderStyle,
        paletteStyle: DEFAULT_APPEARANCE_SETTINGS.paletteStyle,
      };
    }
    const v2 = localStorage.getItem(LEGACY_V2_KEY);
    if (v2) {
      const migrated = normalizeAppearanceSettings(JSON.parse(v2));
      return {
        ...migrated,
        sliderStyle: DEFAULT_APPEARANCE_SETTINGS.sliderStyle,
        paletteStyle: DEFAULT_APPEARANCE_SETTINGS.paletteStyle,
      };
    }
    const legacyRaw = localStorage.getItem(LEGACY_V1_KEY);
    if (legacyRaw) {
      const migrated = normalizeAppearanceSettings(JSON.parse(legacyRaw));
      return {
        ...migrated,
        artworkLayout: DEFAULT_APPEARANCE_SETTINGS.artworkLayout,
        sliderStyle: DEFAULT_APPEARANCE_SETTINGS.sliderStyle,
        paletteStyle: DEFAULT_APPEARANCE_SETTINGS.paletteStyle,
      };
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
  root.dataset.fontFamily = settings.fontFamily;
  root.dataset.fontScale = settings.fontScale;
  root.dataset.fontWeight = settings.fontWeight;
  root.dataset.corners = settings.cardCorners;
  root.dataset.ambientGlow = settings.ambientGlow ? 'on' : 'off';
  root.dataset.uiMotion = settings.uiMotion;
  root.dataset.artworkMotion = settings.artworkMotion;
  root.dataset.sliderStyle = settings.sliderStyle;
  root.dataset.paletteStyle = settings.paletteStyle;
  if (settings.reducedMotion) {
    root.dataset.reducedMotion = 'true';
  } else {
    delete root.dataset.reducedMotion;
  }
}
