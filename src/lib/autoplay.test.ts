import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getRelatedSearchQuery,
  mergeRelatedQueue,
  pickAutoQueueTracks,
} from './autoplay';
import type { Track } from '../types/music';

function makeTrack(
  id: string,
  artist: string,
  genre: string,
  source: Track['source'] = 'jiosaavn',
  album?: string
): Track {
  return {
    id,
    source,
    sourceId: id,
    title: `Song ${id}`,
    artist,
    genre,
    album,
    duration: 200,
    artworkUrl: '',
    streamUrl: '',
    downloadUrl: '',
    downloadable: false,
    isPreview: false,
    fileExt: 'm4a',
  };
}

test('getRelatedSearchQuery extracts clean primary artist and skips generic labels', () => {
  assert.equal(getRelatedSearchQuery(makeTrack('1', 'Diljit Dosanjh, Intense', 'Punjabi')), 'Diljit Dosanjh');
  assert.equal(getRelatedSearchQuery(makeTrack('2', 'Various Artists', '90s Bollywood')), '90s Bollywood');
  assert.equal(getRelatedSearchQuery(null), '');
});

test('pickAutoQueueTracks prioritizes primary artist, album, and genre while deduplicating', () => {
  const current = makeTrack('1', 'Arijit Singh, Pritam', 'Bollywood', 'jiosaavn', 'Brahmastra');
  const alreadyQueued = makeTrack('2', 'Arijit Singh', 'Bollywood');
  const otherGenre = makeTrack('3', 'Drake', 'Hip-Hop', 'audius');
  const sameGenre = makeTrack('4', 'Jubin Nautiyal', 'Bollywood');
  const sameCoArtist = makeTrack('5', 'Pritam', 'Hindi Pop');
  const samePrimaryArtist = makeTrack('6', 'Arijit Singh', 'Sufi');
  const samePrimaryAndAlbum = makeTrack('7', 'Arijit Singh', 'Bollywood', 'jiosaavn', 'Brahmastra');

  const picked = pickAutoQueueTracks({
    currentTrack: current,
    candidates: [current, alreadyQueued, otherGenre, sameGenre, sameCoArtist, samePrimaryArtist, samePrimaryAndAlbum, samePrimaryAndAlbum],
    queue: [alreadyQueued],
    history: [],
    limit: 4,
  });

  assert.deepEqual(
    picked.map((t) => t.id),
    ['7', '6', '5', '4']
  );
});

test('pickAutoQueueTracks avoids recent history until fresh candidates run out', () => {
  const current = makeTrack('1', 'Artist A', 'Punjabi');
  const recent = makeTrack('2', 'Artist A', 'Punjabi');
  const fresh = makeTrack('3', 'Artist B', 'Punjabi');

  const picked = pickAutoQueueTracks({
    currentTrack: current,
    candidates: [recent, fresh],
    queue: [],
    history: [recent],
    limit: 2,
  });

  assert.deepEqual(
    picked.map((t) => t.id),
    ['3', '2']
  );
});

test('mergeRelatedQueue preserves manual songs and replaces stale auto-queued songs', () => {
  const manual = makeTrack('m1', 'Manual Artist', 'Rock');
  const staleAuto = makeTrack('a1', 'Old Artist', 'Pop');
  const newRel1 = makeTrack('n1', 'Diljit Dosanjh', 'Punjabi');
  const newRel2 = makeTrack('n2', 'Diljit Dosanjh', 'Punjabi');

  const { nextQueue, nextAutoQueuedIds } = mergeRelatedQueue({
    existingQueue: [manual, staleAuto],
    autoQueuedIds: new Set(['a1']),
    newRelatedTracks: [newRel1, manual, newRel2],
    currentTrackId: 'cur',
  });

  assert.deepEqual(
    nextQueue.map((t) => t.id),
    ['m1', 'n1', 'n2']
  );
  assert.deepEqual([...nextAutoQueuedIds], ['n1', 'n2']);
});

test('pickAutoQueueTracks skips duplicate titles with different track IDs and movie tags', () => {
  const current: Track = { ...makeTrack('1', 'Arijit Singh', 'Bollywood'), title: 'Apna Bana Le' };
  const duplicateCopy: Track = {
    ...makeTrack('dup-2', 'Sachin-Jigar, Arijit Singh', 'Bollywood'),
    title: 'Apna Bana Le (From "Bhediya")',
  };
  const distinct: Track = { ...makeTrack('3', 'Arijit Singh', 'Bollywood'), title: 'Kesariya' };

  const picked = pickAutoQueueTracks({
    currentTrack: current,
    candidates: [duplicateCopy, distinct],
    queue: [],
    history: [],
    limit: 5,
  });

  assert.deepEqual(
    picked.map((t) => t.id),
    ['3']
  );
});

