import { useState } from 'react';
import { X } from 'lucide-react';
import type { UserProfile } from '../types/music';
import { AVATAR_COLORS, getInitials } from '../lib/format';

interface ProfileModalProps {
  profile: UserProfile;
  onSave: (name: string, color: string) => void;
  onClose: () => void;
}

export function ProfileModal({ profile, onSave, onClose }: ProfileModalProps) {
  const [name, setName] = useState(profile.name);
  const [color, setColor] = useState(profile.color);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = name.trim().slice(0, 32);
    if (!cleaned) return;
    onSave(cleaned, color);
    onClose();
  };

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      onClick={onClose}
    >
      <div
        className="animate-popup-in w-full max-w-sm rounded-xl border border-line bg-panel p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 id="profile-modal-title" className="font-display text-lg font-semibold text-ink">
            Listener Profile
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-md text-ink-muted hover:bg-surface hover:text-ink"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="flex items-center gap-3.5">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white"
              style={{ backgroundColor: color }}
            >
              {getInitials(name || profile.name)}
            </div>
            <p className="text-xs text-ink-muted">
              This name and color appear to friends in listening rooms and live chat.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="profile-name" className="text-xs font-medium text-ink-muted">
              Display name
            </label>
            <input
              id="profile-name"
              type="text"
              maxLength={32}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              autoFocus
              className="rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink placeholder-ink-subtle focus:border-accent focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium text-ink-muted">Accent color</span>
            <div className="flex flex-wrap gap-2">
              {AVATAR_COLORS.map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  onClick={() => setColor(swatch)}
                  aria-label={`Select color ${swatch}`}
                  className={`h-8 w-8 rounded-full transition-transform ${
                    color === swatch
                      ? 'scale-110 ring-2 ring-ink ring-offset-2 ring-offset-panel'
                      : 'hover:scale-105'
                  }`}
                  style={{ backgroundColor: swatch }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-xs font-medium text-ink-muted hover:bg-surface hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-40"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
