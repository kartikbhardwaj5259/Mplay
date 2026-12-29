import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_VERSION,
  SUPPORT_INSTAGRAM_LINE,
  SUPPORT_INSTAGRAM_URL,
  checkForAppUpdate,
  cleanVersionString,
  compareSemver,
  normalizeRepoSlug,
} from './version';

test('compareSemver accurately orders versions', () => {
  assert.equal(compareSemver('1.0.0', '1.0.0'), 0);
  assert.equal(compareSemver('v1.0.1', '1.0.0'), 1);
  assert.equal(compareSemver('1.2.0', '1.10.0'), -1);
  assert.equal(compareSemver('2.0.0', '1.9.9'), 1);
  assert.equal(cleanVersionString('v1.4.2-build.5'), '1.4.2');
});

test('normalizeRepoSlug accepts GitHub URLs and owner/repo strings', () => {
  assert.equal(normalizeRepoSlug('kartik/mplay'), 'kartik/mplay');
  assert.equal(normalizeRepoSlug('https://github.com/kartik/mplay.git'), 'kartik/mplay');
  assert.equal(normalizeRepoSlug('invalid'), '');
});

test('checkForAppUpdate prompts cleanly when no repo slug is configured', async () => {
  const res = await checkForAppUpdate('');
  assert.equal(res.status, 'needs-repo');
  assert.equal(res.currentVersion, APP_VERSION);
  assert.equal(
    SUPPORT_INSTAGRAM_LINE,
    `Support - ${SUPPORT_INSTAGRAM_URL}`
  );
});
