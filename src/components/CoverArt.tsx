import { memo, useEffect, useRef, useState } from 'react';
import { Disc3 } from 'lucide-react';
import { COVER_JAZZ } from '../lib/format';

interface CoverArtProps {
  src: string;
  alt: string;
  className?: string;
  iconSize?: number;
}

export const CoverArt = memo(function CoverArt({
  src,
  alt,
  className = '',
  iconSize = 20,
}: CoverArtProps) {
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const needsEdgeCrop = src === COVER_JAZZ;

  useEffect(() => {
    setFailed(false);
    if (imgRef.current?.complete && imgRef.current.naturalWidth === 0 && src) {
      setFailed(true);
    }
  }, [src]);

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

  return (
    <div className={`relative overflow-hidden bg-surface ${className}`}>
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover ${needsEdgeCrop ? 'scale-[1.12]' : ''}`}
      />
    </div>
  );
});
