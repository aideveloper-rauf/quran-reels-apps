/**
 * Site-wide top bar (design 28, spec §1.2–1.3A): logo and tagline, the main sections, a Learn menu,
 * Creator Studio, language and account. Sections that are not built yet stay reachable and are
 * marked "Soon"; their pages say honestly what is coming.
 */
import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ArrowLeft, Check, ChevronDown, Clapperboard, Globe, GraduationCap, House, Menu, Search, UserRound, X } from 'lucide-react';
import { InstallAppButton } from '../InstallApp.tsx';
import { SadakaNowButton } from '../SadakaNow.tsx';
import { BrandLogo } from '../BrandLogo.tsx';
import { FEATURES, LEARN_MENU, PRIMARY_NAV, isLive, type FeatureKey } from '../../features.ts';
import { LANGUAGES, setLang, useLang, type Lang } from '../../site/lang.ts';
import { useBack } from '../../site/back.ts';

function useClickOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, close]);
  return ref;
}

const SoonDot = () => <span className="absolute right-1.5 top-1 h-1.5 w-1.5 rounded-full bg-[#D4AF6A]/80" aria-hidden="true" />;

const itemCls = ({ isActive }: { isActive: boolean }) =>
  `relative flex flex-col items-center gap-0.5 whitespace-nowrap rounded-xl px-1.5 py-1.5 text-[12px] font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] min-[85rem]:px-2 min-[118rem]:px-3.5 ${
    isActive
      ? 'bg-gradient-to-b from-[#10B981]/35 to-[#0D806A]/25 text-white shadow-[inset_0_0_0_1px_rgba(16,185,129,0.55),0_0_16px_rgba(16,185,129,0.25)]'
      : 'text-[#D5DCE6] hover:bg-white/5 hover:text-[#F5D27A]'
  }`;

function NavItem({ k }: { k: FeatureKey }) {
  const f = FEATURES[k];
  const live = isLive(k);
  const Icon = f.icon;
  const { t } = useLang();
  return (
    <NavLink to={f.path} className={itemCls} title={live ? undefined : `${f.label} — coming soon`}>
      <Icon className="h-5 w-5" aria-hidden="true" />
      <span>
        {t(k)}
        {!live && <span className="sr-only"> (coming soon)</span>}
      </span>
      {!live && <SoonDot />}
    </NavLink>
  );
}

function LearnMenu() {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(open, () => setOpen(false));
  const { pathname } = useLocation();
  const active = pathname.startsWith('/learn') || LEARN_MENU.some((k) => pathname.startsWith(FEATURES[k].path));
  const { t } = useLang();
  useEffect(() => setOpen(false), [pathname]);
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={itemCls({ isActive: active })}>
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M22 10 12 5 2 10l10 5 10-5Z" />
          <path d="M6 12v5c3 2 9 2 12 0v-5" />
        </svg>
        <span className="inline-flex items-center gap-0.5">
          {t('learn')} <ChevronDown className={`h-3 w-3 transition ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </span>
      </button>
      {open && (
        <div role="menu" className="absolute left-1/2 top-full z-50 mt-2 w-72 -translate-x-1/2 rounded-2xl border border-[#D4AF6A]/25 bg-[#0A1626]/98 p-2 shadow-[0_24px_60px_rgba(0,0,0,0.6)] backdrop-blur">
          <Link role="menuitem" to="/learn" className="flex items-start gap-3 rounded-xl px-3 py-2.5 text-sm text-[#E3E8EE] hover:bg-white/5 focus:bg-white/5 focus:outline-none">
            <GraduationCap className="mt-0.5 h-5 w-5 shrink-0 text-[#E9C46A]" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block font-semibold">{t('learn')}</span>
              <span className="mt-0.5 block text-xs leading-snug text-[#9FB0C2]">Courses, tajweed, reading practice and stories.</span>
            </span>
          </Link>
          {LEARN_MENU.map((k) => {
            const f = FEATURES[k];
            const Icon = f.icon;
            const live = isLive(k);
            return (
              <Link key={k} role="menuitem" to={f.path} className="flex items-start gap-3 rounded-xl px-3 py-2.5 text-sm text-[#E3E8EE] hover:bg-white/5 focus:bg-white/5 focus:outline-none">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#E9C46A]" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="flex items-center gap-2 font-semibold">
                    {t(k)}
                    {!live && <span className="rounded-full bg-[#D4AF6A]/15 px-1.5 py-px text-[10px] font-bold uppercase tracking-wide text-[#F5D27A]">Soon</span>}
                  </span>
                  <span className="mt-0.5 block text-xs leading-snug text-[#9FB0C2]">{f.blurb}</span>
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function LanguageList({ onPick }: { onPick: () => void }) {
  const { lang, t } = useLang();
  return (
    <>
      {LANGUAGES.map((l) => (
        <button
          key={l.code}
          type="button"
          role="menuitemradio"
          aria-checked={lang === l.code}
          lang={l.code}
          onClick={() => {
            setLang(l.code);
            onPick();
          }}
          className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-start hover:bg-white/5 ${lang === l.code ? 'font-semibold text-white' : 'text-[#D5DCE6]'}`}
        >
          <span>
            {l.name}
            {l.name !== l.english && <span className="ms-2 text-xs text-[#9FB0C2]">{l.english}</span>}
          </span>
          {lang === l.code && <Check className="h-4 w-4 shrink-0 text-[#34D399]" aria-hidden="true" />}
        </button>
      ))}
      <p className="px-3 pb-1 pt-2 text-xs leading-snug text-[#9FB0C2]">{t('langNote')}</p>
    </>
  );
}

