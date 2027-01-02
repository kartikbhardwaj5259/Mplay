import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronUp,
  Copy,
  FastForward,
  ListMusic,
  Lock,
  LockOpen,
  Play,
  Plus,
  Send,
  Share2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  ChatMessage,
  RightPanelTab,
  RoomMember,
  RoomState,
  Track,
  UserProfile,
} from '../types/music';
import {
  QUICK_REACTIONS,
  formatDuration,
  formatMessageTime,
  getInitials,
} from '../lib/format';
import { getSkipVoteThreshold } from '../lib/roomVotes';
import {
  QUEUE_FILTER_TABS,
  computeQueueSummary,
  filterQueueTracks,
  type QueueFilterId,
} from '../lib/queueFilters';
import { upgradeArtworkToHd } from '../lib/nativeMediaControls';
import { CoverArt } from './CoverArt';

interface RightPanelProps {
  activeTab: RightPanelTab;
  onTabChange: (tab: RightPanelTab) => void;
  room: RoomState | null;
  localQueue: Track[];
  suggestedTracks?: Track[];
  currentTrack: Track | null;
  user: UserProfile;
  canControl: boolean;
  connectionState: 'connected' | 'connecting' | 'reconnecting';
  unreadCount: number;
  onSendChat: (text: string, track?: Track) => void;
  onSendReaction: (emoji: string) => void;
  onPlayTrack: (track: Track) => void;
  onAddToQueue?: (track: Track) => void;
  onUpvoteQueueItem: (trackId: string) => void;
  onVoteSkip: () => void;
  onRemoveQueueItem: (trackId: string, index: number) => void;
  onMoveQueueItem: (fromIndex: number, toIndex: number) => void;
  onClearQueue: () => void;
  onCopyInvite: () => void;
  onOpenRooms: () => void;
  onOpenCreateRoom: () => void;
  onOpenSearch: () => void;
  onClose?: () => void;
}

