import { lazy, Suspense, useEffect, useLayoutEffect, useState, type ComponentType, type ReactElement } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useSearchParams } from 'react-router-dom';
import type { AuthResponse, UserProfile } from '@quran-reels/shared-types';
import { AuthPanel } from './components/AuthPanel.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { StudioComingSoonPage } from './pages/StudioComingSoonPage.tsx';
import { FeatureSoonPage } from './pages/FeatureSoonPage.tsx';
import { SiteHeader } from './components/site/SiteHeader.tsx';
import { FinalCtaAndFooter } from './components/home/FinalCtaAndFooter.tsx';
import { BellHost } from './components/app/BellHost.tsx';
import { SiteTabBar, useIsMobile } from './components/mobile/MobileTabBar.tsx';
import { PHONE_QUERY, useIsPhone } from './components/studio-phone/editor/stage.tsx';
import { forgetStudio, lastProjects, quickTemplates } from './components/studio-phone/studioCache.ts';

/** The same site header (and, for content pages, footer) on every public page. */
function WithSite({ children, signedIn, footer = false }: { children: ReactElement; signedIn: boolean; footer?: boolean }) {
  return (
    <div className="bg-[#07111F] pb-[76px] md:pb-0">
      <SiteHeader isAuthenticated={signedIn} />
      {children}
      {footer && <FinalCtaAndFooter showCta={false} />}
      <SiteTabBar />
    </div>
  );
}

/** While a page's code downloads the header stays in place, so nothing jumps. */
function SiteFallback({ signedIn }: { signedIn: boolean }) {
  return (
    <div className="min-h-screen bg-[#06101C]">
      <SiteHeader isAuthenticated={signedIn} />
    </div>
  );
}

/** Every route change starts at the top, before the new page is painted. */
function ScrollToTop() {
  const { pathname } = useLocation();
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

/**
 * Counts one page view on our own server (admin Analytics). No cookie: a random id lives only in this
 * tab (sessionStorage), and "seen before" is one flag in localStorage. Only on quranstudio.org itself;
 * browsers that ask not to be tracked are not counted.
 */
function PageHit() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (window.location.hostname !== 'quranstudio.org' || navigator.doNotTrack === '1' || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl) return;
    try {
      let s = sessionStorage.getItem('qs.s');
      const first = !s;
      if (!s) {
        s = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[b % 62]).join('');
        sessionStorage.setItem('qs.s', s);
      }
      const isNew = first && !localStorage.getItem('qs.v');
      if (isNew) localStorage.setItem('qs.v', '1');
      const body = JSON.stringify({ p: pathname, s, f: first, n: isNew, r: first ? document.referrer : '', t: navigator.maxTouchPoints > 1 });
      if (!navigator.sendBeacon?.('/api/v1/stats/hit', new Blob([body], { type: 'application/json' })))
        void fetch('/api/v1/stats/hit', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(() => undefined);
    } catch {
      /* counting must never disturb the page */
    }
  }, [pathname]);
  return null;
}

