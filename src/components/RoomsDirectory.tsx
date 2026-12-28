import { useState } from 'react';
import { ArrowRight, Plus, Users } from 'lucide-react';
import type { RoomSummary } from '../types/music';
import { normalizeRoomCode } from '../lib/format';
import { CoverArt } from './CoverArt';

interface RoomsDirectoryProps {
  rooms: RoomSummary[];
  activeRoomCode: string | null;
  onJoinRoom: (code: string) => void;
  onOpenCreateRoom: () => void;
}

export function RoomsDirectory({
  rooms,
  activeRoomCode,
  onJoinRoom,
  onOpenCreateRoom,
}: RoomsDirectoryProps) {
  const [joinCode, setJoinCode] = useState('');

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeRoomCode(joinCode);
    if (!cleaned) return;
    onJoinRoom(cleaned);
    setJoinCode('');
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Listening Rooms
          </h1>
          <p className="mt-2 max-w-xl text-sm text-ink-muted">
            Host a public or private session, share your invite code, and hear every track in sync with friends.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCreateRoom}
          className="flex h-10 items-center justify-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-white transition-colors hover:bg-accent-hover whitespace-nowrap shrink-0"
        >
          <Plus size={16} />
          <span>Create Room</span>
        </button>
      </div>

      {/* Join by code */}
      <form
        onSubmit={handleJoinSubmit}
        className="flex flex-col gap-4 rounded-xl border border-line bg-panel p-5 sm:flex-row sm:items-center"
      >
        <div className="min-w-0 flex-1">
          <label htmlFor="join-room-code" className="text-sm font-semibold text-ink">
            Join with a room code
          </label>
          <p className="mt-0.5 text-xs text-ink-muted">
            Enter a code like <span className="font-mono-tabular text-ink">SR-LOFI</span> shared by a friend.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            id="join-room-code"
            type="text"
            maxLength={16}
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="SR-XXXX"
            className="font-mono-tabular h-10 w-36 rounded-lg border border-line bg-canvas px-3 text-sm uppercase tracking-wider text-ink placeholder-ink-subtle focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            disabled={!joinCode.trim()}
            className="flex h-10 items-center gap-1.5 rounded-lg bg-ink px-4 text-xs font-semibold text-panel transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <span>Join</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </form>

      {/* Public Rooms Grid */}
      <section className="flex flex-col gap-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-xl font-semibold text-ink">Public Rooms</h2>
          <span className="font-mono-tabular text-xs text-ink-muted">{rooms.length} available</span>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((room) => {
            const isActive = activeRoomCode === room.code;
            return (
              <article
                key={room.code}
                className="group flex flex-col gap-3.5"
              >
                <button
                  type="button"
                  onClick={() => onJoinRoom(room.code)}
                  className="relative aspect-[16/10] w-full overflow-hidden rounded-xl border border-line bg-surface text-left"
                >
                  <CoverArt
                    src={room.coverUrl}
                    alt={room.name}
                    className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
                    iconSize={36}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                  <div className="absolute right-3.5 bottom-3 left-3.5 flex items-end justify-between gap-2 text-white">
                    <div className="min-w-0">
                      <p className="font-mono-tabular text-[11px] text-white/80">
                        {room.code}
                        <span aria-hidden="true"> · </span>
                        {room.listenerCount} {room.listenerCount === 1 ? 'listener' : 'listeners'}
                      </p>
                      <p className="truncate text-sm font-semibold">
                        {room.currentTrack
                          ? `${room.isPlaying ? 'Playing' : 'Paused'}: ${room.currentTrack.title}`
                          : 'Open queue'}
                      </p>
                    </div>
                  </div>
                </button>

                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display truncate text-lg font-semibold text-ink">
                      {room.name}
                    </h3>
                    {room.description && (
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-ink-muted">
                        {room.description}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onJoinRoom(room.code)}
                    aria-label={`${isActive ? 'Open' : 'Join'} ${room.name}`}
                    className={`flex h-9 shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-accent-soft text-accent'
                        : 'border border-line bg-panel text-ink hover:border-accent hover:bg-accent hover:text-white'
                    }`}
                  >
                    <span>{isActive ? 'Open' : 'Join'}</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {rooms.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-line bg-panel py-14 text-center">
            <Users size={24} strokeWidth={1.5} className="text-ink-subtle" />
            <p className="text-sm font-medium text-ink">No public rooms open yet</p>
            <p className="max-w-xs text-xs text-ink-muted">
              Start the first listening session and invite friends with your room code.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
