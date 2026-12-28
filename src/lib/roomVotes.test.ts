import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getSkipVoteThreshold,
  pruneVotesForMembers,
  sortQueueByVotes,
  toggleUserVote,
} from './roomVotes';
import type { Track } from '../types/music';

function makeTrack(id: string): Track {
  return {
    id,
    source: 'audius',
    sourceId: id,
    title: `Song ${id}`,
    artist: 'Artist',
    genre: 'Lo-Fi',
    duration: 200,
    artworkUrl: '',
    streamUrl: '',
    downloadUrl: '',
    downloadable: true,
    isPreview: false,
    fileExt: 'mp3',
  };
}

test('getSkipVoteThreshold requires majority of active listeners', () => {
  assert.equal(getSkipVoteThreshold(0), 1);
  assert.equal(getSkipVoteThreshold(1), 1);
  assert.equal(getSkipVoteThreshold(2), 2);
  assert.equal(getSkipVoteThreshold(3), 2);
  assert.equal(getSkipVoteThreshold(4), 3);
  assert.equal(getSkipVoteThreshold(5), 3);
  assert.equal(getSkipVoteThreshold(6), 4);
});

test('toggleUserVote adds and removes user id idempotently', () => {
  const first = toggleUserVote(undefined, 'u1');
  assert.equal(first.added, true);
  assert.deepEqual(first.nextVotes, ['u1']);

  const second = toggleUserVote(first.nextVotes, 'u2');
  assert.deepEqual(second.nextVotes, ['u1', 'u2']);

  const removed = toggleUserVote(second.nextVotes, 'u1');
  assert.equal(removed.added, false);
  assert.deepEqual(removed.nextVotes, ['u2']);
});

test('sortQueueByVotes orders by descending vote count and preserves tie order', () => {
  const t1 = makeTrack('1');
  const t2 = makeTrack('2');
  const t3 = makeTrack('3');
  const sorted = sortQueueByVotes([t1, t2, t3], {
    '1': ['u1'],
    '2': ['u1', 'u2'],
    '3': ['u3'],
  });
  assert.deepEqual(sorted.map((t) => t.id), ['2', '1', '3']);
});

test('pruneVotesForMembers drops departed users and removed tracks', () => {
  const result = pruneVotesForMembers(
    ['u1', 'u2', 'u3'],
    {
      't1': ['u1', 'u2'],
      't2': ['u3'],
      'removed': ['u1'],
    },
    new Set(['u1', 'u4']),
    new Set(['t1', 't2'])
  );
  assert.deepEqual(result.skipVotes, ['u1']);
  assert.deepEqual(result.queueVotes, { t1: ['u1'] });
});
