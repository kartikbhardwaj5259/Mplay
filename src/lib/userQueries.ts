export type UserQueryCategory = 'question' | 'complaint' | 'bug' | 'request';

export interface UserQueryRecord {
  id: string;
  ticketCode: string;
  category: UserQueryCategory;
  subject: string;
  message: string;
  contact?: string;
  senderName: string;
  createdAt: number;
  status: 'submitted' | 'received';
}

export const USER_QUERY_CATEGORIES: ReadonlyArray<{
  id: UserQueryCategory;
  label: string;
  placeholder: string;
}> = [
  {
    id: 'question',
    label: 'Ask Anything',
    placeholder: 'Ask a question about playback, rooms, playlists, or any feature…',
  },
  {
    id: 'complaint',
    label: 'Complaint',
    placeholder: 'Tell us what went wrong or what bothered your listening experience…',
  },
  {
    id: 'bug',
    label: 'Report Bug',
    placeholder: 'Describe what happened and which screen you were on…',
  },
  {
    id: 'request',
    label: 'Request',
    placeholder: 'Request a song, singer, theme, or new Mplay feature…',
  },
];

const USER_QUERIES_STORAGE_KEY = 'mplay.user_queries.v1';

export function createQueryTicketCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `QRY-${suffix}`;
}

export function validateUserQueryInput(input: {
  category: unknown;
  subject?: unknown;
  message: unknown;
  contact?: unknown;
}):
  | {
      ok: true;
      category: UserQueryCategory;
      subject: string;
      message: string;
      contact?: string;
    }
  | { ok: false; error: string } {
  const category: UserQueryCategory =
    input.category === 'question' ||
    input.category === 'complaint' ||
    input.category === 'bug' ||
    input.category === 'request'
      ? input.category
      : 'question';

  const message =
    typeof input.message === 'string' ? input.message.replace(/\0/g, '').trim().slice(0, 1000) : '';
  if (message.length < 5) {
    return {
      ok: false,
      error: 'Please enter at least 5 characters in your message.',
    };
  }

  const rawSubject =
    typeof input.subject === 'string' ? input.subject.replace(/\0/g, '').trim().slice(0, 120) : '';
  const subject = rawSubject || `${getQueryCategoryLabel(category)} from Mplay`;

  const contactRaw =
    typeof input.contact === 'string' ? input.contact.replace(/\0/g, '').trim().slice(0, 120) : '';

  return {
    ok: true,
    category,
    subject,
    message,
    contact: contactRaw || undefined,
  };
}

export function getQueryCategoryLabel(category: UserQueryCategory): string {
  switch (category) {
    case 'complaint':
      return 'Complaint';
    case 'bug':
      return 'Bug Report';
    case 'request':
      return 'Feature Request';
    default:
      return 'Question';
  }
}

export function formatQueryTimestamp(ts: number, now = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((now - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function loadLocalUserQueries(): UserQueryRecord[] {
  try {
    const raw = localStorage.getItem(USER_QUERIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is UserQueryRecord =>
          Boolean(
            item &&
              typeof item === 'object' &&
              typeof (item as UserQueryRecord).id === 'string' &&
              typeof (item as UserQueryRecord).message === 'string'
          )
      )
      .slice(0, 50);
  } catch {
    return [];
  }
}

export function saveLocalUserQueries(items: UserQueryRecord[]): void {
  try {
    localStorage.setItem(USER_QUERIES_STORAGE_KEY, JSON.stringify(items.slice(0, 50)));
  } catch {
    // Ignore storage quota errors
  }
}

export function mergeUserQueries(
  localItems: UserQueryRecord[],
  remoteItems: UserQueryRecord[]
): UserQueryRecord[] {
  const byId = new Map<string, UserQueryRecord>();
  for (const item of localItems) {
    if (item?.id) byId.set(item.id, item);
  }
  for (const item of remoteItems) {
    if (!item?.id) continue;
    const existing = byId.get(item.id);
    if (!existing || item.status === 'received') {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values())
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, 50);
}
