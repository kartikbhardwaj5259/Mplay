import { useState } from 'react';
import { X } from 'lucide-react';
import type { Track } from '../types/music';

interface CreateRoomModalProps {
  initialTrack?: Track | null;
  defaultHostName?: string;
  onCreate: (payload: {
    name: string;
    description: string;
    isPublic: boolean;
    hostOnlyControls: boolean;
    initialTrack?: Track | null;
  }) => Promise<void>;
  onClose: () => void;
}

export function CreateRoomModal({
  initialTrack,
  defaultHostName,
  onCreate,
  onClose,
}: CreateRoomModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [hostOnlyControls, setHostOnlyControls] = useState(false);
  const [includeCurrent, setIncludeCurrent] = useState(Boolean(initialTrack));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = name.trim();
    const resolvedName =
      cleaned.length >= 2
        ? cleaned
        : defaultHostName
          ? `${defaultHostName}'s Room`
          : 'Listen Together Room';
    setSubmitting(true);
    setError('');
    try {
      await onCreate({
        name: resolvedName,
        description: description.trim(),
        isPublic,
        hostOnlyControls,
        initialTrack: includeCurrent ? initialTrack : null,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create room.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="animate-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-room-title"
      onClick={onClose}
    >
      <div
        className="animate-popup-in w-full max-w-md rounded-xl border border-line bg-panel p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 id="create-room-title" className="font-display text-lg font-semibold text-ink">
            Create Listening Room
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

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="room-name" className="text-xs font-medium text-ink-muted">
              Room name (optional)
            </label>
            <input
              id="room-name"
              type="text"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={defaultHostName ? `${defaultHostName}'s Room` : 'Listen Together Room'}
              autoFocus
              className="rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink placeholder-ink-subtle focus:border-accent focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="room-desc" className="text-xs font-medium text-ink-muted">
              Description (optional)
            </label>
            <input
              id="room-desc"
              type="text"
              maxLength={160}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Spinning Bollywood, Punjabi & Lo-Fi"
              className="rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink placeholder-ink-subtle focus:border-accent focus:outline-none"
            />
          </div>

          <div className="space-y-2.5 pt-1 text-xs">
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg bg-surface/60 px-3.5 py-2.5">
              <div>
                <p className="font-medium text-ink">Code-only private room</p>
                <p className="text-[11px] text-ink-muted">Friends join using only your short room code</p>
              </div>
              <input
                type="checkbox"
                checked={!isPublic}
                onChange={(e) => setIsPublic(!e.target.checked)}
                className="h-4 w-4 accent-accent"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg bg-surface/60 px-3.5 py-2.5">
              <div>
                <p className="font-medium text-ink">Host-only playback controls</p>
                <p className="text-[11px] text-ink-muted">Friends can still chat and add songs to queue</p>
              </div>
              <input
                type="checkbox"
                checked={hostOnlyControls}
                onChange={(e) => setHostOnlyControls(e.target.checked)}
                className="h-4 w-4 accent-accent"
              />
            </label>

            {initialTrack && (
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg bg-surface/60 px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="font-medium text-ink">Start with current track</p>
                  <p className="truncate text-[11px] text-ink-muted">{initialTrack.title}</p>
                </div>
                <input
                  type="checkbox"
                  checked={includeCurrent}
                  onChange={(e) => setIncludeCurrent(e.target.checked)}
                  className="h-4 w-4 accent-accent"
                />
              </label>
            )}
          </div>

          {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-xs font-medium text-ink-muted hover:bg-surface hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover disabled:opacity-50"
            >
              {submitting ? 'Creating…' : 'Create Room'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
