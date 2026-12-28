import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cacheDirectTrackStreams,
  fetchTrendingTracksSmart,
  getCachedPlayableAudioUrl,
  isAiStudioPreviewHost,
  resetMobileCatalogStateForTests,
  resolveDownloadAudioUrl,
  resolvePlayableAudioUrl,
  searchTracksSmart,
} from './mobileCatalog.ts';

test('isAiStudioPreviewHost detects AI Studio preview URLs cleanly', () => {
  assert.equal(
    isAiStudioPreviewHost('https://ais-pre-sr3mhr56kh3j35st6fp5tq-961918699738.asia-southeast1.run.app'),
    true
  );
  assert.equal(
    isAiStudioPreviewHost('https://ais-dev-sr3mhr56kh3j35st6fp5tq-961918699738.asia-southeast1.run.app'),
    true
  );
  assert.equal(isAiStudioPreviewHost('https://api.mplay.example.com'), false);
  assert.equal(isAiStudioPreviewHost(''), false);
});

test('fetchTrendingTracksSmart falls back to direct JioSaavn catalog and caches playable CDN URLs when backend returns HTML cookie gate', async () => {
  resetMobileCatalogStateForTests();
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.includes('/api/tracks/trending')) {
      return new Response('<html><title>302 Found</title></html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      });
    }
    if (url.startsWith('https://saavn.sumit.co/api/search/songs')) {
      return new Response(
        JSON.stringify({
          data: {
            results: [
              {
                id: 'saavnAbc1',
                name: 'Kesariya',
                duration: 268,
                playCount: 1200000,
                language: 'hindi',
                artists: { primary: [{ name: 'Arijit Singh' }] },
                image: [{ quality: '500x500', url: 'https://c.saavncdn.com/123/kesariya_500x500.jpg' }],
                downloadUrl: [
                  { quality: '160kbps', url: 'https://aac.saavncdn.com/123/kesariya_160.mp4' },
                  { quality: '320kbps', url: 'https://aac.saavncdn.com/123/kesariya_320.mp4' },
                ],
              },
            ],
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }
    throw new Error(`Unexpected fetch URL in test: ${url}`);
  }) as typeof fetch;

  try {
    const tracks = await fetchTrendingTracksSmart({
      genre: 'Bollywood',
      limit: 12,
      seed: 42,
    });
    assert.equal(tracks.length, 1);
    assert.equal(tracks[0].title, 'Kesariya');
    assert.equal(tracks[0].artist, 'Arijit Singh');

    cacheDirectTrackStreams(tracks[0].id, {
      hd: 'https://aac.saavncdn.com/123/kesariya_320.mp4',
      auto: 'https://aac.saavncdn.com/123/kesariya_160.mp4',
    });

    assert.equal(getCachedPlayableAudioUrl(tracks[0], 'hd'), 'https://aac.saavncdn.com/123/kesariya_320.mp4');
    assert.equal(getCachedPlayableAudioUrl(tracks[0], 'auto'), 'https://aac.saavncdn.com/123/kesariya_160.mp4');

    const hdUrl = await resolvePlayableAudioUrl(tracks[0], 'hd');
    const autoUrl = await resolvePlayableAudioUrl(tracks[0], 'auto');
    assert.equal(hdUrl, 'https://aac.saavncdn.com/123/kesariya_320.mp4');
    assert.equal(autoUrl, 'https://aac.saavncdn.com/123/kesariya_160.mp4');
  } finally {
    globalThis.fetch = originalFetch;
    resetMobileCatalogStateForTests();
  }
});

test('searchTracksSmart and resolveDownloadAudioUrl fall back cleanly without backend', async () => {
  resetMobileCatalogStateForTests();
  const originalFetch = globalThis.fetch;

  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (url.includes('/api/tracks/search')) {
      throw new TypeError('Failed to fetch');
    }
    if (url.startsWith('https://saavn.sumit.co/api/search/songs')) {
      return new Response(
        JSON.stringify({
          data: {
            results: [
              {
                id: 'saavnXyz9',
                name: 'Apna Bana Le',
                duration: 245,
                language: 'hindi',
                artists: { primary: [{ name: 'Arijit Singh' }] },
                image: [{ quality: '500x500', url: 'https://c.saavncdn.com/456/apna_500x500.jpg' }],
                downloadUrl: [
                  { quality: '320kbps', url: 'https://aac.saavncdn.com/456/apna_320.mp4' },
                ],
              },
            ],
          },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }
    throw new Error(`Unexpected fetch URL: ${url}`);
  }) as typeof fetch;

  try {
    const results = await searchTracksSmart({
      query: 'Apna Bana Le',
      source: 'jiosaavn',
      limit: 10,
    });
    assert.equal(results.length, 1);
    assert.equal(results[0].sourceId, 'saavnXyz9');

    const dlUrl = await resolveDownloadAudioUrl(results[0], 'hd');
    assert.equal(dlUrl, 'https://aac.saavncdn.com/456/apna_320.mp4');
  } finally {
    globalThis.fetch = originalFetch;
    resetMobileCatalogStateForTests();
  }
});
