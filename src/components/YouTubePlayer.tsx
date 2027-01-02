import { useEffect, useRef } from 'react';
import type { AudioQualityMode } from '../lib/youtube';

interface YTPlayerInstance {
  loadVideoById: (options: { videoId: string; startSeconds?: number; suggestedQuality?: string }) => void;
  cueVideoById: (options: { videoId: string; startSeconds?: number; suggestedQuality?: string }) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  setPlaybackQuality?: (quality: string) => void;
  destroy: () => void;
}

interface YTNamespace {
  Player: new (
    element: HTMLElement | string,
    options: {
      width?: string | number;
      height?: string | number;
      videoId?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
        onError?: (event: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
    __soundroomYtApiPromise?: Promise<YTNamespace>;
  }
}

function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (window.__soundroomYtApiPromise) {
    return window.__soundroomYtApiPromise;
  }

  window.__soundroomYtApiPromise = new Promise<YTNamespace>((resolve, reject) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      if (window.YT?.Player) {
        resolve(window.YT);
      } else {
        reject(new Error('YouTube IFrame API failed to initialize'));
      }
    };

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        window.__soundroomYtApiPromise = undefined;
        reject(new Error('Could not load YouTube player script'));
      };
      document.head.appendChild(script);
    }
  });

  return window.__soundroomYtApiPromise;
}

export interface YouTubePlayerProps {
  videoId: string | null;
  isPlaying: boolean;
  volume: number; // 0..1
  isMuted: boolean;
  seekRequest: { seconds: number; nonce: number } | null;
  audioQuality: AudioQualityMode;
  onTimeUpdate: (seconds: number) => void;
  onDurationChange: (seconds: number) => void;
  onEnded: () => void;
  onError: (code: number) => void;
  onAutoplayBlocked: (blocked: boolean) => void;
}

/**
 * Hidden-offscreen (non-zero size, never display:none) YouTube IFrame API engine
 * for full-length HD audio streaming directly from YouTube's CDN in the browser.
 */
