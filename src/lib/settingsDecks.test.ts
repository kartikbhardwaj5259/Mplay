import test from 'node:test';
import assert from 'node:assert/strict';
import { SETTINGS_DECKS, getAdjacentSettingsDeck } from './settingsDecks';

test('SETTINGS_DECKS provides 6 distinct category decks', () => {
  assert.equal(SETTINGS_DECKS.length, 6);
  const ids = new Set(SETTINGS_DECKS.map((d) => d.id));
  assert.equal(ids.size, 6);
});

test('getAdjacentSettingsDeck cycles smoothly forward and backward', () => {
  assert.equal(getAdjacentSettingsDeck('theme', 1), 'players');
  assert.equal(getAdjacentSettingsDeck('theme', -1), 'account');
  assert.equal(getAdjacentSettingsDeck('account', 1), 'theme');
  assert.equal(getAdjacentSettingsDeck('equalizer', -1), 'players');
});
