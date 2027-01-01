/** Shared parts of the phone app screens: header, picture, pills, cards, rows, sheet, gold button. */
import { PageText } from '../site/PageText.tsx';
import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Check, ChevronRight, Play, Search, X, type LucideIcon } from 'lucide-react';
import { BrandLogo } from '../BrandLogo.tsx';
import { SiteHeader } from '../site/SiteHeader.tsx';
import { MobileTabBar, useIsMobile, type MobileTab } from '../mobile/MobileTabBar.tsx';
import { useSession } from '../../site/session.ts';
import { useLang } from '../../site/lang.ts';
import { TOP_BAR, TOP_BAR_ON, useBack, useScrolled } from '../../site/back.ts';

export type Two = [en: string, ar: string];
export function useSay() {
  const { lang, rtl } = useLang();
  const ar = lang === 'ar';
  return { ar, rtl, lang, say: (t: Two) => t[ar ? 1 : 0] };
}

export const CARD = 'rounded-2xl border border-[color:var(--ap-line)] bg-gradient-to-b from-[var(--ap-c1)] to-[var(--ap-c2)]';
export const GOLD_CARD = 'rounded-2xl border border-[#B8923F]/70 bg-gradient-to-b from-[var(--ap-c1)] to-[var(--ap-c2)]';
export const ON = 'border-[color:var(--ap-on)] bg-gradient-to-b from-[var(--ap-on1)] to-[var(--ap-on2)] text-white shadow-[0_0_16px_var(--ap-glow)]';
export const ROUND = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[var(--ap-c1)] text-white active:scale-95';
export const GOLD = 'flex h-[54px] w-full items-center justify-center gap-2.5 rounded-full bg-gradient-to-b from-[#FFE27A] to-[#E5A11A] text-[17px] font-bold text-[#1A1405] shadow-[0_0_24px_rgba(250,204,21,0.3)] active:scale-[0.98] disabled:opacity-50';
export const FIELD = 'h-12 w-full rounded-xl border border-white/15 bg-black/25 px-3 text-[16px] text-white outline-none focus:border-[color:var(--ap-on)] [&>option]:bg-[#06201B]';

export function Header({ title, sub, right, onBack, back, logo }: { /** Our logo above the title. */ logo?: boolean; title: string; sub?: ReactNode; right?: ReactNode; onBack?: () => void; /** Where the arrow goes when this screen was opened by its address. */ back?: string }) {
  const { say } = useSay();
  const go = useBack(back, onBack);
  const scrolled = useScrolled();
  return (
    <header className={`flex items-center gap-2 px-4 pb-2.5 pt-[max(10px,env(safe-area-inset-top))] ${TOP_BAR} ${scrolled ? TOP_BAR_ON : ''}`}>
      <button type="button" onClick={go} aria-label={say(['Back', 'رجوع'])} className="-ms-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white active:bg-white/10">
        <ArrowLeft className="h-6 w-6" aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-1 text-center">
        {logo && (
          <p dir="ltr" className="mb-0.5 flex items-center justify-center gap-1.5 text-[15px] font-bold leading-none text-white">
            <BrandLogo variant="mark" className="h-[26px] w-[26px]" /> Quran <span className="-ms-0.5 text-[#E9C46A]">Studio</span>
          </p>
        )}
        <h1 className={`truncate font-bold leading-tight text-white ${title.length > 22 ? 'text-[16.5px] tracking-tight' : 'text-[20px]'}`}>{title}</h1>
        {sub && <p className="truncate text-[14px] text-[#CFDDD8]">{sub}</p>}
      </div>
      <div className="flex min-w-11 shrink-0 justify-end gap-1.5">{right}</div>
    </header>
  );
}

/** A whole screen of its own address: on a computer the same screen stands in the middle under the site's menu. */
export function Screen({ tab, children, header }: { tab: MobileTab; header: ReactNode; children: ReactNode }) {
  const mobile = useIsMobile();
  const { user } = useSession();
  return (
    <div data-no-translate className="min-h-screen bg-[var(--ap-bg)] pb-[calc(92px+env(safe-area-inset-bottom))] text-[#F5F1E8] [background-image:radial-gradient(600px_380px_at_50%_0%,var(--ap-glow),transparent_70%)] md:pb-16">
      {!mobile && (
        <div data-no-translate={undefined}>
          <SiteHeader isAuthenticated={Boolean(user)} />
        </div>
      )}
      <main className="mx-auto w-full max-w-[640px] md:pt-5">
        {header}
        {/* Room for what is still loading, so the words below do not jump. */}
        <div className="min-h-[78dvh] px-4">{children}</div>
        <PageText />
      </main>
      {mobile && <MobileTabBar active={tab} />}
    </div>
  );
}

