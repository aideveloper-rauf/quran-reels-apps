/** Dialog for the two-factor code at sign-in (see services/mfaPrompt.ts). */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { onMfaRequest, type MfaRequest } from '../services/mfaPrompt.ts';

export function MfaPromptHost() {
  const [req, setReq] = useState<MfaRequest | null>(null);
  const [value, setValue] = useState('');
  const [backup, setBackup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => onMfaRequest(setReq), []);
  useEffect(() => {
    if (!req) return;
    setValue('');
    setBackup(false);
    setError(null);
    window.setTimeout(() => input.current?.focus(), 30);
  }, [req]);
  if (!req) return null;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!req) return;
    setBusy(true);
    setError(null);
    try {
      const out = await req.submit(backup ? { backupCode: value.trim() } : { code: value.replace(/\s+/g, '') });
      req.resolve(out);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'That code did not work.';
      // An expired sign-in cannot be fixed with another code: close and let the person start again.
      if (/took too long/i.test(msg)) req.reject(new Error(msg));
      else {
        setError(msg);
        setValue('');
        input.current?.focus();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-labelledby="mfa-title">
      <form onSubmit={submit} className="w-full max-w-[380px] space-y-4 rounded-2xl border border-[#D4AF6A]/40 bg-[#0B1424] p-6 text-[#E6ECF5] shadow-2xl">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-9 w-9 shrink-0 text-[#D4AF6A]" aria-hidden="true" />
          <div>
            <h2 id="mfa-title" className="text-[18px] font-bold text-white">{req.confirm ? 'Confirm with your code' : 'Two-factor sign-in'}</h2>
            <p className="text-[13.5px] text-[#AAB5C3]">
              {req.confirm
                ? `${req.confirm} Enter the current 6-digit code from your authenticator app.`
                : backup
                  ? 'Enter one of your backup codes (each works once).'
                  : 'Enter the 6-digit code from your authenticator app.'}
            </p>
          </div>
        </div>
        <input
          ref={input}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          inputMode={backup ? 'text' : 'numeric'}
          autoComplete="one-time-code"
          maxLength={backup ? 12 : 7}
          placeholder={backup ? 'XXXX-XXXX' : '123 456'}
          aria-label={backup ? 'Backup code' : 'Six-digit code'}
          className="h-14 w-full rounded-xl border border-white/20 bg-[#07111F] text-center font-mono text-[24px] tracking-[0.3em] text-white outline-none focus:border-[#D4AF6A]"
        />
        {error && (
          <p role="alert" className="text-[14px] text-[#FDA4AF]">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy || value.trim().length < 6} className="h-12 w-full rounded-xl bg-[#D4AF6A] text-[15.5px] font-bold text-[#07111F] disabled:opacity-50">
          {busy ? 'Checking…' : req.confirm ? 'Confirm' : 'Verify and sign in'}
        </button>
        <div className="flex items-center justify-between text-[13.5px]">
          {req.confirm ? <span /> : <button type="button" onClick={() => { setBackup(!backup); setValue(''); setError(null); }} className="inline-flex items-center gap-1.5 text-[#A5B4FC] hover:text-white">
            <KeyRound className="h-4 w-4" aria-hidden="true" /> {backup ? 'Use the app code' : 'Use a backup code'}
          </button>}
          <button type="button" onClick={() => req.reject(new Error(req.confirm ? 'Cancelled.' : 'Sign-in cancelled.'))} className="text-[#AAB5C3] hover:text-white">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