/** The public section pages load in the background after the first page, so opening one from the menu is instant. */
const onPhone = () => typeof window !== 'undefined' && window.matchMedia(PHONE_QUERY).matches;
const loadStudioPhone = () => import('./components/studio-phone/StudioPhone.tsx');
let sitePrefetched = false;
function prefetchSitePages() {
  if (sitePrefetched) return;
  sitePrefetched = true;
  const load = () => {
    for (const imp of [
      ...(STUDIO_ENABLED && onPhone() ? [loadStudioPhone] : []),
      () => import('./pages/QuranListenPage.tsx'),
      () => import('./pages/DuasPages.tsx'),
      () => import('./pages/DuaLibraryPage.tsx'),
      () => import('./pages/HadithPage.tsx'),
      () => import('./pages/UmmahPage.tsx'),
      () => import('./pages/QiraatPage.tsx'),
      () => import('./pages/QuizPage.tsx'),
    ]) {
      void imp().catch(() => undefined);
    }
  };
  const w = window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(load, { timeout: 4000 });
  else window.setTimeout(load, 2000);
}
const AdhkarPage = lazy(() => import('./pages/DuasPages.tsx').then((m) => ({ default: m.AdhkarPage })));
const DuasPage = lazy(() => import('./pages/DuaLibraryPage.tsx').then((m) => ({ default: m.DuasPage })));
const HadithPage = lazy(() => import('./pages/HadithPage.tsx').then((m) => ({ default: m.HadithPage })));
const NewsPage = lazy(() => import('./pages/NewsPage.tsx').then((m) => ({ default: m.NewsPage })));
const AppPages = lazy(() => import('./pages/AppPages.tsx').then((m) => ({ default: m.AppPages })));
const APP_PATHS = ['/juz', '/reciters', '/reciters/:id', '/my', '/my/:screen', '/learn', '/learn/:screen', '/about', '/contact', '/sadaqah'];
const ProfilePage = lazy(() => import('./pages/ProfilePage.tsx').then((m) => ({ default: m.ProfilePage })));
const SearchPage = lazy(() => import('./pages/SearchPage.tsx').then((m) => ({ default: m.SearchPage })));
const TalksPage = lazy(() => import('./pages/MediaPage.tsx').then((m) => ({ default: m.TalksPage })));
const NewsletterPage = lazy(() => import('./pages/NewsletterPage.tsx').then((m) => ({ default: m.NewsletterPage })));
const VideoMakerPage = lazy(() => import('./pages/VideoMakerPage.tsx').then((m) => ({ default: m.VideoMakerPage })));
const NasheedsPage = lazy(() => import('./pages/MediaPage.tsx').then((m) => ({ default: m.NasheedsPage })));
const UmmahPage = lazy(() => import('./pages/UmmahPage.tsx').then((m) => ({ default: m.UmmahPage })));
const ManzilPage = lazy(() => import('./pages/ManzilPage.tsx').then((m) => ({ default: m.ManzilPage })));
const QiraatPage = lazy(() => import('./pages/QiraatPage.tsx').then((m) => ({ default: m.QiraatPage })));
const QuizPage = lazy(() => import('./pages/QuizPage.tsx').then((m) => ({ default: m.QuizPage })));
const AccountPhone = lazy(() => import('./components/app/Account.tsx').then((m) => ({ default: m.AccountPhone })));
const StudioPhone = lazyPage(loadStudioPhone, 'default');
const AdminApp = lazy(() => import('./admin/AdminApp.tsx').then((m) => ({ default: m.AdminApp })));
/** The admin panel: admin.quranstudio.org, or /admin on a test server. */
const IS_ADMIN = typeof window !== 'undefined' && (window.location.hostname.startsWith('admin.') || (window.location.hostname !== 'quranstudio.org' && /^\/admin(\/|$)/.test(window.location.pathname)));
const ArticlePage = lazy(() => import('./pages/ArticlePage.tsx').then((m) => ({ default: m.ArticlePage })));
const KidsPage = lazy(() => import('./pages/KidsPage.tsx').then((m) => ({ default: m.KidsPage })));
import { upcomingFeatures } from './features.ts';

/** False while the site runs on Cloudflare alone (Phase 1): sign-in and Studio show "coming soon". */
const STUDIO_ENABLED = import.meta.env.VITE_STUDIO_ENABLED !== 'false';
import { LegalPage } from './pages/LegalPage.tsx';
import { ForgotPasswordPage, ResetPasswordPage, VerifyEmailPage } from './pages/AccountRecoveryPages.tsx';
import { getLang, subscribeLang } from './site/lang.ts';
import { setSession } from './site/session.ts';
import { api, apiRequest, restoreSession, setAuthSessionHandlers } from './services/api.ts';
import { AppErrorBoundary, lazyPage } from './components/app/resilience.tsx';
import { UpdateNotice } from './components/app/UpdateNotice.tsx';
import { BackSteps } from './site/back.ts';
import { ARTICLE_SEO } from './seo-meta.ts';

/**
 * Downloads every studio step's code in the background once a user is signed in, so moving from
 * step to step never waits for a page download (and a later redeploy cannot strand an open tab).
 */
