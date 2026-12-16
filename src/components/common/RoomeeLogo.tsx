import React, { useEffect, useState } from 'react';
import { isSafeLogoUrl, usePlatformSettings } from '../../context/PlatformSettingsContext.tsx';

export interface RoomeeLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: string;
  showSubtitle?: boolean;
}

export const RoomeeLogo: React.FC<RoomeeLogoProps> = ({
  className = '',
  size = 'md',
  variant,
}) => {
  const { brand } = usePlatformSettings();
  const [logoImgFailed, setLogoImgFailed] = useState(false);

  useEffect(() => {
    setLogoImgFailed(false);
  }, [brand.logoUrl]);

  const sizeConfig = {
    sm: { box: 'w-8 h-8 rounded-[12px]', icon: 'w-[18px] h-[18px]', text: 'text-[17px]' },
    md: { box: 'w-9 h-9 rounded-[13px]', icon: 'w-5 h-5', text: 'text-xl' },
    lg: { box: 'w-11 h-11 rounded-[15px]', icon: 'w-6 h-6', text: 'text-2xl' },
    xl: { box: 'w-14 h-14 rounded-[19px]', icon: 'w-8 h-8', text: 'text-3xl' },
  };
  const cfg = sizeConfig[size] || sizeConfig.md;

  const displayName = (brand.platformName || 'Roomee').trim();
  const displayWordmark =
    displayName.toLowerCase() === 'roomee' ? 'Roomee' : displayName;
  const hasCustomLogo = !logoImgFailed && isSafeLogoUrl(brand.logoUrl);
  const isDarkVariant = variant === 'dark';
  const accentDotColor =
    !brand.accentColor || brand.accentColor.toLowerCase() === '#14b8a6'
      ? '#2DD4BF'
      : brand.accentColor;

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <div
        className={`${cfg.box} text-white flex items-center justify-center shadow-sm ring-1 ring-inset ring-white/15 overflow-hidden shrink-0`}
        style={{
          background: brand.primaryColor && brand.primaryColor.toLowerCase() !== '#0f766e'
            ? brand.primaryColor
            : 'linear-gradient(145deg, #0D8A7E 0%, #0B6B62 100%)',
        }}
      >
        {hasCustomLogo ? (
          <img
            src={brand.logoUrl}
            alt={displayName}
            className="w-full h-full object-cover"
            onError={() => setLogoImgFailed(true)}
          />
        ) : (
          <svg
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
            className={cfg.icon}
          >
            <path d="M12 4.25L3.25 11.75h2.25V19.5h4.5v-4.25h4v4.25h4.5v-7.75h2.25L12 4.25z" />
          </svg>
        )}
      </div>
      <span
        className={`font-extrabold tracking-tight leading-none ${
          isDarkVariant ? 'text-white' : 'text-slate-900 dark:text-white'
        } ${cfg.text}`}
      >
        {displayWordmark}
        <span style={{ color: accentDotColor }}>.</span>
      </span>
    </div>
  );
};
