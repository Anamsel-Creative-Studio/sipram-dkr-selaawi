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
