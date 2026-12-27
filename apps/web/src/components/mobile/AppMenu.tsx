/**
 * The phone's menu at the top of the home screen: every section of the site in the owner's order
 * (Home, Quran, Listen, Hadith, Kids, News, Talks, Qira'at, Daily Adhkar, Duas, Manzil, Learn, Ummah),
 * then the rest and the account.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Clapperboard, GraduationCap, HandHeart, House, Library, Menu, Search, Settings, UserRound, type LucideIcon } from 'lucide-react';
import { FEATURES, LEARN_MENU, PRIMARY_NAV, type FeatureKey } from '../../features.ts';
import { useLang } from '../../site/lang.ts';
import { useSession } from '../../site/session.ts';
import { Sheet, useSay } from '../app/ui.tsx';

const TILE = 'flex min-h-[78px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-[color:var(--ap-line)] bg-gradient-to-b from-[var(--ap-c1)] to-[var(--ap-c2)] px-1 py-2 text-center text-[13px] font-medium leading-tight text-white active:scale-[0.97]';

export function AppMenu({ className }: { className: string }) {
  const [open, setOpen] = useState(false);
  const { t } = useLang();
  const { say } = useSay();
  const { user } = useSession();
  const sections: [string, string, LucideIcon][] = [
    ['/', t('home'), House],
    ...PRIMARY_NAV.map((k): [string, string, LucideIcon] => [FEATURES[k].path, t(k), FEATURES[k].icon]),
    ['/learn', t('learn'), GraduationCap],
    ...[...LEARN_MENU, 'ummah' as FeatureKey].map((k): [string, string, LucideIcon] => [FEATURES[k].path, t(k), FEATURES[k].icon]),
  ];
  const more: [string, string, LucideIcon][] = [
    ['/app/studio', t('studio'), Clapperboard],
    ['/sadaqah', say(['Sadaka Now', 'تصدّق الآن']), HandHeart],
    ['/search', t('search'), Search],
    ['/my/library', say(['My Library', 'مكتبتي']), Library],
    ['/my/settings', say(['Settings', 'الإعدادات']), Settings],
    [user ? '/profile' : '/login', user ? say(['Profile', 'الملف الشخصي']) : say(['Sign in', 'تسجيل الدخول']), UserRound],
  ];
  const grid = (items: [string, string, LucideIcon][]) => (
    <div className="grid grid-cols-3 gap-2.5">
      {items.map(([to, label, Icon]) => (
        <Link key={to} to={to} onClick={() => setOpen(false)} className={TILE}>
          <Icon className="h-6 w-6 shrink-0 text-[#FACC15]" strokeWidth={1.7} aria-hidden="true" />
          <span className="line-clamp-2">{label}</span>
        </Link>
      ))}
    </div>
  );
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={say(['Menu', 'القائمة'])} aria-expanded={open} className={className}>
        <Menu className="h-5 w-5" aria-hidden="true" />
      </button>
      {open && (
        <Sheet title={say(['All Sections', 'كل الأقسام'])} onClose={() => setOpen(false)}>
          {grid(sections)}
          <p className="mb-2 mt-4 text-[14px] font-semibold text-[#CFDDD8]">{say(['More', 'المزيد'])}</p>
          {grid(more)}
        </Sheet>
      )}
    </>
  );
}
