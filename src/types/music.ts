export type TrackSource = 'jiosaavn' | 'youtube' | 'audius' | 'itunes';

export interface Track {
  id: string;
  source: TrackSource;
  sourceId: string;
  title: string;
  artist: string;
  album?: string;
  genre: string;
  duration: number; // seconds
  artworkUrl: string;
  streamUrl: string;
  downloadUrl: string;
  downloadable: boolean;
  isPreview: boolean;
  playCount?: number;
  favoriteCount?: number;
  permalink?: string;
  fileExt: 'mp3' | 'm4a';
  bitrate?: string;
}

export interface RoomMember {
  id: string;
  name: string;
  color: string;
  isHost: boolean;
  joinedAt: number;
}

export interface ChatMessage {
  id: string;
  type: 'user' | 'system' | 'track';
  senderId?: string;
  senderName: string;
  senderColor?: string;
  text: string;
  track?: Track;
  timestamp: number;
}

export interface RoomReaction {
  id: string;
  emoji: string;
  senderName: string;
  timestamp: number;
}

export interface RoomPlaybackState {
  currentTrack: Track | null;
  isPlaying: boolean;
  positionSec: number;
  serverUpdatedAt: number;
}

export interface RoomState {
  code: string;
  name: string;
  description: string;
  coverUrl: string;
  hostId: string | null;
  hostOnlyControls: boolean;
  isPublic: boolean;
  createdAt: number;
  playback: RoomPlaybackState;
  queue: Track[];
  queueVotes: Record<string, string[]>;
  skipVotes: string[];
  history: Track[];
  members: RoomMember[];
  messages: ChatMessage[];
}

export interface RoomSummary {
  code: string;
  name: string;
  description: string;
  coverUrl: string;
  listenerCount: number;
  currentTrack: Track | null;
  isPlaying: boolean;
  hostOnlyControls: boolean;
  createdAt: number;
}

export interface UserProfile {
  id: string;
  name: string;
  color: string;
}

export interface DownloadRecord {
  id: string;
  track: Track;
  downloadedAt: number;
}

export interface HistoryRecord {
  id: string;
  track: Track;
  playedAt: number;
}

export type ClientView = 'discover' | 'search' | 'rooms' | 'room' | 'liked' | 'downloads' | 'history' | 'settings';
export type RightPanelTab = 'chat' | 'queue' | 'people';

export type ServerToClientEvent =
  | { type: 'room:state'; room: RoomState; serverNow: number }
  | { type: 'room:error'; message: string }
  | { type: 'room:left'; code: string }
  | { type: 'members:updated'; members: RoomMember[]; hostId: string | null }
  | { type: 'playback:updated'; playback: RoomPlaybackState; serverNow: number; actorName?: string }
  | { type: 'queue:updated'; queue: Track[]; queueVotes?: Record<string, string[]> }
  | { type: 'votes:updated'; queueVotes: Record<string, string[]>; skipVotes: string[] }
  | { type: 'history:updated'; history: Track[] }
  | { type: 'chat:message'; message: ChatMessage }
  | { type: 'reaction:event'; reaction: RoomReaction }
  | { type: 'room:settings'; hostOnlyControls: boolean; isPublic: boolean; name: string; description: string }
  | { type: 'rooms:updated'; rooms: RoomSummary[] }
  | { type: 'pong'; clientTime: number; serverNow: number };

export type ClientToServerEvent =
  | {
      type: 'room:create';
      name?: string;
      description?: string;
      isPublic?: boolean;
      hostOnlyControls?: boolean;
      initialTrack?: Track | null;
      user: UserProfile;
    }
  | { type: 'room:join'; roomCode: string; user: UserProfile }
  | { type: 'room:leave' }
  | { type: 'user:update'; user: Pick<UserProfile, 'name' | 'color'> }
  | { type: 'playback:load'; track: Track; autoPlay?: boolean }
  | { type: 'playback:play'; positionSec?: number }
  | { type: 'playback:pause'; positionSec: number }
  | { type: 'playback:seek'; positionSec: number }
  | { type: 'playback:next' }
  | { type: 'playback:prev' }
  | { type: 'playback:voteskip' }
  | { type: 'queue:add'; track: Track; playNext?: boolean }
  | { type: 'queue:upvote'; trackId: string }
  | { type: 'queue:remove'; trackId: string; index: number }
  | { type: 'queue:move'; fromIndex: number; toIndex: number }
  | { type: 'queue:clear' }
  | { type: 'chat:send'; id: string; text: string; track?: Track }
  | { type: 'reaction:send'; emoji: string }
  | { type: 'room:settings'; hostOnlyControls?: boolean; isPublic?: boolean }
  | { type: 'ping'; clientTime: number };
