import React, { useEffect, useRef, useState } from 'react';
import { BeritaKategori } from '../../types/sipramuka';
import type { InstallPlatform } from '../../hooks/usePWAInstall';
import { RAMYA_LOGO_COLOR_SRC, RAMYA_LOGO_WHITE_SRC } from '../RamyaLogo';

export interface MemberPortalFooterProps {
  appName?: string;
  appLogoUrl?: string;
  gugusDepanName?: string;
  contactEmail?: string;
  previewViewport?: 'desktop' | 'tablet' | 'mobile';
  onSelectCategory?: (
    cat: 'Semua' | BeritaKategori,
    sumber?: 'Semua' | 'Kwartir' | 'Ambalan'
  ) => void;
  onOpenHome?: () => void;
  onOpenAgendaTab?: () => void;
  onOpenLeaderboardTab?: () => void;
  onOpenDirectory?: () => void;
  onOpenAchievements?: () => void;
  onOpenAspirasi?: () => void;
  onOpenDownloadApp?: (platform: InstallPlatform) => void;
  onOpenAbout?: () => void;
  onNotify?: (msg: string, type: 'success' | 'error' | 'info') => void;
}

export const MemberPortalFooter: React.FC<MemberPortalFooterProps> = ({
  appName,
  appLogoUrl,
  gugusDepanName,
  contactEmail,
  previewViewport = 'desktop',
  onSelectCategory,
  onOpenHome,
  onOpenAgendaTab,
  onOpenLeaderboardTab,
  onOpenDirectory,
  onOpenAchievements,
  onOpenAspirasi,
  onOpenDownloadApp,
  onOpenAbout,
  onNotify,
}) => {
  const footerRef = useRef<HTMLElement | null>(null);
  const initialWidth =
    previewViewport === 'mobile' ? 390 : previewViewport === 'tablet' ? 768 : 1220;
  const [containerWidth, setContainerWidth] = useState<number>(initialWidth);

  useEffect(() => {
    const footerEl = footerRef.current;
    if (!footerEl) return;

    const measure = () => {
      const nextWidth = footerEl.clientWidth || initialWidth;
      setContainerWidth((prev) => (Math.abs(prev - nextWidth) > 0.5 ? nextWidth : prev));
    };

    measure();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }

    const observer = new ResizeObserver(measure);
    observer.observe(footerEl);
    return () => observer.disconnect();
  }, [initialWidth, previewViewport]);

  const resolvedAppName = (appName || '').trim() || 'SIPRAM';
  const resolvedAppLogoUrl = (appLogoUrl || '').trim();
  const rawOrgName = (gugusDepanName || '').trim();
  const resolvedOrgName =
    !rawOrgName || rawOrgName.toLowerCase() === 'gugus depan 01.045 - 01.046'
      ? 'DKR Selaawi'
      : rawOrgName;
  const resolvedEmail = (contactEmail || 'admin.dkrselaawi@gmail.com').trim();
  const isDesktopPreview = previewViewport === 'desktop';
  const isMobileLayout = previewViewport === 'mobile' || containerWidth < 620;
  const isTabletLayout = !isMobileLayout && (previewViewport === 'tablet' || containerWidth < 920);

  const scrollToTop = () => {
    const scrollParent = footerRef.current?.closest('main');
    if (scrollParent && typeof scrollParent.scrollTo === 'function') {
      scrollParent.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleCategory = (
    cat: 'Semua' | BeritaKategori,
    sumber: 'Semua' | 'Kwartir' | 'Ambalan' = 'Semua'
  ) => {
    if (onSelectCategory) {
      onSelectCategory(cat, sumber);
    } else if (onOpenHome) {
      onOpenHome();
    }
    scrollToTop();
  };

  const handleHome = () => {
    if (onOpenHome) {
      onOpenHome();
    }
    scrollToTop();
  };

  const handleDownload = (platform: InstallPlatform) => {
    if (onOpenDownloadApp) {
      onOpenDownloadApp(platform);
    } else {
      onNotify?.(
        `Pilih menu Unduh Aplikasi untuk memasang versi ${platform.toUpperCase()}.`,
        'info'
      );
    }
  };

  const headingCls = isMobileLayout
    ? 'text-[14px] font-bold tracking-tight text-[var(--mref-ink)] mb-2'
    : isTabletLayout
      ? 'text-[15px] font-bold tracking-tight text-[var(--mref-ink)] mb-2.5'
      : 'text-[16px] font-bold tracking-tight text-[var(--mref-ink)] mb-3';
  const linkCls = isMobileLayout
    ? 'block text-left text-[13px] leading-[1.35] text-[var(--mref-ink)] opacity-85 hover:opacity-100 hover:underline underline-offset-4 transition-opacity cursor-pointer'
    : isTabletLayout
      ? 'block text-left text-[13.5px] leading-[1.35] text-[var(--mref-ink)] opacity-85 hover:opacity-100 hover:underline underline-offset-4 transition-opacity cursor-pointer'
      : 'block text-left text-[15px] leading-[1.35] text-[var(--mref-ink)] opacity-85 hover:opacity-100 hover:underline underline-offset-4 transition-opacity cursor-pointer whitespace-nowrap';

  const socialItems: Array<{
    id: string;
    label: string;
    icon: React.ReactNode;
    opacityCls?: string;
  }> = [
    {
      id: 'instagram',
      label: 'Instagram',
      icon: (
        <svg viewBox="0 0 24 24" className={isMobileLayout ? 'w-[26px] h-[26px]' : 'w-[32px] h-[32px]'} fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2.5" y="2.5" width="19" height="19" rx="5.2" />
          <circle cx="12" cy="12" r="4.3" />
          <circle cx="17.5" cy="6.5" r="1.15" fill="currentColor" stroke="none" />
        </svg>
      ),
    },
    {
      id: 'facebook',
      label: 'Facebook',
      icon: (
        <svg viewBox="0 0 24 24" className={isMobileLayout ? 'w-[26px] h-[26px] fill-current' : 'w-[32px] h-[32px] fill-current'} aria-hidden="true">
          <path d="M19.5 2h-15A2.5 2.5 0 0 0 2 4.5v15A2.5 2.5 0 0 0 4.5 22h7.6v-7.7H9.6v-3h2.5V9.1c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2 .08 2.3.12v2.66h-1.58c-1.24 0-1.48.59-1.48 1.45v1.87h2.96l-.39 3h-2.57V22h4.36a2.5 2.5 0 0 0 2.5-2.5v-15A2.5 2.5 0 0 0 19.5 2Z" />
        </svg>
      ),
    },
    {
      id: 'tiktok',
      label: 'TikTok',
      icon: (
        <svg viewBox="0 0 24 24" className={isMobileLayout ? 'w-[24px] h-[24px] fill-current' : 'w-[30px] h-[30px] fill-current'} aria-hidden="true">
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.34 0 .66.06.96.16V8.93a6.34 6.34 0 0 0-.96-.08A6.33 6.33 0 0 0 3.16 15.2a6.33 6.33 0 0 0 6.33 6.33 6.33 6.33 0 0 0 6.33-6.33V8.73a8.24 8.24 0 0 0 4.77 1.52V6.8a4.85 4.85 0 0 1-1-.11Z" />
        </svg>
      ),
    },
    {
      id: 'youtube',
      label: 'YouTube',
      opacityCls: 'opacity-80',
      icon: (
        <svg viewBox="0 0 28 24" className={isMobileLayout ? 'w-[29px] h-[24px] fill-current' : 'w-[36px] h-[30px] fill-current'} aria-hidden="true">
          <path d="M26.9 5.5a3.4 3.4 0 0 0-2.4-2.4C22.4 2.5 14 2.5 14 2.5s-8.4 0-10.5.6a3.4 3.4 0 0 0-2.4 2.4C.5 7.6.5 12 .5 12s0 4.4.6 6.5a3.4 3.4 0 0 0 2.4 2.4c2.1.6 10.5.6 10.5.6s8.4 0 10.5-.6a3.4 3.4 0 0 0 2.4-2.4c.6-2.1.6-6.5.6-6.5s0-4.4-.6-6.5ZM11.3 16V8l7 4-7 4Z" />
        </svg>
      ),
    },
  ];

  const osItems: Array<{
    id: InstallPlatform;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'windows',
      label: 'Windows',
      icon: (
        <svg viewBox="0 0 24 24" className={isMobileLayout ? 'w-[25px] h-[25px] fill-current' : 'w-[29px] h-[29px] fill-current'} aria-hidden="true">
          <path d="M2 3h9.2v8.2H2V3Zm10.8 0H22v8.2h-9.2V3ZM2 12.8h9.2V21H2v-8.2Zm10.8 0H22V21h-9.2v-8.2Z" />
        </svg>
      ),
    },
    {
      id: 'macos',
      label: 'macOS',
      icon: (
        <svg viewBox="0 0 24 24" className={isMobileLayout ? 'w-[26px] h-[26px]' : 'w-[30px] h-[30px]'} fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
          <rect x="2.5" y="2.5" width="19" height="19" rx="4.5" />
          <path d="M12.7 2.5C11 6.7 10.4 10 10.4 12.9h2.9c-.1 3.1.4 5.9 1.6 8.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M2.5 12.9V7a4.5 4.5 0 0 1 4.5-4.5h5.7C11 6.7 10.4 10 10.4 12.9H13c-.1 3.1.4 5.9 1.6 8.6H7a4.5 4.5 0 0 1-4.5-4.5v-4.1Z" fill="currentColor" stroke="none" opacity="0.92" />
          <rect x="7.1" y="7.8" width="1.7" height="3.1" rx="0.8" fill="var(--mref-surface)" stroke="none" />
          <rect x="15.3" y="7.8" width="1.7" height="3.1" rx="0.8" fill="currentColor" stroke="none" />
          <path d="M7.3 15.1c2.1 2.2 7.3 2.2 9.4 0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M7.3 15.1c1.1 1.1 2.4 1.6 3.7 1.7" stroke="var(--mref-surface)" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      ),
    },
    {
      id: 'ios',
      label: 'iOS',
      icon: (
        <svg viewBox="0 0 24 24" className={isMobileLayout ? 'w-[26px] h-[26px] fill-current' : 'w-[30px] h-[30px] fill-current'} aria-hidden="true">
          <path d="M16.36 12.82c-.02-2.25 1.84-3.34 1.92-3.39-1.05-1.53-2.68-1.74-3.25-1.76-1.37-.14-2.69.81-3.39.81-.7 0-1.78-.79-2.93-.77-1.5.02-2.89.88-3.66 2.23-1.57 2.72-.4 6.74 1.12 8.94.75 1.08 1.63 2.29 2.79 2.25 1.13-.05 1.56-.73 2.92-.73 1.36 0 1.75.73 2.93.71 1.22-.02 1.98-1.1 2.72-2.18.86-1.26 1.21-2.48 1.23-2.54-.03-.01-2.38-.92-2.4-3.57ZM14.12 6.23c.62-.76 1.04-1.81.92-2.86-.89.04-1.97.59-2.61 1.35-.57.66-1.07 1.73-.94 2.75.99.08 2.01-.49 2.63-1.24Z" />
        </svg>
      ),
    },
    {
      id: 'android',
      label: 'Android',
      icon: (
        <svg viewBox="0 0 24 24" className={isMobileLayout ? 'w-[26px] h-[26px] fill-current' : 'w-[30px] h-[30px] fill-current'} aria-hidden="true">
          <path d="M16.6 5.6l1.4-2.4a.5.5 0 0 0-.86-.5l-1.43 2.46a8.6 8.6 0 0 0-7.42 0L6.86 2.7a.5.5 0 0 0-.86.5l1.4 2.4A7.63 7.63 0 0 0 4 12h16a7.63 7.63 0 0 0-3.4-6.4ZM9.2 9.8a.9.9 0 1 1 0-1.8.9.9 0 0 1 0 1.8Zm5.6 0a.9.9 0 1 1 0-1.8.9.9 0 0 1 0 1.8ZM5 13.2v5.3A1.5 1.5 0 0 0 6.5 20H8v2.2a1.3 1.3 0 0 0 2.6 0V20h2.8v2.2a1.3 1.3 0 0 0 2.6 0V20h1.5a1.5 1.5 0 0 0 1.5-1.5v-5.3H5Zm-2.3 0A1.3 1.3 0 0 0 1.4 14.5v4a1.3 1.3 0 0 0 2.6 0v-4a1.3 1.3 0 0 0-1.3-1.3Zm18.6 0A1.3 1.3 0 0 0 20 14.5v4a1.3 1.3 0 0 0 2.6 0v-4a1.3 1.3 0 0 0-1.3-1.3Z" />
        </svg>
      ),
    },
  ];

  const brandBlock = (
    <div
      className={`flex flex-col ${
        isMobileLayout
          ? 'items-center text-center space-y-3.5'
          : isTabletLayout
            ? 'items-center text-center space-y-4 pb-6 border-b mref-hairline'
            : 'items-center text-center space-y-5'
      }`}
    >
      <button
        type="button"
        onClick={handleHome}
        aria-label={`Kembali ke atas ${resolvedAppName}`}
        className={`inline-flex items-stretch ${isMobileLayout ? 'gap-2.5' : 'gap-3.5'} group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9b0923]/60 rounded-xl`}
      >
        {resolvedAppLogoUrl ? (
          <img
            src={resolvedAppLogoUrl}
            alt={`Logo ${resolvedAppName}`}
            draggable={false}
            className={`${isMobileLayout ? 'w-12 h-12' : 'w-16 h-16'} object-contain rounded-xl shrink-0`}
          />
        ) : (
          <>
            <img
              src={RAMYA_LOGO_COLOR_SRC}
              alt={`Logo ${resolvedAppName}`}
              draggable={false}
              className={`mref-logo-color ${isMobileLayout ? 'h-12' : 'h-16'} w-auto object-contain shrink-0`}
            />
            <img
              src={RAMYA_LOGO_WHITE_SRC}
              alt={`Logo ${resolvedAppName}`}
              draggable={false}
              className={`mref-logo-white ${isMobileLayout ? 'h-12' : 'h-16'} w-auto object-contain shrink-0`}
            />
          </>
        )}
        <div className="flex flex-col justify-between text-left self-stretch py-[2px]">
          <div
            className={`font-sipram-brand ${
              isMobileLayout ? 'text-[26px]' : 'text-[34px]'
            } font-extrabold tracking-tight text-[var(--mref-ink)] leading-[0.88] whitespace-nowrap group-hover:opacity-80 transition-opacity`}
          >
            {resolvedAppName}
          </div>
          <div
            className={`${
              isMobileLayout ? 'text-[15px]' : 'text-[20px]'
            } font-normal tracking-tight text-[var(--mref-ink)] opacity-90 leading-[0.9] whitespace-nowrap`}
          >
            {resolvedOrgName}
          </div>
        </div>
      </button>

      <div className="space-y-2">
        <p className={`${isMobileLayout ? 'text-[12.5px]' : 'text-[13.5px]'} font-medium text-[var(--mref-ink)] opacity-90`}>
          Connect With Us
        </p>
        <div className="flex items-center justify-center gap-3.5">
          {socialItems.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-label={item.label}
              title={item.label}
              onClick={() =>
                onNotify?.(
                  `Tautan ${item.label} resmi ${resolvedOrgName} belum diatur oleh admin.`,
                  'info'
                )
              }
              className={`text-[var(--mref-ink)] hover:opacity-65 hover:scale-105 active:scale-95 transition-all cursor-pointer ${item.opacityCls || ''}`}
            >
              {item.icon}
            </button>
          ))}
        </div>
      </div>

      {!isMobileLayout && (
        <div className="text-[12.5px] leading-[1.45] text-[var(--mref-ink)] opacity-90 text-center pt-1 space-y-0.5">
          <p className="whitespace-nowrap">
            ©2026 <span className="font-sipram-brand">SIPRAM</span> DKR Selaawi, All Right Reserved
          </p>
          <p className="text-[11.5px] opacity-80 whitespace-nowrap">
            Developed by Anamsel Creative Studio
          </p>
        </div>
      )}
    </div>
  );

  const kategoriBlock = (
    <div className={isMobileLayout || isTabletLayout ? '' : 'pt-2'}>
      <h3 className={headingCls}>Kategori</h3>
      <ul className="space-y-1.5">
        <li>
          <button type="button" onClick={() => handleCategory('Semua', 'Semua')} className={linkCls}>
            Semua Berita
          </button>
        </li>
        <li>
          <button type="button" onClick={() => handleCategory('Kegiatan', 'Semua')} className={linkCls}>
            Kegiatan
          </button>
        </li>
        <li>
          <button type="button" onClick={() => handleCategory('Prestasi', 'Semua')} className={linkCls}>
            Prestasi
          </button>
        </li>
        <li>
          <button type="button" onClick={() => handleCategory('Pengumuman', 'Semua')} className={linkCls}>
            Pengumuman
          </button>
        </li>
      </ul>
      <ul className="space-y-1.5 mt-3">
        <li>
          <button type="button" onClick={() => handleCategory('Bakti Sosial', 'Semua')} className={linkCls}>
            Bakti Sosial
          </button>
        </li>
        <li>
          <button type="button" onClick={() => handleCategory('Semua', 'Kwartir')} className={linkCls}>
            Berita Kwartir Ranting
          </button>
        </li>
        <li>
          <button type="button" onClick={() => handleCategory('Semua', 'Ambalan')} className={linkCls}>
            Berita Ambalan
          </button>
        </li>
      </ul>
    </div>
  );

  const layananBlock = (
    <div className={isMobileLayout || isTabletLayout ? '' : 'pt-2'}>
      <h3 className={headingCls}>Layanan</h3>
      <ul className="space-y-1.5">
        <li>
          <button type="button" onClick={handleHome} className={linkCls}>
            Beranda Berita
          </button>
        </li>
        {onOpenAgendaTab && (
          <li>
            <button type="button" onClick={onOpenAgendaTab} className={linkCls}>
              Agenda Kegiatan
            </button>
          </li>
        )}
        {onOpenLeaderboardTab && (
          <li>
            <button type="button" onClick={onOpenLeaderboardTab} className={linkCls}>
              Papan Peringkat
            </button>
          </li>
        )}
      </ul>
      {(onOpenDirectory || onOpenAchievements || onOpenAspirasi) && (
        <ul className="space-y-1.5 mt-3">
          {onOpenDirectory && (
            <li>
              <button type="button" onClick={onOpenDirectory} className={linkCls}>
                Direktori Anggota
              </button>
            </li>
          )}
          {onOpenAchievements && (
            <li>
              <button type="button" onClick={onOpenAchievements} className={linkCls}>
                Pencapaian &amp; Misi
              </button>
            </li>
          )}
          {onOpenAspirasi && (
            <li>
              <button type="button" onClick={onOpenAspirasi} className={linkCls}>
                Izin &amp; Aspirasi
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );

  const informasiBlock = (
    <div className={isMobileLayout || isTabletLayout ? '' : 'pt-2'}>
      <h3 className={headingCls}>Informasi</h3>
      <ul className={isMobileLayout ? 'grid grid-cols-2 gap-x-4 gap-y-1.5' : 'space-y-1.5'}>
        <li>
          <button
            type="button"
            onClick={() => {
              if (onOpenAbout) {
                onOpenAbout();
              } else {
                onNotify?.(
                  `${resolvedAppName} merupakan platform informasi dan manajemen kegiatan ${resolvedOrgName}.`,
                  'info'
                );
              }
            }}
            className={linkCls}
          >
            Tentang Aplikasi
          </button>
        </li>
        <li>
          <a href={`mailto:${resolvedEmail}`} className={linkCls}>
            Kontak Email
          </a>
        </li>
        <li>
          <button
            type="button"
            onClick={() =>
              onNotify?.(
                'Data keanggotaan dilindungi dan hanya digunakan untuk kebutuhan internal organisasi.',
                'info'
              )
            }
            className={linkCls}
          >
            Kebijakan Privasi
          </button>
        </li>
        <li>
          <button
            type="button"
            onClick={() =>
              onNotify?.(
                'Gunakan aplikasi sesuai pedoman resmi dan tata tertib Gerakan Pramuka.',
                'info'
              )
            }
            className={linkCls}
          >
            Syarat &amp; Ketentuan
          </button>
        </li>
        <li>
          <button
            type="button"
            onClick={() =>
              onNotify?.(
                `Butuh bantuan? Hubungi pengurus melalui email ${resolvedEmail}.`,
                'info'
              )
            }
            className={linkCls}
          >
            Pusat Bantuan
          </button>
        </li>
      </ul>

      <div className={`${isMobileLayout ? 'mt-5 pt-4 border-t mref-hairline flex flex-col items-center text-center' : 'mt-5'} space-y-2.5`}>
        <p className={`${isMobileLayout ? 'text-[12.5px]' : 'text-[13.5px]'} font-medium text-[var(--mref-ink)] opacity-90`}>
          Download Aplikasi <span className="font-sipram-brand">{resolvedAppName}</span>
        </p>
        <div className={`flex items-center ${isMobileLayout ? 'justify-center gap-4' : 'gap-3.5'}`}>
          {osItems.map((os) => (
            <button
              key={os.id}
              type="button"
              aria-label={`Download untuk ${os.label}`}
              title={`Download untuk ${os.label}`}
              onClick={() => handleDownload(os.id)}
              className="text-[var(--mref-ink)] hover:opacity-65 hover:scale-105 active:scale-95 transition-all cursor-pointer"
            >
              {os.icon}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <footer
      ref={footerRef}
      className={`mt-10 relative left-1/2 -translate-x-1/2 w-[100cqw] overflow-hidden bg-[var(--mref-surface)] [backdrop-filter:var(--mref-glass-blur)] [-webkit-backdrop-filter:var(--mref-glass-blur)] text-[var(--mref-ink)] no-print ${
        isDesktopPreview
          ? '-mb-[calc(7rem+env(safe-area-inset-bottom,0px))] lg:-mb-10 pt-8 lg:pt-12 pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))] lg:pb-10'
          : '-mb-[calc(7rem+env(safe-area-inset-bottom,0px))] pt-7 pb-[calc(6.5rem+env(safe-area-inset-bottom,0px))]'
      }`}
    >
      <div className={`w-full max-w-[1220px] mx-auto ${isMobileLayout ? 'px-5' : 'px-7 lg:px-10'}`}>
        {isMobileLayout ? (
          <div className="space-y-6">
            {brandBlock}
            <div className="grid grid-cols-2 gap-x-5 gap-y-6 pt-5 border-t mref-hairline">
              {kategoriBlock}
              {layananBlock}
            </div>
            <div className="pt-5 border-t mref-hairline">{informasiBlock}</div>
            <div className="text-[11.5px] leading-[1.45] text-[var(--mref-ink)] opacity-85 text-center pt-4 border-t mref-hairline space-y-0.5">
              <p>
                ©2026 <span className="font-sipram-brand">SIPRAM</span> DKR Selaawi, All Right Reserved
              </p>
              <p className="text-[11px] opacity-80">Developed by Anamsel Creative Studio</p>
            </div>
          </div>
        ) : isTabletLayout ? (
          <div className="space-y-6">
            {brandBlock}
            <div className="grid grid-cols-3 gap-x-6 gap-y-6 items-start">
              {kategoriBlock}
              {layananBlock}
              {informasiBlock}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-[minmax(280px,1.3fr)_minmax(180px,0.95fr)_minmax(160px,0.85fr)_minmax(215px,1.05fr)] gap-x-7 xl:gap-x-10 items-start">
            {brandBlock}
            {kategoriBlock}
            {layananBlock}
            {informasiBlock}
          </div>
        )}
      </div>
    </footer>
  );
};
