import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_SEARCH_HISTORY,
  filterSearchHistory,
  normalizeSearchQuery,
  recordSearchHistory,
  removeSearchHistoryEntry,
  type SearchHistoryEntry,
} from './searchHistory';

test('normalizeSearchQuery collapses extra whitespace and trims', () => {
  assert.equal(normalizeSearchQuery('   Arijit   Singh   '), 'Arijit Singh');
  assert.equal(normalizeSearchQuery('a'), 'a');
});

test('recordSearchHistory deduplicates case-insensitively, moves newest to top, and ignores short queries', () => {
  const initial: SearchHistoryEntry[] = [
    { query: 'Punjabi Hits', source: 'youtube', searchedAt: 100 },
    { query: 'Arijit Singh', source: 'youtube', searchedAt: 200 },
  ];

  // Too short -> unchanged
  assert.equal(recordSearchHistory(initial, 'a', 'youtube', 300), initial);

  // Duplicate case-insensitive -> moves to top with latest casing & timestamp
  const updated = recordSearchHistory(initial, '  arijit  singh ', 'youtube', 500, 12);
  assert.deepEqual(
    updated.map((e) => [e.query, e.searchedAt]),
    [
      ['arijit singh', 500],
      ['Punjabi Hits', 100],
    ]
  );

  // Respects maxEntries cap
  const capped = recordSearchHistory(updated, 'Kesariya', 'youtube', 600, 2);
  assert.equal(capped.length, 2);
  assert.equal(capped[0].query, 'Kesariya');
});

test('recordSearchHistory supports increased default history size', () => {
  assert.ok(MAX_SEARCH_HISTORY >= 30);
  let entries: SearchHistoryEntry[] = [];
  for (let i = 1; i <= 25; i += 1) {
    entries = recordSearchHistory(entries, `Song Query ${i}`, 'youtube', i * 100);
  }
  assert.equal(entries.length, 25);
  assert.equal(entries[0]?.query, 'Song Query 25');
});

test('removeSearchHistoryEntry and filterSearchHistory work cleanly', () => {
  const entries: SearchHistoryEntry[] = [
    { query: 'Diljit Dosanjh', source: 'youtube', searchedAt: 300 },
    { query: 'Arijit Singh', source: 'youtube', searchedAt: 200 },
    { query: 'Viral Reels 2026', source: 'youtube', searchedAt: 100 },
  ];

  assert.deepEqual(
    filterSearchHistory(entries, 'jit').map((e) => e.query),
    ['Diljit Dosanjh', 'Arijit Singh']
  );

  assert.deepEqual(
    removeSearchHistoryEntry(entries, 'arijit singh').map((e) => e.query),
    ['Diljit Dosanjh', 'Viral Reels 2026']
  );
});
