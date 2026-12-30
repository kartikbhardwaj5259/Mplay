import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SEARCH_SOURCE,
  SEARCH_SOURCE_OPTIONS,
  getSearchSourceLabel,
  normalizeSearchSource,
} from './searchSource';

test('YT Music is the default and primary first search source', () => {
  assert.equal(DEFAULT_SEARCH_SOURCE, 'youtube');
  assert.equal(SEARCH_SOURCE_OPTIONS[0]?.id, 'youtube');
  assert.equal(SEARCH_SOURCE_OPTIONS[0]?.label, 'YT Music');
});

test('normalizeSearchSource falls back to YT Music for missing or invalid values', () => {
  assert.equal(normalizeSearchSource(undefined), 'youtube');
  assert.equal(normalizeSearchSource(null), 'youtube');
  assert.equal(normalizeSearchSource(''), 'youtube');
  assert.equal(normalizeSearchSource('spotify'), 'youtube');
  assert.equal(normalizeSearchSource('jiosaavn'), 'jiosaavn');
  assert.equal(normalizeSearchSource('all'), 'all');
  assert.equal(normalizeSearchSource('audius'), 'audius');
  assert.equal(normalizeSearchSource('itunes'), 'itunes');
});

test('getSearchSourceLabel resolves human-readable source names', () => {
  assert.equal(getSearchSourceLabel('youtube'), 'YT Music');
  assert.equal(getSearchSourceLabel('all'), 'All');
  assert.equal(getSearchSourceLabel('jiosaavn'), 'HD 320kbps');
  assert.equal(getSearchSourceLabel('audius'), 'Audius');
  assert.equal(getSearchSourceLabel('itunes'), 'Previews');
});
