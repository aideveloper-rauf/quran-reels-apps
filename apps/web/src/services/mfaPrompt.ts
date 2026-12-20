/**
 * The two-factor code step of signing in. api.login() calls askMfaCode() when the password was
 * right but the account has two-factor on; <MfaPromptHost/> (mounted once at the root) shows the
 * dialog, and the promise settles when the code is accepted or the person cancels.
 */
export type MfaInput = { code?: string; backupCode?: string };
export interface MfaRequest {
  /** Confirming a risky admin action (a fresh code) rather than signing in. */
  confirm?: string;
  submit: (input: MfaInput) => Promise<unknown>;
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
}

let current: MfaRequest | null = null;
const listeners = new Set<(r: MfaRequest | null) => void>();

export function onMfaRequest(fn: (r: MfaRequest | null) => void): () => void {
  listeners.add(fn);
  fn(current);
  return () => listeners.delete(fn);
}

function set(r: MfaRequest | null) {
  current = r;
  for (const fn of listeners) fn(r);
}

export function askMfaCode<T>(submit: (input: MfaInput) => Promise<T>, confirm?: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    set({
      confirm,
      submit,
      resolve: (v) => {
        set(null);
        resolve(v as T);
      },
      reject: (e) => {
        set(null);
        reject(e);
      },
    });
  });
}
