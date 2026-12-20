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
}

/**
 * Borderless, background-free gleaming logo for loading/entry transitions
 * in both WebApp and Aplikasi Anggota.
 */
export const ShinyAppLogo: React.FC<ShinyAppLogoProps> = ({
  logoUrl,
  alt = 'Logo SIPRAM',
  sizeClass = 'h-20 sm:h-24 w-auto',
}) => {
  const cleanUrl = (logoUrl || '').trim();
  const canMaskCustomUrl =
    Boolean(cleanUrl) &&
    (cleanUrl.startsWith('/') ||
      cleanUrl.startsWith('data:') ||
      cleanUrl.startsWith('blob:'));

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

