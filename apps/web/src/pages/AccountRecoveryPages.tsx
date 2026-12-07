import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../services/api.ts';

const INPUT_CLASS =
  'w-full rounded-lg border border-[#D4AF6A]/25 bg-[#07111F] px-3 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6B7A8C] focus:border-[#D4AF6A] focus:outline-none focus:ring-2 focus:ring-[#D4AF6A]/30';
const BUTTON_CLASS =
  'w-full rounded-lg bg-[#0D806A] py-2.5 text-sm font-semibold text-[#F5F1E8] transition hover:bg-[#0f967d] disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]';

function Shell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  useEffect(() => {
    document.title = `${title} — AI Quran Reels Creator`;
  }, [title]);
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#07111F] px-4 py-10 text-[#F5F1E8]">
      <div className="w-full max-w-md space-y-5">
        <Link to="/login" className="text-sm font-medium text-[#D4AF6A] hover:underline">
          &larr; Back to sign in
        </Link>
        <div className="space-y-5 rounded-2xl border border-[#D4AF6A]/25 bg-[#101C2C] p-6 shadow-xl">
          <div className="text-center">
            <h1 className="font-display text-2xl font-bold">{title}</h1>
            <p className="mt-1 text-sm text-[#AAB5C3]">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

function Notice({ kind, children }: { kind: 'ok' | 'error'; children: ReactNode }) {
  return kind === 'ok' ? (
    <div role="status" className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-3 text-sm text-emerald-200">
      {children}
    </div>
  ) : (
    <div role="alert" className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-sm text-rose-200">
      {children}
    </div>
  );
}

function errorText(err: unknown, fallback: string): string {
  return err instanceof ApiError ? err.message : fallback;
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.forgotPassword(email.trim());
      setDone(res.message);
    } catch (err) {
      setError(errorText(err, 'Could not send the reset email. Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell title="Reset your password" subtitle="We'll email you a secure link to choose a new password.">
      {done ? (
        <Notice kind="ok">{done}</Notice>
      ) : (
        <form onSubmit={(e) => void submit(e)} className="space-y-4">
          {error && <Notice kind="error">{error}</Notice>}
          <div>
            <label htmlFor="forgot-email" className="mb-1 block text-xs font-medium text-[#D5DCE6]">
              Email
            </label>
            <input
              id="forgot-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={INPUT_CLASS}
              placeholder="you@example.com"
            />
          </div>
          <button type="submit" disabled={busy} className={BUTTON_CLASS}>
            {busy ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      )}
    </Shell>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await api.resetPassword(token, password);
      setDone(res.message);
      window.setTimeout(() => navigate('/login', { replace: true }), 2500);
    } catch (err) {
      setError(errorText(err, 'Could not reset your password.'));
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <Shell title="Invalid link" subtitle="This password reset link is incomplete.">
        <Link to="/forgot-password" className="block text-center text-sm font-semibold text-[#D4AF6A] hover:underline">
          Request a new reset link
        </Link>
      </Shell>
    );
  }

  return (
    <Shell title="Choose a new password" subtitle="All other sessions will be signed out.">
      {done ? (
        <Notice kind="ok">{done} Redirecting to sign in…</Notice>
      ) : (
        <form onSubmit={(e) => void submit(e)} className="space-y-4">
          {error && (
            <Notice kind="error">
              {error}{' '}
              <Link to="/forgot-password" className="font-semibold text-[#D4AF6A] hover:underline">
                Request a new link
              </Link>
            </Notice>
          )}
          <div>
            <label htmlFor="reset-pw" className="mb-1 block text-xs font-medium text-[#D5DCE6]">
              New password
            </label>
            <input
              id="reset-pw"
              type="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={INPUT_CLASS}
              placeholder="At least 8 characters"
            />
          </div>
          <div>
            <label htmlFor="reset-confirm" className="mb-1 block text-xs font-medium text-[#D5DCE6]">
              Confirm new password
            </label>
            <input
              id="reset-confirm"
              type="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className={INPUT_CLASS}
              aria-invalid={confirm.length > 0 && confirm !== password}
            />
          </div>
          <button type="submit" disabled={busy} className={BUTTON_CLASS}>
            {busy ? 'Saving…' : 'Update password'}
          </button>
        </form>
      )}
    </Shell>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [state, setState] = useState<'pending' | 'ok' | 'error'>(token ? 'pending' : 'error');
  const [message, setMessage] = useState(token ? 'Verifying your email…' : 'This verification link is incomplete.');
  const started = useRef(false);

  useEffect(() => {
    // Tokens are single-use: guard against React StrictMode double-invoking the effect.
    if (!token || started.current) return;
    started.current = true;
    api
      .verifyEmail(token)
      .then((res) => {
        setState('ok');
        setMessage(res.message);
      })
      .catch((err) => {
        setState('error');
        setMessage(errorText(err, 'This verification link is invalid or has expired.'));
      });
  }, [token]);

  return (
    <Shell title="Email verification" subtitle="Confirming that this email address belongs to you.">
      {state === 'pending' ? (
        <p role="status" className="text-center text-sm text-[#AAB5C3]">{message}</p>
      ) : (
        <Notice kind={state === 'ok' ? 'ok' : 'error'}>{message}</Notice>
      )}
      <Link to="/login" className={`${BUTTON_CLASS} block text-center`}>
        Continue to sign in
      </Link>
    </Shell>
  );
}
