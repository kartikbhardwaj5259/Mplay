import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import type { Track } from '../types/music.ts';

export type MediaControlAction = 'play' | 'pause' | 'toggle' | 'next' | 'previous' | 'seek';

export interface MediaActionEvent {
  action: MediaControlAction;
  positionSec?: number;
}

export interface NativeMediaStatePayload {
  title: string;
  artist: string;
  album: string;
  artworkUrl: string;
  isPlaying: boolean;
  durationSec: number;
  positionSec: number;
}

interface MediaControlsPluginInterface {
  updateState(options: NativeMediaStatePayload): Promise<void>;
  setPlaybackPosition(options: {
    isPlaying: boolean;
    durationSec: number;
    positionSec: number;
  }): Promise<void>;
  clear(): Promise<void>;
  addListener(
    eventName: 'mediaAction',
    listenerFunc: (event: MediaActionEvent) => void
  ): Promise<PluginListenerHandle>;
}

const MediaControls = registerPlugin<MediaControlsPluginInterface>('MediaControls');

function isNativeAndroidPlatform(): boolean {
  try {
    return (
      typeof Capacitor !== 'undefined' &&
      typeof Capacitor.isNativePlatform === 'function' &&
      Capacitor.isNativePlatform() &&
      Capacitor.getPlatform() === 'android'
    );
  } catch {
    return false;
  }
}

export function buildNativeMediaPayload(
  track: Track,
  isPlaying: boolean,
  durationSec: number,
  positionSec: number
): NativeMediaStatePayload {
  const safeDuration =
    Number.isFinite(durationSec) && durationSec > 0
      ? Math.round(durationSec)
      : Math.max(0, Math.round(track.duration || 0));
  const clampedPosition = Math.max(
    0,
    safeDuration > 0 ? Math.min(safeDuration, positionSec || 0) : positionSec || 0
  );
  const safeArtwork =
    typeof track.artworkUrl === 'string' && track.artworkUrl.startsWith('https://')
      ? track.artworkUrl
      : '';

  return {
    title: track.title || 'Mplay Track',
    artist: track.artist || 'Unknown Artist',
    album: track.album || track.genre || 'Mplay',
    artworkUrl: safeArtwork,
    isPlaying: Boolean(isPlaying),
    durationSec: safeDuration,
    positionSec: clampedPosition,
  };
}

export function shouldSyncPositionUpdate(
  lastSyncMs: number,
  nowMs: number,
  force = false,
  intervalMs = 1500
): boolean {
  if (force) return true;
  if (!Number.isFinite(lastSyncMs) || lastSyncMs <= 0) return true;
  return nowMs - lastSyncMs >= intervalMs;
}

export async function syncNativeMediaState(
  payload: NativeMediaStatePayload | null
): Promise<void> {
  if (!isNativeAndroidPlatform()) return;
  try {
    if (!payload) {
      await MediaControls.clear();
      return;
    }
    await MediaControls.updateState(payload);
  } catch {
    // Ignore plugin errors on unsupported builds/webviews
  }
}

export async function syncNativeMediaPosition(options: {
  isPlaying: boolean;
  durationSec: number;
  positionSec: number;
}): Promise<void> {
  if (!isNativeAndroidPlatform()) return;
  try {
    await MediaControls.setPlaybackPosition({
      isPlaying: Boolean(options.isPlaying),
      durationSec: Math.max(0, Math.round(options.durationSec || 0)),
      positionSec: Math.max(0, options.positionSec || 0),
    });
  } catch {
    // Ignore plugin errors
  }
}

export function subscribeNativeMediaActions(
  handler: (event: MediaActionEvent) => void
): () => void {
  if (!isNativeAndroidPlatform()) {
    return () => {};
  }

  let removed = false;
  let handle: PluginListenerHandle | null = null;

  void MediaControls.addListener('mediaAction', (event) => {
    if (!removed && event && typeof event.action === 'string') {
      handler(event);
    }
  })
    .then((listenerHandle) => {
      if (removed) {
        void listenerHandle.remove();
      } else {
        handle = listenerHandle;
      }
    })
    .catch(() => {});

  return () => {
    removed = true;
    if (handle) {
      void handle.remove();
      handle = null;
    }
  };
}
