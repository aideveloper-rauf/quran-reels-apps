/**
 * Quran Studio brand (see .doc/brand). The wordmark is the original logo with its black backdrop
 * keyed to transparency, so it sits on any dark surface; the mark is the emblem alone.
 */
export const BRAND_NAME = 'Quran Studio';
export const BRAND_TAGLINE = 'Read • Listen • Create • Edit';

interface BrandLogoProps {
  /** 'full' = emblem + "Quran Studio" + tagline; 'mark' = emblem only. */
  variant?: 'full' | 'mark';
  className?: string;
}

export function BrandLogo({ variant = 'full', className = '' }: BrandLogoProps) {
  if (variant === 'mark') {
    return <img src="/brand/quran-studio-mark.webp" alt={BRAND_NAME} width={256} height={256} className={`object-contain ${className}`} decoding="async" />;
  }
  return (
    <img
      src="/brand/quran-studio-logo-sm.webp"
      srcSet="/brand/quran-studio-logo-sm.webp 480w, /brand/quran-studio-logo.webp 960w"
      sizes="(min-width: 640px) 200px, 150px"
      alt={`${BRAND_NAME} — ${BRAND_TAGLINE}`}
      width={480}
      height={154}
      className={`w-auto object-contain ${className}`}
      decoding="async"
    />
  );
}
