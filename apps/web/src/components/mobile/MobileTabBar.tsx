/**
 * Phone layout (below 768px): app-style bottom navigation shared by the home page and the reader.
 * Tabs that open a panel use the callback when the page has one, otherwise they open the reader
 * with ?panel=… so the reader shows that panel straight away.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BookOpen, House, Layers, LayoutGrid, Mic } from 'lucide-react';

export type MobileTab = 'home' | 'quran' | 'reciters' | 'library' | 'more';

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
  onReciters?: () => void;
  onLibrary?: () => void;
  onMore?: () => void;
  /** Rendered above the tabs inside the same fixed bar (the reader's audio player). */
  children?: ReactNode;
}

export function MobileTabBar({ active, onQuran, onReciters, onLibrary, onMore, children }: Props) {
  const items: Array<{ id: MobileTab; label: string; icon: typeof House; to?: string; onClick?: () => void }> = [
    { id: 'home', label: 'Home', icon: House, to: '/' },
    { id: 'quran', label: 'Quran', icon: BookOpen, to: onQuran ? undefined : '/quran', onClick: onQuran },
    { id: 'reciters', label: 'Reciters', icon: Mic, to: onReciters ? undefined : '/quran?panel=reciters', onClick: onReciters },
    { id: 'library', label: 'Library', icon: Layers, to: onLibrary ? undefined : '/quran?panel=library', onClick: onLibrary },
    { id: 'more', label: 'More', icon: LayoutGrid, to: onMore ? undefined : '/quran?panel=more', onClick: onMore },
  ];
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#D4AF6A]/20 bg-[#03140F]/95 shadow-[0_-12px_30px_rgba(0,0,0,0.45)] backdrop-blur-md md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {children}
      <nav aria-label="App navigation" className="grid grid-cols-5 gap-1 px-2 pb-1.5 pt-1.5">
        {items.map((it) => {
          const on = it.id === active;
          const cls = `flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-medium transition ${
            on
              ? 'bg-gradient-to-b from-[#12936F] to-[#0B6B52] text-white shadow-[0_0_16px_rgba(16,185,129,0.35)] ring-1 ring-[#34D399]/40'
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

/** "More" on pages without the reader's own menu: links and app install. */
export function MobileMoreSheet({ onClose, onInstall, canInstall }: { onClose: () => void; onInstall: () => void; canInstall: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const links: Array<{ label: string; to: string }> = [
    { label: 'Search', to: '/search' },
    { label: 'Daily Adhkar', to: '/daily-adhkar' },
    { label: 'Duas', to: '/duas' },
    { label: 'Hadith', to: '/hadith' },
    { label: 'Islamic Talks & Bayans', to: '/talks' },
    { label: 'Qasidah & Nasheeds', to: '/nasheeds' },
    { label: 'Islamic News', to: '/news' },
    { label: 'Ummah', to: '/ummah' },
    { label: 'Manzil', to: '/manzil' },
    { label: "Qira'at", to: '/qiraat' },
    { label: "Children's Quran", to: '/kids/quran' },
    { label: 'Islamic Quiz', to: '/competitions' },
    { label: 'Playlists', to: '/quran?panel=playlists' },
    { label: 'Learn & memorize the Quran', to: '/quran?learn=1' },
    { label: 'Create Quran videos', to: '/app/studio' },
    { label: 'Privacy policy', to: '/privacy' },
    { label: 'Terms of use', to: '/terms' },
    { label: 'Content policy', to: '/content-policy' },
  ];
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60 backdrop-blur-sm md:hidden" onClick={onClose} role="presentation">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="More"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[80vh] w-full overflow-y-auto rounded-t-3xl border-t border-[#D4AF6A]/30 bg-[#06201A] p-4 pb-[max(16px,env(safe-area-inset-bottom))] shadow-2xl"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
        <h2 className="mb-2 text-base font-bold text-[#F5F1E8]">More</h2>
        <div className="divide-y divide-white/5">
          {canInstall && (
            <button type="button" onClick={onInstall} className="block w-full py-3 text-start text-[15px] font-semibold text-[#F5D27A]">
              Install the Quran Studio app
            </button>
          )}
          {links.map((l) => (
            <Link key={l.to} to={l.to} onClick={onClose} className="block py-3 text-[15px] text-[#E3E8E6]">
              {l.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

/** The phone bottom bar for every public page that has no reader of its own. */
export function SiteTabBar() {
  const isMobile = useIsMobile();
  const { pathname } = useLocation();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [pathname]);
  if (!isMobile) return null;
  return (
    <>
      <MobileTabBar active={pathname === '/' ? 'home' : more ? 'more' : undefined} onMore={() => setMore(true)} />
      {more && <MobileMoreSheet onClose={() => setMore(false)} onInstall={() => undefined} canInstall={false} />}
    </>
  );
}
