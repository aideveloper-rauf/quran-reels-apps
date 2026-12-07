import { useEffect, useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Download, Eye, EyeOff, KeyRound, LogOut, ShieldCheck, Trash2 } from 'lucide-react';
import type { AuthResponse, UserProfile } from '@quran-reels/shared-types';
import { api, ApiError } from '../services/api.ts';

interface AuthPanelProps {
  user: UserProfile | null;
  initialMode?: 'login' | 'register';
  /** Needed for account actions (data export / deletion) when signed in. */
  accessToken?: string | null;
  onAuthenticated: (auth: AuthResponse) => void;
  onLogout: () => void;
}

const INPUT_CLASS =
  'w-full rounded-lg border border-[#D4AF6A]/25 bg-[#07111F] px-3 py-2.5 text-sm text-[#F5F1E8] placeholder:text-[#6B7A8C] focus:border-[#D4AF6A] focus:outline-none focus:ring-2 focus:ring-[#D4AF6A]/30';

function passwordStrength(pw: string): { score: number; label: string } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  const labels = ['Too short', 'Weak', 'Fair', 'Good', 'Strong', 'Very strong'];
  return { score, label: labels[score] };
}

function SignedInAccountCard({
  user,
  accessToken,
  onLogout,
}: {
  user: UserProfile;
  accessToken?: string | null;
  onLogout: () => void;
}) {
  const [busy, setBusy] = useState<'export' | 'delete' | 'password' | null>(null);
  const [showPwForm, setShowPwForm] = useState(false);
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState('');
  const [showDelete, setShowDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleExport() {
    if (!accessToken) return;
    setBusy('export');
    setError(null);
    try {
      const data = await api.exportMyData(accessToken);
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `quran-reels-account-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not export your data.');
    } finally {
      setBusy(null);
    }
  }

  async function handleChangePassword(e: FormEvent) {
    e.preventDefault();
    if (!accessToken) return;
    setBusy('password');
    setError(null);
    setNotice(null);
    try {
      const res = await api.changePassword(accessToken, currentPw, newPw);
      setNotice(res.message);
      setCurrentPw('');
      setNewPw('');
      setShowPwForm(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not change your password.');
    } finally {
      setBusy(null);
    }
  }

  async function handleDelete() {
    if (!accessToken || confirmDelete !== 'DELETE') return;
    setBusy('delete');
    setError(null);
    try {
      await api.deleteMyAccount(accessToken);
      onLogout();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete your account.');
      setBusy(null);
    }
  }

  return (
    <section
      aria-labelledby="account-heading"
      className="rounded-2xl border border-[#D4AF6A]/25 bg-[#101C2C] p-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#6ee7b7]">Signed in</p>
          <h2 id="account-heading" className="font-display text-xl font-bold text-[#F5F1E8]">
            {user.displayName}
          </h2>
          <p className="text-sm text-[#AAB5C3]">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 rounded-lg border border-[#D4AF6A]/30 px-4 py-2 text-sm font-medium text-[#F5F1E8] hover:border-[#D4AF6A] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign out
        </button>
      </div>

      <div className="flex flex-wrap gap-2 text-xs">
        {user.roles.map((role) => (
          <span
            key={role}
            className="inline-flex items-center gap-1 rounded-full border border-[#0D806A]/50 bg-[#0D806A]/15 px-2.5 py-0.5 text-[#6ee7b7]"
          >
            {role === 'admin' && <ShieldCheck className="h-3 w-3" aria-hidden="true" />}
            {role}
          </span>
        ))}
        <span className="rounded-full border border-[#D4AF6A]/25 px-2.5 py-0.5 text-[#AAB5C3]">
          Language: {user.preferences.uiLanguage}
        </span>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {notice && (
        <div role="status" className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-3 text-sm text-emerald-200">
          {notice}
        </div>
      )}

      {accessToken && (
        <div className="grid gap-3 border-t border-[#D4AF6A]/15 pt-5 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => setShowPwForm((v) => !v)}
            disabled={busy !== null}
            aria-expanded={showPwForm}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#D4AF6A]/30 px-4 py-2.5 text-sm text-[#F5F1E8] hover:border-[#D4AF6A] disabled:opacity-50"
          >
            <KeyRound className="h-4 w-4" aria-hidden="true" />
            Change password
          </button>
          <button
            type="button"
            onClick={() => void handleExport()}
            disabled={busy !== null}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#D4AF6A]/30 px-4 py-2.5 text-sm text-[#F5F1E8] hover:border-[#D4AF6A] disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {busy === 'export' ? 'Preparing…' : 'Download my data'}
          </button>
          <button
            type="button"
            onClick={() => setShowDelete((v) => !v)}
            disabled={busy !== null}
            aria-expanded={showDelete}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-rose-500/40 px-4 py-2.5 text-sm text-rose-200 hover:bg-rose-950/40 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete account
          </button>
          {showPwForm && (
            <form
              onSubmit={(e) => void handleChangePassword(e)}
              className="sm:col-span-3 grid gap-2 rounded-lg border border-[#D4AF6A]/25 bg-[#07111F]/60 p-4 sm:grid-cols-[1fr_1fr_auto]"
            >
              <input
                type="password"
                required
                autoComplete="current-password"
                aria-label="Current password"
                placeholder="Current password"
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
                className={INPUT_CLASS}
              />
              <input
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                aria-label="New password"
                placeholder="New password (8+ characters)"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                className={INPUT_CLASS}
              />
              <button
                type="submit"
                disabled={busy !== null}
                className="rounded-lg bg-[#0D806A] px-4 py-2 text-sm font-semibold text-[#F5F1E8] hover:bg-[#0f967d] disabled:opacity-50"
              >
                {busy === 'password' ? 'Saving…' : 'Update'}
              </button>
            </form>
          )}
          {showDelete && (
            <div className="sm:col-span-3 space-y-2 rounded-lg border border-rose-500/40 bg-rose-950/20 p-4">
              <p className="text-sm text-rose-100">
                This permanently deletes your account, projects and uploads. Type <strong>DELETE</strong> to confirm.
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  aria-label="Type DELETE to confirm account deletion"
                  value={confirmDelete}
                  onChange={(e) => setConfirmDelete(e.target.value)}
                  className={`${INPUT_CLASS} max-w-[12rem]`}
                />
                <button
                  type="button"
                  onClick={() => void handleDelete()}
                  disabled={confirmDelete !== 'DELETE' || busy !== null}
                  className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-500 disabled:opacity-40"
                >
                  {busy === 'delete' ? 'Deleting…' : 'Permanently delete'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export function AuthPanel({
  user,
  initialMode = 'login',
  accessToken,
  onAuthenticated,
  onLogout,
}: AuthPanelProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const ids = useId();

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    setError(null);
    setErrorCode(null);
    setInfo(null);
  }, [mode]);

  if (user) {
    return <SignedInAccountCard user={user} accessToken={accessToken} onLogout={onLogout} />;
  }

  const strength = passwordStrength(password);
  const passwordsMismatch = mode === 'register' && confirmPassword.length > 0 && password !== confirmPassword;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (mode === 'register' && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setErrorCode(null);
    setInfo(null);
    try {
      const auth =
        mode === 'register'
          ? await api.register({ email: email.trim(), password, displayName: displayName.trim() })
          : await api.login({ email: email.trim(), password });
      if ('verificationRequired' in auth) {
        setInfo(auth.message);
        setMode('login');
        setPassword('');
        setConfirmPassword('');
        return;
      }
      onAuthenticated(auth);
    } catch (err) {
      if (err instanceof ApiError) setErrorCode(err.code);
      if (err instanceof ApiError) {
        setError(
          err.status === 0 || err.code === 'HTTP_ERROR'
            ? 'Cannot reach the server. Please check your connection and try again.'
            : err.message,
        );
      } else {
        setError('Cannot reach the server. Please check your connection and try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-[#D4AF6A]/25 bg-[#101C2C] p-6 shadow-xl space-y-5">
      <div className="text-center">
        <h1 className="font-display text-2xl font-bold text-[#F5F1E8]">
          {mode === 'register' ? 'Create your free account' : 'Welcome back'}
        </h1>
        <p className="mt-1 text-sm text-[#AAB5C3]">
          {mode === 'register'
            ? 'Start creating verified Quran Reels in minutes.'
            : 'Sign in to continue to your Studio.'}
        </p>
      </div>

      <div role="tablist" aria-label="Authentication mode" className="flex gap-1 rounded-lg bg-[#07111F] p-1">
        {(['login', 'register'] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`flex-1 rounded-md py-2 text-sm font-medium transition ${
              mode === m ? 'bg-[#D4AF6A] text-[#07111F] font-semibold' : 'text-[#AAB5C3] hover:text-[#F5F1E8]'
            }`}
          >
            {m === 'login' ? 'Sign in' : 'Create account'}
          </button>
        ))}
      </div>

      {info && (
        <div role="status" className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 p-3 text-sm text-emerald-200">
          {info}
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-sm text-rose-200">
          {error}
          {errorCode === 'EMAIL_NOT_VERIFIED' && (
            <button
              type="button"
              onClick={() =>
                void api.resendVerification(email.trim()).then((r) => {
                  setError(null);
                  setInfo(r.message);
                })
              }
              className="mt-2 block font-semibold text-[#D4AF6A] hover:underline"
            >
              Resend verification email
            </button>
          )}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4" noValidate={false}>
        {mode === 'register' && (
          <div>
            <label htmlFor={`${ids}-name`} className="mb-1 block text-xs font-medium text-[#D5DCE6]">
              Display name
            </label>
            <input
              id={`${ids}-name`}
              type="text"
              required
              minLength={2}
              maxLength={120}
              autoComplete="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className={INPUT_CLASS}
              placeholder="e.g. Yusuf Ahmad"
            />
          </div>
        )}
        <div>
          <label htmlFor={`${ids}-email`} className="mb-1 block text-xs font-medium text-[#D5DCE6]">
            Email
          </label>
          <input
            id={`${ids}-email`}
            type="email"
            required
            maxLength={255}
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={INPUT_CLASS}
            placeholder="you@example.com"
          />
        </div>
        <div>
          <div className="mb-1 flex items-center justify-between">
            <label htmlFor={`${ids}-password`} className="block text-xs font-medium text-[#D5DCE6]">
              Password
            </label>
            {mode === 'login' && (
              <Link to="/forgot-password" className="text-xs text-[#D4AF6A] hover:underline">
                Forgot password?
              </Link>
            )}
          </div>
          <div className="relative">
            <input
              id={`${ids}-password`}
              type={showPassword ? 'text' : 'password'}
              required
              minLength={mode === 'register' ? 8 : 1}
              maxLength={128}
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${INPUT_CLASS} pr-10`}
              placeholder={mode === 'register' ? 'At least 8 characters' : 'Your password'}
              aria-describedby={mode === 'register' ? `${ids}-strength` : undefined}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-[#AAB5C3] hover:text-[#F5F1E8]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {mode === 'register' && password.length > 0 && (
            <div id={`${ids}-strength`} className="mt-2" aria-live="polite">
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((i) => (
                  <span
                    key={i}
                    className={`h-1 flex-1 rounded-full ${
                      i <= strength.score
                        ? strength.score <= 2
                          ? 'bg-amber-400'
                          : 'bg-emerald-400'
                        : 'bg-[#1E2B3C]'
                    }`}
                  />
                ))}
              </div>
              <p className="mt-1 text-xs text-[#AAB5C3]">Strength: {strength.label}</p>
            </div>
          )}
        </div>
        {mode === 'register' && (
          <div>
            <label htmlFor={`${ids}-confirm`} className="mb-1 block text-xs font-medium text-[#D5DCE6]">
              Confirm password
            </label>
            <input
              id={`${ids}-confirm`}
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className={INPUT_CLASS}
              aria-invalid={passwordsMismatch}
            />
            {passwordsMismatch && <p className="mt-1 text-xs text-rose-300">Passwords do not match.</p>}
          </div>
        )}
        <button
          type="submit"
          disabled={submitting || passwordsMismatch}
          className="w-full rounded-lg bg-[#0D806A] py-2.5 text-sm font-semibold text-[#F5F1E8] transition hover:bg-[#0f967d] disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
        >
          {submitting ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'}
        </button>
      </form>

      <p className="text-center text-xs text-[#6B7A8C]">
        By continuing you agree to our{' '}
        <Link to="/terms" className="text-[#D4AF6A] hover:underline">
          Terms
        </Link>{' '}
        and{' '}
        <Link to="/privacy" className="text-[#D4AF6A] hover:underline">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
