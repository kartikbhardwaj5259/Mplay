import assert from 'node:assert/strict';
import test from 'node:test';
import type { Track } from '../types/music.ts';
import {
  buildNativeMediaPayload,
  shouldSyncPositionUpdate,
  subscribeNativeMediaActions,
  syncNativeEqualizer,
  syncNativeMediaState,
  upgradeArtworkToHd,
} from './nativeMediaControls.ts';

const SAMPLE_TRACK: Track = {
  id: 'jiosaavn:123',
  source: 'jiosaavn',
  sourceId: '123',
  title: 'Kesariya',
  artist: 'Arijit Singh',
  album: 'Brahmastra',
  genre: 'Bollywood',
  duration: 268,
  artworkUrl: 'https://c.saavncdn.com/123/kesariya_500x500.jpg',
  streamUrl: '/api/tracks/jiosaavn/123/stream',
  downloadUrl: '/api/tracks/jiosaavn/123/download',
  downloadable: true,
  isPreview: false,
  fileExt: 'm4a',
};

test('upgradeArtworkToHd upgrades low-res Saavn, iTunes, and YouTube artwork to HD', () => {
  assert.equal(
    upgradeArtworkToHd('https://c.saavncdn.com/123/cover-150x150.jpg'),
    'https://c.saavncdn.com/123/cover-500x500.jpg'
  );
  assert.equal(
    upgradeArtworkToHd('https://is1-ssl.mzstatic.com/image/thumb/100x100bb.jpg'),
    'https://is1-ssl.mzstatic.com/image/thumb/600x600bb.jpg'
  );
  assert.equal(
    upgradeArtworkToHd('https://i.ytimg.com/vi/abc123/mqdefault.jpg'),
    'https://i.ytimg.com/vi/abc123/hqdefault.jpg'
  );
});

test('buildNativeMediaPayload normalizes duration, clamps position, and preserves HTTPS artwork', () => {
  const payload = buildNativeMediaPayload(SAMPLE_TRACK, true, 0, 310);
  assert.equal(payload.title, 'Kesariya');
  assert.equal(payload.artist, 'Arijit Singh');
  assert.equal(payload.album, 'Brahmastra');
  assert.equal(payload.artworkUrl, 'https://c.saavncdn.com/123/kesariya_500x500.jpg');
  assert.equal(payload.isPlaying, true);
  assert.equal(payload.durationSec, 268);
  assert.equal(payload.positionSec, 268);
});

test('buildNativeMediaPayload strips relative fallback artwork paths and clamps negative positions', () => {
  const localArtTrack: Track = {
    ...SAMPLE_TRACK,
    album: undefined,
    artworkUrl: '/src/assets/images/room_cover_lofi.jpg',
  };
  const payload = buildNativeMediaPayload(localArtTrack, false, 180, -5);
  assert.equal(payload.album, 'Bollywood');
  assert.equal(payload.artworkUrl, '');
  assert.equal(payload.isPlaying, false);
  assert.equal(payload.positionSec, 0);
});

test('shouldSyncPositionUpdate respects throttle interval and force flag', () => {
  assert.equal(shouldSyncPositionUpdate(0, 1000, false), true);
  assert.equal(shouldSyncPositionUpdate(1000, 1400, false, 1500), false);
  assert.equal(shouldSyncPositionUpdate(1000, 2600, false, 1500), true);
  assert.equal(shouldSyncPositionUpdate(1000, 1100, true, 1500), true);
});

test('native media helpers safely no-op outside native Android runtime', async () => {
  await syncNativeMediaState(buildNativeMediaPayload(SAMPLE_TRACK, true, 268, 12));
  await syncNativeMediaState(null);
  await syncNativeEqualizer({ enabled: true, bands: [4, 2, 0, 2, 4], bassBoost: 30 });
  const unsub = subscribeNativeMediaActions(() => {});
  unsub();
});
