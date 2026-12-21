import React from 'react';
import { motion } from 'motion/react';
import {
  Bell,
  CalendarDays,
  Copy,
  Check,
  Download,
  Home,
  Shield,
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
  appName?: string;
  logoUrl?: string;
  showDownloadButton?: boolean;
  previewViewport?: 'desktop' | 'tablet' | 'mobile';
}

function getShortInitials(name?: string | null): string {
  const cleaned = String(name ?? '').replace(/^(Kak|Dr\.|H\.|Hj\.)\s+/gi, '').trim();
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
  appName = 'SIPRAM',
  logoUrl,
  showDownloadButton = true,
  previewViewport = 'desktop',
}) => {
  if (previewViewport === 'tablet' || previewViewport === 'mobile') {
    return null;
  }
  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-[264px] xl:w-[280px] shrink-0 relative z-10 m-3 mr-0 h-[calc(100%-24px)] rounded-[20px] mref-sidebar px-4 py-5 justify-between no-print">
      <div className="space-y-6">
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-2">
          <div className="w-10 h-10 rounded-[14px] bg-white border border-slate-200/90 flex items-center justify-center shrink-0 p-1 overflow-hidden shadow-sm">
            {logoUrl ? (
              <img src={logoUrl} alt={appName} className="w-full h-full object-contain rounded-lg" />
            ) : (
              <RamyaLogo alt={appName} className="w-full h-full object-contain" />
            )}
          </div>
          <div className="min-w-0 leading-tight">
            <div className="font-sipram-brand text-base font-extrabold tracking-tight mref-ink truncate">
              {appName}
            </div>
            <div className="text-[11px] font-medium mref-muted truncate">
              {isPreviewMode ? 'Pratinjau Anggota' : 'Aplikasi Anggota'}
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Navigasi Utama Anggota" className="space-y-1">
          {NAV_ENTRIES.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const showBadge = item.id === 'notifikasi' && unreadCount > 0;
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.97 }}
                transition={DOCK_SPRING}
                onClick={() => onSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[18px] text-sm font-bold transition-colors cursor-pointer ${
                  active
                    ? 'mref-nav-active'
                    : isLight
                      ? 'mref-ink-secondary hover:bg-white/45'
                      : 'mref-ink-secondary hover:bg-white/10'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mref-sidebar-glass-pill"
                    transition={DOCK_SPRING}
                    className="pointer-events-none absolute inset-0 rounded-[18px] mref-crimson-btn"
                  />
                )}
                <span className="relative z-10 flex items-center gap-3 min-w-0">
                  <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={active ? 2.3 : 1.9} />
                  <span className="truncate">{item.label}</span>
                </span>
                {showBadge && (
                  <span
                    className={`relative z-10 min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-extrabold inline-flex items-center justify-center tabular-nums shrink-0 ${
                      active ? 'bg-white/25' : 'mref-notif-badge'
                    }`}
                  >
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </motion.button>
            );
          })}
        </nav>

        {/* Quick Member Activity Card */}
        <button
          type="button"
          onClick={() => onSelectTab('profil')}
          className="w-full text-left mref-card-interactive rounded-[20px] p-3.5 space-y-3 cursor-pointer"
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
        <button
          type="button"
          onClick={onCopyAppUrl}
          className="mref-icon-btn w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-[16px] text-xs font-bold cursor-pointer"
          title="Salin Tautan Aplikasi"
        >
          {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copiedUrl ? 'Tersalin' : 'Salin Link'}</span>
        </button>

        {showDownloadButton && (
          <button
            type="button"
            onClick={onOpenDownload}
            className="mref-icon-btn w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-[16px] text-xs font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 mref-accent shrink-0" />
            <span>Unduh Aplikasi {appName}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onExitToAdmin}
          className="mref-icon-btn w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-[16px] text-xs font-bold cursor-pointer"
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
  embeddedInAdmin?: boolean;
  previewViewport?: 'desktop' | 'tablet' | 'mobile';
}

export const MemberBottomDock: React.FC<MemberBottomDockProps> = ({
  activeTab,
  onSelectTab,
  unreadCount,
  embeddedInAdmin = false,
  previewViewport = 'desktop',
}) => {
  const forceShowDock = previewViewport === 'tablet' || previewViewport === 'mobile';
  const isMobilePreview = previewViewport === 'mobile';
  return (
    <div
      className={`${forceShowDock ? 'flex' : 'lg:hidden flex'} flex-col items-center gap-2 ${
        embeddedInAdmin
          ? 'absolute bottom-2'
          : 'fixed bottom-2 sm:bottom-3 pb-[env(safe-area-inset-bottom,0px)]'
      } inset-x-3 md:inset-x-6 z-40 pointer-events-none no-print`}
    >
      <nav
        role="tablist"
        aria-label="Navigasi Aplikasi Anggota"
        className="pointer-events-auto mref-dock w-full max-w-[460px] rounded-full px-2 py-1.5 grid grid-cols-5 items-center gap-1"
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
              className={`relative px-1 min-h-[50px] rounded-full flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                active
                  ? 'mref-nav-active z-10'
                  : 'mref-muted hover:mref-ink'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mref-dock-glass-pill"
                  transition={DOCK_SPRING}
                  className="pointer-events-none absolute inset-0 rounded-full mref-dock-active"
                />
              )}
              <span className="relative z-10 flex items-center justify-center">
                <Icon className="w-[20px] h-[20px]" strokeWidth={active ? 2.25 : 1.75} />
                {showBadge && (
                  <span
                    className={`absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full text-[9.5px] font-extrabold leading-none flex items-center justify-center tabular-nums ${
                      active
                        ? 'bg-white text-[#9b0923] shadow-sm mref-notif-active-badge'
                        : 'mref-notif-badge'
                    }`}
                  >
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </span>
              <span className="relative z-10 text-[10px] font-bold leading-none tracking-tight whitespace-nowrap truncate max-w-full">
                {item.label}
              </span>
            </motion.button>
          );
        })}
      </nav>
      <div
        aria-hidden="true"
        className={`mref-home-indicator ${isMobilePreview ? 'block' : 'md:hidden block'}`}
      />
    </div>
  );
};
