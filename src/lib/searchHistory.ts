export type SearchHistorySource = 'youtube' | 'all' | 'jiosaavn' | 'audius' | 'itunes';

export interface SearchHistoryEntry {
  query: string;
  source: SearchHistorySource;
  searchedAt: number;
}

const SEARCH_HISTORY_STORAGE_KEY = 'soundroom_search_history_v1';
export const MAX_SEARCH_HISTORY = 30;

export function normalizeSearchQuery(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 120);
}

export function recordSearchHistory(
  existing: SearchHistoryEntry[],
  rawQuery: string,
  source: SearchHistorySource = 'youtube',
  searchedAt = Date.now(),
  maxEntries = MAX_SEARCH_HISTORY
): SearchHistoryEntry[] {
  const query = normalizeSearchQuery(rawQuery);
  if (query.length < 2) return existing;

  const lower = query.toLowerCase();
  const nextEntry: SearchHistoryEntry = { query, source, searchedAt };
  return [
    nextEntry,
    ...existing.filter((item) => item.query.trim().toLowerCase() !== lower),
  ].slice(0, Math.max(1, maxEntries));
}

export function removeSearchHistoryEntry(
  existing: SearchHistoryEntry[],
  queryToRemove: string
): SearchHistoryEntry[] {
  const lower = normalizeSearchQuery(queryToRemove).toLowerCase();
  if (!lower) return existing;
  return existing.filter((item) => item.query.trim().toLowerCase() !== lower);
}

export function filterSearchHistory(
  entries: SearchHistoryEntry[],
  currentQuery: string,
  limit = 8
): SearchHistoryEntry[] {
  const q = normalizeSearchQuery(currentQuery).toLowerCase();
  const list = q
    ? entries.filter((item) => item.query.toLowerCase().includes(q))
    : entries;
  return list.slice(0, Math.max(1, limit));
}

export function loadSearchHistory(): SearchHistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(SEARCH_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const cleaned: SearchHistoryEntry[] = [];
    const seen = new Set<string>();
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Partial<SearchHistoryEntry>;
      const query = typeof obj.query === 'string' ? normalizeSearchQuery(obj.query) : '';
      if (query.length < 2) continue;
      const key = query.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const source: SearchHistorySource =
        obj.source === 'youtube' ||
        obj.source === 'all' ||
        obj.source === 'jiosaavn' ||
        obj.source === 'audius' ||
        obj.source === 'itunes'
          ? obj.source
          : 'youtube';
      const searchedAt =
        typeof obj.searchedAt === 'number' && Number.isFinite(obj.searchedAt)
          ? obj.searchedAt
          : Date.now();
      cleaned.push({ query, source, searchedAt });
      if (cleaned.length >= MAX_SEARCH_HISTORY) break;
    }
    return cleaned;
  } catch {
    return [];
  }
}

export function saveSearchHistory(entries: SearchHistoryEntry[]): void {
  try {
    window.localStorage.setItem(
      SEARCH_HISTORY_STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_SEARCH_HISTORY))
    );
  } catch {
    // Ignore storage quota or private-mode failures
  }
}
