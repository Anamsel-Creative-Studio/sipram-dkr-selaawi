import React from 'react';
import { RAMYA_LOGO_COLOR_SRC, RAMYA_LOGO_WHITE_SRC } from '../RamyaLogo';

interface MemberBrandHeadingProps {
  appName?: string;
  appLogoUrl?: string;
  orgName?: string;
  className?: string;
}

export const MemberBrandHeading: React.FC<MemberBrandHeadingProps> = ({
  appName,
  appLogoUrl,
  orgName,
  className = '',
}) => {
  const resolvedAppName = (appName || '').trim() || 'SIPRAM';
  const resolvedLogoUrl = (appLogoUrl || '').trim();
  const rawOrgName = (orgName || '').trim();
  const resolvedOrgName =
    !rawOrgName || rawOrgName.toLowerCase() === 'gugus depan 01.045 - 01.046'
      ? 'DKR Selaawi'
      : rawOrgName;

  return (
    <h1 className={`inline-flex items-stretch gap-2 min-w-0 ${className}`}>
      {resolvedLogoUrl ? (
        <img
          src={resolvedLogoUrl}
          alt={`Logo ${resolvedAppName}`}
          draggable={false}
          className="h-[32px] sm:h-[36px] w-auto max-w-[36px] object-contain rounded-lg shrink-0"
        />
      ) : (
        <>
          <img
            src={RAMYA_LOGO_COLOR_SRC}
            alt={`Logo ${resolvedAppName}`}
            draggable={false}
            className="mref-logo-color h-[32px] sm:h-[36px] w-auto object-contain shrink-0"
          />
          <img
            src={RAMYA_LOGO_WHITE_SRC}
            alt={`Logo ${resolvedAppName}`}
            draggable={false}
            className="mref-logo-white h-[32px] sm:h-[36px] w-auto object-contain shrink-0"
          />
        </>
      )}
      <span className="flex flex-col justify-between text-left min-w-0 self-stretch py-[1px]">
        <span className="font-sipram-brand text-[17px] sm:text-[19px] font-extrabold tracking-tight mref-ink leading-[0.88] whitespace-nowrap truncate">
          {resolvedAppName}
        </span>
        <span className="text-[10.5px] sm:text-[11.5px] font-normal tracking-tight mref-ink opacity-90 leading-[0.9] whitespace-nowrap truncate">
          {resolvedOrgName}
        </span>
      </span>
    </h1>
  );
};
