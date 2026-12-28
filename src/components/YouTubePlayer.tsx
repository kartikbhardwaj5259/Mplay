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
              loadedVideoIdRef.current = videoId;
              const p = e.target;
              p.setPlaybackQuality?.(qualityHint);
              p.setVolume(Math.round(propsRef.current.volume * 100));
              if (propsRef.current.isMuted) {
                p.mute();
              } else {
                p.unMute();
              }

              const currentTargetId = propsRef.current.videoId;
              if (currentTargetId && currentTargetId !== videoId) {
                loadedVideoIdRef.current = currentTargetId;
                if (propsRef.current.isPlaying) {
                  p.loadVideoById({ videoId: currentTargetId, suggestedQuality: qualityHint });
                } else {
                  p.cueVideoById({ videoId: currentTargetId, suggestedQuality: qualityHint });
                }
              } else if (propsRef.current.isPlaying) {
                p.playVideo();
              } else {
                p.pauseVideo();
              }
            },
            onStateChange: (e) => {
              if (cancelled || !propsRef.current.videoId) return;
              const p = e.target;
              if (e.data === YT.PlayerState.PLAYING) {
                p.setPlaybackQuality?.(propsRef.current.audioQuality === 'hd' ? 'hd1080' : 'default');
                propsRef.current.onAutoplayBlocked(false);
                const dur = p.getDuration();
                if (Number.isFinite(dur) && dur > 0) {
                  propsRef.current.onDurationChange(dur);
                }
              } else if (e.data === YT.PlayerState.ENDED) {
                propsRef.current.onEnded();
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

  // Load / swap / stop video when videoId changes
  useEffect(() => {
    const p = playerRef.current;
    if (!p || !readyRef.current) return;

    if (!videoId) {
      if (loadedVideoIdRef.current) {
        try {
          p.pauseVideo();
          p.stopVideo();
        } catch {
          // Ignore
        }
        loadedVideoIdRef.current = null;
      }
      return;
    }

    const qualityHint = audioQuality === 'hd' ? 'hd1080' : 'default';
    if (loadedVideoIdRef.current !== videoId) {
      loadedVideoIdRef.current = videoId;
      try {
        if (isPlaying) {
          p.loadVideoById({ videoId, startSeconds: 0, suggestedQuality: qualityHint });
        } else {
          p.cueVideoById({ videoId, startSeconds: 0, suggestedQuality: qualityHint });
        }
        p.setPlaybackQuality?.(qualityHint);
      } catch {
        // Ignore
      }
    }
  }, [videoId, isPlaying, audioQuality]);

  // Sync play / pause state
  useEffect(() => {
    const p = playerRef.current;
    if (!p || !readyRef.current || !videoId) return;
    try {
      if (isPlaying) {
        p.setPlaybackQuality?.(audioQuality === 'hd' ? 'hd1080' : 'default');
        p.playVideo();
      } else {
        p.pauseVideo();
      }
    } catch {
      // Ignore
    }
  }, [isPlaying, videoId, audioQuality]);

  // Sync volume & mute
  useEffect(() => {
    const p = playerRef.current;
    if (!p || !readyRef.current) return;
    try {
      p.setVolume(Math.round(Math.min(Math.max(volume, 0), 1) * 100));
      if (isMuted) {
        p.mute();
      } else {
        p.unMute();
      }
    } catch {
      // Ignore
    }
  }, [volume, isMuted]);

  // Handle explicit seek requests
  useEffect(() => {
    const p = playerRef.current;
    if (!p || !readyRef.current || !videoId || !seekRequest) return;
    if (lastSeekNonceRef.current === seekRequest.nonce) return;
    lastSeekNonceRef.current = seekRequest.nonce;
    try {
      p.seekTo(Math.max(0, seekRequest.seconds), true);
    } catch {
      // Ignore
    }
  }, [seekRequest, videoId]);

  // Poll current time & duration while active
  useEffect(() => {
    if (!videoId) return;
    const timer = window.setInterval(() => {
      const p = playerRef.current;
      if (!p || !readyRef.current || loadedVideoIdRef.current !== videoId) return;
      try {
        const state = p.getPlayerState();
        if (state === 1) {
          const cur = p.getCurrentTime();
          const dur = p.getDuration();
          if (Number.isFinite(cur) && cur >= 0) {
            propsRef.current.onTimeUpdate(cur);
          }
          if (Number.isFinite(dur) && dur > 0) {
            propsRef.current.onDurationChange(dur);
          }
        }
      } catch {
        // Ignore transient state reads
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [videoId]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed -left-[9999px] -top-[9999px] h-[200px] w-[200px] overflow-hidden opacity-0"
    />
  );
}