/** Picture at the top that melts into the page. */
export function Hero({ src, children, className = 'h-[150px]', at }: { src: string; children?: ReactNode; className?: string; /** Which part of the picture is kept. */ at?: string }) {
  return (
    <div className={`relative -mx-4 mb-3 overflow-hidden ${className}`}>
      <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover [mask-image:linear-gradient(black_62%,transparent)]" style={{ objectPosition: at }} />
      {children}
    </div>
  );
}

export function Pills<K extends string>({ items, value, onChange, label }: { items: Array<[K, string, LucideIcon?]>; value: K; onChange: (k: K) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
      {items.map(([k, text, Icon]) => (
        <button key={k} type="button" role="tab" aria-selected={k === value} onClick={() => onChange(k)} className={`flex h-11 min-w-fit flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-[14.5px] font-semibold ${k === value ? ON : 'border-[color:var(--ap-line)] bg-[var(--ap-c2)] text-[#E3ECE9]'}`}>
          {Icon && <Icon className="h-4 w-4" aria-hidden="true" />} {text}
        </button>
      ))}
    </div>
  );
}

/** Tabs as square tiles with a picture sign, as many as `cols` in a line. */
export function Tiles<K extends string>({ items, value, onChange, label, cols = 4 }: { items: Array<[K, string, LucideIcon, ReactNode?]>; value: K | null; onChange: (k: K) => void; label: string; cols?: 3 | 4 | 5 }) {
  return (
    <div role="group" aria-label={label} className={`mb-3 grid ${cols === 3 ? 'grid-cols-3 gap-2.5' : cols === 4 ? 'grid-cols-4 gap-2.5' : 'grid-cols-5 gap-1.5'}`}>
      {items.map(([k, text, Icon, extra]) => (
        <button key={k} type="button" aria-pressed={k === value} onClick={() => onChange(k)} className={`flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-2xl border px-1 py-2 text-center font-medium leading-tight text-white active:scale-[0.97] ${cols === 3 ? 'text-[13.5px]' : 'text-[12.5px] tracking-tight'} ${k === value ? ON : 'border-[color:var(--ap-line)] bg-gradient-to-b from-[var(--ap-c1)] to-[var(--ap-c2)]'}`}>
          <Icon className="h-7 w-7 shrink-0 text-[#FACC15]" strokeWidth={1.7} aria-hidden="true" />
          <span>{text}</span>
          {extra !== undefined && <span className="text-[13px] tabular-nums text-[#D5E2DE]">{extra}</span>}
        </button>
      ))}
    </div>
  );
}
/** The magnifying glass of the header. */
export const SearchLink = ({ to = '/search' }: { to?: string }) => {
  const { say } = useSay();
  return (
    <Link to={to} aria-label={say(['Search', 'بحث'])} className={ROUND}>
      <Search className="h-5 w-5" aria-hidden="true" />
    </Link>
  );
};

/** "Free for everyone", as on the app designs. */
export const Free = ({ children }: { children?: ReactNode }) => {
  const { say } = useSay();
  return (
    <p className="mx-auto -mt-1 mb-3 flex w-fit items-center gap-2 rounded-full border border-[color:var(--ap-on)] bg-[var(--ap-on2)] px-4 py-1.5 text-[14.5px] font-semibold text-white">
      <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" /> {children ?? say(['Free for Everyone', 'مجاني للجميع'])}
    </p>
  );
};

