import React from 'react';
import { motion } from 'motion/react';
import {
  Award,
  Briefcase,
  Building2,
  CalendarDays,
  FileText,
  HelpCircle,
  Home,
  LayoutDashboard,
  LogOut,
  Medal,
  Search,
  Settings,
  Smartphone,
  Tent,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { MENU_STRUCTURE } from '../data/seedData';
import { AccountType, ManagedMenuId, MenuId, SubmenuId } from '../types/sipramuka';
import {
  ACCOUNT_TYPE_LABELS,
  getDefaultRouteForUser,
  normalizeAccountType,
  resolveAllowedMenus,
} from '../utils/accessControl';
import { RamyaLogo } from './RamyaLogo';

interface SidebarProps {
  activeMenu: MenuId;
  activeSubmenu: SubmenuId;
  expandedMenus: Record<MenuId, boolean>;
  isOpenMobile: boolean;
  isCollapsedDesktop: boolean;
  adminName: string;
  adminRole: string;
  accountType?: AccountType;
  allowedMenus?: ManagedMenuId[];
  onToggleSection: (menuId: MenuId) => void;
  onNavigate: (menuId: MenuId, submenuId: SubmenuId) => void;
  onOpenSearch: () => void;
  onOpenHelp?: () => void;
  onCloseMobile: () => void;
  onLogout?: () => void;
}

const IOS_SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 32,
  mass: 0.78,
};

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  'layout-dashboard': LayoutDashboard,
  award: Briefcase,
  'building-2': Building2,
  users: Users,
  medal: Medal,
  tent: Tent,
  'calendar-days': CalendarDays,
  'file-text': FileText,
  wallet: Wallet,
  smartphone: Smartphone,
};

