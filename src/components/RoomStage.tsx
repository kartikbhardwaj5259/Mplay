import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  FastForward,
  Heart,
  Lock,
  LogOut,
  Maximize2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Share2,
  SkipForward,
  Unlock,
  Users,
} from 'lucide-react';
import type { RoomReaction, RoomState, Track } from '../types/music';
import { QUICK_REACTIONS, formatDuration } from '../lib/format';
import { getSkipVoteThreshold } from '../lib/roomVotes';
import { formatTrackQualityLabel } from '../lib/youtube';
import { searchTracksSmart } from '../lib/mobileCatalog';
import { CoverArt } from './CoverArt';

interface RoomStageProps {
  room: RoomState;
  userId: string;
  isPlaying: boolean;
  isHost: boolean;
  canControl: boolean;
  connectionState: 'connected' | 'connecting' | 'reconnecting';
  reactions: RoomReaction[];
  likedIds: Set<string>;
  onTogglePlay: () => void;
  onNext: () => void;
  onVoteSkip: () => void;
  onExpandNowPlaying: () => void;
  onResync: () => void;
  onPlayTrack: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onToggleLike: (track: Track) => void;
  onDownload: (track: Track) => void;
  onShareTrack: (track: Track) => void;
  onSendReaction: (emoji: string) => void;
  onCopyCode: () => void;
  onCopyInvite: () => void;
  onToggleHostOnly: () => void;
  onLeaveRoom: () => void;
}

