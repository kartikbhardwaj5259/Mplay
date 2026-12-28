import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractYouTubeMusicSearchJson,
  extractYouTubeWebInitialData,
  formatTrackQualityLabel,
  getNextYouTubeThumbFallback,
  getYouTubeGenreQuery,
  isValidYouTubeId,
  parseDurationText,
  parseYouTubeMusicBrowsePlaylist,
  parseYouTubeMusicSongs,
  parseYouTubeWebVideos,
  upgradeYouTubeThumb,
} from './youtube.ts';

test('isValidYouTubeId validates strict 11-char YouTube video IDs', () => {
  assert.equal(isValidYouTubeId('J7p4bzqLvCw'), true);
  assert.equal(isValidYouTubeId('4NRXx6U8ABQ'), true);
  assert.equal(isValidYouTubeId('short'), false);
  assert.equal(isValidYouTubeId('bad/id?x=12'), false);
  assert.equal(isValidYouTubeId(null), false);
});

test('parseDurationText parses mm:ss and hh:mm:ss cleanly', () => {
  assert.equal(parseDurationText('3:22'), 202);
  assert.equal(parseDurationText('0:45'), 45);
  assert.equal(parseDurationText('1:02:03'), 3723);
  assert.equal(parseDurationText('LIVE'), 0);
  assert.equal(parseDurationText(''), 0);
});

test('upgradeYouTubeThumb upgrades allowed googleusercontent hosts and blocks untrusted URLs', () => {
  const input =
    'https://yt3.googleusercontent.com/abc123=w120-h120-l90-rj';
  assert.equal(
    upgradeYouTubeThumb(input, '/fallback.jpg'),
    'https://yt3.googleusercontent.com/abc123=w1200-h1200-l95-rj'
  );
  assert.equal(
    upgradeYouTubeThumb('https://i.ytimg.com/vi/abc12345678/hqdefault.jpg?sqp=-oaymwEW&rs=XYZ', '/fallback.jpg'),
    'https://i.ytimg.com/vi/abc12345678/sddefault.jpg'
  );
  assert.equal(
    upgradeYouTubeThumb('https://evil.example/pic.jpg', '/fallback.jpg'),
    '/fallback.jpg'
  );
  assert.equal(
    upgradeYouTubeThumb('http://i.ytimg.com/vi/abc/hqdefault.jpg', '/fallback.jpg'),
    '/fallback.jpg'
  );
});

test('getNextYouTubeThumbFallback steps down YouTube thumbnail sizes cleanly', () => {
  assert.equal(
    getNextYouTubeThumbFallback('https://i.ytimg.com/vi/abc12345678/maxresdefault.jpg'),
    'https://i.ytimg.com/vi/abc12345678/sddefault.jpg'
  );
  assert.equal(
    getNextYouTubeThumbFallback('https://i.ytimg.com/vi/abc12345678/sddefault.jpg'),
    'https://i.ytimg.com/vi/abc12345678/hqdefault.jpg'
  );
  assert.equal(
    getNextYouTubeThumbFallback('https://i.ytimg.com/vi/abc12345678/hqdefault.jpg'),
    null
  );
  assert.equal(
    getNextYouTubeThumbFallback('https://yt3.googleusercontent.com/abc=w1200-h1200-l95-rj'),
    null
  );
});

test('parseYouTubeMusicSongs extracts valid songs and deduplicates', () => {
  const payload = {
    contents: {
      tabbedSearchResultsRenderer: {
        tabs: [
          {
            tabRenderer: {
              content: {
                sectionListRenderer: {
                  contents: [
                    {
                      musicShelfRenderer: {
                        contents: [
                          {
                            musicResponsiveListItemRenderer: {
                              playlistItemData: { videoId: 'J7p4bzqLvCw' },
                              flexColumns: [
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: { runs: [{ text: 'Blinding Lights' }] },
                                  },
                                },
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: {
                                      runs: [
                                        { text: 'The Weeknd' },
                                        { text: ' • ' },
                                        { text: 'After Hours' },
                                        { text: ' • ' },
                                        { text: '3:22' },
                                      ],
                                    },
                                  },
                                },
                              ],
                              thumbnail: {
                                musicThumbnailRenderer: {
                                  thumbnail: {
                                    thumbnails: [
                                      {
                                        url: 'https://yt3.googleusercontent.com/cover=w120-h120-l90-rj',
                                      },
                                    ],
                                  },
                                },
                              },
                            },
                          },
                          {
                            musicResponsiveListItemRenderer: {
                              playlistItemData: { videoId: 'J7p4bzqLvCw' },
                              flexColumns: [
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: { runs: [{ text: 'Duplicate Entry' }] },
                                  },
                                },
                              ],
                            },
                          },
                        ],
                      },
                    },
                  ],
                },
              },
            },
          },
        ],
      },
    },
  };

  const songs = parseYouTubeMusicSongs(payload, 'Pop', () => '/fallback.jpg', 10);
  assert.equal(songs.length, 1);
  assert.equal(songs[0].id, 'youtube:J7p4bzqLvCw');
  assert.equal(songs[0].source, 'youtube');
  assert.equal(songs[0].title, 'Blinding Lights');
  assert.equal(songs[0].artist, 'The Weeknd');
  assert.equal(songs[0].album, 'After Hours');
  assert.equal(songs[0].duration, 202);
  assert.equal(songs[0].downloadable, false);
  assert.equal(songs[0].artworkUrl, 'https://yt3.googleusercontent.com/cover=w1200-h1200-l95-rj');
});

