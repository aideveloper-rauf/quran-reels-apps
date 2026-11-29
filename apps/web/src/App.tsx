import { useEffect, useState } from 'react';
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
import { api } from './services/api.ts';

type NavTab = 'status' | 'wizard' | 'quran' | 'alignment' | 'render' | 'workspace' | 'account';

const STATUS_BADGE: Record<ServiceCheckStatus, string> = {
  ok: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  degraded: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  unconfigured: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  error: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

const STORAGE_KEY = 'quran_reels_auth';

export default function App() {
  const [tab, setTab] = useState<NavTab>('status');
  const [health, setHealth] = useState<HealthCheckResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [rtl, setRtl] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [refreshToken, setRefreshToken] = useState<string | null>(null);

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
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as { accessToken: string; refreshToken: string };
        setAccessToken(parsed.accessToken);
        setRefreshToken(parsed.refreshToken);
        void api
          .getMe(parsed.accessToken)
          .then((profile) => setUser(profile))
          .catch(() => localStorage.removeItem(STORAGE_KEY));
      } catch {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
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
    <div dir={rtl ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
              Phase 1 · Core Foundation
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight md:text-3xl">
              {rtl ? 'منشئ ريلز القرآن بالذكاء الاصطناعي' : 'AI Quran Reels Creator'}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setRtl((prev) => !prev)}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
            >
              {rtl ? 'LTR (EN)' : 'RTL (AR)'}
            </button>
            {user && (
              <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-300">
                {user.displayName}
              </span>
            )}
          </div>
        </header>

        <nav className="flex flex-wrap gap-2">
          {(
            [
              ['status', 'Dashboard'],
              ['wizard', 'Create Quran Reel'],
              ['quran', 'Quran Library'],
              ['alignment', 'Alignment Studio'],
              ['render', 'Verify & Render'],
              ['workspace', 'My Projects & Media'],
              ['account', user ? 'Account' : 'Sign In / Register'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                tab === key
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-800 bg-slate-900 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {tab === 'status' && (
          <div className="space-y-6">
            <section className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-5">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-emerald-300">
                Non-Negotiable Quran Integrity Principle
              </h2>
              <p className="mt-2 text-sm text-slate-300 leading-relaxed">
                AI may assist with search, recognition, alignment, recommendations, and editing. AI must
                never generate, rewrite, autocorrect, or silently alter canonical Quranic Arabic text.
              </p>
            </section>

            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-200">
                  Backend &amp; Infrastructure Status
                </h2>
                <button
                  type="button"
                  onClick={() => void fetchHealth()}
                  disabled={loading}
                  className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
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
                  <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-300">Node.js API</span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[health.checks.api.status]}`}
                      >
                        {health.checks.api.status}
                      </span>
                    </div>
                    <p className="mt-3 text-xs text-slate-400">
                      Version {health.version} · Uptime {health.checks.api.uptimeSeconds}s
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-300">MySQL 8.x</span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[health.checks.mysql.status]}`}
                      >
                        {health.checks.mysql.status}
                      </span>
                    </div>
                    <p className="mt-3 text-xs text-slate-400">
                      {health.checks.mysql.version
                        ? `v${health.checks.mysql.version} (${health.checks.mysql.latencyMs}ms)`
                        : health.checks.mysql.message}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-slate-300">Object Storage (R2)</span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_BADGE[health.checks.objectStorage.status]}`}
                      >
                        {health.checks.objectStorage.status}
                      </span>
                    </div>
                    <p className="mt-3 text-xs text-slate-400">
                      {health.checks.objectStorage.message}
                    </p>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'wizard' && (
          <ReelWizard
            accessToken={accessToken}
            onNavigateTab={(nextTab) => setTab(nextTab)}
          />
        )}

        {tab === 'quran' && <QuranLibrary />}

        {tab === 'alignment' && <AlignmentStudio accessToken={accessToken} />}

        {tab === 'render' && <RenderStudio accessToken={accessToken} />}

        {tab === 'workspace' && <MyWorkspace accessToken={accessToken} />}

        {tab === 'account' && (
          <AuthPanel
            user={user}
            onAuthenticated={handleAuthenticated}
            onLogout={() => void handleLogout()}
          />
        )}
      </div>
    </div>
  );
}
