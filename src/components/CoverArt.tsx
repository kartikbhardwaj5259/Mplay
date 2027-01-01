import { memo, useEffect, useState } from 'react';
import { Disc3 } from 'lucide-react';
import { COVER_JAZZ } from '../lib/format';
import {
  getResolvedArtworkUrl,
  isArtworkFailed,
  isArtworkWarm,
  markArtworkLoaded,
  warmSingleArtwork,
} from '../lib/artworkPreload';

interface CoverArtProps {
  src: string;
  alt: string;
  className?: string;
  iconSize?: number;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'auto' | 'low';
  decoding?: 'async' | 'sync' | 'auto';
}

export const CoverArt = memo(function CoverArt({
  src,
  alt,
  className = '',
  iconSize = 20,
  loading = 'eager',
  fetchPriority = 'high',
}: CoverArtProps) {
  const initialResolved = getResolvedArtworkUrl(src);
  const [activeSrc, setActiveSrc] = useState(initialResolved);
  const [ready, setReady] = useState(() =>
    Boolean(initialResolved && (isArtworkWarm(initialResolved) || typeof Image === 'undefined')),
  );
  const [failed, setFailed] = useState(() =>
    Boolean(initialResolved && isArtworkFailed(initialResolved)),
  );

  useEffect(() => {
    const resolved = getResolvedArtworkUrl(src);
    if (!resolved) {
      setActiveSrc('');
      setReady(false);
      setFailed(false);
      return;
    }

    if (isArtworkFailed(resolved)) {
      setActiveSrc('');
      setReady(false);
      setFailed(true);
      return;
    }

    if (isArtworkWarm(resolved) || typeof Image === 'undefined') {
      setActiveSrc(resolved);
      setReady(true);
      setFailed(false);
      return;
    }

    // Load & decode completely off-DOM before displaying so artwork never pops/loads progressively in front of the user
    let cancelled = false;
    setReady(false);
    setFailed(false);
    setActiveSrc(resolved);

    void warmSingleArtwork(resolved).then((workingUrl) => {
      if (cancelled) return;
      if (!workingUrl) {
        setFailed(true);
        setReady(false);
        return;
      }
      setActiveSrc(workingUrl);
      setReady(true);
      setFailed(false);
    });

    return () => {
      cancelled = true;
    };
  }, [src]);

  const needsEdgeCrop = activeSrc === COVER_JAZZ;

  if (!src || failed) {
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden bg-surface text-ink-subtle ${className}`}
        aria-label={alt}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_30%_25%,var(--color-accent-soft-hex),transparent_65%)]"
        />
        <Disc3 size={iconSize} strokeWidth={1.4} className="relative opacity-65" />
      </div>
    );
  }

  if (!ready || !activeSrc) {
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden bg-surface text-ink-subtle ${className}`}
        aria-label={alt}
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_35%_30%,var(--color-accent-soft-hex),transparent_68%)]"
        />
        <Disc3 size={iconSize} strokeWidth={1.4} className="relative opacity-35" />
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-surface ${className}`}>
      <img
        src={activeSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={loading}
        fetchPriority={fetchPriority}
        decoding="sync"
        onLoad={() => markArtworkLoaded(activeSrc, src)}
        className={`h-full w-full object-cover ${needsEdgeCrop ? 'scale-[1.12]' : ''}`}
      />
    </div>
  );
});
