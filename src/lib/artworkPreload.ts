import { upgradeArtworkToHd } from './nativeMediaControls';
import { getNextYouTubeThumbFallback } from './youtube';

export interface DynamicPaletteTokens {
  accentLight: string;
  accentHoverLight: string;
  accentSoftLight: string;
  accentDark: string;
  accentHoverDark: string;
  accentSoftDark: string;
  glow1: string;
  glow2: string;
}

const loadedUrls = new Set<string>();
const failedUrls = new Set<string>();
const resolvedUrlCache = new Map<string, string>();
const inflightPromises = new Map<string, Promise<string>>();
const MAX_TRACKED_IMAGES = 220;

function trimMapCapacity<K, V>(map: Map<K, V>, maxEntries: number): void {
  while (map.size > maxEntries) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}

export function getResolvedArtworkUrl(url?: string | null): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  return resolvedUrlCache.get(trimmed) ?? trimmed;
}

export function isArtworkWarm(url?: string | null): boolean {
  const resolved = getResolvedArtworkUrl(url);
  if (!resolved) return false;
  return loadedUrls.has(resolved);
}

export function isArtworkFailed(url?: string | null): boolean {
  const resolved = getResolvedArtworkUrl(url);
  if (!resolved) return false;
  return failedUrls.has(resolved);
}

export function markArtworkLoaded(url?: string | null, originalUrl?: string | null): void {
  if (typeof url !== 'string') return;
  const trimmed = url.trim();
  if (!trimmed) return;
  if (loadedUrls.size > MAX_TRACKED_IMAGES * 2) {
    const first = loadedUrls.values().next().value;
    if (first) loadedUrls.delete(first);
  }
  loadedUrls.add(trimmed);
  failedUrls.delete(trimmed);
  if (originalUrl && originalUrl.trim() && originalUrl.trim() !== trimmed) {
    resolvedUrlCache.set(originalUrl.trim(), trimmed);
    trimMapCapacity(resolvedUrlCache, MAX_TRACKED_IMAGES * 2);
  }
}

function isSupportedArtworkUrl(candidate: string): boolean {
  return (
    candidate.startsWith('data:') ||
    candidate.startsWith('blob:') ||
    candidate.startsWith('http://') ||
    candidate.startsWith('https://') ||
    candidate.startsWith('/')
  );
}

export function buildArtworkWarmQueue(
  urls: Array<string | null | undefined>,
  limit = 24,
): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const raw of urls) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const hd = upgradeArtworkToHd(trimmed);
    for (const candidate of [hd, trimmed]) {
      if (!candidate || seen.has(candidate)) continue;
      if (isSupportedArtworkUrl(candidate)) {
        seen.add(candidate);
        result.push(candidate);
        if (result.length >= limit) {
          return result;
        }
      }
    }
  }
  return result;
}

export function buildPrimaryArtworkBatch(
  urls: Array<string | null | undefined>,
  limit = 16,
): string[] {
  const result: string[] = [];
  const seen = new Set<string>();
  for (const raw of urls) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const hd = getResolvedArtworkUrl(upgradeArtworkToHd(trimmed) || trimmed);
    if (!hd || seen.has(hd) || !isSupportedArtworkUrl(hd)) continue;
    seen.add(hd);
    result.push(hd);
    if (result.length >= limit) break;
  }
  return result;
}

function loadAndDecodeImageCandidate(
  candidate: string,
  originalRequested: string,
): Promise<string> {
  if (typeof Image === 'undefined') {
    return Promise.resolve(candidate);
  }
  const resolved = getResolvedArtworkUrl(candidate);
  if (loadedUrls.has(resolved)) {
    return Promise.resolve(resolved);
  }
  if (failedUrls.has(resolved)) {
    return Promise.resolve('');
  }

  return new Promise((resolve) => {
    let settled = false;
    const img = new Image();
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';

    const finish = (value: string) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve(value);
    };

    const timer = window.setTimeout(() => {
      finish('');
    }, 8000);

    img.onload = () => {
      if (img.naturalWidth === 0) {
        const nextFallback = getNextYouTubeThumbFallback(resolved);
        if (nextFallback && nextFallback !== resolved) {
          finish('');
          return;
        }
        failedUrls.add(resolved);
        finish('');
        return;
      }
      const finalizeSuccess = () => {
        markArtworkLoaded(resolved, originalRequested);
        finish(resolved);
      };
      if (typeof img.decode === 'function') {
        void img.decode().then(finalizeSuccess, finalizeSuccess);
      } else {
        finalizeSuccess();
      }
    };

    img.onerror = () => {
      const nextFallback = getNextYouTubeThumbFallback(resolved);
      if (nextFallback && nextFallback !== resolved) {
        window.clearTimeout(timer);
        settled = true;
        img.onload = null;
        img.onerror = null;
        void loadAndDecodeImageCandidate(nextFallback, originalRequested).then(resolve);
        return;
      }
      failedUrls.add(resolved);
      finish('');
    };

    img.src = resolved;
  });
}

