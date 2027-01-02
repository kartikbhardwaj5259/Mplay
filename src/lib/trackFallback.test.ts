import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFallbackSearchQueries,
  cleanTrackQueryText,
  pickBestFallbackTrack,
  scoreFallbackTrackMatch,
} from './trackFallback.ts';

describe('trackFallback', () => {
  it('cleans YouTube noise and builds prioritized search queries', () => {
    const queries = buildFallbackSearchQueries({
      title: '💖 Harrdy Sandhu - Backbone 💖 (Official Video) | Latest Punjabi Songs',
      artist: 'Harrdy Sandhu - Topic',
    });
    assert.ok(queries.length >= 1);
    assert.ok(!queries[0].includes('Official Video'));
    assert.ok(!queries[0].includes('💖'));
    assert.ok(!queries[0].toLowerCase().includes('topic'));
    assert.equal(cleanTrackQueryText('Kesariya (Lyrics) | Brahmastra'), 'Kesariya');
  });

  it('rejects karaoke covers and 30s previews, selecting the real full-length studio track', () => {
    const source = { title: 'Believer', artist: 'Imagine Dragons', duration: 204 };
    const karaoke = {
      title: 'Believer (Originally Perfomed By Imagine Dragons) (Melody Karaoke Version)',
      artist: 'ZZang KARAOKE',
      duration: 203,
      source: 'jiosaavn' as const,
      isPreview: false,
    };
    const previewTrack = {
      title: 'Believer',
      artist: 'Imagine Dragons',
      duration: 30,
      source: 'itunes' as const,
      isPreview: true,
    };
    const originalAudius = {
      title: 'Believer',
      artist: 'Imagine Dragons',
      duration: 204,
      source: 'audius' as const,
      isPreview: false,
    };

    assert.ok(scoreFallbackTrackMatch(source, karaoke) < 0);
    assert.ok(scoreFallbackTrackMatch(source, previewTrack) < 0);
    const picked = pickBestFallbackTrack(source, [karaoke, previewTrack, originalAudius]);
    assert.equal(picked?.source, 'audius');
    assert.equal(picked?.artist, 'Imagine Dragons');
  });

  it('rejects unrelated devotional/random tracks returned for viral mixes', () => {
    const source = {
      title: 'POPULAR TIKTOK SONGS 2026',
      artist: 'Top Viral Hits',
      duration: 580,
    };
    const wrongTrack = {
      title: 'Mahadev Aadesh Alakh Niranjan',
      artist: 'TcSoulBeatz',
      duration: 580,
      source: 'jiosaavn' as const,
      isPreview: false,
    };

    assert.equal(pickBestFallbackTrack(source, [wrongTrack]), null);
  });

  it('prefers full-length JioSaavn studio track over Audius when both match', () => {
    const source = { title: 'Kesariya', artist: 'Arijit Singh, Pritam', duration: 268 };
    const saavn = {
      title: 'Kesariya',
      artist: 'Pritam, Arijit Singh, Amitabh Bhattacharya',
      duration: 268,
      source: 'jiosaavn' as const,
      isPreview: false,
    };
    const audius = {
      title: 'Kesariya',
      artist: 'Pritam & Arijit Singh',
      duration: 268,
      source: 'audius' as const,
      isPreview: false,
    };

    const picked = pickBestFallbackTrack(source, [audius, saavn]);
    assert.equal(picked?.source, 'jiosaavn');
  });

  it('rejects same-title songs by completely different artists so artwork and audio never mismatch', () => {
    const source = { title: 'Said & Done', artist: 'Arjan Dhillon', duration: 189 };
    const impostor = {
      title: "When It's All Said and Done (with P. Cruz)",
      artist: 'Lex Rush',
      duration: 195,
      source: 'audius' as const,
      isPreview: false,
    };
    const exactSameNameImpostor = {
      title: 'Said & Done',
      artist: 'Someone Else',
      duration: 189,
      source: 'jiosaavn' as const,
      isPreview: false,
    };
    const authenticSaavn = {
      title: 'Said & Done',
      artist: 'Arjan Dhillon, Qarn Mallhi',
      duration: 188,
      source: 'jiosaavn' as const,
      isPreview: false,
    };

    assert.ok(scoreFallbackTrackMatch(source, impostor) < 0);
    assert.ok(scoreFallbackTrackMatch(source, exactSameNameImpostor) < 0);
    assert.equal(pickBestFallbackTrack(source, [impostor, exactSameNameImpostor]), null);
    assert.equal(
      pickBestFallbackTrack(source, [impostor, exactSameNameImpostor, authenticSaavn])?.artist,
      'Arjan Dhillon, Qarn Mallhi'
    );
  });
});