function LanguageMenu() {
  const [open, setOpen] = useState(false);
  const ref = useClickOutside(open, () => setOpen(false));
  const { lang, t } = useLang();
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${t('language')}: ${LANGUAGES.find((l) => l.code === lang)?.name}`}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 text-sm font-semibold uppercase text-[#E3E8EE] transition hover:border-[#D4AF6A]/60"
      >
        <Globe className="h-4 w-4" aria-hidden="true" /> {lang} <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-64 rounded-2xl border border-[#D4AF6A]/25 bg-[#0A1626]/98 p-2 text-sm shadow-[0_24px_60px_rgba(0,0,0,0.6)]">
          <LanguageList onPick={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}

/** Emblem, "Quran Studio" and the tagline underneath (design 28). */
function Brand() {
  const { t } = useLang();
  return (
    <Link to="/" aria-label="Quran Studio home" className="flex shrink-0 items-center gap-2 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] sm:gap-2.5">
      <BrandLogo variant="mark" className="h-10 w-10 max-[380px]:hidden sm:h-12 sm:w-12" />
      <span className="flex flex-col leading-none">
        <span data-no-translate dir="ltr" className="whitespace-nowrap text-[18px] font-bold tracking-tight text-white sm:text-[23px]">
          Quran <span className="text-[#E9C46A]">Studio</span>
        </span>
        <span className="mt-1 whitespace-nowrap max-[430px]:hidden text-[10.5px] font-medium tracking-wide text-[#C8D2DC] sm:text-[11px]">{t('tagline')}</span>
      </span>
    </Link>
  );
}

export function SiteHeader({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [drawer, setDrawer] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setDrawer(false), [pathname]);
  const goBack = useBack('/');
  const accountTo = isAuthenticated ? '/app/studio' : '/login';
  const { t, lang } = useLang();

  return (
    <header className="sticky top-0 z-40 pt-[env(safe-area-inset-top)] border-b border-[#D4AF6A]/15 bg-[#06101C]/92 backdrop-blur-md">
      <div className="mx-auto flex h-[72px] max-w-[1680px] items-center gap-3 px-3 sm:px-5 xl:gap-1.5 xl:px-3 min-[85rem]:gap-3 min-[85rem]:px-5">
        {pathname !== '/' && (
          <button type="button" onClick={goBack} aria-label={lang === 'ar' ? 'رجوع' : 'Back'} className="-me-2 -ms-1 flex h-11 w-9 shrink-0 items-center justify-center rounded-full text-white active:bg-white/10 md:hidden">
            <ArrowLeft className="h-6 w-6" aria-hidden="true" />
          </button>
        )}
        <Brand />

        <nav aria-label="Main" className="mx-2 hidden flex-1 items-center justify-evenly xl:flex 2xl:mx-4">
          <NavLink to="/" end className={itemCls}>
            <House className="h-5 w-5" aria-hidden="true" />
            <span>{t('home')}</span>
          </NavLink>
          {PRIMARY_NAV.map((k) => (
            <NavItem key={k} k={k} />
          ))}
          <LearnMenu />
          <NavItem k="ummah" />
        </nav>

        <div className="ms-auto flex shrink-0 items-center gap-2 xl:ms-0">
          <NavLink
            to="/search"
            data-no-translate
            aria-label={t('search')}
            title={t('search')}
            className={({ isActive }) => `flex h-10 w-10 items-center justify-center rounded-full border transition ${isActive ? 'border-[#34D399]/80 bg-[#10B981]/30 text-white' : 'border-white/15 bg-white/5 text-[#E3E8EE] hover:border-[#D4AF6A]/60'}`}
          >
            <Search className="h-5 w-5" aria-hidden="true" />
          </NavLink>
          <Link
            to="/app/studio"
            aria-label={t('studio')}
            title={t('studio')}
            className="hidden items-center gap-2 whitespace-nowrap rounded-xl border border-[#E9C46A] bg-gradient-to-b from-[#E9C46A]/20 to-[#B8893E]/10 px-4 py-2.5 text-sm font-bold text-[#F5D27A] shadow-[0_0_18px_rgba(233,196,106,0.25)] transition hover:from-[#E9C46A]/30 sm:inline-flex"
          >
            <Clapperboard className="h-4 w-4" aria-hidden="true" /> <span className="xl:hidden min-[104rem]:inline">{t('studio')}</span>
          </Link>
          <InstallAppButton
            className="hidden h-10 items-center gap-2 whitespace-nowrap rounded-xl border border-[#10B981]/60 bg-[#0D806A]/35 px-3 text-sm font-bold text-[#A7F3D0] transition hover:bg-[#0D806A]/60 md:inline-flex"
            label="Install App"
            labelClass="hidden min-[54rem]:inline xl:hidden min-[90rem]:inline"
          />
          <SadakaNowButton
            className="hidden h-10 items-center gap-2 whitespace-nowrap rounded-xl bg-gradient-to-b from-[#FFE27A] to-[#E5A11A] px-3 text-sm font-bold text-[#1A1405] transition hover:brightness-110 sm:inline-flex"
            labelClass="hidden min-[60rem]:inline xl:hidden min-[96rem]:inline"
          />
          <div className="hidden sm:block">
            <LanguageMenu />
          </div>
          <Link to={accountTo} aria-label={isAuthenticated ? 'Your account' : 'Sign in'} className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-white/5 text-[#E3E8EE] transition hover:border-[#D4AF6A]/60">
            <UserRound className="h-5 w-5" aria-hidden="true" />
          </Link>
          <button
            type="button"
            aria-label={drawer ? 'Close menu' : 'Open menu'}
            aria-expanded={drawer}
            onClick={() => setDrawer((d) => !d)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4AF6A]/30 bg-[#101C2C] text-[#F5F1E8] xl:hidden"
          >
            {drawer ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {drawer && (
        <nav aria-label="Main" className="max-h-[calc(100vh-68px)] overflow-y-auto border-t border-[#D4AF6A]/15 bg-[#06101C] px-4 pb-6 pt-3 xl:hidden">
          {/* Phones: Creator Studio and the language first, where they are seen straight away. */}
          <div className="mb-3 grid grid-cols-2 gap-2 sm:hidden">
            <Link to="/app/studio" className="flex items-center justify-center gap-2 rounded-xl border border-[#E9C46A] bg-gradient-to-b from-[#E9C46A]/20 to-[#B8893E]/10 px-3 py-3 text-sm font-bold text-[#F5D27A]">
              <Clapperboard className="h-4 w-4 shrink-0" aria-hidden="true" /> {t('studio')}
            </Link>
            <label className="relative flex items-center rounded-xl border border-white/15 bg-[#101C2C] text-sm text-white">
              <Globe className="pointer-events-none absolute start-3 h-4 w-4 text-[#E9C46A]" aria-hidden="true" />
              <select
                aria-label={t('language')}
                value={lang}
                onChange={(e) => {
                  setLang(e.target.value as Lang);
                  setDrawer(false);
                }}
                className="h-full w-full appearance-none rounded-xl bg-transparent py-3 pe-8 ps-9 font-semibold text-white focus:outline-none"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code} lang={l.code} className="bg-[#06101C]">
                    {l.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute end-3 h-4 w-4 text-[#9FB0C2]" aria-hidden="true" />
            </label>
          </div>
          <SadakaNowButton className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#FFE27A] to-[#E5A11A] px-3 py-3 text-sm font-bold text-[#1A1405] sm:hidden" />
          <InstallAppButton className="mb-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0D806A] px-3 py-3 text-sm font-bold text-white hover:bg-[#0F947B] md:hidden" label="Install the app" />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Link to="/" className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-3 text-sm font-medium text-[#E3E8EE] hover:border-[#D4AF6A]/50">
              <House className="h-5 w-5 shrink-0 text-[#E9C46A]" aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate">{t('home')}</span>
            </Link>
            {[...PRIMARY_NAV, 'learn' as const, ...LEARN_MENU, 'ummah' as FeatureKey].map((k) => {
              if (k === 'learn')
                return (
                  <Link key={k} to="/learn" className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-3 text-sm font-medium text-[#E3E8EE] hover:border-[#D4AF6A]/50">
                    <GraduationCap className="h-5 w-5 shrink-0 text-[#E9C46A]" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{t('learn')}</span>
                  </Link>
                );
              const f = FEATURES[k];
              const Icon = f.icon;
              return (
                <Link key={k} to={f.path} className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-3 text-sm font-medium text-[#E3E8EE] hover:border-[#D4AF6A]/50">
                  <Icon className="h-5 w-5 shrink-0 text-[#E9C46A]" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{t(k)}</span>
                  {!isLive(k) && <span className="text-[10px] font-bold uppercase text-[#D4AF6A]/80">{t('soon')}</span>}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
