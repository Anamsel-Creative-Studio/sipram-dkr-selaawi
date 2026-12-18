export const SEEN_AGENDA_STORAGE_KEY = 'sipramya_notif_seen_agenda_ids_v1';
export const SEEN_ANNOUNCEMENT_STORAGE_KEY = 'sipramya_notif_seen_announcement_v1';
export const NOTIFICATIONS_UPDATED_EVENT = 'sipram:notifications-read-updated';

const emitUpdated = () => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NOTIFICATIONS_UPDATED_EVENT));
  }
};

export const loadSeenAgendaIds = (): number[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SEEN_AGENDA_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is number => typeof id === 'number') : [];
  } catch {
    return [];
  }
};

export const saveSeenAgendaIds = (ids: number[]): void => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SEEN_AGENDA_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors
  }
  emitUpdated();
};

export const loadSeenAnnouncement = (): string => {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(SEEN_ANNOUNCEMENT_STORAGE_KEY) || '';
  } catch {
    return '';
  }
};

export const saveSeenAnnouncement = (value: string): void => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SEEN_ANNOUNCEMENT_STORAGE_KEY, value);
  } catch {
    // Ignore storage quota errors
  }
  emitUpdated();
};
