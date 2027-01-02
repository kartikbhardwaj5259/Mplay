import type { Track } from '../types/music';
import { formatDuration } from './format';

export type QueueFilterId = 'all' | 'popular' | 'discover' | 'deep-cuts' | 'party';

export const QUEUE_FILTER_TABS: ReadonlyArray<{ id: QueueFilterId; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'popular', label: 'Popular' },
  { id: 'discover', label: 'Discover' },
  { id: 'deep-cuts', label: 'Deep cuts' },
  { id: 'party', label: 'Party' },
];

export function filterQueueTracks(tracks: Track[], filter: QueueFilterId): Track[] {
  if (filter === 'all') return tracks;

  const matched = tracks.filter((track, idx) => {
    const plays = track.playCount ?? 0;
    const genre = (track.genre || '').toLowerCase();
    switch (filter) {
      case 'popular':
        return plays >= 1_000_000 || track.source === 'youtube' || track.source === 'jiosaavn';
      case 'discover':
        return idx % 2 === 0 || plays < 5_000_000 || track.source === 'audius';
      case 'deep-cuts':
        return plays > 0 ? plays < 2_500_000 : track.duration >= 200 || idx % 2 === 1;
      case 'party':
        return (
          /pop|punjabi|dance|hip|rap|electronic|house|party|remix|bollywood/.test(genre) ||
          track.duration <= 240
        );
    }
  });

  return matched.length > 0 ? matched : tracks;
}

export function computeQueueSummary(
  currentTrack: Track | null,
  queue: ReadonlyArray<Track>
): { trackCount: number; totalDurationSec: number; subtitle: string } {
  const seen = new Set<string>();
  let totalDurationSec = 0;
  let trackCount = 0;

  if (currentTrack) {
    seen.add(currentTrack.id);
    trackCount += 1;
    totalDurationSec += Math.max(0, currentTrack.duration || 0);
  }

  for (const track of queue) {
    if (!track) continue;
    trackCount += 1;
    totalDurationSec += Math.max(0, track.duration || 0);
  }

  const label = trackCount === 1 ? '1 track' : `${trackCount} tracks`;
  return {
    trackCount,
    totalDurationSec,
    subtitle: `${label} · ${formatDuration(totalDurationSec)}`,
  };
}
