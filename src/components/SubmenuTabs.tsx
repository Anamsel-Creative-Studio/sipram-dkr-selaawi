import React from 'react';
import { MENU_STRUCTURE } from '../data/seedData';
import { MenuId, SubmenuId } from '../types/sipramuka';

interface SubmenuTabsProps {
  activeMenu: MenuId;
  activeSubmenu: SubmenuId;
  onSelectSubmenu: (menuId: MenuId, submenuId: SubmenuId) => void;
}

/**
 * Horizontal submenu navigation bar rendered directly above the active menu view,
 * replacing the collapsible submenu lists previously inside the sidebar.
 */
export const SubmenuTabs: React.FC<SubmenuTabsProps> = ({
  activeMenu,
  activeSubmenu,
  onSelectSubmenu,
}) => {
  // Kelola Aplikasi already renders its own dedicated internal navigation
  if (activeMenu === 'kelola-aplikasi') return null;

  // Pengaturan is a standalone system page triggered from the sidebar gear button
  if (activeMenu === 'agenda' && activeSubmenu === 'pengaturan') return null;

  // Keep Beranda ringkasan clean; show tabs only when browsing Dashboard sub-views
  if (activeMenu === 'dashboard' && activeSubmenu === 'ringkasan') return null;

  const menu = MENU_STRUCTURE.find((item) => item.id === activeMenu);
  if (!menu || menu.submenus.length <= 1) return null;

  return (
    <div className="mb-5 overflow-x-auto no-print">
      <div
        role="tablist"
        aria-label={`Submenu ${menu.label}`}
        className="inline-flex min-w-max sm:min-w-0 sm:flex-wrap items-center gap-1.5 rounded-xl border border-[#3D1A26] bg-[#1F0B12] p-1.5"
      >
        {menu.submenus.map((sub) => {
          const isActive = activeSubmenu === sub.id;
          return (
            <button
              key={sub.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectSubmenu(menu.id, sub.id)}
              className={`inline-flex items-center px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-[#800020] to-[#4C0519] text-white shadow-sm'
                  : 'text-[#DFC7CF] hover:text-white hover:bg-[#2A1019]'
              }`}
            >
              {sub.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
