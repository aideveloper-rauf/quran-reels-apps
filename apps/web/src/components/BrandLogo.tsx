/**
 * Quran Studio brand (see .doc/brand). The wordmark is the original logo with its black backdrop
 * keyed to transparency, so it sits on any dark surface; the mark is the emblem alone.
 */
export const BRAND_NAME = 'Quran Studio';
export const BRAND_TAGLINE = 'Quran • Learn • Listen • Live';

interface BrandLogoProps {
  /** 'full' = emblem + "Quran Studio" + tagline; 'mark' = emblem only. */
  variant?: 'full' | 'mark';
  className?: string;
}

export function BrandLogo({ variant = 'full', className = '' }: BrandLogoProps) {
  if (variant === 'mark') {
    return <img src="/brand/quran-studio-mark.webp" alt={BRAND_NAME} width={256} height={256} className={`object-contain ${className}`} decoding="async" />;
  }
  // One logo everywhere (design 28): the emblem, "Quran Studio", and the tagline underneath.
  return (
    <span role="img" aria-label={`${BRAND_NAME} — ${BRAND_TAGLINE}`} className={`inline-flex items-center gap-2.5 ${className}`}>
      <img src="/brand/quran-studio-mark.webp" alt="" aria-hidden="true" width={256} height={256} className="h-full w-auto object-contain" decoding="async" />
      <span className="flex flex-col leading-none" aria-hidden="true">
        <span className="whitespace-nowrap text-[22px] font-bold tracking-tight text-white">
          Quran <span className="text-[#E9C46A]">Studio</span>
        </span>
        <span className="mt-1 whitespace-nowrap text-[11px] font-medium tracking-wide text-[#C8D2DC]">{BRAND_TAGLINE}</span>
      </span>
    </span>
  );
}
