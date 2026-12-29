import type {
  ChatMessage,
  ClientToServerEvent,
  RoomMember,
  RoomState,
  RoomSummary,
  Track,
  UserProfile,
} from '../types/music';
import { normalizeRoomCode } from './format';

const LOCAL_ROOMS_STORAGE_KEY = 'soundroom_local_rooms_v1';
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateLocalRoomCode(): string {
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)];
  }
  return `SR-${suffix}`;
}

export function loadLocalRooms(): RoomState[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_ROOMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as RoomState[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalRooms(rooms: RoomState[]): void {
  try {
    window.localStorage.setItem(LOCAL_ROOMS_STORAGE_KEY, JSON.stringify(rooms.slice(0, 20)));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function findLocalRoomByCode(rooms: RoomState[], rawCode: string): RoomState | undefined {
  const cleaned = normalizeRoomCode(rawCode);
  if (!cleaned) return undefined;
  const exact = rooms.find((r) => r.code.toUpperCase() === cleaned);
  if (exact) return exact;
  if (!cleaned.includes('-')) {
    return rooms.find((r) => r.code.toUpperCase() === `SR-${cleaned}`);
  }
  return undefined;
}

export function createLocalRoomRecord(payload: {
  name?: string;
  description?: string;
  isPublic?: boolean;
  hostOnlyControls?: boolean;
  initialTrack?: Track | null;
  host: UserProfile;
  existingRooms?: RoomState[];
}): RoomState {
  const existing = payload.existingRooms ?? [];
  const existingCodes = new Set(existing.map((r) => r.code.toUpperCase()));
  let code = generateLocalRoomCode();
  while (existingCodes.has(code)) {
    code = generateLocalRoomCode();
  }

  const now = Date.now();
  const cleanName = (payload.name ?? '').trim().slice(0, 60);
  const resolvedName =
    cleanName.length >= 2
      ? cleanName
      : payload.host.name
        ? `${payload.host.name}'s Room`
        : 'Listen Together Room';

  const hostMember: RoomMember = {
    id: payload.host.id,
    name: payload.host.name,
    color: payload.host.color,
    isHost: true,
    joinedAt: now,
  };

  const room: RoomState = {
    code,
    name: resolvedName,
    description: (payload.description ?? '').trim().slice(0, 160),
    coverUrl:
      payload.initialTrack?.artworkUrl ||
      '/src/assets/images/room_cover_electronic_1797769339341.jpg',
    hostId: payload.host.id,
    hostOnlyControls: Boolean(payload.hostOnlyControls),
    isPublic: Boolean(payload.isPublic),
    createdAt: now,
    playback: {
      currentTrack: payload.initialTrack ?? null,
      isPlaying: false,
      positionSec: 0,
      serverUpdatedAt: now,
    },
    queue: [],
    queueVotes: {},
    skipVotes: [],
    history: [],
    members: [hostMember],
    messages: [
      {
        id: `sys-${now}`,
        type: 'system',
        senderName: 'Mplay',
        text: `Room ${code} ready — share this code with friends.`,
        timestamp: now,
      },
    ],
  };

  return room;
}

export function toLocalRoomSummary(room: RoomState): RoomSummary {
  return {
    code: room.code,
    name: room.name,
    description: room.description,
    coverUrl: room.playback.currentTrack?.artworkUrl || room.coverUrl,
    listenerCount: Math.max(1, room.members.length),
    currentTrack: room.playback.currentTrack,
    isPlaying: room.playback.isPlaying,
    hostOnlyControls: room.hostOnlyControls,
    createdAt: room.createdAt,
  };
}

export function applyLocalRoomEvent(
  room: RoomState,
  event: ClientToServerEvent,
  user: UserProfile,
  now = Date.now()
): RoomState {
  switch (event.type) {
    case 'playback:load': {
      const prev = room.playback.currentTrack;
      const history =
        prev && prev.id !== event.track.id
          ? [prev, ...room.history.filter((t) => t.id !== prev.id)].slice(0, 40)
          : room.history;
      return {
        ...room,
        history,
        skipVotes: [],
        coverUrl: event.track.artworkUrl || room.coverUrl,
        playback: {
          currentTrack: event.track,
          isPlaying: event.autoPlay !== false,
          positionSec: 0,
          serverUpdatedAt: now,
        },
      };
    }
    case 'playback:play': {
      if (!room.playback.currentTrack) return room;
      return {
        ...room,
        playback: {
          ...room.playback,
          isPlaying: true,
          positionSec:
            typeof event.positionSec === 'number' && Number.isFinite(event.positionSec)
              ? Math.max(0, event.positionSec)
              : room.playback.positionSec,
          serverUpdatedAt: now,
        },
      };
    }
    case 'playback:pause': {
      if (!room.playback.currentTrack) return room;
      return {
        ...room,
        playback: {
          ...room.playback,
          isPlaying: false,
          positionSec:
            typeof event.positionSec === 'number' && Number.isFinite(event.positionSec)
              ? Math.max(0, event.positionSec)
              : room.playback.positionSec,
          serverUpdatedAt: now,
        },
      };
    }
    case 'playback:seek': {
      if (!room.playback.currentTrack) return room;
      return {
        ...room,
        playback: {
          ...room.playback,
          positionSec: Math.max(0, event.positionSec),
          serverUpdatedAt: now,
        },
      };
    }
    case 'playback:next': {
      if (room.queue.length === 0) {
        return {
          ...room,
          playback: { ...room.playback, isPlaying: false, positionSec: 0, serverUpdatedAt: now },
        };
      }
      const [nextTrack, ...rest] = room.queue;
      const history = room.playback.currentTrack
        ? [room.playback.currentTrack, ...room.history].slice(0, 40)
        : room.history;
      return {
        ...room,
        queue: rest,
        history,
        skipVotes: [],
        playback: {
          currentTrack: nextTrack,
          isPlaying: true,
          positionSec: 0,
          serverUpdatedAt: now,
        },
      };
    }
    case 'playback:prev': {
      if (room.history.length === 0) {
        return {
          ...room,
          playback: { ...room.playback, positionSec: 0, serverUpdatedAt: now },
        };
      }
      const [prevTrack, ...restHistory] = room.history;
      const queue = room.playback.currentTrack ? [room.playback.currentTrack, ...room.queue] : room.queue;
      return {
        ...room,
        history: restHistory,
        queue,
        playback: {
          currentTrack: prevTrack,
          isPlaying: true,
          positionSec: 0,
          serverUpdatedAt: now,
        },
      };
    }
    case 'queue:add': {
      if (!room.playback.currentTrack) {
        return {
          ...room,
          playback: {
            currentTrack: event.track,
            isPlaying: true,
            positionSec: 0,
            serverUpdatedAt: now,
          },
        };
      }
      const queue = event.playNext ? [event.track, ...room.queue] : [...room.queue, event.track];
      return { ...room, queue };
    }
    case 'queue:remove': {
      return {
        ...room,
        queue: room.queue.filter((t, idx) => !(idx === event.index && t.id === event.trackId)),
      };
    }
    case 'queue:move': {
      const next = [...room.queue];
      if (
        event.fromIndex < 0 ||
        event.fromIndex >= next.length ||
        event.toIndex < 0 ||
        event.toIndex >= next.length
      ) {
        return room;
      }
      const [moved] = next.splice(event.fromIndex, 1);
      next.splice(event.toIndex, 0, moved);
      return { ...room, queue: next };
    }
    case 'queue:clear': {
      return { ...room, queue: [], queueVotes: {} };
    }
    case 'chat:send': {
      const msg: ChatMessage = {
        id: event.id || `m-${now}`,
        type: event.track ? 'track' : 'user',
        senderId: user.id,
        senderName: user.name,
        senderColor: user.color,
        text: event.text,
        track: event.track,
        timestamp: now,
      };
      return {
        ...room,
        messages: [...room.messages, msg].slice(-150),
      };
    }
    case 'room:settings': {
      return {
        ...room,
        hostOnlyControls:
          typeof event.hostOnlyControls === 'boolean'
            ? event.hostOnlyControls
            : room.hostOnlyControls,
        isPublic: typeof event.isPublic === 'boolean' ? event.isPublic : room.isPublic,
      };
    }
    case 'user:update': {
      return {
        ...room,
        members: room.members.map((m) =>
          m.id === user.id ? { ...m, name: event.user.name, color: event.user.color } : m
        ),
      };
    }
    default:
      return room;
  }
}