export function RightPanel({
  activeTab,
  onTabChange,
  room,
  localQueue,
  suggestedTracks = [],
  currentTrack,
  user,
  canControl,
  connectionState,
  unreadCount,
  onSendChat,
  onSendReaction,
  onPlayTrack,
  onAddToQueue,
  onUpvoteQueueItem,
  onVoteSkip,
  onRemoveQueueItem,
  onMoveQueueItem,
  onClearQueue,
  onCopyInvite,
  onOpenRooms,
  onOpenCreateRoom,
  onOpenSearch,
  onClose,
}: RightPanelProps) {
  const [draft, setDraft] = useState('');
  const [copied, setCopied] = useState(false);
  const [queueFilter, setQueueFilter] = useState<QueueFilterId>('all');
  const [queueLocked, setQueueLocked] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const queue = room ? room.queue : localQueue;
  const queueVotes = room?.queueVotes ?? {};
  const skipVotes = room?.skipVotes ?? [];
  const skipThreshold = room ? getSkipVoteThreshold(room.members.length) : 1;
  const hasVotedSkip = skipVotes.includes(user.id);
  const members: RoomMember[] = room ? room.members : [];
  const messages: ChatMessage[] = room ? room.messages : [];
  const canReorder = canControl && !queueLocked;

  const queueSummary = useMemo(
    () => computeQueueSummary(currentTrack, queue),
    [currentTrack, queue]
  );
  const filteredQueue = useMemo(
    () => filterQueueTracks(queue, queueFilter),
    [queue, queueFilter]
  );
  const filteredSuggested = useMemo(() => {
    const queuedIds = new Set(queue.map((t) => t.id));
    if (currentTrack) queuedIds.add(currentTrack.id);
    const available = suggestedTracks.filter((t) => !queuedIds.has(t.id));
    return filterQueueTracks(available, queueFilter).slice(0, 8);
  }, [suggestedTracks, queue, currentTrack, queueFilter]);

  useEffect(() => {
    if (activeTab === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, activeTab]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned || !room) return;
    onSendChat(cleaned);
    setDraft('');
  };

  const handleCopy = () => {
    onCopyInvite();
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <aside className="flex h-full w-full flex-col border-l border-line bg-panel lg:w-[340px] xl:w-[360px]">
      {/* Clean Tab Header */}
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-line px-3.5">
        <div className="flex flex-1 items-center gap-1 rounded-lg bg-surface p-1">
          <button
            type="button"
            onClick={() => onTabChange('chat')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'chat'
                ? 'bg-panel text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <span>Chat</span>
            {unreadCount > 0 && activeTab !== 'chat' && (
              <span className="font-mono-tabular text-[11px] font-semibold text-accent">{unreadCount}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onTabChange('queue')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'queue'
                ? 'bg-panel text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <span>Queue</span>
            {queue.length > 0 && (
              <span className="font-mono-tabular text-[11px] text-ink-subtle">{queue.length}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onTabChange('people')}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'people'
                ? 'bg-panel text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <span>People</span>
            {room && (
              <span className="font-mono-tabular text-[11px] text-ink-subtle">{members.length}</span>
            )}
          </button>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-muted hover:bg-surface hover:text-ink"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Chat Tab */}
      {activeTab === 'chat' && (
        <div className="flex min-h-0 flex-1 flex-col">
          {!room ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface text-ink-muted">
                <Users size={21} strokeWidth={1.6} />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-base font-semibold text-ink">
                  Listen together in real time
                </h3>
                <p className="text-xs leading-relaxed text-ink-muted">
                  Create or join a listening room to sync playback with friends and chat live.
                </p>
              </div>
              <div className="flex w-full flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={onOpenCreateRoom}
                  className="w-full rounded-lg bg-accent px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
                >
                  Create a Room
                </button>
                <button
                  type="button"
                  onClick={onOpenRooms}
                  className="w-full rounded-lg border border-line bg-surface/60 px-4 py-2.5 text-xs font-medium text-ink transition-colors hover:bg-surface"
                >
                  Browse Public Rooms
                </button>
              </div>
            </div>
          ) : (
            <>
              {connectionState !== 'connected' && (
                <div className="border-b border-line bg-accent-soft px-4 py-2 text-xs font-medium text-accent">
                  {connectionState === 'reconnecting'
                    ? 'Reconnecting to room chat…'
                    : 'Connecting to room…'}
                </div>
              )}

              {/* Messages */}
              <div className="flex-1 space-y-3.5 overflow-y-auto p-4">
                {messages.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                    <p className="text-sm font-medium text-ink">No messages yet</p>
                    <p className="max-w-[220px] text-xs text-ink-muted">
                      Say hello or share the invite link so friends can join and chat live.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    if (msg.type === 'system') {
                      return (
                        <p key={msg.id} className="py-0.5 text-center text-[11px] text-ink-subtle">
                          {msg.text}
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono-tabular">{formatMessageTime(msg.timestamp)}</span>
                        </p>
                      );
                    }

                    const isSelf = msg.senderId === user.id;

                    return (
                      <div key={msg.id} className="flex flex-col gap-1">
                        <div className="flex items-center gap-2 text-[11px]">
                          <span
                            className="inline-block h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: msg.senderColor || '#5A5A55' }}
                          />
                          <span className={`truncate font-semibold ${isSelf ? 'text-accent' : 'text-ink'}`}>
                            {msg.senderName}
                            {isSelf ? ' (you)' : ''}
                          </span>
                          <span className="font-mono-tabular ml-auto shrink-0 text-ink-subtle">
                            {formatMessageTime(msg.timestamp)}
                          </span>
                        </div>

                        {msg.text && (
                          <p className="pl-4 text-[13px] leading-relaxed text-ink break-words">
                            {msg.text}
                          </p>
                        )}

                        {msg.track && (
                          <button
                            type="button"
                            onClick={() => onPlayTrack(msg.track!)}
                            className="ml-4 mt-1 flex items-center gap-2.5 rounded-lg border border-line bg-surface/60 p-2 text-left transition-colors hover:bg-surface"
                          >
                            <CoverArt
                              src={msg.track.artworkUrl}
                              alt={msg.track.title}
                              className="h-9 w-9 shrink-0 rounded"
                              iconSize={14}
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold text-ink">
                                {msg.track.title}
                              </p>
                              <p className="truncate text-[11px] text-ink-muted">
                                {msg.track.artist}
                              </p>
                            </div>
                            <Play size={14} className="shrink-0 text-accent" fill="currentColor" />
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Quick Reactions + Share Current Track */}
              <div className="border-t border-line px-3 pt-2.5 pb-1.5">
                <div className="flex items-center justify-between gap-1">
                  <div className="flex items-center gap-0.5">
                    {QUICK_REACTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => onSendReaction(emoji)}
                        aria-label={`Send reaction ${emoji}`}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-sm transition-transform duration-150 hover:scale-110 hover:bg-surface"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                  {currentTrack && (
                    <button
                      type="button"
                      onClick={() => onSendChat(`Now listening to ${currentTrack.title}`, currentTrack)}
                      title="Share current track in chat"
                      className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-ink-muted transition-colors hover:bg-surface hover:text-ink whitespace-nowrap shrink-0"
                    >
                      <Share2 size={12} />
                      <span>Share Song</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Composer */}
              <form onSubmit={handleSubmit} className="flex items-center gap-2 px-3 pb-3 pt-1">
                <input
                  type="text"
                  maxLength={500}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Message the room…"
                  aria-label="Chat message"
                  className="min-w-0 flex-1 rounded-lg border border-line bg-canvas px-3 py-2 text-xs text-ink placeholder-ink-subtle focus:border-accent focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || connectionState !== 'connected'}
                  aria-label="Send message"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-white transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Send size={14} />
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {/* Queue Tab */}
      {activeTab === 'queue' && (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-ink">
                {currentTrack ? currentTrack.title : room ? 'Synced room queue' : 'Up next'}
              </p>
              <p className="font-mono-tabular text-[11px] font-medium text-ink-muted">
                {queueSummary.subtitle}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {queue.length > 0 && canReorder && (
                <button
                  type="button"
                  onClick={onClearQueue}
                  className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-ink-muted hover:bg-surface hover:text-ink"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => setQueueLocked((v) => !v)}
                aria-pressed={queueLocked}
                aria-label={queueLocked ? 'Unlock queue order' : 'Lock queue order'}
                className={`flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                  queueLocked
                    ? 'border-accent bg-ink text-canvas'
                    : 'border-line bg-surface text-ink-muted hover:text-ink'
                }`}
              >
                {queueLocked ? <Lock size={14} /> : <LockOpen size={14} />}
              </button>
            </div>
          </div>

          {/* Filter Chips */}
          <div
            role="tablist"
            aria-label="Filter queue tracks"
            className="no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-line/60 px-3.5 py-2"
          >
            {QUEUE_FILTER_TABS.map((tab) => {
              const active = queueFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setQueueFilter(tab.id)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition-all whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#111318] text-white dark:bg-[#EAECEF] dark:text-[#0B0C0E]'
                      : 'bg-surface text-ink-muted hover:bg-surface-hover hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="smooth-scroll-area flex-1 overflow-y-auto p-3.5">
            {currentTrack && (
              <div className="mb-3.5">
                {room && (
                  <div className="mb-1.5 flex items-center justify-end px-1">
                    <button
                      type="button"
                      onClick={onVoteSkip}
                      aria-label={hasVotedSkip ? 'Remove skip vote' : 'Vote to skip current track'}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        hasVotedSkip
                          ? 'border-accent/40 bg-accent-soft text-accent'
                          : 'border-line bg-surface/60 text-ink-muted hover:text-ink'
                      }`}
                    >
                      <FastForward size={11} />
                      <span>Vote skip</span>
                      <span className="font-mono-tabular">
                        {skipVotes.length}/{skipThreshold}
                      </span>
                    </button>
                  </div>
                )}
                <div className="flex items-center gap-2.5 rounded-full bg-[#111318] p-2 pr-3.5 text-white shadow-sm dark:bg-[#EAECEF] dark:text-[#0B0C0E]">
                  <CoverArt
                    src={upgradeArtworkToHd(currentTrack.artworkUrl)}
                    alt={currentTrack.title}
                    className="h-10 w-10 shrink-0 rounded-full border border-white/20 dark:border-black/15"
                    iconSize={15}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-white dark:text-[#0B0C0E]">
                      {currentTrack.title}
                    </p>
                    <p className="truncate text-[11px] font-medium text-white/75 dark:text-[#4B5058]">
                      {currentTrack.artist} ·{' '}
                      <span className="font-mono-tabular">{formatDuration(currentTrack.duration)}</span>
                    </p>
                  </div>
                </div>
              </div>
            )}

            {filteredQueue.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
                <ListMusic size={22} strokeWidth={1.5} className="text-ink-subtle" />
                <div className="space-y-1">
                  <p className="text-xs font-medium text-ink">
                    {queue.length === 0 ? 'Queue is empty' : 'No matching tracks'}
                  </p>
                  <p className="max-w-[200px] text-[11px] text-ink-muted">
                    Add tracks from Discover, Search, or Suggested picks below.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenSearch}
                  className="rounded-lg border border-line bg-surface/60 px-3.5 py-2 text-xs font-medium text-ink hover:bg-surface"
                >
                  Find Music
                </button>
              </div>
            ) : (
              <div className="space-y-1">
                {filteredQueue.map((track, idx) => {
                  const originalIdx = queue.indexOf(track);
                  const voters = queueVotes[track.id] ?? [];
                  const hasUpvoted = voters.includes(user.id);
                  return (
                    <div
                      key={`${track.id}-${idx}`}
                      className="group flex items-center gap-2 rounded-xl px-1.5 py-1.5 hover:bg-surface/55"
                    >
                      <button
                        type="button"
                        onClick={() => onPlayTrack(track)}
                        className="h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-line"
                        aria-label={`Play ${track.title}`}
                      >
                        <CoverArt
                          src={upgradeArtworkToHd(track.artworkUrl)}
                          alt={track.title}
                          className="h-9 w-9"
                          iconSize={14}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onPlayTrack(track)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-xs font-semibold text-ink">{track.title}</p>
                        <p className="truncate text-[11px] text-ink-muted">
                          {track.artist} ·{' '}
                          <span className="font-mono-tabular">{formatDuration(track.duration)}</span>
                        </p>
                      </button>

                      {room && (
                        <button
                          type="button"
                          onClick={() => onUpvoteQueueItem(track.id)}
                          aria-label={`${hasUpvoted ? 'Remove upvote for' : 'Upvote'} ${track.title}`}
                          aria-pressed={hasUpvoted}
                          className={`flex h-7 items-center gap-1 rounded-full border px-2 text-[11px] font-semibold transition-colors shrink-0 ${
                            hasUpvoted
                              ? 'border-accent/40 bg-accent-soft text-accent'
                              : 'border-line bg-panel text-ink-muted hover:border-line-strong hover:text-ink'
                          }`}
                        >
                          <ChevronUp size={13} strokeWidth={2.5} />
                          <span className="font-mono-tabular">{voters.length}</span>
                        </button>
                      )}

                      {canReorder && originalIdx >= 0 && (
                        <div className="hidden items-center group-hover:flex group-focus-within:flex">
                          {!room && (
                            <>
                              <button
                                type="button"
                                disabled={originalIdx === 0}
                                onClick={() => onMoveQueueItem(originalIdx, originalIdx - 1)}
                                aria-label="Move up"
                                className="flex h-6 w-6 items-center justify-center rounded text-ink-muted hover:bg-surface hover:text-ink disabled:opacity-30"
                              >
                                <ArrowUp size={12} />
                              </button>
                              <button
                                type="button"
                                disabled={originalIdx === queue.length - 1}
                                onClick={() => onMoveQueueItem(originalIdx, originalIdx + 1)}
                                aria-label="Move down"
                                className="flex h-6 w-6 items-center justify-center rounded text-ink-muted hover:bg-surface hover:text-ink disabled:opacity-30"
                              >
                                <ArrowDown size={12} />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => onRemoveQueueItem(track.id, originalIdx)}
                            aria-label={`Remove ${track.title}`}
                            className="flex h-6 w-6 items-center justify-center rounded text-ink-muted hover:bg-surface hover:text-accent"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {filteredSuggested.length > 0 && (
              <div className="mt-5 border-t border-line pt-3.5">
                <p className="mb-2 px-1 text-sm font-bold text-ink">Suggested</p>
                <div className="space-y-1">
                  {filteredSuggested.map((track) => (
                    <div
                      key={`rp-sug-${track.id}`}
                      className="flex items-center gap-2 rounded-xl px-1.5 py-1.5 hover:bg-surface/55"
                    >
                      <button
                        type="button"
                        onClick={() => onPlayTrack(track)}
                        className="h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-line"
                        aria-label={`Play ${track.title}`}
                      >
                        <CoverArt
                          src={upgradeArtworkToHd(track.artworkUrl)}
                          alt={track.title}
                          className="h-9 w-9"
                          iconSize={14}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onPlayTrack(track)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="truncate text-xs font-semibold text-ink">{track.title}</p>
                        <p className="truncate text-[11px] text-ink-muted">
                          {track.artist} ·{' '}
                          <span className="font-mono-tabular">{formatDuration(track.duration)}</span>
                        </p>
                      </button>
                      {onAddToQueue && (
                        <button
                          type="button"
                          onClick={() => onAddToQueue(track)}
                          aria-label={`Add ${track.title} to queue`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-surface hover:text-ink"
                        >
                          <Plus size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* People Tab */}
      {activeTab === 'people' && (
        <div className="flex min-h-0 flex-1 flex-col p-4">
          {!room ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
              <Users size={22} strokeWidth={1.5} className="text-ink-subtle" />
              <p className="text-xs font-medium text-ink">Not in a room yet</p>
              <p className="max-w-[210px] text-[11px] text-ink-muted">
                Join a room to see friends listening alongside you.
              </p>
              <button
                type="button"
                onClick={onOpenRooms}
                className="mt-1 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
              >
                Explore Rooms
              </button>
            </div>
          ) : (
            <div className="flex flex-1 flex-col gap-5 overflow-y-auto">
              <div className="rounded-lg border border-line bg-surface/50 p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] text-ink-muted">Invite code</p>
                    <p className="font-mono-tabular mt-0.5 text-sm font-semibold text-ink">
                      {room.code}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-accent-hover whitespace-nowrap shrink-0"
                  >
                    {copied ? <Check size={13} /> : <Copy size={13} />}
                    <span>{copied ? 'Copied' : 'Copy Link'}</span>
                  </button>
                </div>
                <p className="mt-2.5 text-[11px] leading-relaxed text-ink-muted">
                  Anyone opening this link joins the room and hears the exact same timestamp live.
                </p>
              </div>

              <div className="space-y-1">
                <p className="mb-2 text-xs font-medium text-ink-muted">
                  Listening now · <span className="font-mono-tabular">{members.length}</span>
                </p>
                {members.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface/60"
                  >
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
                      style={{ backgroundColor: member.color }}
                    >
                      {getInitials(member.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-ink">
                        {member.name}
                        {member.id === user.id ? ' (you)' : ''}
                      </p>
                      <p className="text-[11px] text-ink-muted">
                        {member.isHost ? 'Host' : 'Listener'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
