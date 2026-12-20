import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Bell, HelpCircle, PanelLeft, RefreshCw } from 'lucide-react';
import { MENU_STRUCTURE } from '../data/seedData';
import { AccountType, ManagedMenuId, MenuId, SipramukaData, SubmenuId } from '../types/sipramuka';
import {
  loadSeenAgendaIds,
  loadSeenAnnouncement,
  NOTIFICATIONS_UPDATED_EVENT,
} from '../utils/memberNotifications';

interface HeaderProps {
  activeMenu: MenuId;
  activeSubmenu: SubmenuId;
  data: SipramukaData;
  isSyncing: boolean;
  isNotificationsOpen?: boolean;
  accountType?: AccountType;
  allowedMenus?: ManagedMenuId[];
  onToggleSidebar: () => void;
  onSync: () => void;
  onNavigate: (menuId: MenuId, submenuId: SubmenuId) => void;
  onOpenNotifications: () => void;
  onOpenHelp?: () => void;
}

const IOS_SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 32,
  mass: 0.78,
};

export const Header: React.FC<HeaderProps> = ({
  activeMenu,
  activeSubmenu,
  data,
  isSyncing,
  isNotificationsOpen = false,
  onToggleSidebar,
  onSync,
  onOpenNotifications,
  onOpenHelp,
}) => {
  const [seenAgendaIds, setSeenAgendaIds] = useState<number[]>(() => loadSeenAgendaIds());
  const [seenAnnouncement, setSeenAnnouncement] = useState<string>(() => loadSeenAnnouncement());

  useEffect(() => {
    const syncReadState = () => {
      setSeenAgendaIds(loadSeenAgendaIds());
      setSeenAnnouncement(loadSeenAnnouncement());
    };
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, syncReadState);
    return () => window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, syncReadState);
  }, []);

  const isSettingsPage = activeMenu === 'agenda' && activeSubmenu === 'pengaturan';
  const menuObj = MENU_STRUCTURE.find((m) => m.id === activeMenu);
  const subObj = menuObj?.submenus.find((s) => s.id === activeSubmenu);

  const pageTitle = isNotificationsOpen
    ? 'Notifikasi'
    : activeMenu === 'dashboard' && activeSubmenu === 'ringkasan'
      ? 'Beranda'
      : isSettingsPage
        ? 'Pengaturan'
        : subObj?.label || menuObj?.label || 'SIPRAM';

  const seenAgendaSet = useMemo(() => new Set(seenAgendaIds), [seenAgendaIds]);

  const activeAnnouncement = data.pengaturanAgenda.memberAppPengumuman?.trim() || '';
  const hasUnreadAnnouncement =
    Boolean(activeAnnouncement) && activeAnnouncement !== seenAnnouncement;

  const unreadAgendaCount = useMemo(
    () => data.agenda.filter((ev) => !seenAgendaSet.has(ev.id)).length,
    [data.agenda, seenAgendaSet]
  );

  const unreadCount = unreadAgendaCount + (hasUnreadAnnouncement ? 1 : 0);

  return (
    <header className="sticky top-0 pwa-header-safe news-bar-surface border-b news-hairline px-4 sm:px-6 flex items-center justify-between gap-4 z-20 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          transition={IOS_SPRING}
          onClick={onToggleSidebar}
          className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center p-2 rounded-lg news-ink-secondary hover:news-ink hover:bg-slate-500/10 transition-colors cursor-pointer"
          aria-label="Toggle navigasi samping"
        >
          <PanelLeft className="w-4 h-4" />
        </motion.button>

        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-sm sm:text-base font-extrabold tracking-tight news-ink truncate">
            {pageTitle}
          </h1>
          {isNotificationsOpen ? (
            <span className="hidden md:inline text-xs font-medium news-muted truncate">
              · Aplikasi Anggota
            </span>
          ) : (
            !(activeMenu === 'dashboard' && activeSubmenu === 'ringkasan') && (
              <span className="hidden md:inline text-xs font-medium news-muted truncate">
                · {isSettingsPage ? 'Sistem' : menuObj?.label}
              </span>
            )
          )}
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 relative">
        {onOpenHelp && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            transition={IOS_SPRING}
            onClick={onOpenHelp}
            title="Pusat Bantuan"
            className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg news-ink-secondary hover:news-ink hover:bg-slate-500/10 transition-colors cursor-pointer"
            aria-label="Pusat Bantuan"
          >
            <HelpCircle className="w-4 h-4 text-amber-400" />
            <span className="hidden sm:inline text-xs font-semibold">Bantuan</span>
          </motion.button>
        )}

        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          transition={IOS_SPRING}
          onClick={onSync}
          disabled={isSyncing}
          title="Sinkronkan Data"
          className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center p-2 rounded-lg news-ink-secondary hover:news-ink hover:bg-slate-500/10 transition-colors disabled:opacity-50 cursor-pointer"
          aria-label="Sinkronkan data"
        >
          <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
        </motion.button>

        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          transition={IOS_SPRING}
          onClick={onOpenNotifications}
          className={`relative min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 inline-flex items-center justify-center p-2 rounded-lg transition-colors cursor-pointer ${
            isNotificationsOpen
              ? 'news-nav-active news-nav-btn-active text-white'
              : 'news-ink-secondary hover:news-ink hover:bg-slate-500/10'
          }`}
          aria-label="Notifikasi Aplikasi Anggota"
          title="Notifikasi Aplikasi Anggota"
          aria-pressed={isNotificationsOpen}
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold leading-4 text-center tabular-nums shadow">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </motion.button>
      </div>
    </header>
  );
};
