import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyAudioPauseEvent,
  clampSeekSeconds,
  createSilentKeepaliveWavDataUri,
  evaluateWatchdogAction,
  getActiveAudioEngine,
  isSafeAudioHandoffMatch,
  resolvePlaybackErrorAction,
  shouldApplyPlaybackEpoch,
  shouldAttemptYoutubeBackgroundHandoff,
} from './playbackStability.ts';

test('getActiveAudioEngine strictly enforces one engine per track', () => {
  assert.equal(getActiveAudioEngine(null), 'none');
  assert.equal(getActiveAudioEngine({ source: 'youtube' }), 'youtube');
  assert.equal(getActiveAudioEngine({ source: 'jiosaavn' }), 'html-audio');
  assert.equal(getActiveAudioEngine({ source: 'audius' }), 'html-audio');
  assert.equal(getActiveAudioEngine({ source: 'itunes' }), 'html-audio');
});

test('shouldApplyPlaybackEpoch rejects stale async stream resolutions after rapid track switch', () => {
  assert.equal(
    shouldApplyPlaybackEpoch({
      requestEpoch: 4,
      currentEpoch: 5,
      requestedTrackId: 'saavn:1',
      activeTrackId: 'saavn:2',
    }),
    false
  );
  assert.equal(
    shouldApplyPlaybackEpoch({
      requestEpoch: 5,
      currentEpoch: 5,
      requestedTrackId: 'saavn:1',
      activeTrackId: 'yt:abc',
    }),
    false
  );
  assert.equal(
    shouldApplyPlaybackEpoch({
      requestEpoch: 5,
      currentEpoch: 5,
      requestedTrackId: 'saavn:2',
      activeTrackId: 'saavn:2',
    }),
    true
  );
});

test('classifyAudioPauseEvent recovers instead of stopping when backgrounded or buffering', () => {
  assert.equal(
    classifyAudioPauseEvent({
      inRoom: false,
      expectedPlaying: true,
      hasStarted: true,
      currentTime: 45,
      seeking: false,
      ended: false,
      hasCurrentSrc: true,
      readyState: 4,
      suppressedUntilMs: 0,
      nowMs: 5000,
      visibilityState: 'hidden',
    }),
    'recover-playback'
  );

  assert.equal(
    classifyAudioPauseEvent({
      inRoom: false,
      expectedPlaying: true,
      hasStarted: true,
      currentTime: 45,
      seeking: false,
      ended: false,
      hasCurrentSrc: true,
      readyState: 2,
      suppressedUntilMs: 0,
      nowMs: 5000,
      visibilityState: 'visible',
    }),
    'recover-playback'
  );

  assert.equal(
    classifyAudioPauseEvent({
      inRoom: false,
      expectedPlaying: true,
      hasStarted: true,
      currentTime: 45,
      seeking: false,
      ended: false,
      hasCurrentSrc: true,
      readyState: 4,
      suppressedUntilMs: 6000,
      nowMs: 5000,
      visibilityState: 'visible',
    }),
    'ignore'
  );

  assert.equal(
    classifyAudioPauseEvent({
      inRoom: false,
      expectedPlaying: true,
      hasStarted: true,
      currentTime: 45,
      seeking: false,
      ended: false,
      hasCurrentSrc: true,
      readyState: 4,
      suppressedUntilMs: 0,
      nowMs: 5000,
      visibilityState: 'visible',
    }),
    'accept-external-pause'
  );
});

test('resolvePlaybackErrorAction retries stream first, then skips next instead of stalling silently', () => {
  assert.equal(
    resolvePlaybackErrorAction({
      retryCount: 0,
      maxRetries: 1,
      hasNextTrack: true,
      autoplayEnabled: true,
    }),
    'retry-stream'
  );
  assert.equal(
    resolvePlaybackErrorAction({
      retryCount: 1,
      maxRetries: 1,
      hasNextTrack: true,
      autoplayEnabled: false,
    }),
    'advance-next'
  );
  assert.equal(
    resolvePlaybackErrorAction({
      retryCount: 1,
      maxRetries: 1,
      hasNextTrack: false,
      autoplayEnabled: true,
    }),
    'advance-next'
  );
  assert.equal(
    resolvePlaybackErrorAction({
      retryCount: 1,
      maxRetries: 1,
      hasNextTrack: false,
      autoplayEnabled: false,
    }),
    'stop'
  );
});