export function YouTubePlayer({
  videoId,
  isPlaying,
  volume,
  isMuted,
  seekRequest,
  audioQuality,
  onTimeUpdate,
  onDurationChange,
  onEnded,
  onError,
  onAutoplayBlocked,
}: YouTubePlayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const readyRef = useRef(false);
  const loadedVideoIdRef = useRef<string | null>(null);
  const lastSeekNonceRef = useRef<number | null>(null);
  const lastResumeNudgeMsRef = useRef(0);
  const endedReportedForIdRef = useRef<string | null>(null);
  const lastSeekAtMsRef = useRef(0);

  const propsRef = useRef({
    videoId,
    isPlaying,
    volume,
    isMuted,
    audioQuality,
    onTimeUpdate,
    onDurationChange,
    onEnded,
    onError,
    onAutoplayBlocked,
  });
  propsRef.current = {
    videoId,
    isPlaying,
    volume,
    isMuted,
    audioQuality,
    onTimeUpdate,
    onDurationChange,
    onEnded,
    onError,
    onAutoplayBlocked,
  };

  const syncPlayerVolume = (p: YTPlayerInstance) => {
    const vol = Math.round(Math.min(Math.max(propsRef.current.volume, 0), 1) * 100);
    p.setVolume(vol);
    if (propsRef.current.isMuted) {
      p.mute();
    } else {
      p.unMute();
    }
  };

  // Lazy-create the YouTube player the first time a YouTube track is loaded
  useEffect(() => {
    if (!videoId || playerRef.current || !containerRef.current) return;
    let cancelled = false;

    const qualityHint = propsRef.current.audioQuality === 'hd' ? 'hd1080' : 'default';

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !containerRef.current || playerRef.current) return;

        const targetEl = document.createElement('div');
        containerRef.current.innerHTML = '';
        containerRef.current.appendChild(targetEl);

        const player = new YT.Player(targetEl, {
          width: 200,
          height: 200,
          videoId,
          playerVars: {
            autoplay: propsRef.current.isPlaying ? 1 : 0,
            controls: 0,
            disablekb: 1,
            enablejsapi: 1,
            fs: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            ...(window.location.origin.startsWith('http')
              ? { origin: window.location.origin }
              : {}),
          },
          events: {
            onReady: (e) => {
              if (cancelled) return;
              readyRef.current = true;
              const p = e.target;
              const currentTargetId = propsRef.current.videoId;

              // If user already switched to a non-YouTube track before ready fired,
              // destroy immediately so old YouTube audio NEVER blends with <audio>.
              if (!currentTargetId) {
                loadedVideoIdRef.current = null;
                readyRef.current = false;
                try {
                  p.mute();
                  p.pauseVideo();
                  p.stopVideo();
                  p.destroy();
                } catch {
                  // Ignore
                }
                if (playerRef.current === p) {
                  playerRef.current = null;
                }
                if (containerRef.current) {
                  containerRef.current.innerHTML = '';
                }
                return;
              }

              p.setPlaybackQuality?.(qualityHint);
              p.setVolume(Math.round(Math.min(Math.max(propsRef.current.volume, 0), 1) * 100));
              if (propsRef.current.isMuted) {
                p.mute();
              } else {
                p.unMute();
              }

              endedReportedForIdRef.current = null;
              loadedVideoIdRef.current = currentTargetId;
              if (currentTargetId !== videoId) {
                if (propsRef.current.isPlaying) {
                  p.loadVideoById({ videoId: currentTargetId, startSeconds: 0, suggestedQuality: qualityHint });
                } else {
                  p.cueVideoById({ videoId: currentTargetId, startSeconds: 0, suggestedQuality: qualityHint });
                }
              } else if (propsRef.current.isPlaying) {
                p.playVideo();
              } else {
                p.pauseVideo();
              }
            },
            onStateChange: (e) => {
              if (cancelled || !propsRef.current.videoId) {
                if (!propsRef.current.videoId && readyRef.current) {
                  try {
                    e.target.pauseVideo();
                    e.target.stopVideo();
                  } catch {
                    // Ignore
                  }
                }
                return;
              }
              const activeId = propsRef.current.videoId;
              if (loadedVideoIdRef.current && loadedVideoIdRef.current !== activeId) {
                return;
              }
              const p = e.target;
              if (e.data === YT.PlayerState.PLAYING) {
                endedReportedForIdRef.current = null;
                p.setPlaybackQuality?.(propsRef.current.audioQuality === 'hd' ? 'hd1080' : 'default');
                syncPlayerVolume(p);
                propsRef.current.onAutoplayBlocked(false);
                const dur = p.getDuration();
                if (Number.isFinite(dur) && dur > 0) {
                  propsRef.current.onDurationChange(dur);
                }
              } else if (e.data === YT.PlayerState.BUFFERING || e.data === YT.PlayerState.CUED) {
                syncPlayerVolume(p);
              } else if (e.data === YT.PlayerState.ENDED) {
                if (endedReportedForIdRef.current !== activeId) {
                  endedReportedForIdRef.current = activeId;
                  propsRef.current.onEnded();
                }
              } else if (
                e.data === YT.PlayerState.PAUSED &&
                propsRef.current.isPlaying &&
                document.visibilityState === 'hidden'
              ) {
                const now = Date.now();
                if (now - lastResumeNudgeMsRef.current > 1500) {
                  lastResumeNudgeMsRef.current = now;
                  try {
                    p.playVideo();
                  } catch {
                    // Ignore background autoplay restriction
                  }
                }
              }
            },
            onError: (e) => {
              if (cancelled || !propsRef.current.videoId) return;
              propsRef.current.onError(e.data);
            },
          },
        });

        playerRef.current = player;
      })
      .catch(() => {
        if (!cancelled && propsRef.current.videoId) {
          propsRef.current.onError(-1);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [videoId]);

  // Cleanup player on unmount
  useEffect(() => {
    return () => {
      try {
        playerRef.current?.destroy();
      } catch {
        // Ignore teardown errors
      }
      playerRef.current = null;
      readyRef.current = false;
      loadedVideoIdRef.current = null;
    };
  }, []);

  // Unified load / swap / play / pause controller so loadVideoById and playVideo never collide
  useEffect(() => {
    const p = playerRef.current;
    if (!videoId) {
      loadedVideoIdRef.current = null;
      endedReportedForIdRef.current = null;
      readyRef.current = false;
      if (p) {
        try {
          p.mute();
          p.pauseVideo();
          p.stopVideo();
          p.destroy();
        } catch {
          // Ignore
        }
        playerRef.current = null;
      }
      if (containerRef.current) {
        containerRef.current.innerHTML = '';
      }
      return;
    }
    if (!p || !readyRef.current) return;

    const qualityHint = audioQuality === 'hd' ? 'hd1080' : 'default';
    try {
      if (propsRef.current.isMuted) {
        p.mute();
      } else {
        p.unMute();
      }
      p.setVolume(Math.round(Math.min(Math.max(propsRef.current.volume, 0), 1) * 100));

      if (loadedVideoIdRef.current !== videoId) {
        loadedVideoIdRef.current = videoId;
        endedReportedForIdRef.current = null;
        if (isPlaying) {
          p.loadVideoById({ videoId, startSeconds: 0, suggestedQuality: qualityHint });
        } else {
          p.cueVideoById({ videoId, startSeconds: 0, suggestedQuality: qualityHint });
        }
        p.setPlaybackQuality?.(qualityHint);
      } else if (isPlaying) {
        p.setPlaybackQuality?.(qualityHint);
        p.playVideo();
      } else {
        p.pauseVideo();
      }
    } catch {
      // Ignore
    }
  }, [videoId, isPlaying, audioQuality]);

  // Sync volume & mute
  useEffect(() => {
    const p = playerRef.current;
    if (!p || !readyRef.current) return;
    try {
      syncPlayerVolume(p);
    } catch {
      // Ignore
    }
  }, [volume, isMuted]);

  // Re-assert unmute + volume across background/foreground transitions
  useEffect(() => {
    const onVisibility = () => {
      const p = playerRef.current;
      if (!p || !readyRef.current || !propsRef.current.videoId) return;
      try {
        syncPlayerVolume(p);
      } catch {
        // Ignore
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Handle explicit seek requests
  useEffect(() => {
    const p = playerRef.current;
    if (!p || !readyRef.current || !videoId || !seekRequest) return;
    if (lastSeekNonceRef.current === seekRequest.nonce) return;
    lastSeekNonceRef.current = seekRequest.nonce;
    lastSeekAtMsRef.current = Date.now();
    try {
      p.seekTo(Math.max(0, seekRequest.seconds), true);
    } catch {
      // Ignore
    }
  }, [seekRequest, videoId]);

  // Poll current time & duration while active, and detect stalled/blocked starts fast
  useEffect(() => {
    let playIntentSinceMs = isPlaying && videoId ? Date.now() : 0;
    let nudgedForIntent = false;
    let stalledReported = false;
    let seenSeekAtMs = lastSeekAtMsRef.current;

    const timer = window.setInterval(() => {
      const p = playerRef.current;
      if (!p || !readyRef.current) return;
      try {
        const state = p.getPlayerState();
        if (!videoId) {
          if (state === 1 || state === 3) {
            p.mute();
            p.pauseVideo();
            p.stopVideo();
          }
          return;
        }
        if (loadedVideoIdRef.current !== videoId) return;
        if (lastSeekAtMsRef.current !== seenSeekAtMs) {
          seenSeekAtMs = lastSeekAtMsRef.current;
          playIntentSinceMs = Date.now();
          nudgedForIntent = false;
        }
        if (state === 1) {
          playIntentSinceMs = 0;
          nudgedForIntent = false;
          stalledReported = false;
          syncPlayerVolume(p);
          const cur = p.getCurrentTime();
          const dur = p.getDuration();
          if (Number.isFinite(cur) && cur >= 0) {
            propsRef.current.onTimeUpdate(cur);
          }
          if (Number.isFinite(dur) && dur > 0) {
            propsRef.current.onDurationChange(dur);
          }
        } else if (state === 3) {
          // Actively buffering (e.g. after moving seek bar) — give buffer breathing room without fallback swap
          syncPlayerVolume(p);
          playIntentSinceMs = Date.now();
        } else if (state === 0 && endedReportedForIdRef.current !== videoId) {
          endedReportedForIdRef.current = videoId;
          propsRef.current.onEnded();
        } else if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
          playIntentSinceMs = Date.now();
          nudgedForIntent = false;
        } else if (propsRef.current.isPlaying && playIntentSinceMs > 0 && !stalledReported) {
          const waitedMs = Date.now() - playIntentSinceMs;
          if (waitedMs > 1400 && !nudgedForIntent) {
            nudgedForIntent = true;
            try {
              p.playVideo();
            } catch {
              // Ignore nudge failure
            }
          } else if (waitedMs > 4200 && Date.now() - lastSeekAtMsRef.current > 3500) {
            stalledReported = true;
            if (state === 2) {
              propsRef.current.onAutoplayBlocked(true);
            } else {
              propsRef.current.onError(150);
            }
          }
        }
      } catch {
        // Ignore transient state reads
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [videoId, isPlaying]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed right-0 bottom-0 z-0 h-[200px] w-[200px] overflow-hidden opacity-[0.01]"
    />
  );
}
