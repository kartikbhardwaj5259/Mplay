import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decodeHtmlEntities,
  dedupeTracks,
  getSaavnGenreQuery,
  isAllowedSaavnUrl,
  isValidJioSaavnId,
  mapSaavnSongToTrack,
  pickBestSaavnAudioUrls,
} from './jiosaavn.ts';

test('isValidJioSaavnId validates strict IDs', () => {
  assert.equal(isValidJioSaavnId('rjkrTnma'), true);
  assert.equal(isValidJioSaavnId('abc_12-XY'), true);
  assert.equal(isValidJioSaavnId('a'), false);
  assert.equal(isValidJioSaavnId('bad/id?x=1'), false);
});

test('decodeHtmlEntities decodes quotes and ampersands safely', () => {
  assert.equal(decodeHtmlEntities('Tu Mil Jaaye (From &quot;KING&quot;)'), 'Tu Mil Jaaye (From "KING")');
  assert.equal(decodeHtmlEntities('Rock &amp; Roll&#039;s Best'), "Rock & Roll's Best");
});

test('isAllowedSaavnUrl permits only HTTPS saavncdn hosts', () => {
  assert.equal(isAllowedSaavnUrl('https://aac.saavncdn.com/871/track_320.mp4'), true);
  assert.equal(isAllowedSaavnUrl('https://c.saavncdn.com/871/cover_500x500.jpg'), true);
  assert.equal(isAllowedSaavnUrl('http://aac.saavncdn.com/871/track_320.mp4'), false);
  assert.equal(isAllowedSaavnUrl('https://evil.example/track.mp4'), false);
});

test('pickBestSaavnAudioUrls chooses 320kbps HD and 160kbps Auto', () => {
  const urls = pickBestSaavnAudioUrls([
    { quality: '48kbps', url: 'https://aac.saavncdn.com/1/a_48.mp4' },
    { quality: '160kbps', url: 'https://aac.saavncdn.com/1/a_160.mp4' },
    { quality: '320kbps', url: 'https://aac.saavncdn.com/1/a_320.mp4' },
    { quality: '96kbps', url: 'https://evil.example/a_96.mp4' },
  ]);
  assert.deepEqual(urls, {
    hd: 'https://aac.saavncdn.com/1/a_320.mp4',
    auto: 'https://aac.saavncdn.com/1/a_160.mp4',
  });
});

test('mapSaavnSongToTrack produces playable downloadable HD track', () => {
  const mapped = mapSaavnSongToTrack(
    {
      id: 'rjkrTnma',
      name: 'Kesariya (From &quot;Brahmastra&quot;)',
      duration: 268,
      language: 'hindi',
      playCount: 215000000,
      album: { name: 'Brahmastra' },
      artists: { primary: [{ name: 'Pritam' }, { name: 'Arijit Singh' }] },
      image: [
        { quality: '150x150', url: 'https://c.saavncdn.com/1/c_150.jpg' },
        { quality: '500x500', url: 'https://c.saavncdn.com/1/c_500.jpg' },
      ],
      downloadUrl: [
        { quality: '160kbps', url: 'https://aac.saavncdn.com/1/t_160.mp4' },
        { quality: '320kbps', url: 'https://aac.saavncdn.com/1/t_320.mp4' },
      ],
    },
    'All Genres',
    '/fallback.jpg'
  );
  assert.ok(mapped);
  assert.equal(mapped.track.id, 'jiosaavn:rjkrTnma');
  assert.equal(mapped.track.title, 'Kesariya (From "Brahmastra")');
  assert.equal(mapped.track.artist, 'Pritam, Arijit Singh');
  assert.equal(mapped.track.genre, 'Bollywood');
  assert.equal(mapped.track.bitrate, '320kbps');
  assert.equal(mapped.track.downloadable, true);
  assert.equal(mapped.track.artworkUrl, 'https://c.saavncdn.com/1/c_500.jpg');
});

test('dedupeTracks removes duplicates by id, title/artist, movie suffix, and swapped artists', () => {
  const base = mapSaavnSongToTrack(
    {
      id: 'song1111',
      name: 'Gehra Hua (From "Dhurandhar")',
      duration: 362,
      artists: { primary: [{ name: 'Shashwat Sachdev' }, { name: 'Arijit Singh' }] },
      downloadUrl: [{ quality: '320kbps', url: 'https://aac.saavncdn.com/1/s_320.mp4' }],
    },
    'Bollywood',
    '/fallback.jpg'
  )!.track;

  const dupSameId = { ...base };
  const dupSwapped = mapSaavnSongToTrack(
    {
      id: 'song2222',
      name: 'Gehra Hua',
      duration: 362,
      artists: { primary: [{ name: 'Irshad Kamil' }, { name: 'Arijit Singh' }] },
      downloadUrl: [{ quality: '320kbps', url: 'https://aac.saavncdn.com/1/s2_320.mp4' }],
    },
    'Bollywood',
    '/fallback.jpg'
  )!.track;

  const unique = dedupeTracks([base, dupSameId, dupSwapped]);
  assert.equal(unique.length, 1);
});

test('getSaavnGenreQuery returns Indian genre queries without literal trending clips', () => {
  const all = getSaavnGenreQuery('All Genres');
  assert.ok(all.includes('bollywood'));
  assert.equal(all.includes('trending'), false);
  assert.ok(getSaavnGenreQuery('Punjabi').includes('punjabi'));
  assert.ok(getSaavnGenreQuery('Tamil').includes('tamil'));
  assert.ok(getSaavnGenreQuery('Sufi').includes('sufi'));
});
