import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_APPEARANCE_SETTINGS,
  applyAppearanceToDocument,
  normalizeAppearanceSettings,
} from './appearance';

test('normalizeAppearanceSettings falls back to defaults for invalid or partial input', () => {
  assert.equal(DEFAULT_APPEARANCE_SETTINGS.artworkLayout, 'framed');
  assert.deepEqual(normalizeAppearanceSettings(null), DEFAULT_APPEARANCE_SETTINGS);
  assert.deepEqual(
    normalizeAppearanceSettings({
      glassIntensity: 'invalid',
      artworkLayout: 'framed',
      density: 'compact',
      fontScale: 'huge',
      reducedMotion: true,
    }),
    {
      glassIntensity: 'balanced',
      artworkLayout: 'framed',
      density: 'compact',
      fontScale: 'default',
      reducedMotion: true,
    },
  );
});

test('applyAppearanceToDocument sets and clears dataset attributes', () => {
  const fakeRoot = { dataset: {} as DOMStringMap } as HTMLElement;
  applyAppearanceToDocument(
    {
      glassIntensity: 'frosted',
      artworkLayout: 'fullscreen',
      density: 'compact',
      fontScale: 'large',
      reducedMotion: true,
    },
    fakeRoot,
  );
  assert.equal(fakeRoot.dataset.glass, 'frosted');
  assert.equal(fakeRoot.dataset.density, 'compact');
  assert.equal(fakeRoot.dataset.fontScale, 'large');
  assert.equal(fakeRoot.dataset.reducedMotion, 'true');

  applyAppearanceToDocument(DEFAULT_APPEARANCE_SETTINGS, fakeRoot);
  assert.equal(fakeRoot.dataset.glass, 'balanced');
  assert.equal(fakeRoot.dataset.density, 'comfortable');
  assert.equal(fakeRoot.dataset.fontScale, 'default');
  assert.equal(fakeRoot.dataset.reducedMotion, undefined);
});
