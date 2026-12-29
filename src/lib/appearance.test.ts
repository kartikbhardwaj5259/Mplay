import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_APPEARANCE_SETTINGS,
  applyAppearanceToDocument,
  normalizeAppearanceSettings,
} from './appearance';

test('normalizeAppearanceSettings falls back to defaults for invalid or partial input', () => {
  assert.equal(DEFAULT_APPEARANCE_SETTINGS.artworkLayout, 'framed');
  assert.equal(DEFAULT_APPEARANCE_SETTINGS.miniPlayerBg, 'hd-art');
  assert.equal(DEFAULT_APPEARANCE_SETTINGS.expandedArtworkSize, 'max');
  assert.equal(DEFAULT_APPEARANCE_SETTINGS.cardCorners, 'rounded');
  assert.equal(DEFAULT_APPEARANCE_SETTINGS.fontWeight, 'bold');
  assert.equal(DEFAULT_APPEARANCE_SETTINGS.bottomNavStyle, 'floating');
  assert.equal(DEFAULT_APPEARANCE_SETTINGS.showBottomNavLabels, true);
  assert.equal(DEFAULT_APPEARANCE_SETTINGS.ambientGlow, true);
  assert.equal(DEFAULT_APPEARANCE_SETTINGS.uiMotion, 'lively');
  assert.equal(DEFAULT_APPEARANCE_SETTINGS.artworkMotion, 'breathe');
  assert.deepEqual(normalizeAppearanceSettings(null), DEFAULT_APPEARANCE_SETTINGS);
  assert.deepEqual(
    normalizeAppearanceSettings({
      glassIntensity: 'invalid',
      artworkLayout: 'framed',
      density: 'compact',
      fontScale: 'huge',
      fontWeight: 'heavy',
      cardCorners: 'pill',
      bottomNavStyle: 'docked',
      showBottomNavLabels: false,
      ambientGlow: false,
      reducedMotion: true,
      uiMotion: 'smooth',
      artworkMotion: 'vinyl',
      miniPlayerBg: 'vivid-art',
      expandedBackdrop: 'black',
    }),
    {
      ...DEFAULT_APPEARANCE_SETTINGS,
      glassIntensity: 'balanced',
      artworkLayout: 'framed',
      density: 'compact',
      fontScale: 'default',
      fontWeight: 'heavy',
      cardCorners: 'pill',
      bottomNavStyle: 'docked',
      showBottomNavLabels: false,
      ambientGlow: false,
      reducedMotion: true,
      uiMotion: 'smooth',
      artworkMotion: 'vinyl',
      miniPlayerBg: 'vivid-art',
      expandedBackdrop: 'black',
    },
  );
});

test('applyAppearanceToDocument sets and clears dataset attributes', () => {
  const fakeRoot = { dataset: {} as DOMStringMap } as HTMLElement;
  applyAppearanceToDocument(
    {
      ...DEFAULT_APPEARANCE_SETTINGS,
      glassIntensity: 'frosted',
      artworkLayout: 'fullscreen',
      density: 'compact',
      fontScale: 'large',
      fontWeight: 'heavy',
      cardCorners: 'crisp',
      ambientGlow: false,
      reducedMotion: true,
      uiMotion: 'smooth',
      artworkMotion: 'vinyl',
    },
    fakeRoot,
  );
  assert.equal(fakeRoot.dataset.glass, 'frosted');
  assert.equal(fakeRoot.dataset.density, 'compact');
  assert.equal(fakeRoot.dataset.fontScale, 'large');
  assert.equal(fakeRoot.dataset.fontWeight, 'heavy');
  assert.equal(fakeRoot.dataset.corners, 'crisp');
  assert.equal(fakeRoot.dataset.ambientGlow, 'off');
  assert.equal(fakeRoot.dataset.uiMotion, 'smooth');
  assert.equal(fakeRoot.dataset.artworkMotion, 'vinyl');
  assert.equal(fakeRoot.dataset.reducedMotion, 'true');

  applyAppearanceToDocument(DEFAULT_APPEARANCE_SETTINGS, fakeRoot);
  assert.equal(fakeRoot.dataset.glass, 'balanced');
  assert.equal(fakeRoot.dataset.density, 'comfortable');
  assert.equal(fakeRoot.dataset.fontScale, 'default');
  assert.equal(fakeRoot.dataset.fontWeight, 'bold');
  assert.equal(fakeRoot.dataset.corners, 'rounded');
  assert.equal(fakeRoot.dataset.ambientGlow, 'on');
  assert.equal(fakeRoot.dataset.uiMotion, 'lively');
  assert.equal(fakeRoot.dataset.artworkMotion, 'breathe');
  assert.equal(fakeRoot.dataset.reducedMotion, undefined);
});