let studioPrefetched = false;
function prefetchStudioPages() {
  // A phone has its own Studio and never uses these pages.
  if (studioPrefetched || onPhone()) return;
  studioPrefetched = true;
  const load = () => {
    for (const imp of [
      () => import('./pages/StudioHomePage.tsx'),
      () => import('./pages/StudioSetupPage.tsx'),
      () => import('./pages/StudioQuranSelectionPage.tsx'),
      () => import('./pages/StudioAudioSelectionPage.tsx'),
      () => import('./pages/StudioAudioSynchronizationPage.tsx'),
      () => import('./pages/StudioDesignPage.tsx'),
      () => import('./pages/StudioEditorPage.tsx'),
    ]) {
      void imp().catch(() => undefined);
    }
  };
  const w = window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(load, { timeout: 3000 });
  else window.setTimeout(load, 1500);
}

// Studio pages are code-split so the public landing page ships a much smaller bundle.
const StudioAudioSelectionPage = lazyPage(() => import('./pages/StudioAudioSelectionPage.tsx'), 'StudioAudioSelectionPage');
const StudioAudioSynchronizationPage = lazyPage(() => import('./pages/StudioAudioSynchronizationPage.tsx'), 'StudioAudioSynchronizationPage');
const StudioDesignPage = lazyPage(() => import('./pages/StudioDesignPage.tsx'), 'StudioDesignPage');
const StudioEditorPage = lazyPage(() => import('./pages/StudioEditorPage.tsx'), 'StudioEditorPage');
const QuranListenPage = lazyPage(() => import('./pages/QuranListenPage.tsx'), 'QuranListenPage');
const StudioHomePage = lazyPage(() => import('./pages/StudioHomePage.tsx'), 'StudioHomePage');
const StudioQuranSelectionPage = lazyPage(() => import('./pages/StudioQuranSelectionPage.tsx'), 'StudioQuranSelectionPage');
const StudioSetupPage = lazyPage(() => import('./pages/StudioSetupPage.tsx'), 'StudioSetupPage');

// The Studio opened directly on a phone: its code and templates load together with the sign-in check, not after it.
if (STUDIO_ENABLED && onPhone() && window.location.pathname.startsWith('/app/studio')) {
  void loadStudioPhone().catch(() => undefined);
  void quickTemplates().catch(() => undefined);
}

/** Error boundary that resets when the route changes (needs to live inside the router). */
function RoutedErrorBoundary({ children }: { children: ReactElement }) {
  const location = useLocation();
  return <AppErrorBoundary resetKey={location.pathname + location.search}>{children}</AppErrorBoundary>;
}

interface StudioPageProps {
  user: UserProfile;
  accessToken: string;
  onLogout: () => void;
}

function FullScreenLoader({ label = 'Restoring your session…' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen items-center justify-center bg-[#07111F] text-sm text-[#AAB5C3]"
    >
      <span className="me-3 h-5 w-5 animate-spin rounded-full border-2 border-[#D4AF6A] border-t-transparent" />
      {label}
    </div>
  );
}

/**
 * Guards a studio route. While the saved session is being restored we show a loader
 * instead of redirecting, so a page refresh keeps the user on the same screen.
 * The requested location is passed to /login so the user returns there after sign-in.
 */
function RequireAuth({
  authReady,
  user,
  accessToken,
  children,
}: {
  authReady: boolean;
  user: UserProfile | null;
  accessToken: string | null;
  children: (props: { user: UserProfile; accessToken: string }) => ReactElement;
}) {
  const location = useLocation();
  const phone = useIsPhone();
  if (!authReady) {
    // Someone who used the Studio on this phone before sees their videos at once, while the sign-in is checked.
    if (phone && location.pathname === '/app/studio' && !location.search && lastProjects())
      return (
        <div dir="ltr" data-no-translate className="contents">
          <Suspense fallback={<FullScreenLoader label="Loading studio…" />}>
            <StudioPhone path="/app/studio" accessToken="" />
          </Suspense>
        </div>
      );
    return <FullScreenLoader />;
  }
  if (!user || !accessToken) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }
  prefetchStudioPages();
  return children({ user, accessToken });
}