export function RoomStage({
  room,
  userId,
  isPlaying,
  isHost,
  canControl,
  connectionState,
  reactions,
  likedIds,
  onTogglePlay,
  onNext,
  onVoteSkip,
  onExpandNowPlaying,
  onResync,
  onPlayTrack,
  onAddToQueue,
  onToggleLike,
  onDownload,
  onShareTrack,
  onSendReaction,
  onCopyCode,
  onCopyInvite,
  onToggleHostOnly,
  onLeaveRoom,
}: RoomStageProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Track[]>([]);
  const [searching, setSearching] = useState(false);

  const track = room.playback.currentTrack;
  const skipVotes = room.skipVotes ?? [];
  const skipThreshold = getSkipVoteThreshold(room.members.length);
  const hasVotedSkip = skipVotes.includes(userId);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const tracks = await searchTracksSmart({
          query: trimmed,
          source: 'all',
          limit: 8,
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setSearchResults(tracks);
        }
      } catch {
        // Ignore abort or search error
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false);
        }
      }
    }, 320);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const handleCopyCode = () => {
    onCopyCode();
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleCopy = () => {
    onCopyInvite();
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="animate-view-in mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
      {/* Room Header */}
      <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  connectionState === 'connected' ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              {connectionState === 'connected' ? 'Live room' : 'Reconnecting'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular font-bold text-ink">{room.code}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Users size={12} />
              <span className="font-mono-tabular">{room.members.length}</span>
            </span>
          </div>
          <h1 className="font-display mt-1 truncate text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            {room.name}
          </h1>
          {room.description && (
            <p className="mt-1 max-w-xl text-sm text-ink-muted">{room.description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isHost && (
            <button
              type="button"
              onClick={onToggleHostOnly}
              title={
                room.hostOnlyControls
                  ? 'Only host can control playback — click to let everyone DJ'
                  : 'Everyone can control playback — click to lock to host'
              }
              className="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-panel px-3 text-xs font-medium text-ink transition-colors hover:bg-surface whitespace-nowrap shrink-0"
            >
              {room.hostOnlyControls ? <Lock size={13} /> : <Unlock size={13} />}
              <span>{room.hostOnlyControls ? 'Host Controls' : 'Open DJ'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopyCode}
            className="flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-xs font-bold text-white transition-all hover:bg-accent-hover active:scale-[0.98] whitespace-nowrap shrink-0"
          >
            {copiedCode ? <Check size={14} /> : <Copy size={14} />}
            <span>{copiedCode ? 'Code Copied' : `Code: ${room.code}`}</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-panel px-3 text-xs font-medium text-ink transition-colors hover:bg-surface whitespace-nowrap shrink-0"
          >
            {copied ? <Check size={13} /> : <Share2 size={13} />}
            <span>{copied ? 'Link Copied' : 'Copy Link'}</span>
          </button>

          <button
            type="button"
            onClick={onLeaveRoom}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-line bg-panel px-3 text-xs font-medium text-ink-muted transition-colors hover:bg-surface hover:text-ink whitespace-nowrap shrink-0"
          >
            <LogOut size={13} />
            <span>Leave</span>
          </button>
        </div>
      </div>

      {/* Shareable Room Code Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-panel px-4 py-3">
        <div className="min-w-0">
          <p className="text-xs font-bold text-ink">Share this room code with friends</p>
          <p className="text-[11px] text-ink-muted">
            Friends just open Room and type <span className="font-mono-tabular font-bold text-ink">{room.code}</span> (or{' '}
            <span className="font-mono-tabular font-bold text-ink">{room.code.replace(/^SR-/, '')}</span>) to join.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCopyCode}
          className="font-mono-tabular flex items-center gap-2 rounded-lg border border-accent/35 bg-accent-soft px-3.5 py-1.5 text-sm font-bold tracking-wider text-accent transition-transform active:scale-95"
        >
          <span>{room.code}</span>
          {copiedCode ? <Check size={14} /> : <Copy size={14} />}
        </button>
      </div>

      {/* Now Playing Stage */}
      <section className="relative overflow-hidden rounded-xl border border-line bg-panel p-5 sm:p-8">
        {/* Floating live reactions */}
        <div className="pointer-events-none absolute right-6 bottom-6 z-20 flex flex-col items-end gap-1">
          {reactions.map((r) => (
            <div
              key={r.id}
              className="animate-float-reaction flex items-center gap-1.5 rounded-full border border-line bg-panel/90 px-2.5 py-1 text-base shadow-sm backdrop-blur-xs"
            >
              <span>{r.emoji}</span>
              <span className="text-[11px] font-medium text-ink">{r.senderName}</span>
            </div>
          ))}
        </div>

        {track ? (
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:gap-8">
            <CoverArt
              src={track.artworkUrl}
              alt={track.title}
              className="h-48 w-48 shrink-0 self-center rounded-lg border border-line shadow-lg sm:h-56 sm:w-56 md:self-auto"
              iconSize={48}
            />

            <div className="flex min-w-0 flex-1 flex-col gap-4">
              <div>
                <p className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                  <span>{formatTrackQualityLabel(track)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{track.genre}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">{formatDuration(track.duration)}</span>
                </p>
                <h2 className="font-display mt-1.5 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  {track.title}
                </h2>
                <p className="mt-1 text-sm text-ink-muted">{track.artist}</p>
              </div>

              {/* Primary Stage Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={onTogglePlay}
                  disabled={!canControl}
                  className="flex h-10 items-center gap-2 rounded-lg bg-ink px-5 text-sm font-semibold text-panel transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  {isPlaying ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
                  <span>{isPlaying ? 'Pause' : 'Play'}</span>
                </button>

                {canControl && (
                  <button
                    type="button"
                    onClick={onNext}
                    className="flex h-10 items-center gap-1.5 rounded-lg border border-line bg-surface/60 px-3.5 text-xs font-medium text-ink transition-colors hover:bg-surface whitespace-nowrap shrink-0"
                  >
                    <SkipForward size={14} />
                    <span>Skip</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onVoteSkip}
                  aria-label={hasVotedSkip ? 'Remove skip vote' : 'Vote to skip track'}
                  aria-pressed={hasVotedSkip}
                  className={`flex h-10 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    hasVotedSkip
                      ? 'border-accent/40 bg-accent-soft text-accent'
                      : 'border-line bg-surface/60 text-ink hover:bg-surface'
                  }`}
                >
                  <FastForward size={14} />
                  <span>Vote Skip</span>
                  <span className="font-mono-tabular">
                    {skipVotes.length}/{skipThreshold}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleLike(track)}
                  aria-label={likedIds.has(track.id) ? 'Unlike track' : 'Like track'}
                  className={`flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface/60 transition-colors hover:bg-surface ${
                    likedIds.has(track.id) ? 'text-accent' : 'text-ink'
                  }`}
                >
                  <Heart size={16} fill={likedIds.has(track.id) ? 'currentColor' : 'none'} />
                </button>

                {track.downloadable ? (
                  <button
                    type="button"
                    onClick={() => onDownload(track)}
                    aria-label="Download track"
                    title={`Download ${track.fileExt.toUpperCase()}`}
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface/60 text-ink transition-colors hover:bg-surface"
                  >
                    <Download size={16} />
                  </button>
                ) : track.permalink ? (
                  <a
                    href={track.permalink}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Open track on YouTube"
                    title="Open on YouTube"
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface/60 text-ink transition-colors hover:bg-surface"
                  >
                    <ExternalLink size={15} />
                  </a>
                ) : null}

                <button
                  type="button"
                  onClick={() => onShareTrack(track)}
                  aria-label="Share track in chat"
                  title="Share in chat"
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface/60 text-ink transition-colors hover:bg-surface"
                >
                  <Share2 size={15} />
                </button>

                <button
                  type="button"
                  onClick={onExpandNowPlaying}
                  aria-label="Expand Now Playing view"
                  title="Expand player"
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface/60 text-ink transition-colors hover:bg-surface"
                >
                  <Maximize2 size={15} />
                </button>
              </div>

              {/* Reaction bar & resync */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1">
                  {QUICK_REACTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => onSendReaction(emoji)}
                      aria-label={`React ${emoji}`}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-base transition-transform duration-150 hover:scale-110 hover:bg-surface"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={onResync}
                  title="Re-sync audio with room clock"
                  className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-ink-muted transition-colors hover:bg-surface hover:text-ink whitespace-nowrap shrink-0"
                >
                  <RefreshCw size={13} />
                  <span>Resync</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-4 py-6 text-center sm:flex-row sm:gap-8 sm:py-4 sm:text-left">
            <CoverArt src={room.coverUrl} alt={room.name} className="h-32 w-32 shrink-0 rounded-lg border border-line sm:h-40 sm:w-40" iconSize={36} />
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-accent">Room queue is open</p>
              <h2 className="font-display text-2xl font-bold tracking-tight text-ink">
                Ready for the first track
              </h2>
              <p className="max-w-md text-sm leading-relaxed text-ink-muted">
                Search below to play a song right away or queue tracks for everyone listening in sync.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Inline Search to Queue into Room */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold text-ink">
            Add Music to This Room
          </h3>
          {room.hostOnlyControls && !isHost && (
            <span className="text-xs text-ink-muted">You can add to the queue anytime</span>
          )}
        </div>

        <div className="relative">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-subtle" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search any song, artist, or genre to queue or play…"
            className="w-full rounded-lg border border-line bg-panel py-2.5 pr-4 pl-10 text-sm text-ink placeholder-ink-subtle focus:border-accent focus:outline-none"
          />
        </div>

        {searching && (
          <div className="space-y-2 py-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-12 animate-pulse rounded-md bg-surface" />
            ))}
          </div>
        )}

        {!searching && searchResults.length > 0 && (
          <div className="divide-y divide-line rounded-xl border border-line bg-panel">
            {searchResults.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-surface/50"
              >
                <CoverArt src={item.artworkUrl} alt={item.title} className="h-10 w-10 shrink-0 rounded border border-line" iconSize={16} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{item.title}</p>
                  <p className="truncate text-xs text-ink-muted">
                    {item.artist} · {item.genre} · <span className="font-mono-tabular">{formatDuration(item.duration)}</span>
                    {item.source === 'jiosaavn'
                      ? ' · HD 320kbps'
                      : item.source === 'youtube'
                        ? ' · YouTube HD'
                        : ''}
                    {item.isPreview ? ' · 30s preview' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onAddToQueue(item)}
                    className="flex h-8 items-center gap-1 rounded-md border border-line bg-panel px-2.5 text-xs font-medium text-ink hover:bg-surface whitespace-nowrap shrink-0"
                  >
                    <Plus size={13} />
                    <span>Queue</span>
                  </button>
                  {canControl && (
                    <button
                      type="button"
                      onClick={() => onPlayTrack(item)}
                      className="flex h-8 items-center gap-1 rounded-md bg-accent px-2.5 text-xs font-semibold text-white hover:bg-accent-hover whitespace-nowrap shrink-0"
                    >
                      <Play size={12} fill="currentColor" />
                      <span>Play</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {!searching && query.trim() && searchResults.length === 0 && (
          <p className="py-4 text-center text-xs text-ink-muted">
            No matching tracks found for “{query.trim()}”.
          </p>
        )}
      </section>
    </div>
  );
}
