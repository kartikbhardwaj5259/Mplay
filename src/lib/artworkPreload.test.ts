import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildArtworkWarmQueue,
  buildPrimaryArtworkBatch,
  computeDynamicPaletteTokens,
  getResolvedArtworkUrl,
  isArtworkWarm,
  markArtworkLoaded,
} from './artworkPreload';

test('buildArtworkWarmQueue upgrades HD URLs, deduplicates, and respects limit', () => {
  const queue = buildArtworkWarmQueue(
    [
      'https://c.saavncdn.com/123/song-150x150.jpg',
      'https://c.saavncdn.com/123/song-150x150.jpg',
      'https://i.ytimg.com/vi/abc12345678/mqdefault.jpg',
      null,
      '',
    ],
    4,
  );
  assert.deepEqual(queue, [
    'https://c.saavncdn.com/123/song-500x500.jpg',
    'https://c.saavncdn.com/123/song-150x150.jpg',
    'https://i.ytimg.com/vi/abc12345678/hqdefault.jpg',
    'https://i.ytimg.com/vi/abc12345678/mqdefault.jpg',
  ]);
});

test('buildPrimaryArtworkBatch resolves upgraded unique covers cleanly', () => {
  markArtworkLoaded('https://i.ytimg.com/vi/xyz12345678/hqdefault.jpg', 'https://i.ytimg.com/vi/xyz12345678/sddefault.jpg');
  assert.equal(
    getResolvedArtworkUrl('https://i.ytimg.com/vi/xyz12345678/sddefault.jpg'),
    'https://i.ytimg.com/vi/xyz12345678/hqdefault.jpg',
  );
  assert.equal(isArtworkWarm('https://i.ytimg.com/vi/xyz12345678/sddefault.jpg'), true);

  const batch = buildPrimaryArtworkBatch(
    [
      'https://i.ytimg.com/vi/xyz12345678/sddefault.jpg',
      'https://c.saavncdn.com/999/cover-150x150.jpg',
      'https://c.saavncdn.com/999/cover-500x500.jpg',
      'javascript:alert(1)',
    ],
    4,
  );
  assert.deepEqual(batch, [
    'https://i.ytimg.com/vi/xyz12345678/hqdefault.jpg',
    'https://c.saavncdn.com/999/cover-500x500.jpg',
  ]);
});

test('computeDynamicPaletteTokens produces valid deterministic hex and hsla tokens', () => {
  const a = computeDynamicPaletteTokens('Kesariya - Arijit Singh');
  const b = computeDynamicPaletteTokens('Kesariya - Arijit Singh');
  const c = computeDynamicPaletteTokens(145);

  assert.deepEqual(a, b);
  assert.match(a.accentLight, /^#[0-9a-f]{6}$/);
  assert.match(a.accentDark, /^#[0-9a-f]{6}$/);
  assert.match(c.accentLight, /^#[0-9a-f]{6}$/);
  assert.match(c.glow1, /^hsla\(/);
  assert.match(c.glow2, /^hsla\(/);
});