/** A row that begins with a picture. */
export function PicRow({ src, title, sub, to, href, onClick, right, icon: Icon, children }: { src: string; title: ReactNode; sub?: ReactNode; to?: string; href?: string; onClick?: () => void; right?: ReactNode; icon?: LucideIcon; /** Something beside the row with its own button. */ children?: ReactNode }) {
  const cls = 'flex min-h-[78px] min-w-0 flex-1 items-center gap-3 text-start active:brightness-125';
  const body = (
    <>
      <span className="relative h-[78px] w-[104px] shrink-0 overflow-hidden">
        <img src={src} alt="" loading="lazy" className="h-full w-full scale-110 object-cover" />
      </span>
      {Icon && <Icon className="h-6 w-6 shrink-0 text-[#FACC15]" strokeWidth={1.7} aria-hidden="true" />}
      <span className="min-w-0 flex-1 py-2">
        <span className="line-clamp-2 text-[16px] font-semibold leading-snug text-white">{title}</span>
        {sub && <span className="mt-0.5 line-clamp-2 text-[13.5px] leading-snug text-[#C3D4CE]">{sub}</span>}
      </span>
      {right === undefined ? <ChevronRight className="me-3 h-5 w-5 shrink-0 text-[#E3ECE9]" aria-hidden="true" /> : right}
    </>
  );
  return (
    <div className={`${CARD} mb-2.5 flex items-center overflow-hidden`}>
      {to ? (
        <Link to={to} className={cls}>
          {body}
        </Link>
      ) : href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
          {body}
        </a>
      ) : (
        <button type="button" onClick={onClick} className={cls}>
          {body}
        </button>
      )}
      {children}
    </div>
  );
}

/** Buttons that stay at the foot of the screen. */
export function BottomBar({ items }: { items: [LucideIcon, string, () => void, boolean?][] }) {
  return (
    <div className="sticky bottom-[calc(84px+env(safe-area-inset-bottom))] z-20 mt-3 grid grid-flow-col gap-2 rounded-2xl border border-[#B8923F]/70 bg-[var(--ap-sheet)] p-2 shadow-[0_-8px_24px_rgba(0,0,0,0.45)] md:bottom-4">
      {items.map(([Icon, label, act, on]) => (
        <button key={label} type="button" aria-pressed={on} onClick={act} className={`flex h-[58px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl border px-1 text-[13px] text-white active:scale-95 ${on ? ON : 'border-transparent'}`}>
          <Icon className="h-6 w-6 text-[#FACC15]" strokeWidth={1.8} aria-hidden="true" />
          <span className="max-w-full truncate">{label}</span>
        </button>
      ))}
    </div>
  );
}

/** "View all" beside a heading. */
export const More = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className="flex min-h-9 items-center gap-0.5 text-[14.5px] text-[#FDE68A]">
    {children} <ChevronRight className="h-4 w-4" aria-hidden="true" />
  </Link>
);

export function Heading({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 mt-4 flex items-center justify-between gap-3">
      <h2 className="text-[18px] font-bold text-white">{children}</h2>
      {right}
    </div>
  );
}

