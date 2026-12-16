import type { ReactNode } from 'react';
import { House } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLang } from '../../site/lang.ts';
import banner from '../../assets/dua-banner.webp';
import bannerRtl from '../../assets/dua-banner-rtl.webp';

const GOLD = 'bg-gradient-to-b from-[#FDE68A] to-[#E0A82E] bg-clip-text text-transparent';

/** The banner of the designed section pages: lantern and Quran at the start, the mosque at dusk at the end. */
export function SectionBanner({ crumb, en, ar, subtitle, art, badge }: { /** Stands at the far end, from tablets up. */ badge?: ReactNode; /** Another picture: [left to right, right to left]. */ art?: [string, string]; crumb: string; en: [string, string]; ar: [string, string]; subtitle: string }) {
  const { rtl, lang } = useLang();
  return (
    <section className="relative overflow-hidden border-b border-[#D4AF6A]/30 bg-[#04101A]">
      <img src={(art ?? [banner, bannerRtl])[rtl ? 1 : 0]} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover object-[78%_50%] xl:object-left rtl:object-[22%_50%] rtl:xl:object-right" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#04101A] via-[#04101A]/70 to-transparent rtl:bg-gradient-to-l xl:hidden" />
      <div className="relative flex min-h-[142px] items-center px-4 py-3 sm:px-8 xl:min-h-[max(142px,9.3vw)] xl:ps-[21.5%] rtl:xl:ps-[max(21.5%,345px)]">
        <div>
          <nav aria-label="Breadcrumb" className="mb-1 flex items-center gap-1.5 text-sm text-white">
            <Link to="/" className="inline-flex items-center gap-1.5 hover:text-[#F5D27A]">
              <House className="h-4 w-4" aria-hidden="true" /> Home
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[#FACC15]">{crumb}</span>
          </nav>
          <h1 data-no-translate className={`font-bold leading-tight text-white ${lang === 'ar' ? 'py-1 font-quran text-[34px] sm:text-[44px]' : 'font-serif text-[34px] sm:text-[42px]'}`}>
            {lang === 'ar' ? ar[0] : en[0]}{' '}
            <span className={/[؀-ۿ]/.test(en[1]) ? GOLD + ' font-quran text-[0.85em]' : GOLD}>{lang === 'ar' ? ar[1] : en[1]}</span>
          </h1>
          <p className="mt-1 max-w-[360px] text-[15px] leading-snug text-[#F1F5F9] [text-shadow:0_1px_8px_rgba(0,0,0,0.8)] sm:text-base">{subtitle}</p>
        </div>
        {badge && <div className="absolute bottom-4 end-[3.5%] hidden md:block">{badge}</div>}
      </div>
    </section>
  );
}

/** Player controls shared by the section pages. */
export const CTL = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white transition hover:bg-white/10';
export const THUMB = '[&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4';
export const track = (part: number) => ({ background: `linear-gradient(to right, #22C55E ${part * 100}%, rgba(255,255,255,0.2) 0)` });
