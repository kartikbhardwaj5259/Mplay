import test from 'node:test';
import assert from 'node:assert/strict';
import { apiUrl, getWsUrl, normalizeApiBaseUrl } from './api';

test('normalizeApiBaseUrl cleans trailing slashes and rejects non-http protocols', () => {
  assert.equal(normalizeApiBaseUrl(''), '');
  assert.equal(normalizeApiBaseUrl('   '), '');
  assert.equal(normalizeApiBaseUrl('https://example.com///'), 'https://example.com');
  assert.equal(normalizeApiBaseUrl('https://example.com/api/'), 'https://example.com/api');
  assert.equal(normalizeApiBaseUrl('javascript:alert(1)'), '');
});

test('apiUrl keeps relative paths on web and prefixes valid API base URLs', () => {
  assert.equal(apiUrl('/api/rooms', ''), '/api/rooms');
  assert.equal(apiUrl('api/rooms', ''), '/api/rooms');
  assert.equal(
    apiUrl('/api/tracks/trending?limit=12', 'https://mplay.example.com/'),
    'https://mplay.example.com/api/tracks/trending?limit=12',
  );
  assert.equal(
    apiUrl('https://cdn.example.com/song.mp3', 'https://mplay.example.com'),
    'https://cdn.example.com/song.mp3',
  );
});

test('getWsUrl converts http/https bases to ws/wss endpoints', () => {
  assert.equal(getWsUrl('https://mplay.example.com/'), 'wss://mplay.example.com/ws');
  assert.equal(getWsUrl('http://10.0.2.2:3000'), 'ws://10.0.2.2:3000/ws');
  assert.equal(getWsUrl('https://mplay.example.com/sub'), 'wss://mplay.example.com/sub/ws');
});