test('parseYouTubeWebVideos strips Topic suffix and skips livestreams', () => {
  const payload = {
    contents: {
      twoColumnSearchResultsRenderer: {
        primaryContents: {
          sectionListRenderer: {
            contents: [
              {
                itemSectionRenderer: {
                  contents: [
                    {
                      videoRenderer: {
                        videoId: '4NRXx6U8ABQ',
                        title: { runs: [{ text: 'Save Your Tears' }] },
                        ownerText: { runs: [{ text: 'The Weeknd - Topic' }] },
                        lengthText: { simpleText: '3:35' },
                        thumbnail: {
                          thumbnails: [{ url: 'https://i.ytimg.com/vi/4NRXx6U8ABQ/hqdefault.jpg' }],
                        },
                      },
                    },
                    {
                      videoRenderer: {
                        videoId: 'jfKfPfyJRdk',
                        title: { runs: [{ text: 'lofi hip hop radio' }] },
                        ownerText: { runs: [{ text: 'Lofi Girl' }] },
                      },
                    },
                  ],
                },
              },
            ],
          },
        },
      },
    },
  };

  const tracks = parseYouTubeWebVideos(payload, 'Pop', () => '/fallback.jpg', 10);
  assert.equal(tracks.length, 1);
  assert.equal(tracks[0].artist, 'The Weeknd');
  assert.equal(tracks[0].duration, 215);
});

test('genre query helper and track quality label work cleanly', () => {
  assert.ok(getYouTubeGenreQuery('All Genres').toLowerCase().includes('hindi'));
  assert.ok(getYouTubeGenreQuery('Bollywood').toLowerCase().includes('bollywood'));
  assert.ok(getYouTubeGenreQuery('Punjabi').toLowerCase().includes('punjabi'));
  assert.ok(getYouTubeGenreQuery('Tamil').toLowerCase().includes('tamil'));
  assert.ok(getYouTubeGenreQuery('Lo-Fi').toLowerCase().includes('lofi'));
  assert.equal(formatTrackQualityLabel({ source: 'youtube', isPreview: false }), 'YouTube HD');
  assert.equal(formatTrackQualityLabel({ source: 'audius', isPreview: false }), 'Full Track');
  assert.equal(formatTrackQualityLabel({ source: 'itunes', isPreview: true }), '30s Preview');
});

test('extractYouTubeMusicSearchJson and extractYouTubeWebInitialData decode embedded JSON cleanly', () => {
  const ytmHtml = `<script>initialData.push({path: '\\/search', params: JSON.parse('{}'), data: '\\x7b\\x22ok\\x22:true\\x7d'});</script>`;
  assert.deepEqual(extractYouTubeMusicSearchJson(ytmHtml), { ok: true });
  assert.equal(extractYouTubeMusicSearchJson('<html></html>'), null);

  const ytWebHtml = `<script>var ytInitialData = {"contents":{"hello":"world"}};</script>`;
  assert.deepEqual(extractYouTubeWebInitialData(ytWebHtml), { contents: { hello: 'world' } });
  assert.equal(extractYouTubeWebInitialData('<html></html>'), null);
});

test('parseYouTubeMusicBrowsePlaylist extracts official chart playlist tracks with HD covers', () => {
  const payload = {
    contents: {
      singleColumnBrowseResultsRenderer: {
        tabs: [
          {
            tabRenderer: {
              content: {
                sectionListRenderer: {
                  contents: [
                    {
                      musicPlaylistShelfRenderer: {
                        contents: [
                          {
                            musicResponsiveListItemRenderer: {
                              playlistItemData: { videoId: 'OZsEX6C9djo' },
                              flexColumns: [
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: { runs: [{ text: 'FA FA FA' }] },
                                  },
                                },
                                {
                                  musicResponsiveListItemFlexColumnRenderer: {
                                    text: { runs: [{ text: 'Sai Abhyankkar' }] },
                                  },
                                },
                              ],
                              fixedColumns: [
                                {
                                  musicResponsiveListItemFixedColumnRenderer: {
                                    text: { runs: [{ text: '2:55' }] },
                                  },
                                },
                              ],
                              thumbnail: {
                                musicThumbnailRenderer: {
                                  thumbnail: {
                                    thumbnails: [
                                      { url: 'https://yt3.googleusercontent.com/chart=w120-h120-l90-rj' },
                                    ],
                                  },
                                },
                              },
                            },
                          },
                        ],
                      },
                    },
                  ],
                },
              },
            },
          },
        ],
      },
    },
  };

  const tracks = parseYouTubeMusicBrowsePlaylist(payload, 'All Genres', () => '/fallback.jpg', 10);
  assert.equal(tracks.length, 1);
  assert.equal(tracks[0].id, 'youtube:OZsEX6C9djo');
  assert.equal(tracks[0].title, 'FA FA FA');
  assert.equal(tracks[0].artist, 'Sai Abhyankkar');
  assert.equal(tracks[0].duration, 175);
  assert.equal(tracks[0].artworkUrl, 'https://yt3.googleusercontent.com/chart=w1200-h1200-l95-rj');
});
