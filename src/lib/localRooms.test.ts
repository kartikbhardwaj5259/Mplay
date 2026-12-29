import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyLocalRoomEvent,
  createLocalRoomRecord,
  findLocalRoomByCode,
} from './localRooms';
import type { Track, UserProfile } from '../types/music';

const HOST: UserProfile = { id: 'u1', name: 'Kartik', color: '#2563EB' };
const SAMPLE_TRACK: Track = {
  id: 'yt-abc123def45',
  source: 'youtube',
  sourceId: 'abc123def45',
  title: 'Kesariya',
  artist: 'Arijit Singh',
  genre: 'Bollywood',
  duration: 210,
  artworkUrl: 'https://i.ytimg.com/vi/abc123def45/hqdefault.jpg',
  streamUrl: '',
  downloadUrl: '',
  downloadable: false,
  isPreview: false,
  fileExt: 'm4a',
};

test('createLocalRoomRecord creates a code-only room and finds it by full or suffix code', () => {
  const room = createLocalRoomRecord({
    name: '',
    isPublic: false,
    host: HOST,
    initialTrack: SAMPLE_TRACK,
  });
  assert.match(room.code, /^SR-[A-Z0-9]{4}$/);
  assert.equal(room.name, "Kartik's Room");
  assert.equal(room.hostId, 'u1');

  const suffix = room.code.replace(/^SR-/, '');
  assert.equal(findLocalRoomByCode([room], room.code)?.code, room.code);
  assert.equal(findLocalRoomByCode([room], suffix)?.code, room.code);
  assert.equal(findLocalRoomByCode([room], `  ${suffix.toLowerCase()}  `)?.code, room.code);
});

test('applyLocalRoomEvent handles queue, playback, and chat cleanly', () => {
  let room = createLocalRoomRecord({ name: 'Night Session', host: HOST });
  room = applyLocalRoomEvent(room, { type: 'playback:load', track: SAMPLE_TRACK, autoPlay: true }, HOST, 1000);
  assert.equal(room.playback.currentTrack?.id, SAMPLE_TRACK.id);
  assert.equal(room.playback.isPlaying, true);

  room = applyLocalRoomEvent(room, { type: 'chat:send', id: 'c1', text: 'Fire track!' }, HOST, 2000);
  assert.equal(room.messages.at(-1)?.text, 'Fire track!');
});
