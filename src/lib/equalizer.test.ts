import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_EQUALIZER_SETTINGS,
  EQUALIZER_PRESETS,
  clampBassBoost,
  clampEqGain,
  getPresetSettings,
  isSameOriginStreamUrl,
  normalizeEqualizerSettings,
} from './equalizer';

test('normalizeEqualizerSettings clamps band dB and bassBoost cleanly', () => {
  assert.deepEqual(normalizeEqualizerSettings(null), DEFAULT_EQUALIZER_SETTINGS);
  const parsed = normalizeEqualizerSettings({
    enabled: true,
    preset: 'custom',
    bands: [25, -20, 4.34, 'bad', 12],
    bassBoost: 150,
  });
  assert.equal(parsed.enabled, true);
  assert.equal(parsed.preset, 'custom');
  assert.deepEqual(parsed.bands, [12, -12, 4.3, 0, 12]);
  assert.equal(parsed.bassBoost, 100);
});

test('getPresetSettings resolves preset curves and enables EQ', () => {
  const heavyBass = getPresetSettings('bass');
  assert.equal(heavyBass.enabled, true);
  assert.equal(heavyBass.preset, 'bass');
  assert.equal(heavyBass.bassBoost, 65);
  assert.equal(heavyBass.bands[0], 7);
  assert.ok(EQUALIZER_PRESETS.length >= 7);
});

test('clamp helpers handle NaN and boundary values', () => {
  assert.equal(clampEqGain(Number.NaN), 0);
  assert.equal(clampBassBoost(-10), 0);
  assert.equal(clampBassBoost(42.7), 43);
});

test('isSameOriginStreamUrl allows local /api streams and rejects cross-origin CDNs', () => {
  assert.equal(isSameOriginStreamUrl('/api/tracks/jiosaavn/123/stream', 'https://mplay.app'), true);
  assert.equal(
    isSameOriginStreamUrl('https://mplay.app/api/tracks/jiosaavn/123/stream', 'https://mplay.app'),
    true
  );
  assert.equal(
    isSameOriginStreamUrl('https://aac.saavncdn.com/foo.m4a', 'https://mplay.app'),
    false
  );
});
