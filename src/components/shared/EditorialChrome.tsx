import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Newspaper, Search, X } from 'lucide-react';

export interface EditorialNavItem<T extends string = string> {
  id: T;
  label: string;
  shortLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

const IOS_SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 32,
  mass: 0.78,
};

export function getInitials(name?: string | null): string {
  const cleaned = String(name ?? '').replace(/^(Kak|Dr\.|H\.|Hj\.)\s+/gi, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const EditorialAvatar: React.FC<{
  photoURL?: string;
  name: string;
  sizeClass?: string;
  textClass?: string;
}> = ({ photoURL, name, sizeClass = 'w-9 h-9', textClass = 'text-xs' }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [photoURL]);

  if (photoURL && !failed) {
    return (
      <img
        src={photoURL}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} rounded-full object-cover object-top border news-hairline shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full news-accent-bg flex items-center justify-center font-extrabold shrink-0 ${textClass}`}
    >
      {getInitials(name)}
    </div>
  );
};

export const EditorialCoverImage: React.FC<{
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}> = ({ src, alt, className = 'w-full h-full object-cover', fallbackLabel }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={className}
      />
    );
  }

  return (
    <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-[#800020]/25 via-[#4C0519]/20 to-transparent news-muted p-4 text-center">
      <Newspaper className="w-7 h-7 opacity-60" />
      {fallbackLabel && (
        <span className="text-[11px] font-medium line-clamp-1 opacity-75">{fallbackLabel}</span>
      )}
    </div>
  );
};

export function EditorialTopNav<T extends string>({
  items,
  activeId,
  onSelect,
  layoutId,
  ariaLabel,
}: {
  items: EditorialNavItem<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  layoutId: string;
  ariaLabel: string;
}) {
  return (
    <div className="hidden lg:block no-print">
      <nav
        role="tablist"
        aria-orientation="horizontal"
        aria-label={ariaLabel}
        className="news-card rounded-xl p-1.5 inline-flex flex-wrap items-center gap-1"
      >
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeId === item.id;
          return (
            <motion.button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              aria-current={active ? 'page' : undefined}
              whileTap={{ scale: 0.96 }}
              transition={IOS_SPRING}
              onClick={() => onSelect(item.id)}
              className={`relative inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'news-nav-btn-active text-white'
                  : 'news-ink-secondary hover:news-ink hover:bg-slate-500/10'
              }`}
            >
              {active && (
                <motion.span
                  layoutId={layoutId}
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
              <span className="relative z-10">{item.label}</span>
            </motion.button>
          );
        })}
      </nav>
    </div>
  );
}

const DOCK_GRID_COLS: Record<number, string> = {
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
  6: 'grid-cols-6',
};

export function EditorialBottomDock<T extends string>({
  items,
  activeId,
  onSelect,
  layoutId,
  ariaLabel,
  zIndexClass = 'z-30',
}: {
  items: EditorialNavItem<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  layoutId: string;
  ariaLabel: string;
  zIndexClass?: string;
}) {
  const gridColsClass = DOCK_GRID_COLS[items.length] || 'grid-cols-5';
  return (
    <div
      className={`lg:hidden fixed bottom-3 inset-x-3 sm:inset-x-6 ${zIndexClass} flex items-center justify-center pointer-events-none no-print`}
    >
      <nav
        role="tablist"
        aria-label={ariaLabel}
        className={`kelola-mobile-dock-zoom pointer-events-auto mref-dock rounded-[28px] px-2 py-1.5 grid ${gridColsClass} items-center gap-0.5 flex-1 max-w-[500px]`}
      >
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeId === item.id;
          return (
            <motion.button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              whileTap={{ scale: 0.92 }}
              transition={IOS_SPRING}
              onClick={() => onSelect(item.id)}
              aria-label={item.label}
              title={item.label}
              aria-current={isActive ? 'page' : undefined}
              className={`relative px-1 flex flex-col items-center justify-center gap-1 cursor-pointer transition-all ${
                isActive
                  ? 'mref-dock-active -my-3 min-h-[66px] rounded-[22px] z-10'
                  : 'min-h-[50px] rounded-[18px] mref-muted hover:mref-ink'
              }`}
            >
              <span className="relative z-10 flex items-center justify-center">
                <Icon className="w-[20px] h-[20px]" />
                {Boolean(item.badgeCount && item.badgeCount > 0) && (
                  <span
                    aria-hidden="true"
                    className={`absolute -top-1.5 -right-2.5 min-w-[17px] h-[17px] px-1 rounded-full text-[9px] font-extrabold leading-none flex items-center justify-center tabular-nums ${
                      isActive ? 'bg-white text-[#9b0923] shadow-sm' : 'mref-notif-badge'
                    }`}
                  >
                    {item.badgeCount! > 9 ? '9+' : item.badgeCount}
                  </span>
                )}
              </span>
              <span className="text-[10px] font-bold leading-none tracking-tight whitespace-nowrap truncate max-w-full">
                {item.shortLabel || item.label}
              </span>
            </motion.button>
          );
        })}
      </nav>
    </div>
  );
}

export const EditorialSearchInput: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
}> = ({ value, onChange, placeholder, className = '' }) => (
  <div className={`relative ${className}`}>
    <Search className="w-4 h-4 news-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="news-input w-full pl-10 pr-9 py-2.5 rounded-full text-xs font-medium"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        aria-label="Hapus pencarian"
        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full news-muted hover:news-ink"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    )}
  </div>
);
