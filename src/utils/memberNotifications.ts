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

export const NOTIF_PREFS_STORAGE_KEY = 'sipram_member_notif_prefs_v1';
const PUSH_SENT_STORAGE_KEY = 'sipram_member_push_sent_v1';

export interface MemberNotificationPrefs {
  pushEnabled: boolean;
  agendaH1: boolean;
  iuranAndInventaris: boolean;
  aspirasiReply: boolean;
}

const DEFAULT_NOTIF_PREFS: MemberNotificationPrefs = {
  pushEnabled: false,
  agendaH1: true,
  iuranAndInventaris: true,
  aspirasiReply: true,
};

export const loadNotificationPrefs = (): MemberNotificationPrefs => {
  if (typeof window === 'undefined') return DEFAULT_NOTIF_PREFS;
  try {
    const raw = window.localStorage.getItem(NOTIF_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_NOTIF_PREFS;
    const parsed = JSON.parse(raw) as Partial<MemberNotificationPrefs>;
    return {
      ...DEFAULT_NOTIF_PREFS,
      ...parsed,
    };
  } catch {
    return DEFAULT_NOTIF_PREFS;
  }
};

export const saveNotificationPrefs = (prefs: MemberNotificationPrefs): void => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(NOTIF_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
};

export const getBrowserNotificationPermission = (): NotificationPermission | 'unsupported' => {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
};

export const requestBrowserNotificationPermission = async (): Promise<
  NotificationPermission | 'unsupported'
> => {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
};

export const hasSentPushKeyToday = (dedupeKey: string): boolean => {
  if (typeof window === 'undefined') return true;
  try {
    const today = new Date().toISOString().split('T')[0];
    const raw = window.localStorage.getItem(PUSH_SENT_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    return parsed[dedupeKey] === today;
  } catch {
    return false;
  }
};

export const markPushKeySentToday = (dedupeKey: string): void => {
  if (typeof window === 'undefined') return;
  try {
    const today = new Date().toISOString().split('T')[0];
    const raw = window.localStorage.getItem(PUSH_SENT_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    parsed[dedupeKey] = today;
    // Keep compact map
    const entries = Object.entries(parsed).filter(([, date]) => date === today);
    window.localStorage.setItem(PUSH_SENT_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // Ignore storage quota errors
  }
};

export const triggerLocalPushNotification = async (
  title: string,
  body: string,
  tag?: string,
  targetUrl = '/?app=anggota'
): Promise<boolean> => {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  const options: NotificationOptions = {
    body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: tag || 'sipram-notif',
    data: { url: targetUrl },
  };
  try {
    if ('serviceWorker' in navigator) {
      let reg = await navigator.serviceWorker.getRegistration();
      if (!reg && navigator.serviceWorker.ready) {
        reg = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise<undefined>((resolve) => window.setTimeout(() => resolve(undefined), 800)),
        ]);
      }
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(title, options);
        return true;
      }
    }
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
};