function getInitials(name: string): string {
  const cleaned = name.replace(/^(Kak|Dr\.|H\.|Hj\.)\s+/gi, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeMenu,
  activeSubmenu,
  isOpenMobile,
  isCollapsedDesktop,
  adminName,
  adminRole,
  accountType = 'admin_utama',
  allowedMenus,
  onNavigate,
  onOpenSearch,
  onOpenHelp,
  onCloseMobile,
  onLogout,
}) => {
  const resolvedType = normalizeAccountType(accountType);
  const isAdminUtama = resolvedType === 'admin_utama';
  const permittedMenus = resolveAllowedMenus(resolvedType, allowedMenus);
  const defaultRoute = getDefaultRouteForUser(resolvedType, permittedMenus);
  const visibleSections = MENU_STRUCTURE.filter(
    (menu) =>
      menu.id !== 'dashboard' &&
      (isAdminUtama || (permittedMenus as string[]).includes(menu.id))
  );
  const isHomeActive = activeMenu === 'dashboard' && activeSubmenu === 'ringkasan';
  const isSettingsActive = activeMenu === 'agenda' && activeSubmenu === 'pengaturan';
  const accountBadgeLabel =
    adminRole?.trim() || ACCOUNT_TYPE_LABELS[resolvedType] || 'Admin Utama';

  return (
    <>
      {isOpenMobile && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-30 bg-black/55 backdrop-blur-md lg:hidden"
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed lg:static inset-y-0 left-0 z-40 w-[260px] shrink-0 news-bar-surface border-r news-hairline news-ink flex flex-col rounded-r-[26px] lg:rounded-none transition-all duration-200 ease-out ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${isCollapsedDesktop ? 'lg:hidden' : 'lg:flex'}`}
      >
        {/* Brand Header (Identik dengan Kelola Aplikasi) */}
        <div className="h-14 px-4 border-b news-hairline flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => onNavigate(defaultRoute.menuId, defaultRoute.submenuId)}
            className="flex items-center gap-3 min-w-0 text-left focus-visible:outline-2 focus-visible:outline-rose-500 rounded-md cursor-pointer"
          >
            <RamyaLogo
              alt="Logo Ramya Ratgata Selaawi"
              className="h-9 w-auto object-contain object-left shrink-0"
            />
            <div className="min-w-0 leading-tight">
              <div className="font-sipram-brand text-sm font-extrabold tracking-tight news-ink truncate">
                SIPRAM
              </div>
              <div className="text-[11px] font-medium news-muted truncate">
                DKR Selaawi
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg news-ink-secondary hover:news-ink hover:bg-slate-500/10 transition-colors cursor-pointer"
            aria-label="Tutup menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Command Trigger */}
        <div className="px-3 pt-3 pb-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            className="news-input w-full flex items-center justify-between px-3 py-2 text-xs font-medium news-ink-secondary hover:news-ink cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Search className="w-3.5 h-3.5 news-muted" />
              <span>Cari...</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-mono news-muted">
              <kbd className="px-1 text-[10px]">⌘</kbd>
              <kbd className="px-1 text-[10px]">K</kbd>
            </span>
          </button>
        </div>

        {/* Navigation Menu (Editorial Glass Rail Style) */}
        <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-1 text-[13px]" aria-label="Navigasi utama">
          {isAdminUtama && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={IOS_SPRING}
              onClick={() => onNavigate('dashboard', 'ringkasan')}
              aria-current={isHomeActive ? 'page' : undefined}
              className={`relative w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-semibold text-left transition-colors cursor-pointer ${
                isHomeActive
                  ? 'news-nav-btn-active text-white'
                  : 'news-ink-secondary hover:news-ink hover:bg-slate-500/10'
              }`}
            >
              {isHomeActive && (
                <motion.span
                  layoutId="sidebar-nav-pill"
                  transition={IOS_SPRING}
                  className="pointer-events-none absolute inset-0 rounded-lg news-nav-active"
                  aria-hidden="true"
                />
              )}
              <motion.span
                animate={{ scale: isHomeActive ? 1.08 : 1 }}
                transition={IOS_SPRING}
                className="relative z-10 flex items-center shrink-0"
              >
                <Home className={`w-4 h-4 ${isHomeActive ? 'text-white' : 'news-muted'}`} />
              </motion.span>
              <span className="relative z-10 truncate">Beranda</span>
            </motion.button>
          )}

          <div className={`${isAdminUtama ? 'pt-1' : 'pt-0.5'} space-y-1`}>
            {visibleSections.map((menu) => {
              const IconComp = ICON_MAP[menu.icon] ?? Award;
              const isSettingsSub = activeMenu === 'agenda' && activeSubmenu === 'pengaturan';
              const isMenuActive = activeMenu === menu.id && !isSettingsSub;
              const targetSubmenu = isMenuActive
                ? activeSubmenu
                : (menu.submenus[0]?.id ?? 'ringkasan');

              return (
                <motion.button
                  key={menu.id}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  transition={IOS_SPRING}
                  onClick={() => onNavigate(menu.id, targetSubmenu)}
                  aria-current={isMenuActive ? 'page' : undefined}
                  className={`relative w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-semibold text-left transition-colors cursor-pointer ${
                    isMenuActive
                      ? 'news-nav-btn-active text-white'
                      : 'news-ink-secondary hover:news-ink hover:bg-slate-500/10'
                  }`}
                >
                  {isMenuActive && (
                    <motion.span
                      layoutId="sidebar-nav-pill"
                      transition={IOS_SPRING}
                      className="pointer-events-none absolute inset-0 rounded-lg news-nav-active"
                      aria-hidden="true"
                    />
                  )}
                  <motion.span
                    animate={{ scale: isMenuActive ? 1.08 : 1 }}
                    transition={IOS_SPRING}
                    className="relative z-10 flex items-center shrink-0"
                  >
                    <IconComp
                      className={`w-4 h-4 ${isMenuActive ? 'text-white' : 'news-muted'}`}
                    />
                  </motion.span>
                  <span className="relative z-10 truncate">{menu.label}</span>
                </motion.button>
              );
            })}
          </div>
        </nav>

        {/* Pusat Bantuan & Panduan */}
        {onOpenHelp && (
          <div className="px-3 pb-2 pt-2 border-t news-hairline">
            <button
              type="button"
              onClick={onOpenHelp}
              className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] font-semibold news-ink-secondary hover:news-ink hover:bg-slate-500/10 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="truncate">Pusat Bantuan</span>
            </button>
          </div>
        )}

        {/* Bottom User Profile Bar & Settings Corner Button */}
        <div className="p-3 border-t news-hairline shrink-0 flex items-center gap-1.5">
          <div className="flex-1 min-w-0 flex items-center gap-2.5 px-2 py-1.5">
            <div className="w-8 h-8 rounded-xl news-accent-bg font-bold text-xs flex items-center justify-center shrink-0 shadow-sm">
              {getInitials(adminName)}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold news-ink truncate">{adminName}</div>
              <div className="text-[11px] news-muted truncate">{accountBadgeLabel}</div>
            </div>
          </div>

          {onLogout && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              transition={IOS_SPRING}
              onClick={onLogout}
              title="Keluar dari akun"
              aria-label="Keluar dari akun"
              className="p-2 rounded-lg news-ink-secondary hover:news-ink hover:bg-slate-500/10 transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </motion.button>
          )}

          {isAdminUtama && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.9 }}
              transition={IOS_SPRING}
              onClick={() => onNavigate('agenda', 'pengaturan')}
              title="Pengaturan"
              aria-label="Pengaturan"
              aria-current={isSettingsActive ? 'page' : undefined}
              className={`p-2 rounded-lg transition-colors shrink-0 cursor-pointer ${
                isSettingsActive
                  ? 'news-nav-active news-nav-btn-active text-white'
                  : 'news-ink-secondary hover:news-ink hover:bg-slate-500/10'
              }`}
            >
              <Settings className="w-4 h-4" />
            </motion.button>
          )}
        </div>
      </aside>
    </>
  );
};