export function warmSingleArtwork(rawUrl?: string | null): Promise<string> {
  if (typeof rawUrl !== 'string') return Promise.resolve('');
  const trimmed = rawUrl.trim();
  if (!trimmed || !isSupportedArtworkUrl(trimmed)) return Promise.resolve('');

  const resolved = getResolvedArtworkUrl(trimmed);
  if (loadedUrls.has(resolved)) return Promise.resolve(resolved);
  if (failedUrls.has(resolved)) return Promise.resolve('');
  if (typeof Image === 'undefined') return Promise.resolve(resolved);

  const existing = inflightPromises.get(resolved);
  if (existing) return existing;

  const task = loadAndDecodeImageCandidate(resolved, trimmed).finally(() => {
    inflightPromises.delete(resolved);
  });
  inflightPromises.set(resolved, task);
  trimMapCapacity(inflightPromises, MAX_TRACKED_IMAGES);
  return task;
}

export function warmArtworkUrls(
  urls: Array<string | null | undefined>,
  limit = 24,
): void {
  if (typeof Image === 'undefined') return;
  const targets = buildPrimaryArtworkBatch(urls, limit);
  for (const url of targets) {
    if (loadedUrls.has(url) || failedUrls.has(url)) continue;
    void warmSingleArtwork(url);
  }
}

export async function warmArtworkBatch(
  urls: Array<string | null | undefined>,
  options?: {
    limit?: number;
    timeoutMs?: number;
    signal?: AbortSignal;
  },
): Promise<void> {
  if (typeof Image === 'undefined' || options?.signal?.aborted) return;
  const limit = options?.limit ?? 12;
  const timeoutMs = options?.timeoutMs ?? 800;
  const targets = buildPrimaryArtworkBatch(urls, limit).filter(
    (url) => !loadedUrls.has(url) && !failedUrls.has(url),
  );
  if (targets.length === 0) return;

  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      options?.signal?.removeEventListener('abort', finish);
      resolve();
    };

    const timer = window.setTimeout(finish, Math.max(0, timeoutMs));
    options?.signal?.addEventListener('abort', finish, { once: true });

    void Promise.allSettled(targets.map((url) => warmSingleArtwork(url))).then(finish);
  });
}

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const light = Math.max(0, Math.min(100, l)) / 100;
  const k = (n: number) => (n + hue / 30) % 12;
  const a = sat * Math.min(light, 1 - light);
  const f = (n: number) =>
    Math.round(255 * (light - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return `#${[f(0), f(8), f(4)]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')}`;
}

export function computeDynamicPaletteTokens(
  seedOrHue: string | number,
): DynamicPaletteTokens {
  const baseHue =
    typeof seedOrHue === 'number' && Number.isFinite(seedOrHue)
      ? ((Math.round(seedOrHue) % 360) + 360) % 360
      : hashSeed(String(seedOrHue || 'mplay')) % 360;
  const secondaryHue = (baseHue + 38) % 360;

  return {
    accentLight: hslToHex(baseHue, 74, 43),
    accentHoverLight: hslToHex(baseHue, 78, 35),
    accentSoftLight: `hsla(${baseHue}, 76%, 44%, 0.14)`,
    accentDark: hslToHex(baseHue, 82, 66),
    accentHoverDark: hslToHex(baseHue, 86, 75),
    accentSoftDark: `hsla(${baseHue}, 82%, 66%, 0.2)`,
    glow1: `hsla(${baseHue}, 82%, 56%, 0.22)`,
    glow2: `hsla(${secondaryHue}, 76%, 54%, 0.15)`,
  };
}

function rgbToHue(r: number, g: number, b: number): number {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  if (d === 0) return 215;
  let h = 0;
  switch (max) {
    case rn:
      h = (gn - bn) / d + (gn < bn ? 6 : 0);
      break;
    case gn:
      h = (bn - rn) / d + 2;
      break;
    default:
      h = (rn - gn) / d + 4;
      break;
  }
  return Math.round(h * 60);
}

export async function sampleArtworkPalette(
  artworkUrl: string,
  fallbackSeed: string,
): Promise<DynamicPaletteTokens> {
  const fallback = computeDynamicPaletteTokens(artworkUrl || fallbackSeed);
  if (typeof document === 'undefined' || !artworkUrl) return fallback;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    let settled = false;
    const finish = (tokens: DynamicPaletteTokens) => {
      if (settled) return;
      settled = true;
      resolve(tokens);
    };
    const timer = window.setTimeout(() => finish(fallback), 600);

    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 16;
        canvas.height = 16;
        const ctx = canvas.getContext('2d');
        if (!ctx) return finish(fallback);
        ctx.drawImage(img, 0, 0, 16, 16);
        const data = ctx.getImageData(0, 0, 16, 16).data;
        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let weightSum = 0;
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const spread = Math.max(r, g, b) - Math.min(r, g, b);
          const weight = 1 + spread / 32;
          rSum += r * weight;
          gSum += g * weight;
          bSum += b * weight;
          weightSum += weight;
        }
        if (weightSum <= 0) return finish(fallback);
        const hue = rgbToHue(rSum / weightSum, gSum / weightSum, bSum / weightSum);
        finish(computeDynamicPaletteTokens(hue));
      } catch {
        finish(fallback);
      }
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      finish(fallback);
    };
    img.src = getResolvedArtworkUrl(upgradeArtworkToHd(artworkUrl));
  });
}
