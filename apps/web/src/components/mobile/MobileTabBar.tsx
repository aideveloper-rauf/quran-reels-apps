/**
 * Phone layout (below 768px): app-style bottom navigation shared by the home page and the reader.
 * Tabs that open a panel use the callback when the page has one, otherwise they open the reader
 * with ?panel=… so the reader shows that panel straight away.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BookOpen, Headphones, House, Layers, UserRound } from 'lucide-react';
import { useLang } from '../../site/lang.ts';

export type MobileTab = 'home' | 'quran' | 'listen' | 'library' | 'profile';

const MOBILE_QUERY = '(max-width: 767px)';

/** True on phone-width screens (Tailwind's below-`md`). */
export function useIsMobile(): boolean {
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia(MOBILE_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY);
    const on = () => setMobile(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return mobile;
}

interface Props {
  active?: MobileTab;
  onQuran?: () => void;
  onLibrary?: () => void;
  /** Rendered above the tabs inside the same fixed bar (the reader's audio player). */
  children?: ReactNode;
}

export function MobileTabBar({ active, onQuran, onLibrary, children }: Props) {
  const ar = useLang().lang === 'ar';
  const items: Array<{ id: MobileTab; label: string; icon: typeof House; to?: string; onClick?: () => void }> = [
    { id: 'home', label: ar ? 'الرئيسية' : 'Home', icon: House, to: '/' },
    { id: 'quran', label: ar ? 'القرآن' : 'Quran', icon: BookOpen, to: onQuran ? undefined : '/quran', onClick: onQuran },
    { id: 'listen', label: ar ? 'استماع' : 'Listen', icon: Headphones, to: '/listen' },
    { id: 'library', label: ar ? 'مكتبتي' : 'Library', icon: Layers, to: onLibrary ? undefined : '/quran?panel=library', onClick: onLibrary },
    { id: 'profile', label: ar ? 'حسابي' : 'Profile', icon: UserRound, to: '/profile' },
  ];
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#D4AF6A]/20 bg-[#03140F]/95 shadow-[0_-12px_30px_rgba(0,0,0,0.45)] backdrop-blur-md md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {children}
      <nav aria-label="App navigation" data-no-translate className="grid grid-cols-5 gap-1 px-2 pb-1.5 pt-1.5">
        {items.map((it) => {
          const on = it.id === active;
          const cls = `flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[12px] font-medium transition ${
            on
              ? 'bg-gradient-to-b from-[#1DB954] to-[#0B6B3A] text-white shadow-[0_0_18px_rgba(34,197,94,0.45)] ring-1 ring-[#4ADE80]/50'
              : 'text-[#B9C6C1] active:bg-white/5'
          }`;
          const body = (
            <>
              <it.icon className="h-[22px] w-[22px]" strokeWidth={1.8} />
              {it.label}
            </>
          );
          return it.to ? (
            <Link key={it.id} to={it.to} className={cls} aria-current={on ? 'page' : undefined}>
              {body}
            </Link>
          ) : (
            <button key={it.id} type="button" onClick={it.onClick} className={cls}>
              {body}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

/** The phone bottom bar for every public page that has no reader of its own. */
export function SiteTabBar() {
  const isMobile = useIsMobile();
  const { pathname } = useLocation();
  if (!isMobile) return null;
  return <MobileTabBar active={pathname === '/' ? 'home' : pathname === '/profile' ? 'profile' : undefined} />;
}
