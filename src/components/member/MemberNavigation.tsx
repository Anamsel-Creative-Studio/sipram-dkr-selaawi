import React from 'react';
import { motion } from 'framer-motion';
import {
  Bell,
  CalendarDays,
  Copy,
  Check,
  Download,
  Home,
  Moon,
  Shield,
  Sun,
  Trophy,
  User as UserIcon,
} from 'lucide-react';
import { RamyaLogo } from '../RamyaLogo';

export type MemberNavTabId = 'beranda' | 'agenda' | 'notifikasi' | 'leaderboard' | 'profil';

interface NavEntry {
  id: MemberNavTabId;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const NAV_ENTRIES: NavEntry[] = [
  { id: 'beranda', label: 'Beranda', icon: Home },
  { id: 'agenda', label: 'Agenda', icon: CalendarDays },
  { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  { id: 'notifikasi', label: 'Notifikasi', icon: Bell },
  { id: 'profil', label: 'Profil', icon: UserIcon },
];

const DOCK_SPRING = {
  type: 'spring' as const,
  stiffness: 440,
  damping: 32,
  mass: 0.8,
};

interface MemberDesktopSidebarProps {
  activeTab: MemberNavTabId;
  onSelectTab: (tab: MemberNavTabId) => void;
  unreadCount: number;
  isPreviewMode: boolean;
  isLight: boolean;
  onToggleTheme: () => void;
  onOpenDownload: () => void;
  onCopyAppUrl: () => void;
  copiedUrl: boolean;
  onExitToAdmin: () => void;
  totalPoints: number;
  rankLabel: string;
  tierLabel: string;
  memberName: string;
  memberSubtitle: string;
  photoURL?: string;
}

function getShortInitials(name: string): string {
  const cleaned = name.replace(/^(Kak|Dr\.|H\.|Hj\.)\s+/gi, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const MemberDesktopSidebar: React.FC<MemberDesktopSidebarProps> = ({
  activeTab,
  onSelectTab,
  unreadCount,
  isPreviewMode,
  isLight,
  onToggleTheme,
  onOpenDownload,
  onCopyAppUrl,
  copiedUrl,
  onExitToAdmin,
  totalPoints,
  rankLabel,
  tierLabel,
  memberName,
  memberSubtitle,
  photoURL,
}) => {
  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-[264px] xl:w-[280px] shrink-0 mref-sidebar h-full px-4 py-5 justify-between no-print">
      <div className="space-y-6">
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-2">
          <div className="w-10 h-10 rounded-xl mref-accent-soft flex items-center justify-center shrink-0 p-1.5">
            <RamyaLogo alt="SIPRAM" className="w-full h-full object-contain" />
          </div>
          <div className="min-w-0 leading-tight">
            <div className="text-base font-extrabold tracking-tight mref-ink truncate">
              SIPRAM
            </div>
            <div className="text-[11px] font-medium mref-muted truncate">
              {isPreviewMode ? 'Pratinjau Anggota' : 'Aplikasi Anggota'}
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Navigasi Utama Anggota" className="space-y-1.5">
          {NAV_ENTRIES.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const showBadge = item.id === 'notifikasi' && unreadCount > 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-bold transition-all cursor-pointer ${
                  active
                    ? 'mref-crimson-btn'
                    : 'mref-ink-secondary hover:bg-black/5'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={active ? 2.3 : 1.9} />
                  <span className="truncate">{item.label}</span>
                </span>
                {showBadge && (
                  <span
                    className={`min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-extrabold inline-flex items-center justify-center tabular-nums shrink-0 ${
                      active ? 'bg-white/25 text-white' : 'mref-notif-badge'
                    }`}
                  >
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Quick Member Activity Card */}
        <button
          type="button"
          onClick={() => onSelectTab('profil')}
          className="w-full text-left mref-card-interactive rounded-2xl p-3.5 space-y-3 cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            {photoURL ? (
              <img
                src={photoURL}
                alt={memberName}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover object-top border mref-hairline shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full mref-avatar-crimson-bg flex items-center justify-center text-xs font-extrabold shrink-0">
                {getShortInitials(memberName)}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-xs font-extrabold mref-ink truncate">{memberName}</div>
              <div className="text-[11px] mref-muted truncate">{memberSubtitle}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2.5 border-t mref-hairline tabular-nums">
            <div>
              <div className="text-[10px] font-semibold mref-muted">Poin Saya</div>
              <div className="text-sm font-extrabold mref-accent">
                {totalPoints.toLocaleString('id-ID')}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold mref-muted">Peringkat</div>
              <div className="text-sm font-extrabold mref-ink">{rankLabel}</div>
            </div>
          </div>
          <div className="text-[11px] font-semibold mref-muted flex items-center justify-between">
            <span>Tingkat</span>
            <span className="mref-accent font-bold">{tierLabel}</span>
          </div>
        </button>
      </div>

      {/* Bottom Utility Actions */}
      <div className="space-y-2 pt-4 border-t mref-hairline">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onCopyAppUrl}
            className="mref-icon-btn inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-[11px] font-bold cursor-pointer"
            title="Salin Tautan Aplikasi"
          >
            {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedUrl ? 'Tersalin' : 'Salin Link'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className="mref-icon-btn inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-[11px] font-bold cursor-pointer"
            title={isLight ? 'Mode Gelap' : 'Mode Terang'}
          >
            {isLight ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span>{isLight ? 'Gelap' : 'Terang'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenDownload}
          className="mref-icon-btn w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 mref-accent shrink-0" />
          <span>Unduh Aplikasi SIPRAM</span>
        </button>

        <button
          type="button"
          onClick={onExitToAdmin}
          className="mref-icon-btn w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer"
        >
          <Shield className="w-3.5 h-3.5 mref-accent shrink-0" />
          <span>{isPreviewMode ? 'Kembali ke Dashboard' : 'Portal Pengurus'}</span>
        </button>
      </div>
    </aside>
  );
};

interface MemberBottomDockProps {
  activeTab: MemberNavTabId;
  onSelectTab: (tab: MemberNavTabId) => void;
  unreadCount: number;
}

export const MemberBottomDock: React.FC<MemberBottomDockProps> = ({
  activeTab,
  onSelectTab,
  unreadCount,
}) => {
  return (
    <div className="lg:hidden fixed bottom-3 inset-x-3 md:inset-x-6 z-40 flex justify-center pointer-events-none no-print">
      <nav
        role="tablist"
        aria-label="Navigasi Aplikasi Anggota"
        className="pointer-events-auto mref-dock w-full max-w-[500px] rounded-[28px] px-2 py-1.5 grid grid-cols-5 items-center gap-0.5"
      >
        {NAV_ENTRIES.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const showBadge = item.id === 'notifikasi' && unreadCount > 0;

          return (
            <motion.button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-current={active ? 'page' : undefined}
              whileTap={{ scale: 0.92 }}
              transition={DOCK_SPRING}
              onClick={() => onSelectTab(item.id)}
              className={`relative px-1 flex flex-col items-center justify-center gap-1 cursor-pointer transition-all ${
                active
                  ? 'mref-dock-active -my-3 min-h-[68px] rounded-[22px] z-10'
                  : 'min-h-[50px] rounded-[18px] mref-muted hover:mref-ink'
              }`}
            >
              <span className="relative flex items-center justify-center">
                <Icon className="w-[21px] h-[21px]" strokeWidth={active ? 2.2 : 1.75} />
                {showBadge && (
                  <span
                    className={`absolute -top-1.5 -right-2.5 min-w-[18px] h-[18px] px-1 rounded-full text-[9.5px] font-extrabold leading-none flex items-center justify-center tabular-nums ${
                      active
                        ? 'bg-white text-[#9b0923] shadow-sm'
                        : 'mref-notif-badge'
                    }`}
                  >
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </span>
              <span className="text-[10px] font-bold leading-none tracking-tight whitespace-nowrap truncate max-w-full">
                {item.label}
              </span>
            </motion.button>
          );
        })}
      </nav>
    </div>
  );
};
