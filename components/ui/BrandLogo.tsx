'use client';

import React from 'react';

export const AUTHORITATIVE_FR8X_LOGO_SRC = '/ART/LOGOS/fr8x.svg';
export const AUTHORITATIVE_FR8X_LOGO_FALLBACK_SRC = '/ART/LOGOS/logo_primary.svg';

interface BrandLogoProps {
  size?: number;
  alt?: string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Authoritative FR8X Brand Logo component.
 * Consolidates all headers, loading screens, policy docs, and auth surfaces
 * onto the approved SVG vector mark with consistent aspect ratio and fallback.
 */
export function BrandLogo({
  size = 28,
  alt = 'FR8X',
  className,
  style,
}: BrandLogoProps) {
  return (
    <img
      src={AUTHORITATIVE_FR8X_LOGO_SRC}
      alt={alt}
      width={size}
      height={size}
      className={className}
      onError={(e) => {
        const img = e.currentTarget as HTMLImageElement;
        if (!img.dataset.fallbackApplied) {
          img.dataset.fallbackApplied = '1';
          img.src = AUTHORITATIVE_FR8X_LOGO_FALLBACK_SRC;
        }
      }}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        objectFit: 'contain',
        objectPosition: 'center',
        display: 'block',
        flexShrink: 0,
        ...style,
      }}
    />
  );
}
