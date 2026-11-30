import { useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useSearchParams } from 'react-router-dom';
import type {
  AuthResponse,
  HealthCheckResponse,
  ServiceCheckStatus,
  UserProfile,
} from '@quran-reels/shared-types';
import { AlignmentStudio } from './components/AlignmentStudio.tsx';
import { AuthPanel } from './components/AuthPanel.tsx';
import { MyWorkspace } from './components/MyWorkspace.tsx';
import { QuranLibrary } from './components/QuranLibrary.tsx';
import { ReelWizard } from './components/ReelWizard.tsx';
import { RenderStudio } from './components/RenderStudio.tsx';
import { UI_TEXT, type UiLocale } from './i18n/translations.ts';
import { HomePage } from './pages/HomePage.tsx';
import { StudioAudioSelectionPage } from './pages/StudioAudioSelectionPage.tsx';
import { StudioAudioSynchronizationPage } from './pages/StudioAudioSynchronizationPage.tsx';
import { StudioDesignPage } from './pages/StudioDesignPage.tsx';
import { StudioEditorPage } from './pages/StudioEditorPage.tsx';
import { StudioHomePage } from './pages/StudioHomePage.tsx';
import { StudioQuranSelectionPage } from './pages/StudioQuranSelectionPage.tsx';
import { StudioSetupPage } from './pages/StudioSetupPage.tsx';
import { api, AUTH_STORAGE_KEY, setAuthSessionHandlers } from './services/api.ts';

type NavTab = 'status' | 'wizard' | 'quran' | 'alignment' | 'render' | 'workspace' | 'account';

