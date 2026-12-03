import React, { useState } from 'react';
import { GraduationCap } from 'lucide-react';

interface BrandMarkProps {
  variant?: 'dark' | 'light';
}

export const BrandMark: React.FC<BrandMarkProps> = ({ variant = 'dark' }) => {
  const isLightText = variant === 'light';
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#0077F5] text-white shadow-sm shadow-[#0077F5]/30 shrink-0">
        <GraduationCap className="h-5 w-5" strokeWidth={2.2} />
      </span>
      <span
        className={`font-display text-xl font-bold tracking-tight ${
          isLightText ? 'text-white' : 'text-[#12151C] dark:text-white'
        }`}
      >
        DevNix<span className="text-[#0077F5]">Edu</span>
      </span>
    </span>
  );
};

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = '',
  fallbackTitle = 'DevNixEdu Platform',
}) => {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#12151C] text-white p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="h-11 w-11 rounded-xl bg-[#0077F5]/20 flex items-center justify-center text-[#0077F5] mb-3">
          <GraduationCap className="h-6 w-6" />
        </div>
        <span className="text-sm font-semibold text-white/90">{fallbackTitle}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
};

interface DevNixProLinkProps {
  className?: string;
  children?: React.ReactNode;
}

export const DEVNIX_PRO_URL = 'https://devnixpro.com';
export const DEVNIX_PRO_TEAM_URL = 'https://devnixpro.com/team';

export const DevNixProLink: React.FC<DevNixProLinkProps> = ({
  className = 'font-semibold text-[#0077F5] hover:underline underline-offset-4 transition-colors',
  children = 'DevNix Pro',
}) => (
  <a
    href={DEVNIX_PRO_URL}
    target="_blank"
    rel="noopener noreferrer"
    className={className}
  >
    {children}
  </a>
);
