import { useEffect, useState } from 'react';
import { BadgeCheck, Disc3, Play, Shuffle, User, X } from 'lucide-react';
import type { Track } from '../types/music';
import {
  buildArtistProfileFallback,
  formatListenerMetric,
  parseArtistNames,
  type ArtistProfileData,
} from '../lib/artistProfile';
import { fetchArtistProfileSmart } from '../lib/mobileCatalog';
import { upgradeArtworkToHd } from '../lib/nativeMediaControls';
import { CoverArt } from './CoverArt';
import { TrackRow } from './TrackRow';

interface ArtistProfileModalProps {
  artistName: string;
  seedTracks: Track[];
  currentTrackId: string | null;
  isPlaying: boolean;
  likedIds: ReadonlySet<string>;
  inRoom: boolean;
  launchingTrackId?: string | null;
  onSelectArtist: (artistName: string) => void;
  onPlayTrack: (track: Track) => void;
  onPlayAll: (tracks: Track[], shuffled?: boolean) => void;
  onToggleLike: (track: Track) => void;
  onAddToQueue: (track: Track) => void;
  onDownload: (track: Track) => void;
  onShareToChat?: (track: Track) => void;
  onClose: () => void;
}

export function ArtistProfileModal({
  artistName,
  seedTracks,
  currentTrackId,
  isPlaying,
  likedIds,
  inRoom,
  launchingTrackId,
  onSelectArtist,
  onPlayTrack,
  onPlayAll,
  onToggleLike,
  onAddToQueue,
  onDownload,
  onShareToChat,
  onClose,
}: ArtistProfileModalProps) {
  const creditArtists = parseArtistNames(artistName);
  const [activeSinger, setActiveSinger] = useState<string>(() => creditArtists[0] || artistName);
  const [profile, setProfile] = useState<ArtistProfileData>(() =>
    buildArtistProfileFallback(creditArtists[0] || artistName, seedTracks)
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const parsed = parseArtistNames(artistName);
    setActiveSinger(parsed[0] || artistName);
  }, [artistName]);

  useEffect(() => {
    const controller = new AbortController();
    setProfile(buildArtistProfileFallback(activeSinger, seedTracks));
    setLoading(true);

    fetchArtistProfileSmart({
      artistName: activeSinger,
      seedTracks,
      signal: controller.signal,
    })
      .then((nextProfile) => {
        if (!controller.signal.aborted) {
          setProfile(nextProfile);
        }
      })
      .catch(() => {
        // Keep seed fallback cleanly if upstream times out
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [activeSinger, seedTracks]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const hdPortrait = upgradeArtworkToHd(profile.artworkUrl);
  const listenerLine = formatListenerMetric(profile.monthlyListeners, 'monthly listeners');
  const followerLine = formatListenerMetric(profile.followerCount, 'followers');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${profile.name} Artist Profile`}
      onClick={onClose}
      className="animate-backdrop-in fixed inset-0 z-[60] flex items-end justify-center bg-black/62 backdrop-blur-md sm:items-center sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-popup-in relative flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[28px] border border-line-strong bg-panel/96 shadow-2xl backdrop-blur-xl sm:rounded-[28px]"
      >
        {/* Top Hero Banner + Portrait */}
        <div className="relative shrink-0 overflow-hidden border-b border-line">
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <img
              src={hdPortrait}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full scale-110 object-cover opacity-35 blur-2xl saturate-150"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-panel via-panel/72 to-panel/35" />
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close artist profile"
            className="liquid-glass-pill absolute top-3.5 right-3.5 z-20 flex h-9 w-9 items-center justify-center rounded-full text-ink transition-transform hover:scale-105 active:scale-95"
          >
            <X size={17} />
          </button>

          <div className="relative z-10 flex flex-col gap-4 px-5 pt-6 pb-5 sm:flex-row sm:items-end sm:gap-5 sm:px-7">
            <div className="h-24 w-24 shrink-0 overflow-hidden rounded-full border-2 border-white/60 bg-surface shadow-[0_18px_40px_-10px_rgba(0,0,0,0.45)] sm:h-28 sm:w-28">
              <CoverArt
                src={hdPortrait}
                alt={profile.name}
                loading="eager"
                className="h-full w-full object-cover"
                iconSize={36}
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-ink-muted">
                {profile.verified && (
                  <span className="inline-flex items-center gap-1 text-accent">
                    <BadgeCheck size={15} />
                    <span>Verified Artist</span>
                  </span>
                )}
                {profile.genres.slice(0, 2).map((g) => (
                  <span key={g}>· {g}</span>
                ))}
              </div>

              <h2 className="font-display mt-1 truncate text-2xl font-bold tracking-tight text-ink sm:text-4xl">
                {profile.name}
              </h2>

              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-ink-muted sm:text-sm">
                <span className="font-mono-tabular">{listenerLine}</span>
                {followerLine && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">{followerLine}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{profile.topTracks.length} top songs</span>
              </p>

              {/* Singer switcher when track had multiple credited singers */}
              {creditArtists.length > 1 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-ink-subtle">Featured artists:</span>
                  {creditArtists.map((singer) => {
                    const selected = singer.toLowerCase() === activeSinger.toLowerCase();
                    return (
                      <button
                        key={singer}
                        type="button"
                        onClick={() => setActiveSinger(singer)}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors ${
                          selected
                            ? 'border-accent bg-accent-soft text-accent'
                            : 'border-line bg-panel/80 text-ink-muted hover:text-ink'
                        }`}
                      >
                        {singer}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={profile.topTracks.length === 0}
                  onClick={() => onPlayAll(profile.topTracks, false)}
                  className="inline-flex h-9 items-center gap-2 rounded-full bg-accent px-4 text-xs font-bold text-white shadow-sm transition-all hover:bg-accent-hover active:scale-95 disabled:opacity-45 whitespace-nowrap"
                >
                  <Play size={13} fill="currentColor" />
                  <span>Play Top Songs</span>
                </button>
                <button
                  type="button"
                  disabled={profile.topTracks.length === 0}
                  onClick={() => onPlayAll(profile.topTracks, true)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line bg-panel/85 px-3.5 text-xs font-bold text-ink transition-all hover:border-line-strong hover:bg-surface active:scale-95 disabled:opacity-45 whitespace-nowrap"
                >
                  <Shuffle size={13} />
                  <span>Shuffle</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Scrollable Artist Content */}
        <div className="smooth-scroll-area flex-1 space-y-6 overflow-y-auto px-4 py-5 sm:px-7">
          {/* Popular Songs */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold tracking-tight text-ink sm:text-lg">
                Popular Songs
              </h3>
              {loading && (
                <span className="text-[11px] font-semibold text-ink-muted">Loading catalog…</span>
              )}
            </div>

            {profile.topTracks.length === 0 ? (
              <div className="rounded-xl border border-line bg-surface/50 px-4 py-6 text-center text-xs font-medium text-ink-muted">
                {loading
                  ? `Finding top songs by ${profile.name}…`
                  : `No playable tracks found yet for ${profile.name}.`}
              </div>
            ) : (
              <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-canvas/45">
                {profile.topTracks.map((track, idx) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    isCurrent={currentTrackId === track.id}
                    isPlaying={isPlaying}
                    isLiked={likedIds.has(track.id)}
                    inRoom={inRoom}
                    compactColumn={true}
                    menuDirection={idx >= profile.topTracks.length - 2 && profile.topTracks.length > 3 ? 'up' : 'down'}
                    isLaunching={launchingTrackId === track.id}
                    onPlay={onPlayTrack}
                    onToggleLike={onToggleLike}
                    onAddToQueue={onAddToQueue}
                    onDownload={onDownload}
                    onShareToChat={onShareToChat}
                    onSelectArtist={(nextArtist) => setActiveSinger(nextArtist)}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Popular Albums & Releases */}
          {profile.albums.length > 0 && (
            <section className="space-y-2.5">
              <h3 className="font-display text-base font-bold tracking-tight text-ink sm:text-lg">
                Albums & Releases
              </h3>
              <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
                {profile.albums.map((alb) => (
                  <button
                    key={alb.id}
                    type="button"
                    onClick={() => {
                      const match = profile.topTracks.find(
                        (t) => t.album && t.album.toLowerCase() === alb.title.toLowerCase()
                      );
                      if (match) {
                        onPlayTrack(match);
                      } else if (profile.topTracks[0]) {
                        onPlayTrack(profile.topTracks[0]);
                      }
                    }}
                    className="group flex w-32 shrink-0 flex-col gap-1.5 text-left transition-transform hover:-translate-y-0.5 sm:w-36"
                  >
                    <div className="ui-card-radius relative aspect-square w-full overflow-hidden border border-line bg-surface shadow-sm">
                      <CoverArt
                        src={upgradeArtworkToHd(alb.artworkUrl)}
                        alt={alb.title}
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                        iconSize={22}
                      />
                    </div>
                    <p className="truncate text-xs font-bold text-ink group-hover:text-accent">
                      {alb.title}
                    </p>
                    <p className="truncate text-[11px] font-medium text-ink-muted">
                      {[alb.year, alb.language].filter(Boolean).join(' · ') || 'Release'}
                    </p>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* About / Singer Bio */}
          <section className="space-y-2.5">
            <h3 className="font-display text-base font-bold tracking-tight text-ink sm:text-lg">
              About {profile.name}
            </h3>
            <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface/55 p-4 sm:flex-row sm:items-start">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-surface">
                {profile.bannerUrl || profile.artworkUrl ? (
                  <CoverArt
                    src={upgradeArtworkToHd(profile.bannerUrl || profile.artworkUrl)}
                    alt={profile.name}
                    className="h-full w-full object-cover"
                    iconSize={24}
                  />
                ) : (
                  <User size={24} className="text-ink-subtle" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <p className="text-xs font-semibold leading-relaxed text-ink-muted sm:text-[13px]">
                  {profile.bio}
                </p>
                <p className="flex items-center gap-1.5 text-[11px] font-bold text-ink-subtle">
                  <Disc3 size={12} className="text-accent" />
                  <span>{listenerLine}</span>
                </p>
              </div>
            </div>
          </section>

          {/* Fans Also Listen To / Similar Artists */}
          {profile.relatedArtists.length > 0 && (
            <section className="space-y-2.5 pb-1">
              <h3 className="font-display text-base font-bold tracking-tight text-ink sm:text-lg">
                Similar Singers & Collaborators
              </h3>
              <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
                {profile.relatedArtists.map((rel) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => {
                      setActiveSinger(rel.name);
                      onSelectArtist(rel.name);
                    }}
                    className="group flex w-24 shrink-0 flex-col items-center gap-1.5 rounded-xl p-1.5 text-center transition-colors hover:bg-surface/75"
                  >
                    <div className="h-18 w-18 overflow-hidden rounded-full border border-line bg-surface shadow-sm transition-transform group-hover:scale-105">
                      <CoverArt
                        src={upgradeArtworkToHd(rel.artworkUrl)}
                        alt={rel.name}
                        className="h-full w-full object-cover"
                        iconSize={20}
                      />
                    </div>
                    <span className="line-clamp-2 text-[11.5px] font-bold leading-tight text-ink group-hover:text-accent">
                      {rel.name}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
