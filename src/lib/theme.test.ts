import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACCENT_THEMES,
  ACCENT_THEME_IDS,
  DEFAULT_ACCENT_THEME,
  getAccentThemeOption,
  isValidAccentTheme,
  normalizeAccentTheme,
} from './theme';

test('ACCENT_THEMES provides all 8 unique color themes including pink', () => {
  assert.equal(ACCENT_THEMES.length, 8);
  assert.deepEqual(
    ACCENT_THEMES.map((t) => t.id),
    [...ACCENT_THEME_IDS]
  );
  assert.equal(ACCENT_THEME_IDS.includes('pink'), true);
  assert.equal(new Set(ACCENT_THEMES.map((t) => t.label)).size, 8);
});

test('isValidAccentTheme and normalizeAccentTheme validate cleanly including pink', () => {
  assert.equal(isValidAccentTheme('pink'), true);
  assert.equal(isValidAccentTheme('emerald'), true);
  assert.equal(isValidAccentTheme('sunset'), true);
  assert.equal(isValidAccentTheme('neon-lime'), false);
  assert.equal(isValidAccentTheme(null), false);

  assert.equal(normalizeAccentTheme('pink'), 'pink');
  assert.equal(normalizeAccentTheme('violet'), 'violet');
  assert.equal(normalizeAccentTheme('unknown'), DEFAULT_ACCENT_THEME);
  assert.equal(normalizeAccentTheme(undefined), 'cobalt');
});

test('getAccentThemeOption returns matching option with valid hex swatches', () => {
  const pink = getAccentThemeOption('pink');
  assert.equal(pink.label, 'Pink');
  assert.match(pink.swatchLight, /^#[0-9A-Fa-f]{6}$/);
  assert.match(pink.swatchDark, /^#[0-9A-Fa-f]{6}$/);
});
