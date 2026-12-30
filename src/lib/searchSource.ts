import type { SearchHistorySource } from './searchHistory';

export type SearchSource = SearchHistorySource;

export const DEFAULT_SEARCH_SOURCE: SearchSource = 'youtube';

export interface SearchSourceOption {
  id: SearchSource;
  label: string;
  badge?: string;
}

export const SEARCH_SOURCE_OPTIONS: ReadonlyArray<SearchSourceOption> = [
  { id: 'youtube', label: 'YT Music', badge: 'Default' },
  { id: 'all', label: 'All' },
  { id: 'jiosaavn', label: 'HD 320kbps' },
  { id: 'audius', label: 'Audius' },
  { id: 'itunes', label: 'Previews' },
] as const;

export function normalizeSearchSource(value: unknown): SearchSource {
  if (
    value === 'youtube' ||
    value === 'all' ||
    value === 'jiosaavn' ||
    value === 'audius' ||
    value === 'itunes'
  ) {
    return value;
  }
  return DEFAULT_SEARCH_SOURCE;
}

export function getSearchSourceLabel(source: SearchSource): string {
  return SEARCH_SOURCE_OPTIONS.find((opt) => opt.id === source)?.label ?? 'YT Music';
}
