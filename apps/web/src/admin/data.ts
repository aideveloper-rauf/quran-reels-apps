/** Admin panel data: the API's /admin routes, with the signed-in admin's token. */
import { useEffect, useState } from 'react';
import { ApiError, apiRequest } from '../services/api.ts';
import { askMfaCode } from '../services/mfaPrompt.ts';
import { getSession, useSession } from '../site/session.ts';

export interface Overview {
  generatedAt: string;
  users: { total: number; verified: number; suspended: number; new30: number; newPrev30: number; active30: number; activePrev30: number };
  studio: {
    projects: number;
    exports: number;
    exportBytes: number;
    renders: Record<string, number>;
    projectStatus: Record<string, number>;
    topTemplates: { id: string; name: string; category: string; preview: string | null; projects: number }[];
  };
  content: {
    templates: number;
    templatesByCategory: Record<string, number>;
    reciters: number;
    recitations: number;
    editions: number;
    wordTimings: number;
    posts: number;
    answers: number;
    openReports: number;
  };
  days: { date: string; signups: number; signedIn: number; projects: number; exports: number }[];
  activity: { kind: string; who: string | null; what: string | null; at: string }[];
  server: {
    dbMs: number;
    load: number[];
    cpus: number;
    memTotal: number;
    memFree: number;
    uptimeSec: number;
    apiUptimeSec: number;
    node: string;
    disk: { totalBytes: number; freeBytes: number } | null;
  };
}

export interface AdminUser {
  id: string;
  email: string;
  displayName: string;
  isActive: boolean;
  emailVerified: boolean;
  createdAt: string;
  lastActiveAt: string | null;
  roles: string[];
  projects: number;
  exports: number;
  posts: number;
}

export interface Role {
  id: number;
  name: string;
  description: string;
  permissions: string[];
}

export interface LogRow {
  id: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  details: string | null;
  by: string | null;
  at: string;
}

export interface RenderJob {
  id: string;
  project_id: string;
  status: string;
  progress_pct: number;
  attempts: number;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export const SITE = 'https://quranstudio.org';

const auth = () => ({ Authorization: `Bearer ${getSession().token ?? ''}`, 'Content-Type': 'application/json' });

/** Loads an admin route once the admin is signed in; `reload` asks again. */
export function useAdmin<T>(path: string) {
  const { token } = useSession();
  const signedIn = Boolean(token);
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!signedIn) return;
    let off = false;
    setError(null);
    apiRequest<T>(`/admin${path}`, { headers: auth() })
      .then((d) => !off && setData(d))
      .catch((e: unknown) => !off && setError(e instanceof Error ? e.message : 'Could not load this.'));
    return () => {
      off = true;
    };
  }, [path, signedIn, tick]);
  return { data, error, reload: () => setTick((t) => t + 1) };
}

/**
 * Sends an admin change. Risky changes answer MFA_CODE_NEEDED: the code dialog then asks for a
 * current authenticator code and the change is sent again with it.
 */
export const adminSend = async <T>(path: string, method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', body?: unknown, confirm?: string): Promise<T> => {
  const send = (code?: string) =>
    apiRequest<T>(`/admin${path}`, {
      method,
      headers: { ...auth(), ...(code ? { 'X-MFA-Code': code } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  try {
    return await send();
  } catch (e) {
    if (!(e instanceof ApiError) || e.code !== 'MFA_CODE_NEEDED') throw e;
    return askMfaCode((input) => send(input.code), confirm ?? 'This change needs a fresh code.');
  }
};

/* ---------------------------------- format --------------------------------- */

export const num = (v: number) => v.toLocaleString('en');
export const bytes = (b: number) => {
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (b >= 1024 && i < u.length - 1) {
    b /= 1024;
    i++;
  }
  return `${b >= 10 || i === 0 ? Math.round(b) : b.toFixed(1)} ${u[i]}`;
};
export const date = (iso: string) => new Date(iso).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });
export const dateTime = (iso: string) => new Date(iso).toLocaleString('en', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
export function ago(iso: string | null): string {
  if (!iso) return 'Never';
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 30 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return date(iso);
}
export const duration = (sec: number) => {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  return d ? `${d} d ${h} h` : `${h} h ${Math.floor((sec % 3600) / 60)} min`;
};
/** Change against the previous period, e.g. "+12%"; null when there is nothing to compare. */
export function change(now: number, before: number): { text: string; up: boolean } | null {
  if (!before) return null;
  const p = Math.round(((now - before) / before) * 100);
  return { text: `${p >= 0 ? '+' : ''}${p}%`, up: p >= 0 };
}

/** What each permission lets a role do, grouped like the design's matrix. */
export const PERMISSIONS: { group: string; items: [string, string][] }[] = [
  { group: 'User Management', items: [['manage_users', 'View, suspend and change roles of users']] },
  { group: 'System & Settings', items: [['manage_settings', 'Change platform settings, email and AI keys']] },
  { group: 'Content Management', items: [['manage_quran_data', 'Manage Quran editions, reciters and recitations'], ['moderate_content', 'Moderate community posts and reports']] },
  { group: 'AI & Training', items: [['manage_training', 'Run word-sync training'], ['use_ai_alignment', 'Use automatic word sync in the Studio']] },
  { group: 'Studio', items: [['export_4k', 'Export videos in 4K'], ['upload_custom_audio', 'Upload their own recitation audio']] },
];

export const ROLE_LOOK: Record<string, { label: string; color: string }> = {
  admin: { label: 'Admin', color: 'from-[#7C3AED] to-[#5B21B6] border-[#C084FC]/60' },
  moderator: { label: 'Moderator', color: 'from-[#0E7490] to-[#155E75] border-[#22D3EE]/60' },
  editor: { label: 'Content Editor', color: 'from-[#B45309] to-[#78350F] border-[#FBBF24]/60' },
  creator: { label: 'Creator', color: 'from-[#15803D] to-[#14532D] border-[#4ADE80]/60' },
  user: { label: 'Member', color: 'from-[#1D4ED8] to-[#1E3A8A] border-[#60A5FA]/60' },
};
export const roleLabel = (r: string) => ROLE_LOOK[r]?.label ?? r.replace(/[_-]/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase());