/** The account screens of the phone stand alone, without the site's menu. */
function SiteUnlessPhone({ signedIn, children }: { signedIn: boolean; children: ReactElement }) {
  const phone = useIsMobile();
  return phone && !signedIn ? children : <WithSite signedIn={signedIn}>{children}</WithSite>;
}

/** On a phone the account screens of the app design; on a computer the site's own page. */
function PhoneOr({ mode, children }: { mode: 'forgot' | 'reset' | 'verify'; children: ReactElement }) {
  const phone = useIsMobile();
  if (!phone) return children;
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <AccountPhone mode={mode} />
    </Suspense>
  );
}

function AuthRoutePage({
  mode,
  authReady,
  user,
  onAuthenticated,
  onLogout,
}: {
  mode: 'login' | 'register';
  authReady: boolean;
  user: UserProfile | null;
  onAuthenticated: (auth: AuthResponse) => void;
  onLogout: () => Promise<void>;
}) {
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  // Only allow in-app redirects (avoid open-redirects via crafted state).
  const phone = useIsMobile();
  const returnTo = from && /^\/(app\/|ummah|profile|quran|listen|my\/)/.test(from) ? from : phone ? '/profile' : '/app/studio';

  if (!authReady) return <FullScreenLoader />;
  if (phone && !user)
    return (
      <Suspense fallback={<FullScreenLoader />}>
        <AccountPhone mode={mode === 'register' ? 'signup' : 'login'} onAuthenticated={onAuthenticated} returnTo={returnTo} />
      </Suspense>
    );
  if (user) {
    return <Navigate to={returnTo} replace />;
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#07111F] px-4 py-10 text-[#F5F1E8]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(212,175,106,0.14),transparent_55%),radial-gradient(ellipse_at_bottom,rgba(13,128,106,0.16),transparent_55%)]"
      />
      <div className="relative w-full max-w-md space-y-5">
        <div className="flex items-center justify-center">
          <Link to="/" className="text-sm font-medium text-[#D4AF6A] hover:underline">
            &larr; Back to Home
          </Link>
        </div>
        <AuthPanel
          user={user}
          initialMode={mode}
          onAuthenticated={onAuthenticated}
          onLogout={() => void onLogout()}
        />
      </div>
    </div>
  );
}

const STUDIO_ROUTES: Array<{ path: string; Page: ComponentType<StudioPageProps> }> = [
  { path: '/app/studio', Page: StudioHomePage },
  { path: '/app/studio/new', Page: StudioSetupPage },
  { path: '/app/studio/quran', Page: StudioQuranSelectionPage },
  { path: '/app/studio/audio', Page: StudioAudioSelectionPage },
  { path: '/app/studio/sync', Page: StudioAudioSynchronizationPage },
  { path: '/app/studio/design', Page: StudioDesignPage },
  { path: '/app/studio/editor', Page: StudioEditorPage },
  // Phone screens of their own; on a computer they lead into the editor and the Studio home.
  { path: '/app/studio/export', Page: StudioEditorPage },
  { path: '/app/studio/assistant', Page: StudioHomePage },
];

/** Studio sections that have a phone screen; the others open the full Studio on a phone too. */
const PHONE_SECTIONS = new Set(['home', 'projects', 'exports', 'templates']);

/**
 * One Studio address. On a phone it opens the sideways phone editor, which saves to the same
 * project; `?full=1` opens the computer tool instead.
 */
