export const ACCENT_THEME_IDS = [
  'cobalt',
  'pink',
  'emerald',
  'rose',
  'amber',
  'violet',
  'cyan',
  'sunset',
] as const;

export type AccentThemeId = (typeof ACCENT_THEME_IDS)[number];

export interface AccentThemeOption {
  id: AccentThemeId;
  label: string;
  swatchLight: string;
  swatchDark: string;
}

export const ACCENT_THEMES: readonly AccentThemeOption[] = [
  { id: 'cobalt', label: 'Cobalt', swatchLight: '#1D4ED8', swatchDark: '#60A5FA' },
  { id: 'pink', label: 'Pink', swatchLight: '#DB2777', swatchDark: '#F472B6' },
  { id: 'emerald', label: 'Emerald', swatchLight: '#047857', swatchDark: '#34D399' },
  { id: 'rose', label: 'Rose', swatchLight: '#BE123C', swatchDark: '#FB7185' },
  { id: 'amber', label: 'Amber', swatchLight: '#B45309', swatchDark: '#FBBF24' },
  { id: 'violet', label: 'Violet', swatchLight: '#6D28D9', swatchDark: '#A78BFA' },
  { id: 'cyan', label: 'Ocean', swatchLight: '#0E7490', swatchDark: '#22D3EE' },
  { id: 'sunset', label: 'Sunset', swatchLight: '#C2410C', swatchDark: '#FB923C' },
];

export const DEFAULT_ACCENT_THEME: AccentThemeId = 'cobalt';

export function isValidAccentTheme(value: unknown): value is AccentThemeId {
  return typeof value === 'string' && (ACCENT_THEME_IDS as readonly string[]).includes(value);
}

export function normalizeAccentTheme(value: unknown): AccentThemeId {
  return isValidAccentTheme(value) ? value : DEFAULT_ACCENT_THEME;
}

export function getAccentThemeOption(id: AccentThemeId): AccentThemeOption {
  return ACCENT_THEMES.find((t) => t.id === id) ?? ACCENT_THEMES[0];
}
