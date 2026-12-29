export const APP_VERSION = '1.0.0';
export const SUPPORT_INSTAGRAM_URL = 'https://www.instagram.com/kartik._09__?fqnt=NjB1c2p3eG93MWg5';
export const SUPPORT_INSTAGRAM_LINE =
  'Support - https://www.instagram.com/kartik._09__?fqnt=NjB1c2p3eG93MWg5';

const REPO_STORAGE_KEY = 'mplay_update_repo_v1';
const DEFAULT_ENV_REPO =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_GITHUB_REPO) ||
  '';

export interface AppUpdateCheckResult {
  status: 'up-to-date' | 'update-available' | 'needs-repo' | 'error';
  currentVersion: string;
  latestVersion?: string;
  releaseUrl?: string;
  apkUrl?: string;
  releaseNotes?: string;
  message: string;
}

export function normalizeRepoSlug(raw: string): string {
  const trimmed = raw.trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '');
  const parts = trimmed.split('/').filter(Boolean);
  if (parts.length < 2) return '';
  const owner = parts[0].replace(/[^a-zA-Z0-9._-]/g, '');
  const repo = parts[1].replace(/[^a-zA-Z0-9._-]/g, '');
  return owner && repo ? `${owner}/${repo}` : '';
}

export function loadSavedUpdateRepo(): string {
  try {
    const saved = localStorage.getItem(REPO_STORAGE_KEY);
    if (saved) {
      const normalized = normalizeRepoSlug(saved);
      if (normalized) return normalized;
    }
  } catch {
    // Ignore storage errors
  }
  return normalizeRepoSlug(DEFAULT_ENV_REPO);
}

export function saveUpdateRepo(slug: string): void {
  try {
    const clean = normalizeRepoSlug(slug);
    if (clean) {
      localStorage.setItem(REPO_STORAGE_KEY, clean);
    } else {
      localStorage.removeItem(REPO_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function cleanVersionString(raw: string): string {
  return raw.trim().replace(/^v/i, '').split('-')[0] || '0.0.0';
}

/**
 * Returns 1 if a > b, -1 if a < b, 0 if equal.
 */
export function compareSemver(a: string, b: string): -1 | 0 | 1 {
  const pa = cleanVersionString(a)
    .split('.')
    .map((n) => Math.max(0, Number.parseInt(n, 10) || 0));
  const pb = cleanVersionString(b)
    .split('.')
    .map((n) => Math.max(0, Number.parseInt(n, 10) || 0));
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i += 1) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export async function checkForAppUpdate(
  repoInput: string,
  currentVersion = APP_VERSION,
  signal?: AbortSignal
): Promise<AppUpdateCheckResult> {
  const repo = normalizeRepoSlug(repoInput);
  if (!repo) {
    return {
      status: 'needs-repo',
      currentVersion,
      message: `Mplay v${currentVersion} is installed. Enter your GitHub repo (owner/repo) below to check GitHub Releases.`,
    };
  }

  try {
    const response = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json' },
      signal,
    });

    if (response.status === 404) {
      return {
        status: 'up-to-date',
        currentVersion,
        latestVersion: currentVersion,
        releaseUrl: `https://github.com/${repo}/releases`,
        message: `You are on Mplay v${currentVersion} (no newer published release found).`,
      };
    }

    if (!response.ok) {
      return {
        status: 'error',
        currentVersion,
        message: `Could not reach GitHub Releases (HTTP ${response.status}).`,
      };
    }

    const data = (await response.json()) as {
      tag_name?: string;
      html_url?: string;
      body?: string;
      assets?: Array<{ name?: string; browser_download_url?: string }>;
    };

    const rawTag = data.tag_name || currentVersion;
    const latestVersion = cleanVersionString(rawTag);
    const apkAsset = Array.isArray(data.assets)
      ? data.assets.find((a) => typeof a.name === 'string' && a.name.toLowerCase().endsWith('.apk'))
      : undefined;

    const cmp = compareSemver(latestVersion, currentVersion);
    if (cmp > 0) {
      return {
        status: 'update-available',
        currentVersion,
        latestVersion,
        releaseUrl: data.html_url || `https://github.com/${repo}/releases/latest`,
        apkUrl: apkAsset?.browser_download_url,
        releaseNotes: data.body?.slice(0, 260),
        message: `Update available: Mplay v${latestVersion} is out!`,
      };
    }

    return {
      status: 'up-to-date',
      currentVersion,
      latestVersion,
      releaseUrl: data.html_url || `https://github.com/${repo}/releases/latest`,
      message: `Mplay v${currentVersion} is up to date (latest: v${latestVersion}).`,
    };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        status: 'error',
        currentVersion,
        message: 'Update check cancelled.',
      };
    }
    return {
      status: 'error',
      currentVersion,
      message: 'Could not check for updates. Verify your internet connection and repository slug.',
    };
  }
}