const STATUS_BADGE: Record<ServiceCheckStatus, string> = {
  ok: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  degraded: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  unconfigured: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  error: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

const STORAGE_KEY = 'quran_reels_auth';

interface StudioShellProps {
  user: UserProfile | null;
  accessToken: string | null;
  onAuthenticated: (auth: AuthResponse) => void;
  onLogout: () => Promise<void>;
}

function StudioShell({ user, accessToken, onAuthenticated, onLogout }: StudioShellProps) {
  const [searchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as NavTab) || 'wizard';
  const [tab, setTab] = useState<NavTab>(initialTab);
  const [health, setHealth] = useState<HealthCheckResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [rtl, setRtl] = useState(false);

  const locale: UiLocale = rtl ? 'ar' : 'en';
  const t = UI_TEXT[locale];

  async function fetchHealth() {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getHealth();
      setHealth(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach API');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchHealth();
  }, []);

  return (
    <div dir={rtl ? 'rtl' : 'ltr'} className="min-h-screen bg-[#07111F] text-[#F5F1E8] p-6 md:p-10">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D4AF6A]/20 pb-5">
          <div>
            <div className="flex items-center gap-3">
              <Link to="/" className="text-xs font-semibold text-[#D4AF6A] hover:underline">
                &larr; Home
              </Link>
              <span className="text-xs font-semibold uppercase tracking-widest text-[#6ee7b7]">
                {t.phaseBadge}
              </span>
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight md:text-3xl">
              {t.appTitle}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setRtl((prev) => !prev)}
              className="rounded-lg border border-[#D4AF6A]/30 bg-[#101C2C] px-3 py-2 text-sm font-medium text-[#F5F1E8] hover:border-[#D4AF6A]"
            >
              {rtl ? 'LTR (EN)' : 'RTL (AR)'}
            </button>
            {user && (
              <span className="rounded-lg border border-[#0D806A]/50 bg-[#0D806A]/20 px-3 py-2 text-xs font-medium text-[#6ee7b7]">
                {user.displayName}
              </span>
            )}
          </div>
        </header>

        <nav className="flex flex-wrap gap-2">
          {(
            [
              ['status', t.nav.status],
              ['wizard', t.nav.wizard],
              ['quran', t.nav.quran],
              ['alignment', t.nav.alignment],
              ['render', t.nav.render],
              ['workspace', t.nav.workspace],
              ['account', user ? t.nav.accountSignedIn : t.nav.account],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                tab === key
                  ? 'bg-[#D4AF6A] text-[#07111F] font-semibold'
                  : 'border border-[#D4AF6A]/20 bg-[#101C2C] text-[#AAB5C3] hover:text-[#F5F1E8]'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {tab === 'status' && (
          <div className="space-y-6">
            <section className="rounded-xl border border-[#0D806A]/40 bg-[#0D806A]/15 p-5">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-[#6ee7b7]">
                {t.principleTitle}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#AAB5C3]">{t.principleBody}</p>
            </section>

            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-[#F5F1E8]">
                  Backend &amp; Infrastructure Status
                </h2>
                <button
                  type="button"
                  onClick={() => void fetchHealth()}
                  disabled={loading}
                  className="rounded-lg bg-[#101C2C] px-3 py-1.5 text-xs font-medium text-[#F5F1E8] hover:bg-slate-800"
                >
                  {loading ? 'Checking...' : 'Refresh'}
                </button>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
                  Could not reach API: {error}. Start with <code>npm run dev:api</code>.
                </div>
              )}

              {health && (
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#D4AF6A]/20 bg-[#101C2C] p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-[#F5F1E8]">Node.js API</span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[health.checks.api.status]}`}
                      >
                        {health.checks.api.status}
                      </span>
                    </div>
                    <p className="mt-3 text-xs text-[#AAB5C3]">
                      Version {health.version} · Uptime {health.checks.api.uptimeSeconds}s
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#D4AF6A]/20 bg-[#101C2C] p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-[#F5F1E8]">MySQL 8.x</span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[health.checks.mysql.status]}`}
                      >
                        {health.checks.mysql.status}
                      </span>
                    </div>
                    <p className="mt-3 text-xs text-[#AAB5C3]">
                      {health.checks.mysql.version
                        ? `v${health.checks.mysql.version} (${health.checks.mysql.latencyMs}ms)`
                        : health.checks.mysql.message}
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#D4AF6A]/20 bg-[#101C2C] p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-[#F5F1E8]">Object Storage</span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[health.checks.objectStorage.status]}`}
                      >
                        {health.checks.objectStorage.status}
                      </span>
                    </div>
                    <p className="mt-3 text-xs text-[#AAB5C3]">
                      {health.checks.objectStorage.message}
                    </p>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'wizard' && (
          <ReelWizard accessToken={accessToken} onNavigateTab={(nextTab) => setTab(nextTab)} />
        )}

        {tab === 'quran' && <QuranLibrary />}

        {tab === 'alignment' && <AlignmentStudio accessToken={accessToken} />}

        {tab === 'render' && <RenderStudio accessToken={accessToken} />}

        {tab === 'workspace' && <MyWorkspace accessToken={accessToken} />}

        {tab === 'account' && (
          <AuthPanel
            user={user}
            onAuthenticated={onAuthenticated}
            onLogout={() => void onLogout()}
          />
        )}
      </div>
    </div>
  );
}

function AuthRoutePage({
  mode,
  user,
  onAuthenticated,
  onLogout,
}: {
  mode: 'login' | 'register';
  user: UserProfile | null;
  onAuthenticated: (auth: AuthResponse) => void;
  onLogout: () => Promise<void>;
}) {
  if (user) {
    return <Navigate to="/app/studio" replace />;
  }

  return (
    <div className="min-h-screen bg-[#07111F] text-[#F5F1E8] px-4 py-12">
      <div className="mx-auto max-w-md space-y-6">
        <div className="flex items-center justify-between">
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

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);

  useEffect(() => {
    setAuthSessionHandlers({
      onRefreshed: (auth) => {
        setUser(auth.user);
        setAccessToken(auth.accessToken);
        setRefreshToken(auth.refreshToken);
      },
      onExpired: () => {
        setUser(null);
        setAccessToken(null);
        setRefreshToken(null);
      },
    });

    const saved = localStorage.getItem(STORAGE_KEY || AUTH_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as { accessToken: string; refreshToken: string };
        setAccessToken(parsed.accessToken);
        setRefreshToken(parsed.refreshToken);
        void api
          .getMe(parsed.accessToken)
          .then((profile) => setUser(profile))
          .catch(() => {
            localStorage.removeItem(STORAGE_KEY);
            setUser(null);
            setAccessToken(null);
            setRefreshToken(null);
          });
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }

    return () => setAuthSessionHandlers({});
  }, []);

  function handleAuthenticated(auth: AuthResponse) {
    setUser(auth.user);
    setAccessToken(auth.accessToken);
    setRefreshToken(auth.refreshToken);
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ accessToken: auth.accessToken, refreshToken: auth.refreshToken }),
    );
  }

  async function handleLogout() {
    if (refreshToken) {
      await api.logout(refreshToken).catch(() => undefined);
    }
    localStorage.removeItem(STORAGE_KEY);
    setUser(null);
    setAccessToken(null);
    setRefreshToken(null);
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage isAuthenticated={Boolean(user)} />} />
        <Route
          path="/login"
          element={
            <AuthRoutePage
              mode="login"
              user={user}
              onAuthenticated={handleAuthenticated}
              onLogout={handleLogout}
            />
          }
        />
        <Route
          path="/register"
          element={
            <AuthRoutePage
              mode="register"
              user={user}
              onAuthenticated={handleAuthenticated}
              onLogout={handleLogout}
            />
          }
        />
        <Route
          path="/app/studio/quran"
          element={
            user && accessToken ? (
              <StudioQuranSelectionPage
                user={user}
                accessToken={accessToken}
                onLogout={() => void handleLogout()}
              />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/app/studio/audio"
          element={
            user && accessToken ? (
              <StudioAudioSelectionPage
                user={user}
                accessToken={accessToken}
                onLogout={() => void handleLogout()}
              />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/app/studio/sync"
          element={
            user && accessToken ? (
              <StudioAudioSynchronizationPage
                user={user}
                accessToken={accessToken}
                onLogout={() => void handleLogout()}
              />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/app/studio/design"
          element={
            user && accessToken ? (
              <StudioDesignPage
                user={user}
                accessToken={accessToken}
                onLogout={() => void handleLogout()}
              />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/app/studio/editor"
          element={
            user && accessToken ? (
              <StudioEditorPage
                user={user}
                accessToken={accessToken}
                onLogout={() => void handleLogout()}
              />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/app/studio/new"
          element={
            user && accessToken ? (
              <StudioSetupPage
                user={user}
                accessToken={accessToken}
                onLogout={() => void handleLogout()}
              />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/app/studio"
          element={
            user && accessToken ? (
              <StudioHomePage
                user={user}
                accessToken={accessToken}
                onLogout={() => void handleLogout()}
              />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        <Route
          path="/studio"
          element={<Navigate to={user && accessToken ? '/app/studio' : '/login'} replace />}
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
