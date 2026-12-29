export function EqualizerBars({
  playing = true,
  size = 'sm',
  className = '',
}: {
  playing?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}) {
  const heightClass = size === 'md' ? 'h-4' : 'h-3';
  const barWidth = size === 'md' ? 'w-[3px]' : 'w-[2.5px]';

  return (
    <span
      aria-hidden="true"
      className={`inline-flex ${heightClass} items-end gap-[2px] ${className}`}
    >
      <span
        className={`${barWidth} h-full rounded-full bg-current ${
          playing ? 'eq-bar-1' : 'scale-y-[0.35] opacity-70'
        }`}
      />
      <span
        className={`${barWidth} h-full rounded-full bg-current ${
          playing ? 'eq-bar-2' : 'scale-y-[0.65] opacity-70'
        }`}
      />
      <span
        className={`${barWidth} h-full rounded-full bg-current ${
          playing ? 'eq-bar-3' : 'scale-y-[0.45] opacity-70'
        }`}
      />
      <span
        className={`${barWidth} h-full rounded-full bg-current ${
          playing ? 'eq-bar-4' : 'scale-y-[0.55] opacity-70'
        }`}
      />
    </span>
  );
}