/** Round green play button of a row. */
export const PlayDot = ({ on }: { on?: boolean }) => (
  <span aria-hidden="true" className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[color:var(--ap-on)]/70 bg-gradient-to-b from-[var(--ap-on2)] to-[var(--ap-c2)] text-white ${on ? 'shadow-[0_0_14px_var(--ap-on)]' : ''}`}>
    <Play className="ms-0.5 h-[18px] w-[18px] fill-current rtl:-scale-x-100" />
  </span>
);

/** A number in an eight-pointed golden star, as at the end of an ayah. */
export const Star = ({ n, className = 'h-12 w-12 text-[15px]', dark = false, style }: { n: ReactNode; className?: string; dark?: boolean; style?: CSSProperties }) => (
  <span style={style} className={`relative inline-flex shrink-0 items-center justify-center font-sans font-bold ${className} ${dark ? 'text-[#7A5310]' : 'text-white'}`}>
    <svg viewBox="0 0 40 40" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <g fill="none" stroke={dark ? '#B07A1E' : '#EAB93C'} strokeWidth="1.7">
        <rect x="7.5" y="7.5" width="25" height="25" rx="2" />
        <rect x="7.5" y="7.5" width="25" height="25" rx="2" transform="rotate(45 20 20)" />
      </g>
    </svg>
    <span className="relative tabular-nums">{n}</span>
  </span>
);

interface RowProps {
  icon?: LucideIcon;
  lead?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  right?: ReactNode;
  to?: string;
  onClick?: () => void;
  className?: string;
}
export function Row({ icon: Icon, lead, title, sub, right, to, onClick, className = '', wrap = false }: RowProps & { /** The title may take two lines. */ wrap?: boolean }) {
  const cls = `${CARD} mb-2 flex min-h-[62px] w-full items-center gap-3.5 px-3.5 py-2.5 text-start ${to || onClick ? 'active:brightness-125' : ''} ${className}`;
  const body = (
    <>
      {lead ?? (Icon && <Icon className="h-7 w-7 shrink-0 text-[#FACC15]" strokeWidth={1.7} aria-hidden="true" />)}
      <span className="min-w-0 flex-1">
        <span className={`block text-[16.5px] font-semibold text-white ${wrap ? 'leading-snug' : 'truncate'}`}>{title}</span>
        {sub && <span className="block truncate text-[14px] text-[#C3D4CE]">{sub}</span>}
      </span>
      {right === undefined ? <ChevronRight className="h-5 w-5 shrink-0 text-[#E3ECE9]" aria-hidden="true" /> : right}
    </>
  );
  return to ? (
    <Link to={to} className={cls}>
      {body}
    </Link>
  ) : onClick ? (
    <button type="button" onClick={onClick} className={cls}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`relative h-[30px] w-[54px] shrink-0 rounded-full transition-colors ${on ? 'bg-[var(--ap-on1)]' : 'bg-white/20'}`}>
      <span className={`absolute top-[3px] h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'start-[27px]' : 'start-[3px]'}`} />
    </button>
  );
}

/** One line inside a settings card. */
export function Line({ label, children, icon: Icon }: { label: ReactNode; children?: ReactNode; icon?: LucideIcon }) {
  return (
    <div className="flex min-h-[52px] items-center gap-3 border-b border-white/8 py-2 last:border-0">
      {Icon && <Icon className="h-5 w-5 shrink-0 text-[#FACC15]" aria-hidden="true" />}
      <span className="min-w-0 flex-1 text-[16px] text-white">{label}</span>
      {children}
    </div>
  );
}
export function Group({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <section className={`${GOLD_CARD} mb-3 px-4 pb-2 pt-3`}>
      <h2 className="mb-1 flex items-center gap-3 border-b border-white/10 pb-2.5 text-[18px] font-bold text-white">
        <Icon className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {title}
      </h2>
      {children}
    </section>
  );
}

export function Radio({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onClick} className="flex min-h-[42px] w-full items-center gap-3.5 text-start text-[16px] text-white">
      <span className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-[color:var(--ap-on)] bg-[var(--ap-on1)]' : 'border-white/60'}`}>{on && <Check className="h-3.5 w-3.5" strokeWidth={3.5} aria-hidden="true" />}</span>
      {children}
    </button>
  );
}

export function Bar({ share, color = 'var(--ap-on)', label }: { share: number; color?: string; label: string }) {
  const pct = Math.max(0, Math.min(100, share * 100));
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} className="h-2.5 overflow-hidden rounded-full bg-white/20">
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { say } = useSay();
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const was = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', key);
    return () => {
      document.body.style.overflow = was;
      window.removeEventListener('keydown', key);
    };
  }, [onClose]);
  return (
    <div data-no-translate className="fixed inset-0 z-[60] flex items-end justify-center bg-black/65 backdrop-blur-sm" onClick={onClose} role="presentation">
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className="flex max-h-[86dvh] w-full max-w-[640px] flex-col rounded-t-3xl border-t border-[#D4AF6A]/50 bg-[var(--ap-sheet)] text-[#F5F1E8]">
        <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-4">
          <h2 className="min-w-0 truncate text-[20px] font-bold text-white">{title}</h2>
          <button type="button" onClick={onClose} aria-label={say(['Close', 'إغلاق'])} className={ROUND}>
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(20px,env(safe-area-inset-bottom))] pt-1">{children}</div>
      </div>
    </div>
  );
}

export const Empty = ({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) => (
  <div className={`${CARD} flex flex-col items-center gap-3 px-6 py-9 text-center text-[16px] leading-relaxed text-[#D5E2DE]`}>
    <Icon className="h-10 w-10 text-[#FACC15]" strokeWidth={1.5} aria-hidden="true" />
    <div>{children}</div>
  </div>
);