function StudioRoute({ path, Page, user, accessToken, onLogout }: { path: string; Page: ComponentType<StudioPageProps>; user: UserProfile; accessToken: string; onLogout: () => void }) {
  const phone = useIsPhone();
  const [sp] = useSearchParams();
  const phoneScreen = phone && sp.get('full') !== '1' && (path !== '/app/studio' || PHONE_SECTIONS.has(sp.get('section') ?? 'home'));
  if (phoneScreen) {
    return (
      <div dir="ltr" data-no-translate className="contents">
        <Suspense fallback={<FullScreenLoader label="Loading studio…" />}>
          <StudioPhone path={path} accessToken={accessToken} />
        </Suspense>
      </div>
    );
  }
  if (path === '/app/studio/export') {
    const id = sp.get('projectId');
    return <Navigate to={id ? `/app/studio/editor?projectId=${encodeURIComponent(id)}` : '/app/studio'} replace />;
  }
  if (path === '/app/studio/assistant') return <Navigate to="/app/studio" replace />;
  return (
    // The Studio is not translated yet: it stays left to right in every language.
    <div dir="ltr" data-no-translate className="contents">
      <Suspense fallback={<FullScreenLoader label="Loading studio…" />}>
        <Page user={user} accessToken={accessToken} onLogout={onLogout} />
      </Suspense>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setAuthSessionHandlers({
      onRefreshed: (auth) => {
        if (cancelled) return;
        setUser(auth.user);
        setAccessToken(auth.accessToken);
      },
      onExpired: () => {
        if (cancelled) return;
        forgetStudio();
        setUser(null);
        setAccessToken(null);
      },
    });

    // The refresh token is an HttpOnly cookie; ask the API to turn it into an access token.
    if (!STUDIO_ENABLED) {
      setAuthReady(true);
      return () => {
        cancelled = true;
      };
    }
    void restoreSession().finally(() => {
      if (!cancelled) setAuthReady(true);
    });

    return () => {
      cancelled = true;
      setAuthSessionHandlers({});
    };
  }, []);

  // Proactively renew the in-memory access token shortly before it expires.
  useEffect(() => {
    if (!accessToken) return;
    const timer = window.setInterval(() => void restoreSession(), 10 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [accessToken]);

  function handleAuthenticated(auth: AuthResponse) {
    forgetStudio();
    setUser(auth.user);
    setAccessToken(auth.accessToken);
  }

  async function handleLogout() {
    forgetStudio();
    await api.logout().catch(() => undefined);
    setUser(null);
    setAccessToken(null);
  }

  useEffect(() => setSession({ user, token: accessToken, ready: authReady, logout: handleLogout }), [user, accessToken, authReady]); // eslint-disable-line react-hooks/exhaustive-deps
  // A member's site language is kept with their account, so their daily newsletter comes in it too.
  useEffect(() => {
    if (IS_ADMIN || !accessToken || !user) return;
    let saved = user.preferences.uiLanguage;
    const save = () => {
      const lang = getLang();
      if (lang === saved) return;
      saved = lang;
      void apiRequest('/me/preferences', { method: 'PATCH', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` }, body: JSON.stringify({ uiLanguage: lang }) }).catch(() => undefined);
    };
    save();
    const stop = subscribeLang(save);
    return () => void stop();
  }, [accessToken, user]);
  useEffect(() => {
    if (!IS_ADMIN) prefetchSitePages();
  }, []);

  if (IS_ADMIN)
    return (
      <Suspense fallback={<FullScreenLoader label="Quran Studio Admin" />}>
        <AdminApp onAuthenticated={handleAuthenticated} />
      </Suspense>
    );

  return (
    <BrowserRouter>
      <ScrollToTop />
      <BackSteps />
      <PageHit />
      <UpdateNotice />
      <RoutedErrorBoundary>
      <Routes>
        <Route path="/" element={<HomePage isAuthenticated={Boolean(user)} />} />
        {['/quran', '/quran/:surah', '/listen', '/listen/:surah'].map((path) => (
          <Route
            key={path}
            path={path}
            element={
              <Suspense fallback={<SiteFallback signedIn={Boolean(user)} />}>
                <QuranListenPage isAuthenticated={Boolean(user)} />
              </Suspense>
            }
          />
        ))}
        {APP_PATHS.map((path) => (
          <Route
            key={path}
            path={path}
            element={
              <Suspense fallback={<FullScreenLoader label="Quran Studio" />}>
                <AppPages />
              </Suspense>
            }
          />
        ))}
        {/* Sections that are not built yet: an honest coming-soon page, never a dead link. */}
        {(
          [
            ['/daily-adhkar', AdhkarPage],
            ['/duas', DuasPage],
            ['/hadith', HadithPage],
            ['/talks', TalksPage],
            ['/search', SearchPage],
            ['/profile', ProfilePage],
            ['/news', NewsPage],
            ['/daily-newsletter', NewsletterPage],
            ['/daily-newsletter/:date', NewsletterPage],
            ['/quran-video-maker', VideoMakerPage],
            ['/nasheeds', NasheedsPage],
            ['/ummah', UmmahPage],
            ['/manzil', ManzilPage],
            ['/qiraat', QiraatPage],
            ['/competitions', QuizPage],
            ['/kids/*', KidsPage],
            ['/juz/:n', ArticlePage],
            ...ARTICLE_SEO.map((x) => [x.route, ArticlePage] as const),
          ] as const
        ).map(([path, Page]) => (
          <Route
            key={path}
            path={path}
            element={
              <Suspense fallback={<SiteFallback signedIn={Boolean(user)} />}>
                <Page isAuthenticated={Boolean(user)} />
              </Suspense>
            }
          />
        ))}
        {upcomingFeatures().map((f) => (
          <Route key={f.key} path={`${f.path}/*`} element={<FeatureSoonPage feature={f.key} isAuthenticated={Boolean(user)} />} />
        ))}
        {STUDIO_ENABLED && <Route path="/forgot-password" element={<PhoneOr mode="forgot"><WithSite signedIn={Boolean(user)}><ForgotPasswordPage /></WithSite></PhoneOr>} />}
        {STUDIO_ENABLED && <Route path="/reset-password" element={<PhoneOr mode="reset"><WithSite signedIn={Boolean(user)}><ResetPasswordPage /></WithSite></PhoneOr>} />}
        {STUDIO_ENABLED && <Route path="/verify-email" element={<PhoneOr mode="verify"><WithSite signedIn={Boolean(user)}><VerifyEmailPage /></WithSite></PhoneOr>} />}
        <Route path="/privacy" element={<WithSite signedIn={Boolean(user)} footer><LegalPage doc="privacy" /></WithSite>} />
        <Route path="/terms" element={<WithSite signedIn={Boolean(user)} footer><LegalPage doc="terms" /></WithSite>} />
        <Route path="/content-policy" element={<WithSite signedIn={Boolean(user)} footer><LegalPage doc="content-policy" /></WithSite>} />
        <Route path="/content-sources" element={<WithSite signedIn={Boolean(user)} footer><LegalPage doc="sources" /></WithSite>} />
        {STUDIO_ENABLED && (['login', 'register'] as const).map((mode) => (
          <Route
            key={mode}
            path={`/${mode}`}
            element={
              <SiteUnlessPhone signedIn={Boolean(user)}>
                <AuthRoutePage
                  mode={mode}
                  authReady={authReady}
                  user={user}
                  onAuthenticated={handleAuthenticated}
                  onLogout={handleLogout}
                />
              </SiteUnlessPhone>
            }
          />
        ))}
        {STUDIO_ENABLED && STUDIO_ROUTES.map(({ path, Page }) => (
          <Route
            key={path}
            path={path}
            element={
              <RequireAuth authReady={authReady} user={user} accessToken={accessToken}>
                {(p) => <StudioRoute path={path} Page={Page} user={p.user} accessToken={p.accessToken} onLogout={() => void handleLogout()} />}
              </RequireAuth>
            }
          />
        ))}
        {STUDIO_ENABLED && (
          <Route
            path="/studio"
            element={<Navigate to={user && accessToken ? '/app/studio' : '/login'} replace />}
          />
        )}
        {!STUDIO_ENABLED &&
          ['/login', '/register', '/forgot-password', '/reset-password', '/verify-email', '/studio', '/app/*'].map((path) => (
            <Route key={`soon-${path}`} path={path} element={<StudioComingSoonPage />} />
          ))}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </RoutedErrorBoundary>
      <BellHost />
    </BrowserRouter>
  );
}
