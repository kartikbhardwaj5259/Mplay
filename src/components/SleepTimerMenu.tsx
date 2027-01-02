import { useEffect, useRef, useState } from 'react';
import { Check, Moon, TimerOff } from 'lucide-react';
import {
  SLEEP_TIMER_PRESETS,
  formatSleepTimerCountdown,
  type SleepTimerMinutes,
} from '../lib/sleepTimer';

interface SleepTimerMenuProps {
  activeMinutes: SleepTimerMinutes | null;
  remainingSec: number;
  onSelect: (minutes: SleepTimerMinutes | null) => void;
  variant?: 'bar' | 'pill' | 'immersive';
}

export function SleepTimerMenu({
  activeMinutes,
  remainingSec,
  onSelect,
  variant = 'bar',
}: SleepTimerMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isActive = activeMinutes !== null && remainingSec > 0;
  const countdown = isActive ? formatSleepTimerCountdown(remainingSec) : '';

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleChoose = (minutes: SleepTimerMinutes | null) => {
    onSelect(minutes);
    setOpen(false);
  };

  const triggerClass =
    variant === 'immersive'
      ? isActive
        ? 'flex h-10 items-center justify-center gap-1 rounded-xl bg-white/22 px-2.5 text-white transition-all active:scale-95 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-white'
        : 'flex h-10 w-10 items-center justify-center rounded-xl text-white/85 transition-all hover:bg-white/12 hover:text-white active:scale-95 shrink-0 focus-visible:outline-2 focus-visible:outline-white'
      : variant === 'pill'
        ? isActive
          ? 'flex h-9 items-center gap-1.5 rounded-full border border-accent/35 bg-accent-soft px-3 text-accent transition-all active:scale-95 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-accent'
          : 'flex h-9 w-9 items-center justify-center rounded-full border border-line bg-panel text-ink-muted transition-all hover:text-ink active:scale-95 shrink-0 focus-visible:outline-2 focus-visible:outline-accent'
        : `flex h-8 items-center justify-center gap-1 rounded-full transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-accent ${
            isActive
              ? 'w-8 bg-accent-soft text-accent hover:bg-accent/15 sm:w-auto sm:px-2.5'
              : 'w-8 text-ink-muted hover:bg-surface/80 hover:text-ink'
          }`;

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={
          isActive
            ? `Sleep timer active: ${countdown} remaining`
            : 'Set sleep timer'
        }
        title={isActive ? `Sleep timer: ${countdown} remaining` : 'Sleep timer'}
        className={triggerClass}
      >
        <Moon
          size={variant === 'immersive' ? 18 : variant === 'pill' ? 14 : 15}
          className={isActive ? 'fill-current/20' : ''}
        />
        {isActive && (
          <span
            className={`font-mono-tabular text-[11px] font-semibold ${
              variant === 'pill' || variant === 'immersive' ? 'inline' : 'hidden sm:inline'
            }`}
          >
            {countdown}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Sleep timer options"
          className="animate-popup-in absolute right-0 bottom-full z-50 mb-3 w-48 overflow-hidden rounded-xl border border-line-strong bg-panel p-1.5 shadow-2xl"
        >
          <div className="flex items-center justify-between px-2.5 pt-1.5 pb-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
              Sleep Timer
            </span>
            {isActive && (
              <span className="font-mono-tabular text-[11px] font-semibold text-accent">
                {countdown}
              </span>
            )}
          </div>
          <p className="px-2.5 pb-1.5 text-[11px] text-ink-muted">
            Pause playback automatically
          </p>

          <div className="flex flex-col gap-0.5">
            {SLEEP_TIMER_PRESETS.map((minutes) => {
              const selected = isActive && activeMinutes === minutes;
              return (
                <button
                  key={minutes}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  onClick={() => handleChoose(minutes)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                    selected
                      ? 'bg-accent-soft text-accent'
                      : 'text-ink hover:bg-surface'
                  }`}
                >
                  <span>{minutes} minutes</span>
                  {selected && <Check size={14} />}
                </button>
              );
            })}

            {isActive && (
              <>
                <div className="my-1 border-t border-line" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleChoose(null)}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-ink-muted transition-colors hover:bg-surface hover:text-ink"
                >
                  <TimerOff size={13} />
                  <span>Turn off timer</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
