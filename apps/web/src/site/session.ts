/** Who is signed in, for any page. App.tsx keeps it up to date; the access token stays in memory only. */
import { useSyncExternalStore } from 'react';
import type { UserProfile } from '@quran-reels/shared-types';

export interface Session {
  user: UserProfile | null;
  token: string | null;
  /** False while a saved sign-in is still being looked up. */
  ready: boolean;
  logout: () => Promise<void>;
}
let session: Session = { user: null, token: null, ready: false, logout: async () => undefined };
const listeners = new Set<() => void>();

export function setSession(next: Session) {
  session = next;
  listeners.forEach((l) => l());
}
export const getSession = () => session;
export function useSession(): Session {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => session,
    () => session,
  );
}
