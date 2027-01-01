import { memo, useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Disc3,
  Feather,
  Film,
  Flame,
  Globe,
  Headphones,
  Mic,
  Moon,
  Music,
  Radio,
  Sparkles,
  Sun,
  Zap,
} from 'lucide-react';
import { GENRE_SECTIONS, type GenreArtworkItem, type GenreIconKey } from '../lib/discovery';
import {
  getResolvedArtworkUrl,
  isArtworkWarm,
  warmArtworkUrls,
} from '../lib/artworkPreload';
import { CoverArt } from './CoverArt';

interface GenreShelfProps {
  selectedGenre: string;
  onSelectGenre: (genre: string) => void;
  thumbnails?: Record<string, GenreArtworkItem>;
}

function GenreIcon({ icon }: { icon: GenreIconKey }) {
  const props = { size: 18, strokeWidth: 2 };
  switch (icon) {
    case 'film':
      return <Film {...props} />;
    case 'flame':
      return <Flame {...props} />;
    case 'sparkles':
      return <Sparkles {...props} />;
    case 'headphones':
      return <Headphones {...props} />;
    case 'music':
      return <Music {...props} />;
    case 'radio':
      return <Radio {...props} />;
    case 'mic':
      return <Mic {...props} />;
    case 'moon':
      return <Moon {...props} />;
    case 'disc':
      return <Disc3 {...props} />;
    case 'feather':
      return <Feather {...props} />;
    case 'sun':
      return <Sun {...props} />;
    case 'zap':
      return <Zap {...props} />;
    case 'globe':
      return <Globe {...props} />;
  }
}

const PAGE_SIZE = 4;

export const GenreShelf = memo(function GenreShelf({
  selectedGenre,
  onSelectGenre,
  thumbnails,
}: GenreShelfProps) {
  const [expanded, setExpanded] = useState(false);
  const [page, setPage] = useState(0);
  const [brokenImages] = useState<Record<string, boolean>>({});
  const totalPages = Math.ceil(GENRE_SECTIONS.length / PAGE_SIZE);

  useEffect(() => {
    if (!thumbnails) return;
    warmArtworkUrls(
      Object.values(thumbnails).map((item) => item?.artworkUrl),
      20,
    );
  }, [thumbnails]);

  const visibleGenres = expanded
    ? GENRE_SECTIONS
    : GENRE_SECTIONS.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  const handleSelect = (genreId: string) => {
    onSelectGenre(selectedGenre === genreId ? 'All Genres' : genreId);
  };

  return (
    <section aria-label="Browse music genres" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-2.5">
          <h2 className="font-display text-lg font-bold tracking-tight text-ink">
            Browse Genres
          </h2>
          {selectedGenre !== 'All Genres' && (
            <button
              type="button"
              onClick={() => onSelectGenre('All Genres')}
              className="text-xs font-medium text-accent transition-opacity hover:opacity-80"
            >
              Reset
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {!expanded && totalPages > 1 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPage((p) => (p - 1 + totalPages) % totalPages)}
                aria-label="Previous genres"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-panel/80 text-ink-muted transition-all hover:border-line-strong hover:text-ink active:scale-95"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => (p + 1) % totalPages)}
                aria-label="Next genres"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-line bg-panel/80 text-ink-muted transition-all hover:border-line-strong hover:text-ink active:scale-95"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="rounded-full border border-line bg-panel/80 px-3 py-1 text-xs font-medium text-ink-muted transition-all hover:border-line-strong hover:text-ink active:scale-95"
          >
            {expanded ? 'Show 4' : `See all (${GENRE_SECTIONS.length})`}
          </button>
        </div>
      </div>

      {/* 4 genre sections horizontally in 1 row on desktop, 2x2 on mobile */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {visibleGenres.map((genre, index) => {
          const isActive = selectedGenre === genre.id;
          const thumb = thumbnails?.[genre.id];
          const resolvedThumbUrl = thumb?.artworkUrl ? getResolvedArtworkUrl(thumb.artworkUrl) : '';
          const hasArtwork = Boolean(resolvedThumbUrl) && !brokenImages[genre.id];
          const warmAmbientBg = Boolean(resolvedThumbUrl) && isArtworkWarm(resolvedThumbUrl);
          const cardTitle = thumb?.title
            ? `${genre.label} — ${thumb.title}${thumb.artist ? ` by ${thumb.artist}` : ''}`
            : genre.label;

          return (
            <button
              key={`${page}-${expanded}-${genre.id}`}
              type="button"
              onClick={() => handleSelect(genre.id)}
              aria-pressed={isActive}
              title={cardTitle}
              style={{ ['--stagger-index' as string]: index }}
              className={`animate-card-in ui-card-radius group relative flex h-[106px] flex-col justify-between overflow-hidden border p-3.5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_38px_-12px_rgba(15,23,42,0.34)] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-accent sm:h-[118px] ${
                isActive
                  ? 'border-accent ring-2 ring-accent/45 shadow-[0_16px_34px_-10px_rgba(15,23,42,0.36)]'
                  : 'border-white/45 shadow-[0_10px_24px_-10px_rgba(15,23,42,0.24)] ring-1 ring-black/5 hover:border-white/75 dark:border-white/15 dark:shadow-[0_12px_28px_-10px_rgba(0,0,0,0.6)]'
              }`}
            >
              {/* Color gradient base */}
              <div
                aria-hidden="true"
                className={`absolute inset-0 bg-gradient-to-br ${genre.gradient} opacity-95`}
              />

              {/* Subtle full-bleed atmospheric artwork (rendered only once decoded) */}
              {warmAmbientBg && (
                <img
                  src={resolvedThumbUrl}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  loading="eager"
                  decoding="sync"
                  className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 mix-blend-overlay transition-transform duration-300 group-hover:scale-125"
                />
              )}

              {/* Readability scrim on the left where label sits */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/40 via-black/15 to-transparent"
              />

              {/* Large iconic album artwork thumbnail on the right */}
              {hasArtwork && thumb ? (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute right-1.5 top-1/2 h-[72px] w-[72px] -translate-y-1/2 rotate-[7deg] overflow-hidden rounded-lg border border-white/35 bg-black/20 shadow-xl transition-all duration-300 group-hover:rotate-[2deg] group-hover:scale-105 sm:right-2.5 sm:h-[92px] sm:w-[92px]"
                >
                  <CoverArt
                    src={resolvedThumbUrl}
                    alt={`${genre.label} featured artwork`}
                    className="h-full w-full"
                    iconSize={22}
                  />
                </div>
              ) : (
                <>
                  <div
                    aria-hidden="true"
                    className="absolute -right-4 -bottom-4 h-16 w-16 rounded-full bg-white/15 blur-sm transition-transform duration-300 group-hover:scale-125"
                  />
                  <span className="absolute right-3 top-3 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur-xs">
                    <GenreIcon icon={genre.icon} />
                  </span>
                </>
              )}

              {/* Foreground genre label + subtitle */}
              <div className="relative z-10 flex h-full max-w-[54%] flex-col justify-between pr-1 text-white sm:max-w-[58%]">
                <span className="font-display text-[13px] font-bold leading-tight tracking-tight drop-shadow-xs sm:text-[15px]">
                  {genre.label}
                </span>
                <span className="line-clamp-2 text-[10px] font-medium leading-snug text-white/90 drop-shadow-xs sm:text-[11px]">
                  {genre.subtitle}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
});