test('isSafeAudioHandoffMatch verifies title and duration similarity for background handoff', () => {
  assert.equal(
    isSafeAudioHandoffMatch(
      { title: 'Kesariya (Official Audio)', artist: 'Arijit Singh', duration: 268 },
      { title: 'Kesariya (From "Brahmastra")', artist: 'Arijit Singh, Pritam', duration: 268 }
    ),
    true
  );
  assert.equal(
    isSafeAudioHandoffMatch(
      { title: 'Completely Unrelated Live Mashup', artist: 'DJ Mix', duration: 480 },
      { title: 'Soft Acoustic Lullaby', artist: 'Pritam', duration: 180 }
    ),
    false
  );
  assert.equal(
    isSafeAudioHandoffMatch(
      { title: 'Said & Done', artist: 'Arjan Dhillon', duration: 188 },
      { title: "When It's All Said and Done (with P. Cruz)", artist: 'Lex Rush', duration: 185 }
    ),
    false
  );
  assert.equal(
    isSafeAudioHandoffMatch(
      { title: 'Said & Done', artist: 'Arjan Dhillon', duration: 188 },
      { title: 'Said & Done', artist: 'Arjan Dhillon, Qarn Mallhi', duration: 188 }
    ),
    true
  );
});

test('shouldAttemptYoutubeBackgroundHandoff triggers only for playing solo youtube tracks when hidden', () => {
  assert.equal(
    shouldAttemptYoutubeBackgroundHandoff({
      inRoom: false,
      isPlaying: true,
      trackSource: 'youtube',
      visibilityState: 'hidden',
      alreadyAttemptedForTrack: false,
    }),
    true
  );
  assert.equal(
    shouldAttemptYoutubeBackgroundHandoff({
      inRoom: false,
      isPlaying: true,
      trackSource: 'jiosaavn',
      visibilityState: 'hidden',
      alreadyAttemptedForTrack: false,
    }),
    false
  );
  assert.equal(
    shouldAttemptYoutubeBackgroundHandoff({
      inRoom: true,
      isPlaying: true,
      trackSource: 'youtube',
      visibilityState: 'hidden',
      alreadyAttemptedForTrack: false,
    }),
    false
  );
});

test('clampSeekSeconds clamps negative, NaN, and over-duration seeks cleanly', () => {
  assert.equal(clampSeekSeconds(-12, 200), 0);
  assert.equal(clampSeekSeconds(NaN, 200), 0);
  assert.equal(clampSeekSeconds(250, 200), 200);
  assert.equal(clampSeekSeconds(72.5, 200), 72.5);
});

test('evaluateWatchdogAction resumes paused streams and recovers stalled buffering streams', () => {
  assert.deepEqual(
    evaluateWatchdogAction({
      isPlaying: true,
      engine: 'html-audio',
      audioPaused: true,
      audioEnded: false,
      audioSeeking: false,
      hasSrc: true,
      readyState: 4,
      currentTime: 22,
      lastObservedTime: 22,
      stalledTicks: 0,
      suppressedUntilMs: 0,
      nowMs: 5000,
    }),
    { action: 'resume-play', nextStalledTicks: 0 }
  );

  assert.deepEqual(
    evaluateWatchdogAction({
      isPlaying: true,
      engine: 'html-audio',
      audioPaused: false,
      audioEnded: false,
      audioSeeking: false,
      hasSrc: true,
      readyState: 2,
      currentTime: 22,
      lastObservedTime: 22,
      stalledTicks: 1,
      suppressedUntilMs: 0,
      nowMs: 5000,
    }),
    { action: 'recover-buffer', nextStalledTicks: 0 }
  );

  assert.deepEqual(
    evaluateWatchdogAction({
      isPlaying: true,
      engine: 'html-audio',
      audioPaused: false,
      audioEnded: false,
      audioSeeking: true,
      hasSrc: true,
      readyState: 2,
      currentTime: 22,
      lastObservedTime: 22,
      stalledTicks: 2,
      suppressedUntilMs: 0,
      nowMs: 5000,
    }),
    { action: 'none', nextStalledTicks: 0 }
  );
});

test('createSilentKeepaliveWavDataUri produces valid 16-bit zero-sample RIFF WAV data URI', () => {
  const uri = createSilentKeepaliveWavDataUri();
  assert.ok(uri.startsWith('data:audio/wav;base64,'));
  const raw = Buffer.from(uri.slice('data:audio/wav;base64,'.length), 'base64');
  assert.equal(raw.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(raw.subarray(8, 12).toString('ascii'), 'WAVE');
  // Every sample byte after the 44-byte WAV header is exact digital zero
  const samples = raw.subarray(44);
  assert.ok(samples.length > 0);
  assert.equal(samples.every((b) => b === 0), true);
});


