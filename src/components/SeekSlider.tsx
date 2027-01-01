import { memo, useEffect, useId, useRef, useState } from 'react';
import type { SliderStyle } from '../lib/appearance';

const FULL_WAVE_D =
  'M 0 10 ' +
  Array.from({ length: 16 }, (_, idx) => {
    const x1 = idx * 24 + 6;
    const x2 = idx * 24 + 12;
    const x3 = idx * 24 + 18;
    const x4 = idx * 24 + 24;
    return `Q ${x1} 5 ${x2} 10 Q ${x3} 15 ${x4} 10`;
  }).join(' ');

interface SeekSliderProps {
  styleMode: SliderStyle;
  currentTime: number;
  duration: number;
  bufferedSeconds?: number;
  isPlaying: boolean;
  canControl: boolean;
  trackId: string;
  onSeek: (seconds: number) => void;
  onScrubPreview?: (seconds: number | null) => void;
}

export const SeekSlider = memo(function SeekSlider({
  styleMode,
  currentTime,
  duration,
  bufferedSeconds,
  isPlaying,
  canControl,
  trackId,
  onSeek,
  onScrubPreview,
}: SeekSliderProps) {
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const pointerDownRef = useRef(false);
  const latestScrubRef = useRef<number | null>(null);
  const waveClipId = useId();

  useEffect(() => {
    setScrubTime(null);
    setIsDragging(false);
    latestScrubRef.current = null;
    pointerDownRef.current = false;
    onScrubPreview?.(null);
  }, [trackId, onScrubPreview]);

  const effectiveDuration = duration > 0 ? duration : 100;
  const clampedTime = Math.min(Math.max(0, scrubTime ?? currentTime), effectiveDuration);
  const progressPct =
    effectiveDuration > 0 ? Math.min(100, Math.max(0, (clampedTime / effectiveDuration) * 100)) : 0;

  const rawBufferSec =
    typeof bufferedSeconds === 'number' && Number.isFinite(bufferedSeconds)
      ? Math.max(clampedTime, bufferedSeconds)
      : Math.min(effectiveDuration, clampedTime + effectiveDuration * 0.22);
  const bufferPct =
    effectiveDuration > 0
      ? Math.min(100, Math.max(progressPct, (rawBufferSec / effectiveDuration) * 100))
      : progressPct;

  const handleInput = (
    <input
      type="range"
      min={0}
      max={effectiveDuration}
      step={0.5}
      value={clampedTime}
      disabled={!canControl}
      onPointerDown={() => {
        if (!canControl) return;
        pointerDownRef.current = true;
        setIsDragging(true);
      }}
      onChange={(e) => {
        const nextVal = Number(e.target.value);
        if (pointerDownRef.current) {
          latestScrubRef.current = nextVal;
          setScrubTime(nextVal);
          onScrubPreview?.(nextVal);
        } else {
          onSeek(nextVal);
        }
      }}
      onPointerUp={(e) => {
        if (!pointerDownRef.current) return;
        pointerDownRef.current = false;
        setIsDragging(false);
        const target = latestScrubRef.current ?? Number(e.currentTarget.value);
        latestScrubRef.current = null;
        setScrubTime(null);
        onScrubPreview?.(null);
        if (canControl) onSeek(target);
      }}
      onPointerCancel={() => {
        pointerDownRef.current = false;
        setIsDragging(false);
        latestScrubRef.current = null;
        setScrubTime(null);
        onScrubPreview?.(null);
      }}
      aria-label="Seek position"
      className="absolute inset-0 z-20 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
    />
  );

  return (
    <div
      data-testid="expanded-seek-slider"
      data-slider-style={styleMode}
      className="group relative flex h-6 items-center select-none"
    >
      {styleMode === 'wavy' ? (
        <>
          {/* Unplayed track tail */}
          <div className="pointer-events-none relative h-[3px] w-full overflow-hidden rounded-full bg-ink/16 dark:bg-white/20" />
          {/* Played animated SVG sine wave (uniform wavelength via inset clip-path) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
            style={{ clipPath: `inset(0 ${Math.max(0, 100 - progressPct)}% 0 0)` }}
          >
            <svg
              viewBox="0 0 320 20"
              preserveAspectRatio="none"
              className="h-full w-full overflow-visible text-accent"
            >
              <defs>
                <clipPath id={waveClipId}>
                  <rect x="0" y="0" width="320" height="20" />
                </clipPath>
              </defs>
              <g clipPath={`url(#${waveClipId})`}>
                <path
                  d={FULL_WAVE_D}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  className={isPlaying ? 'animate-wave-slide' : ''}
                />
              </g>
            </svg>
          </div>
          {canControl && (
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-1/2 z-10 h-4 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent ring-2 ring-white shadow-md transition-transform duration-150 ${
                isDragging ? 'scale-125' : 'group-hover:scale-120'
              }`}
              style={{ left: `${progressPct}%` }}
            />
          )}
        </>
      ) : styleMode === 'squeezy' ? (
        <>
          <div
            className={`pointer-events-none relative w-full overflow-hidden rounded-full bg-ink/15 transition-all duration-150 dark:bg-white/20 ${
              isDragging
                ? 'h-[15px] scale-y-[1.06]'
                : 'h-[11px] group-hover:h-[13px]'
            }`}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-accent via-accent to-accent-hover shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] transition-[width] duration-75"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          {canControl && (
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-2 ring-accent shadow-lg transition-all duration-150 ${
                isDragging ? 'h-6 w-2.5' : 'h-[19px] w-2 group-hover:h-[22px]'
              }`}
              style={{ left: `${progressPct}%` }}
            />
          )}
        </>
      ) : styleMode === 'standard' || styleMode === 'standard-buffer' ? (
        <>
          <div
            className={`pointer-events-none relative w-full overflow-hidden rounded-full bg-ink/16 transition-all duration-150 dark:bg-white/20 ${
              isDragging ? 'h-[7px]' : 'h-[6px] group-hover:h-[7px]'
            }`}
          >
            {styleMode === 'standard-buffer' && (
              <div
                aria-hidden="true"
                className="absolute inset-y-0 left-0 rounded-full bg-ink/24 transition-[width] duration-300 dark:bg-white/35"
                style={{ width: `${bufferPct}%` }}
              />
            )}
            <div
              className="relative z-10 h-full rounded-full bg-gradient-to-r from-accent to-accent-hover transition-[width] duration-75"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          {canControl && (
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-accent shadow-[0_2px_8px_rgba(0,0,0,0.35)] transition-transform duration-150 ${
                isDragging ? 'h-4 w-4 scale-120' : 'h-3.5 w-3.5 group-hover:scale-115'
              }`}
              style={{ left: `${progressPct}%` }}
            />
          )}
        </>
      ) : (
        /* Slim */
        <>
          <div
            className={`pointer-events-none w-full overflow-hidden rounded-full bg-ink/18 transition-all duration-150 dark:bg-white/24 ${
              isDragging ? 'h-[4.5px]' : 'h-[3px] group-hover:h-[4.5px]'
            }`}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-accent via-accent to-accent-hover transition-[width] duration-75"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          {canControl && (
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-1/2 z-10 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] border-white bg-accent shadow-md transition-transform duration-150 ${
                isDragging ? 'scale-135' : 'group-hover:scale-135'
              }`}
              style={{ left: `${progressPct}%` }}
            />
          )}
        </>
      )}
      {handleInput}
    </div>
  );
});
