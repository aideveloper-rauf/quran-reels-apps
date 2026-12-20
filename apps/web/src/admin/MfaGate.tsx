/**
 * The admin panel opens only for a session started with a two-factor code. Admins without
 * two-factor set it up here (password, scan the QR code, confirm a code, keep the backup codes).
 */
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import QRCode from 'qrcode';
import { Copy, Download, LogOut, ShieldCheck, Smartphone } from 'lucide-react';
import type { AuthResponse } from '@quran-reels/shared-types';
import { api } from '../services/api.ts';
import { useSession } from '../site/session.ts';
import { BTN_GHOST, BTN_VIOLET, INPUT, PANEL } from './ui.tsx';

type Status = Awaited<ReturnType<typeof api.mfaStatus>>;

function Screen({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#060A1C] p-4 text-[15px] text-[#C9D3EA] [color-scheme:dark]">
      <div className={`${PANEL} w-full max-w-[460px] space-y-4 !p-6`}>{children}</div>
    </div>
  );
}

function Title({ text, sub }: { text: string; sub: string }) {
  return (
    <div className="flex items-start gap-3">
      <ShieldCheck className="h-10 w-10 shrink-0 text-[#FACC15]" aria-hidden="true" />
      <div>
        <h1 className="text-[19px] font-bold text-white">{text}</h1>
        <p className="text-[14px] text-[#C9D3EA]">{sub}</p>
      </div>
    </div>
  );
}

export function MfaGate({ onAuthenticated, children }: { onAuthenticated: (auth: AuthResponse) => void; children: ReactNode }) {
  const { token, logout } = useSession();
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!token) return;
    setError(null);
    api.mfaStatus(token).then(setStatus, (e: unknown) => setError(e instanceof Error ? e.message : 'Could not check two-factor sign-in.'));
  }, [token]);
  useEffect(load, [load]);

  if (error)
    return (
      <Screen>
        <Title text="Could not check your sign-in" sub={error} />
        <button type="button" onClick={load} className={`${BTN_VIOLET} w-full`}>
          Try again
        </button>
      </Screen>
    );
  if (!status) return <Screen>Checking your sign-in…</Screen>;
  if (status.enabled && status.sessionVerified) return <>{children}</>;
  if (status.enabled)
    return (
      <Screen>
        <Title text="Sign in again with your code" sub="This session was started without your two-factor code. Sign out, then sign in with your password and the code from your authenticator app." />
        <button type="button" onClick={() => void logout()} className={`${BTN_VIOLET} w-full`}>
          <LogOut className="h-4 w-4" aria-hidden="true" /> Sign out
        </button>
      </Screen>
    );
  if (!status.available)
    return (
      <Screen>
        <Title text="Two-factor sign-in is not ready" sub="The server is missing its two-factor key. The admin panel stays closed until it is configured." />
      </Screen>
    );
  return <MfaSetup onDone={(auth) => { if (auth) onAuthenticated(auth); load(); }} />;
}

function MfaSetup({ onDone }: { onDone: (auth: AuthResponse | null) => void }) {
  const { token, user, logout } = useSession();
  const [step, setStep] = useState<'password' | 'scan' | 'codes'>('password');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [secret, setSecret] = useState('');
  const [qr, setQr] = useState('');
  const [backup, setBackup] = useState<string[]>([]);
  const [auth, setAuth] = useState<AuthResponse | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(e: FormEvent, fn: () => Promise<void>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  if (step === 'password')
    return (
      <Screen>
        <Title text="Set up two-factor sign-in" sub="The admin panel needs a second step at sign-in: a 6-digit code from an authenticator app on your phone (Google Authenticator, Microsoft Authenticator, Authy…)." />
        <form
          className="space-y-3"
          onSubmit={(e) =>
            void run(e, async () => {
              const r = await api.mfaSetup(token!, password);
              setSecret(r.secret);
              setQr(await QRCode.toDataURL(r.otpauthUri, { margin: 1, width: 220, color: { dark: '#000000', light: '#ffffff' } }));
              setPassword('');
              setStep('scan');
            })
          }
        >
          <label className="block text-[14px] text-[#D6DEF0]">
            Confirm your password ({user?.email})
            <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={`${INPUT} mt-1 w-full`} />
          </label>
          {error && <p role="alert" className="text-[14px] text-[#FDA4AF]">{error}</p>}
          <button type="submit" disabled={busy || !password} className={`${BTN_VIOLET} w-full`}>
            {busy ? 'Checking…' : 'Continue'}
          </button>
          <button type="button" onClick={() => void logout()} className={`${BTN_GHOST} w-full`}>
            Sign out
          </button>
        </form>
      </Screen>
    );

  if (step === 'scan')
    return (
      <Screen>
        <Title text="Scan with your authenticator app" sub="In the app, add an account and scan this code. Then type the 6-digit code it shows." />
        <div className="flex flex-col items-center gap-2">
          {qr && <img src={qr} alt="QR code for your authenticator app" width={220} height={220} className="rounded-xl bg-white p-2" />}
          <p className="text-center text-[13px] text-[#AAB5C3]">Can't scan? Enter this key in the app:</p>
          <code className="select-all rounded-lg bg-[#0A1230] px-3 py-1.5 text-center font-mono text-[14px] tracking-wider text-white">{secret}</code>
        </div>
        <form
          className="space-y-3"
          onSubmit={(e) =>
            void run(e, async () => {
              const r = await api.mfaEnable(token!, code.replace(/\s+/g, ''));
              setBackup(r.backupCodes);
              setAuth(r.auth);
              setStep('codes');
            })
          }
        >
          <label className="block text-[14px] text-[#D6DEF0]">
            6-digit code from the app
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className={`${INPUT} mt-1 w-full text-center font-mono text-[20px] tracking-[0.3em]`}
            />
          </label>
          {error && <p role="alert" className="text-[14px] text-[#FDA4AF]">{error}</p>}
          <button type="submit" disabled={busy || code.replace(/\s+/g, '').length !== 6} className={`${BTN_VIOLET} w-full`}>
            <Smartphone className="h-4 w-4" aria-hidden="true" /> {busy ? 'Checking…' : 'Turn on two-factor sign-in'}
          </button>
        </form>
      </Screen>
    );

  const text = `Quran Studio admin backup codes (${user?.email})\nEach code works once, if your phone is lost.\n\n${backup.join('\n')}\n`;
  return (
    <Screen>
      <Title text="Two-factor sign-in is on" sub="Keep these backup codes somewhere safe (not on the same phone). Each works once if you lose your phone." />
      <ul className="grid grid-cols-2 gap-2 rounded-xl bg-[#0A1230] p-3 font-mono text-[15px] text-white">
        {backup.map((c) => (
          <li key={c} className="text-center">{c}</li>
        ))}
      </ul>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => void navigator.clipboard?.writeText(text).then(() => setSaved(true))} className={BTN_GHOST}>
          <Copy className="h-4 w-4" aria-hidden="true" /> Copy
        </button>
        <a
          href={`data:text/plain;charset=utf-8,${encodeURIComponent(text)}`}
          download="quran-studio-backup-codes.txt"
          onClick={() => setSaved(true)}
          className={BTN_GHOST}
        >
          <Download className="h-4 w-4" aria-hidden="true" /> Download
        </a>
      </div>
      <label className="flex items-center gap-2 text-[14px] text-[#D6DEF0]">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} /> I have saved my backup codes
      </label>
      <button type="button" disabled={!saved} onClick={() => onDone(auth)} className={`${BTN_VIOLET} w-full`}>
        Open the admin panel
      </button>
    </Screen>
  );
}
