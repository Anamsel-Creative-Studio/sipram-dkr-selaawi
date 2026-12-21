import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeftRight,
  Award,
  Building2,
  CalendarDays,
  ClipboardList,
  Compass,
  Eye,
  FileSpreadsheet,
  FileText,
  Globe,
  GraduationCap,
  Landmark,
  LayoutDashboard,
  Mail,
  Package,
  PieChart,
  QrCode,
  Settings,
  Shield,
  Smartphone,
  Tag,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
  Wrench,
} from 'lucide-react';
import { MENU_STRUCTURE } from '../data/seedData';
import { MenuId, SubmenuId } from '../types/sipramuka';

interface SubmenuTabsProps {
  activeMenu: MenuId;
  activeSubmenu: SubmenuId;
  onSelectSubmenu: (menuId: MenuId, submenuId: SubmenuId) => void;
}

const IOS_SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 32,
  mass: 0.78,
};

const SUBMENU_ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  ringkasan: LayoutDashboard,
  pengurus: Shield,
  ambalan: Compass,
  'saka-sako': Award,
  'presentase-papi': PieChart,
  'surat-menyurat': Mail,
  'e-proposal-lpj': FileSpreadsheet,
  'notulensi-rapat': ClipboardList,
  ambacana: Building2,
  pembina: UserCheck,
  'kelola-anggota': Users,
  'pasbara-14': Award,
  diklat: GraduationCap,
  'karier-prestasi': TrendingUp,
  'kelola-inventaris': Package,
  'kelola-kategori': Tag,
  'tinjau-aset': Eye,
  'perbaikan-inventaris': Wrench,
  'peminjaman-inventaris': ArrowLeftRight,
  'daftar-acara': CalendarDays,
  'peserta-kegiatan': Users,
  'cek-in-qr': QrCode,
  'iuran-anggota': Wallet,
  'anggaran-kegiatan': FileText,
  'kas-organisasi': Landmark,
  'aplikasi-anggota': Smartphone,
  'aplikasi-organisasi': Building2,
  'website-aplikasi': Globe,
  'kelola-user': Users,
  'pengaturan-aplikasi': Settings,
};

const DOCK_GRID_COLS: Record<number, string> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
  6: 'grid-cols-6',
};

export function shouldShowSubmenuRail(activeMenu: MenuId, activeSubmenu: SubmenuId): boolean {
  if (activeMenu === 'agenda' && activeSubmenu === 'pengaturan') return false;
  const menu = MENU_STRUCTURE.find((item) => item.id === activeMenu);
  return Boolean(menu && menu.submenus.length > 1);
}

/**
 * Navigasi submenu responsif bergaya liquid glass & animasi fluid spring iOS 27:
 * - Desktop (lg+): bar horizontal di atas tampilan menu berisi ikon + nama submenu.
 * - Tablet & Mobile (< lg): floating liquid glass dock di bawah layar berisi ikon saja.
 */
export const SubmenuTabs: React.FC<SubmenuTabsProps> = ({
  activeMenu,
  activeSubmenu,
  onSelectSubmenu,
}) => {
  if (!shouldShowSubmenuRail(activeMenu, activeSubmenu)) return null;

  const menu = MENU_STRUCTURE.find((item) => item.id === activeMenu);
  if (!menu) return null;

  const gridColsClass = DOCK_GRID_COLS[menu.submenus.length] || 'grid-cols-4';
  const isKelolaAplikasi = activeMenu === 'kelola-aplikasi';

  return (
    <>
      {/* Desktop: Submenu Horizontal di Atas Tampilan Menu (Ikon + Nama); juga tampil di mobile khusus Kelola Aplikasi agar tidak bertabrakan dengan dock Aplikasi Anggota */}
      <div className={isKelolaAplikasi ? 'no-print' : 'hidden lg:block no-print'}>
        <nav
          role="tablist"
          aria-orientation="horizontal"
          aria-label={`Submenu ${menu.label}`}
          className={`news-card rounded-xl p-1.5 inline-flex flex-wrap items-center gap-1 ${
            isKelolaAplikasi ? 'w-full lg:w-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:inline-flex' : ''
          }`}
        >
          {menu.submenus.map((sub) => {
            const Icon = SUBMENU_ICON_MAP[sub.id] || LayoutDashboard;
            const active = activeSubmenu === sub.id;
            return (
              <motion.button
                key={sub.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-current={active ? 'page' : undefined}
                whileTap={{ scale: 0.96 }}
                transition={IOS_SPRING}
                onClick={() => onSelectSubmenu(menu.id, sub.id)}
                className={`relative inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 rounded-lg text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'news-nav-btn-active text-white'
                    : 'news-ink-secondary hover:news-ink hover:bg-slate-500/10'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId={`submenu-top-pill-${menu.id}`}
                    transition={IOS_SPRING}
                    className="pointer-events-none absolute inset-0 rounded-lg news-nav-active"
                    aria-hidden="true"
                  />
                )}
                <motion.span
                  animate={{ scale: active ? 1.08 : 1 }}
                  transition={IOS_SPRING}
                  className="relative z-10 flex items-center shrink-0"
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-white' : 'news-muted'}`} />
                </motion.span>
                <span className="relative z-10 truncate">{sub.label}</span>
              </motion.button>
            );
          })}
        </nav>
      </div>

      {/* Mobile & Tablet Floating Liquid Glass Dock (Ikon Saja + Animasi iOS 27) — disembunyikan di Kelola Aplikasi karena embed Aplikasi Anggota memiliki dock sendiri */}
      {!isKelolaAplikasi && (
      <div className="lg:hidden fixed bottom-4 inset-x-3 sm:inset-x-6 z-30 flex items-center justify-center pointer-events-none no-print">
        <nav
          role="tablist"
          aria-label={`Submenu ${menu.label}`}
          className={`kelola-mobile-dock-zoom pointer-events-auto news-floating-dock rounded-full p-1.5 grid ${gridColsClass} items-center flex-1 max-w-[440px]`}
        >
          {menu.submenus.map((sub) => {
            const Icon = SUBMENU_ICON_MAP[sub.id] || LayoutDashboard;
            const isActive = activeSubmenu === sub.id;
            return (
              <motion.button
                key={sub.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={sub.label}
                title={sub.label}
                aria-current={isActive ? 'page' : undefined}
                whileTap={{ scale: 0.86 }}
                transition={IOS_SPRING}
                onClick={() => onSelectSubmenu(menu.id, sub.id)}
                className={`relative min-h-[46px] rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                  isActive
                    ? 'news-nav-btn-active text-white'
                    : 'news-ink-secondary hover:news-ink'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId={`submenu-dock-pill-${menu.id}`}
                    transition={IOS_SPRING}
                    className="pointer-events-none absolute inset-0 rounded-full news-dock-pill-bg"
                    aria-hidden="true"
                  />
                )}
                <motion.span
                  animate={{
                    scale: isActive ? 1.15 : 1,
                    y: isActive ? -0.5 : 0,
                  }}
                  transition={IOS_SPRING}
                  className="relative z-10 flex items-center justify-center"
                >
                  <Icon className="w-[18px] h-[18px]" />
                </motion.span>
              </motion.button>
            );
          })}
        </nav>
      </div>
      )}
    </>
  );
};
