import type { Track } from '../types/music';

export function getSkipVoteThreshold(memberCount: number): number {
  if (!Number.isFinite(memberCount) || memberCount <= 1) return 1;
  return Math.floor(memberCount / 2) + 1;
}

export function toggleUserVote(votes: string[] | undefined, userId: string): { nextVotes: string[]; added: boolean } {
  const existing = Array.isArray(votes) ? votes : [];
  if (existing.includes(userId)) {
    return { nextVotes: existing.filter((id) => id !== userId), added: false };
  }
  return { nextVotes: [...existing, userId], added: true };
}

export function sortQueueByVotes(queue: Track[], queueVotes: Record<string, string[]>): Track[] {
  return queue
    .map((track, index) => ({
      track,
      index,
      score: queueVotes[track.id]?.length ?? 0,
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.track);
}

export function pruneVotesForMembers(
  skipVotes: string[],
  queueVotes: Record<string, string[]>,
  activeMemberIds: Set<string>,
  queueTrackIds: Set<string>
): { skipVotes: string[]; queueVotes: Record<string, string[]> } {
  const nextSkipVotes = skipVotes.filter((id) => activeMemberIds.has(id));
  const nextQueueVotes: Record<string, string[]> = {};
  for (const [trackId, voters] of Object.entries(queueVotes)) {
    if (!queueTrackIds.has(trackId)) continue;
    const kept = voters.filter((id) => activeMemberIds.has(id));
    if (kept.length > 0) {
      nextQueueVotes[trackId] = kept;
    }
  }
  return { skipVotes: nextSkipVotes, queueVotes: nextQueueVotes };
}
