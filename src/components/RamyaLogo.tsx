import React from 'react';

interface RamyaLogoProps {
  alt?: string;
  className?: string;
}

export const RAMYA_LOGO_COLOR_SRC = '/logo-ramya-color.png';
export const RAMYA_LOGO_WHITE_SRC = '/logo-ramya-white.png';

/**
 * Displays the Ramya Ratgata Selaawi shield logo:
 * - Light mode: full-color emblem with transparent outer background and preserved white interior.
 * - Dark mode: crisp full-white monochrome emblem with transparent interior.
 */
export const RamyaLogo: React.FC<RamyaLogoProps> = ({
  alt = 'Logo Ramya Ratgata Selaawi',
  className = 'h-9 w-auto object-contain shrink-0',
}) => (
  <>
    <img
      src={RAMYA_LOGO_COLOR_SRC}
      alt={alt}
      draggable={false}
      className={`ramya-logo-color ${className}`}
    />
    <img
      src={RAMYA_LOGO_WHITE_SRC}
      alt={alt}
      draggable={false}
      className={`ramya-logo-white ${className}`}
    />
  </>
);

interface ShinyAppLogoProps {
  logoUrl?: string;
  alt?: string;
  sizeClass?: string;
  variant?: 'plain' | 'tile';
  appName?: string;
  subtitle?: string;
  showProgressBar?: boolean;
}

/**
 * Gleaming logo component for loading/launch transitions in both WebApp and Aplikasi Anggota.
 * - variant='tile': full-white rounded app icon tile with diagonal liquid sheen & progress bar
 * - variant='plain': borderless, background-free gleaming emblem
 */
export const ShinyAppLogo: React.FC<ShinyAppLogoProps> = ({
  logoUrl,
  alt = 'Logo SIPRAM',
  sizeClass = 'h-20 sm:h-24 w-auto',
  variant = 'plain',
  appName,
  subtitle,
  showProgressBar = false,
}) => {
  const cleanUrl = (logoUrl || '').trim();
  const canMaskCustomUrl =
    Boolean(cleanUrl) &&
    (cleanUrl.startsWith('/') ||
      cleanUrl.startsWith('data:') ||
      cleanUrl.startsWith('blob:'));

  if (variant === 'tile') {
    const imgSrc = cleanUrl || RAMYA_LOGO_COLOR_SRC;
    const canMask = !cleanUrl || canMaskCustomUrl;
    return (
      <div className="flex flex-col items-center justify-center gap-5 select-none">
        <div className="sipram-splash-tile relative w-28 h-28 sm:w-32 sm:h-32 rounded-[30px] bg-white flex items-center justify-center p-4 overflow-hidden">
          <div className="relative w-full h-full flex items-center justify-center">
            <img
              src={imgSrc}
              alt={alt}
              draggable={false}
              className="w-full h-full object-contain"
            />
            {canMask && (
              <span
                aria-hidden="true"
                className="logo-gleam-sweep"
                style={{
                  WebkitMaskImage: `url(${imgSrc})`,
                  maskImage: `url(${imgSrc})`,
                  WebkitMaskSize: 'contain',
                  maskSize: 'contain',
                  WebkitMaskRepeat: 'no-repeat',
                  maskRepeat: 'no-repeat',
                  WebkitMaskPosition: 'center',
                  maskPosition: 'center',
                }}
              />
            )}
          </div>
          <span aria-hidden="true" className="sipram-tile-sheen" />
        </div>
        {(appName || subtitle || showProgressBar) && (
          <div className="flex flex-col items-center text-center gap-1.5">
            {appName && (
              <span className="text-base sm:text-lg font-extrabold tracking-[0.18em] sipram-splash-title">
                {appName}
              </span>
            )}
            {subtitle && (
              <span className="text-xs font-medium tracking-wide sipram-splash-sub">
                {subtitle}
              </span>
            )}
            {showProgressBar && (
              <div className="sipram-splash-bar mt-1" aria-hidden="true">
                <span className="sipram-splash-bar-fill" />
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  if (cleanUrl) {
    return (
      <div className="relative inline-flex items-center justify-center select-none bg-transparent">
        <img
          src={cleanUrl}
          alt={alt}
          draggable={false}
          className={`${sizeClass} object-contain logo-gleam-img`}
        />
        {canMaskCustomUrl && (
          <span
            aria-hidden="true"
            className="logo-gleam-sweep"
            style={{
              WebkitMaskImage: `url(${cleanUrl})`,
              maskImage: `url(${cleanUrl})`,
              WebkitMaskSize: 'contain',
              maskSize: 'contain',
              WebkitMaskRepeat: 'no-repeat',
              maskRepeat: 'no-repeat',
              WebkitMaskPosition: 'center',
              maskPosition: 'center',
            }}
          />
        )}
      </div>
    );
  }

  return (
    <div className="relative inline-flex items-center justify-center select-none bg-transparent">
      <div className="ramya-logo-color relative inline-flex items-center justify-center">
        <img
          src={RAMYA_LOGO_COLOR_SRC}
          alt={alt}
          draggable={false}
          className={`${sizeClass} object-contain logo-gleam-img-light`}
        />
        <span aria-hidden="true" className="logo-gleam-sweep logo-gleam-mask-color" />
      </div>
      <div className="ramya-logo-white relative inline-flex items-center justify-center">
        <img
          src={RAMYA_LOGO_WHITE_SRC}
          alt={alt}
          draggable={false}
          className={`${sizeClass} object-contain logo-gleam-img-dark`}
        />
        <span aria-hidden="true" className="logo-gleam-sweep logo-gleam-mask-white" />
      </div>
    </div>
  );
};
