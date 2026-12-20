import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface MemberIosModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  eyebrow?: string;
  icon?: React.ReactNode;
  heroBanner?: React.ReactNode;
  ariaLabel?: string;
  maxWidthClass?: string;
  themeMode?: 'light' | 'dark';
  footer?: React.ReactNode;
  asForm?: boolean;
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
  children: React.ReactNode;
}

function resolveMemberPortalTheme(explicit?: 'light' | 'dark'): 'light' | 'dark' {
  if (explicit === 'light' || explicit === 'dark') return explicit;
  if (typeof document !== 'undefined') {
    const memberAttr = document.documentElement.getAttribute('data-member-active-theme');
    if (memberAttr === 'light' || memberAttr === 'dark') return memberAttr;
    const shell = document.querySelector('.member-ref-shell[data-member-theme]');
    const shellTheme = shell?.getAttribute('data-member-theme');
    if (shellTheme === 'light' || shellTheme === 'dark') return shellTheme;
    const rootTheme = document.documentElement.getAttribute('data-theme');
    if (rootTheme === 'light' || rootTheme === 'dark') return rootTheme;
  }
  return 'light';
}

/**
 * Unified iOS-styled sheet/modal component for Aplikasi Organisasi & Aplikasi Anggota.
 * Portaled to document.body so it never gets trapped behind sidebars, headers, or overflow containers.
 */
export const MemberIosModal: React.FC<MemberIosModalProps> = ({
  isOpen,
  onClose,
  title,
  eyebrow,
  icon,
  heroBanner,
  ariaLabel,
  maxWidthClass = 'sm:max-w-lg',
  themeMode,
  footer,
  asForm = false,
  onSubmit,
  children,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const resolvedTheme = resolveMemberPortalTheme(themeMode);

  const innerContent = (
    <>
      <div className="flex-1 overflow-y-auto overscroll-contain">
        {heroBanner ? (
          heroBanner
        ) : (
          <div className="px-5 pt-2.5 pb-3">
            <div className="flex justify-center pb-2.5 sm:hidden" aria-hidden="true">
              <span className="w-9 h-1 rounded-full bg-slate-400/50" />
            </div>
            {(title || eyebrow || icon) && (
              <div className="flex items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-3 min-w-0">
                  {icon && (
                    <div className="w-10 h-10 rounded-[14px] mref-crimson-icon flex items-center justify-center shrink-0">
                      {icon}
                    </div>
                  )}
                  <div className="min-w-0">
                    {eyebrow && (
                      <span className="block text-[10.5px] font-bold uppercase tracking-wider mref-accent truncate">
                        {eyebrow}
                      </span>
                    )}
                    {title && (
                      <h3 className="text-[17px] font-extrabold tracking-tight mref-ink truncate leading-snug">
                        {title}
                      </h3>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label={`Tutup ${title || 'dialog'}`}
                  className="ios-close-btn w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={2.5} />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Main Body */}
        <div className={`px-5 pb-5 space-y-4 ${heroBanner ? '-mt-11 relative z-10' : ''}`}>
          {children}
        </div>
      </div>

      {footer && (
        <div className="px-5 py-3.5 border-t mref-hairline flex items-center justify-end gap-2 shrink-0">
          {footer}
        </div>
      )}
    </>
  );

  const modalNode = (
    <div
      data-member-theme={resolvedTheme}
      className="member-ref-shell member-ref-portal-overlay fixed inset-0 z-50 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel || title || 'Dialog'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {asForm ? (
        <form
          onSubmit={onSubmit}
          onClick={(e) => e.stopPropagation()}
          className={`ios-sheet-card animate-os-sheet w-full ${maxWidthClass} max-h-[90dvh] sm:max-h-[85dvh] rounded-t-[20px] sm:rounded-[20px] overflow-hidden flex flex-col`}
        >
          {innerContent}
        </form>
      ) : (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`ios-sheet-card animate-os-sheet w-full ${maxWidthClass} max-h-[90dvh] sm:max-h-[85dvh] rounded-t-[20px] sm:rounded-[20px] overflow-hidden flex flex-col`}
        >
          {innerContent}
        </div>
      )}
    </div>
  );

  if (typeof document === 'undefined') return modalNode;
  return createPortal(modalNode, document.body);
};
