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

export interface NativeEqualizerPayload {
  enabled: boolean;
  bands: number[];
  bassBoost: number;
}

interface MediaControlsPluginInterface {
  updateState(options: NativeMediaStatePayload): Promise<void>;
  setPlaybackPosition(options: {
    isPlaying: boolean;
    durationSec: number;
    positionSec: number;
  }): Promise<void>;
  setEqualizer(options: NativeEqualizerPayload): Promise<void>;
  openExternalUrl(options: { url: string }): Promise<void>;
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

/**
 * Upgrade known low-res thumbnail URLs (JioSaavn 50x50/150x150, iTunes 100x100, YouTube mqdefault)
 * into crisp HD artwork for the Mini Player, Expanded Player, and Android Control Panel.
 */
export function upgradeArtworkToHd(rawUrl?: string | null): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.includes('saavncdn.com')) {
    return trimmed
      .replace(/-\d{2,3}x\d{2,3}\.(jpg|jpeg|png|webp)(\?.*)?$/i, '-500x500.$1$2')
      .replace(/_\d{2,3}x\d{2,3}\.(jpg|jpeg|png|webp)(\?.*)?$/i, '_500x500.$1$2');
  }
  if (trimmed.includes('mzstatic.com')) {
    return trimmed.replace(/\/\d{2,3}x\d{2,3}bb\./i, '/600x600bb.');
  }
  if (trimmed.includes('ytimg.com')) {
    return trimmed.replace(/\/(default|mqdefault)\.(jpg|webp)/i, '/hqdefault.$2');
  }
  return trimmed;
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
  const upgradedArt = upgradeArtworkToHd(track.artworkUrl);
  const safeArtwork = upgradedArt.startsWith('https://') ? upgradedArt : '';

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

export async function syncNativeEqualizer(options: NativeEqualizerPayload): Promise<void> {
  if (!isNativeAndroidPlatform()) return;
  try {
    await MediaControls.setEqualizer(options);
  } catch {
    // Ignore plugin errors on devices without AudioEffect support
  }
}

export async function openExternalAppUrl(url: string): Promise<boolean> {
  if (!url) return false;
  if (isNativeAndroidPlatform()) {
    try {
      await MediaControls.openExternalUrl({ url });
      return true;
    } catch {
      return false;
    }
  }
  return false;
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
