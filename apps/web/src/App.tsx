import { useEffect, useState } from 'react';
import type { HealthCheckResponse, ServiceCheckStatus } from '@quran-reels/shared-types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

const STATUS_BADGE: Record<ServiceCheckStatus, string> = {
  ok: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  degraded: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  unconfigured: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  error: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
};

export default function App() {
  const [health, setHealth] = useState<HealthCheckResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [rtl, setRtl] = useState(false);

  async function fetchHealth() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/health`);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as HealthCheckResponse;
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
    <div dir={rtl ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10">
      <div className="mx-auto max-w-4xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
              Phase 0 · Feasibility &amp; Environment Check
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
              {rtl ? 'Switch to LTR (EN)' : 'تجربة RTL (AR)'}
            </button>
            <button
              type="button"
              onClick={() => void fetchHealth()}
              disabled={loading}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {loading ? 'Checking...' : 'Refresh Health'}
            </button>
          </div>
        </header>

        <section className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-emerald-300">
            Non-Negotiable Quran Integrity Principle
          </h2>
          <p className="mt-2 text-sm text-slate-300 leading-relaxed">
            AI may assist with search, recognition, alignment, recommendations, and editing. AI must never
            generate, rewrite, autocorrect, or silently alter canonical Quranic Arabic text.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-slate-200">Backend &amp; Infrastructure Status</h2>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
              Could not reach <code>{API_BASE}/health</code>: {error}. Start the API with{' '}
              <code>npm run dev:api</code>.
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
                <p className="mt-3 text-xs text-slate-400">{health.checks.objectStorage.message}</p>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
