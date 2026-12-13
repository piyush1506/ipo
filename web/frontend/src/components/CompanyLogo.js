'use client';

import { useState, useMemo } from 'react';
import { getBrandPalette } from '../lib/ipoData';

const failedLogoKeys = new Set();

function getInitials(companyName = '', symbol = '') {
  const cleanSymbol = String(symbol || '').trim();
  if (cleanSymbol && cleanSymbol.length <= 4) {
    return cleanSymbol.toUpperCase();
  }
  const words = String(companyName || '')
    .replace(/\b(ipo|limited|ltd|pvt|private)\b\.?/gi, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return cleanSymbol ? cleanSymbol.slice(0, 3).toUpperCase() : 'IPO';
}

export default function CompanyLogo({
  companyName = '',
  symbol = '',
  logoUrl = '',
  size = 40,
  className = '',
  roundedClass = 'rounded-xl',
}) {
  const cleanName = String(companyName || '').trim();
  const cleanSymbol = String(symbol || '').trim();
  const cacheKey = `${cleanName}|${cleanSymbol}`.toLowerCase();

  const src = useMemo(() => {
    const explicit = String(logoUrl || '').trim();
    if (/^https?:\/\//i.test(explicit)) return explicit;
    if (cleanName.length < 2) return '';
    const params = new URLSearchParams({ companyName: cleanName });
    if (cleanSymbol) params.set('symbol', cleanSymbol);
    return `/api/company-logo?${params.toString()}`;
  }, [logoUrl, cleanName, cleanSymbol]);

  const [hasError, setHasError] = useState(() => !src || failedLogoKeys.has(cacheKey));
  const palette = getBrandPalette(cleanName || cleanSymbol);
  const initials = getInitials(cleanName, cleanSymbol);
  const fontSize = size >= 48 ? 'text-xs' : size >= 36 ? 'text-[11px]' : 'text-[10px]';

  if (!src || hasError) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center border font-bold tracking-wide shadow-2xs select-none ${roundedClass} ${fontSize} ${className}`}
        style={{
          width: size,
          height: size,
          backgroundColor: palette.bg,
          borderColor: palette.border,
          color: palette.text,
        }}
        aria-hidden="true"
      >
        {initials}
      </div>
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden border border-slate-200/90 bg-white p-1 shadow-2xs ${roundedClass} ${className}`}
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={`${cleanName || cleanSymbol} logo`}
        width={size - 8}
        height={size - 8}
        loading="lazy"
        decoding="async"
        className="h-full w-full object-contain"
        onError={() => {
          failedLogoKeys.add(cacheKey);
          setHasError(true);
        }}
      />
    </div>
  );
}
