/** The Ummah community's data: posts and answers written by members, kept on our own server. Reading is open; writing needs an account. */
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { BookOpen, HandHeart, HeartHandshake, Landmark, Library, MessageCircle, Moon, Users, type LucideIcon } from 'lucide-react';
import { restoreSession } from '../../services/api.ts';
import { getSession, useSession } from '../../site/session.ts';

export type Two = [string, string];
export type PostKind = 'question' | 'discussion';
export interface Author {
  name: string;
  /** Moderator of the site. */
  team: boolean;
  /** Only sent to moderators. */
  id?: string;
}
export interface Post {
  id: string;
  kind: PostKind;
  topic: string;
  title: string;
  body: string;
  at: string;
  author: Author;
  mine: boolean;
  answers: number;
  likes: number;
  liked: boolean;
  best: string | null;
  hidden?: boolean;
}
export interface Answer {
  id: string;
  body: string;
  at: string;
  author: Author;
  mine: boolean;
  likes: number;
  liked: boolean;
  hidden?: boolean;
}
export interface Report {
  type: 'posts' | 'answers';
  id: string;
  postId: string;
  title: string;
  body: string;
  author: Author;
  reports: number;
  reasons: string[];
  hidden: boolean;
  at: string;
}
export interface Note {
  id: string;
  postId: string;
  title: string;
  who: string;
  text: string;
  at: string;
  fresh: boolean;
}

export const TOPICS: { key: string; label: Two; icon: LucideIcon }[] = [
  { key: 'quran', label: ['Quran & Tafsir', 'القرآن والتفسير'], icon: BookOpen },
  { key: 'hadith', label: ['Hadith & Sunnah', 'الحديث والسنة'], icon: Library },
  { key: 'worship', label: ['Prayer & Worship', 'الصلاة والعبادة'], icon: Moon },
  { key: 'seerah', label: ['Seerah & History', 'السيرة والتاريخ'], icon: Landmark },
  { key: 'family', label: ['Family & Youth', 'الأسرة والشباب'], icon: Users },
  { key: 'charity', label: ['Charity & Service', 'الخير والتطوع'], icon: HeartHandshake },
  { key: 'newmuslims', label: ['New Muslims', 'المسلمون الجدد'], icon: HandHeart },
  { key: 'general', label: ['General', 'عام'], icon: MessageCircle },
];
export const topicOf = (key: string) => TOPICS.find((t) => t.key === key) ?? TOPICS[TOPICS.length - 1];
export const REASONS: { key: string; label: Two }[] = [
  { key: 'insult', label: ['Insulting or hateful', 'إساءة أو كراهية'] },
  { key: 'religion', label: ['Wrong about the religion', 'خطأ في الدين'] },
  { key: 'spam', label: ['Advertising or spam', 'إعلان أو رسائل مزعجة'] },
  { key: 'privacy', label: ['Shows private details', 'يكشف بيانات خاصة'] },
  { key: 'other', label: ['Something else', 'سبب آخر'] },
];

export class CommunityError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export async function call<T>(path: string, init: { method?: string; body?: unknown } = {}, again = true): Promise<T> {
  const token = getSession().token;
  const res = await fetch(`/api/v1/community${path}`, {
    method: init.method ?? 'GET',
    headers: { Accept: 'application/json', ...(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  // The access token lives for minutes: get a new one once, then ask again.
  if (res.status === 401 && token && again && (await restoreSession())) return call(path, init, false);
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw new CommunityError(res.status, body?.error?.code ?? 'FAILED', body?.error?.message ?? 'The community is not available right now. Please try again.');
  return body as T;
}

/** A list or a thread; `path` null = nothing to load. Waits until it is known who is signed in. */
export function useCommunity<T>(path: string | null) {
  const { ready, user } = useSession();
  const [state, setState] = useState<{ path: string | null; data: T | null; error: CommunityError | null; loading: boolean }>({ path: null, data: null, error: null, loading: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!path || !ready) return;
    let alive = true;
    setState((s) => ({ path, data: s.path === path ? s.data : null, error: null, loading: true }));
    call<T>(path)
      .then((data) => alive && setState({ path, data, error: null, loading: false }))
      .catch((error: CommunityError) => alive && setState({ path, data: null, error, loading: false }));
    return () => {
      alive = false;
    };
  }, [path, ready, user?.id, n]);
  const reload = useCallback(() => setN((x) => x + 1), []);
  const change = useCallback((f: (d: T) => T) => setState((s) => (s.data ? { ...s, data: f(s.data) } : s)), []);
  return { ...state, reload, change };
}

// ---------- new answers to one's own posts ----------
let unread = 0;
let asked = 0;
const listeners = new Set<() => void>();
export function setUnread(n: number) {
  unread = n;
  listeners.forEach((l) => l());
}
export function useUnread(): number {
  const { user } = useSession();
  const id = user?.id;
  useEffect(() => {
    if (!id) return setUnread(0);
    const look = () => {
      if (document.visibilityState !== 'visible' || Date.now() - asked < 60_000) return;
      asked = Date.now();
      call<{ unread: number }>('/me')
        .then((r) => setUnread(r.unread))
        .catch(() => undefined);
    };
    look();
    const t = window.setInterval(look, 120_000);
    document.addEventListener('visibilitychange', look);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', look);
    };
  }, [id]);
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => unread,
    () => 0,
  );
}

export const ago = (iso: string, ar: boolean) => {
  const min = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (min < 1) return ar ? 'الآن' : 'just now';
  const rel = new Intl.RelativeTimeFormat(ar ? 'ar-u-nu-latn' : 'en', { numeric: 'auto' });
  return min < 60 ? rel.format(-min, 'minute') : min < 1440 ? rel.format(-Math.round(min / 60), 'hour') : min < 43200 ? rel.format(-Math.round(min / 1440), 'day') : new Intl.DateTimeFormat(ar ? 'ar-u-nu-latn' : 'en', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));
};
