import { memo, useEffect, useRef, useState } from 'react';
import { Disc3 } from 'lucide-react';
import { COVER_JAZZ } from '../lib/format';
import { getNextYouTubeThumbFallback } from '../lib/youtube';

interface CoverArtProps {
  src: string;
  alt: string;
  className?: string;
  iconSize?: number;
  loading?: 'lazy' | 'eager';
  fetchPriority?: 'high' | 'auto' | 'low';
}

export const CoverArt = memo(function CoverArt({
  src,
  alt,
  className = '',
  iconSize = 20,
  loading = 'lazy',
  fetchPriority = 'auto',
}: CoverArtProps) {
  const [activeSrc, setActiveSrc] = useState(src);
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const needsEdgeCrop = activeSrc === COVER_JAZZ;

  const handleImageError = () => {
    const nextFallback = getNextYouTubeThumbFallback(activeSrc);
    if (nextFallback && nextFallback !== activeSrc) {
      setActiveSrc(nextFallback);
      return;
    }
    setFailed(true);
  };

  useEffect(() => {
    setActiveSrc(src);
    setFailed(false);
  }, [src]);

  useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth === 0 && activeSrc) {
      handleImageError();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSrc]);

  if (!activeSrc || failed) {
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

  return (
    <div className={`relative overflow-hidden bg-surface ${className}`}>
      <img
        ref={imgRef}
        src={activeSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={loading}
        fetchPriority={fetchPriority}
        decoding="async"
        onError={handleImageError}
        className={`h-full w-full object-cover ${needsEdgeCrop ? 'scale-[1.12]' : ''}`}
      />
    </div>
  );
});
