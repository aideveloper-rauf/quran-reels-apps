import { askMfaCode } from './mfaPrompt.ts';
import type {
  AlignmentJobDetail,
  DiscoverAudioManifest,
  DiscoverAyahTimings,
  DiscoverWordTimings,
  DiscoverRecitationImport,
  DiscoverAyahResult,
  DiscoverEdition,
  DiscoverPassage,
  DiscoverReciter,
  DiscoverSearchResult,
  DiscoverSource,
  DiscoverStatus,
  DiscoverTajweedResult,
  AlignmentRevisionItem,
  AuthResponse,
  EditorClip,
  EditorRevisionItem,
  EditorTrack,
  ExportItem,
  RenderHistoryItem,
  ExportValidationResult,
  HealthCheckResponse,
  MediaAssetItem,
  ProjectSetupSettings,
  ProjectSummary,
  QuranAyah,
  QuranEdition,
  QuranSurah,
  Recitation,
  Reciter,
  RenderJobStatusResponse,
  RendererCapabilities,
  StudioSummaryStats,
  SyncCanonicalAyah,
  StudioReciterOption,
  TemplateItem,
  TranslationItem,
  UploadIntentResponse,
  UserProfile,
  VerificationReport,
} from '@quran-reels/shared-types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

/** Link that saves a whole-surah recording as a file ('' = our Recitation Library). */
export function surahAudioDownloadUrl(reciter: string, surah: number): string {
  return reciter
    ? `${API_BASE}/discover/audio-download?reciter=${encodeURIComponent(reciter)}&surah=${surah}`
    : `${API_BASE}/quran/surahs/${surah}/audio?download=1`;
}
/** Legacy key (tokens used to live in localStorage). Only read once to migrate, then removed. */
const LEGACY_AUTH_STORAGE_KEY = 'quran_reels_auth';
const AUTH_HEADERS = { 'X-Auth-Transport': 'cookie' };

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

interface AuthSessionHandlers {
  onRefreshed?: (auth: AuthResponse) => void;
  onExpired?: () => void;
}

let sessionHandlers: AuthSessionHandlers = {};
let refreshInFlight: Promise<AuthResponse | null> | null = null;

export function setAuthSessionHandlers(handlers: AuthSessionHandlers): void {
  sessionHandlers = handlers;
}

/**
 * Session model: the refresh token lives in an HttpOnly, SameSite=Strict cookie that page
 * scripts cannot read, and the short-lived access token is only held in memory. An XSS bug
 * therefore cannot steal a long-lived session.
 */
async function callRefreshEndpoint(legacyRefreshToken?: string): Promise<Response> {
  return fetch(`${API_BASE}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...AUTH_HEADERS },
    body: JSON.stringify(legacyRefreshToken ? { refreshToken: legacyRefreshToken } : {}),
  });
}

async function refreshOnce(): Promise<AuthResponse | null> {
  let legacy: string | undefined;
  try {
    const saved = localStorage.getItem(LEGACY_AUTH_STORAGE_KEY);
    if (saved) legacy = (JSON.parse(saved) as { refreshToken?: string }).refreshToken;
  } catch {
    legacy = undefined;
  }
  localStorage.removeItem(LEGACY_AUTH_STORAGE_KEY);

  let res = await callRefreshEndpoint(legacy);
  if (res.status === 401 && (legacy || !('locks' in navigator))) {
    // Without locks another tab may have just rotated the cookie; retry once with the fresh cookie.
    await new Promise((r) => setTimeout(r, 350));
    res = await callRefreshEndpoint();
  }
  if (!res.ok) return null;
  return (await res.json()) as AuthResponse;
}

async function performTokenRefresh(): Promise<AuthResponse | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      // Serialize refreshes across tabs so they don't race on the rotating cookie.
      const locks = (navigator as Navigator & { locks?: LockManager }).locks;
      const auth = locks
        ? await locks.request('quran-reels-auth-refresh', () => refreshOnce())
        : await refreshOnce();
      if (!auth) {
        sessionHandlers.onExpired?.();
        return null;
      }
      sessionHandlers.onRefreshed?.(auth);
      return auth;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

/** Restores the session from the HttpOnly cookie on page load. Resolves null when signed out. */
export function restoreSession(): Promise<AuthResponse | null> {
  return performTokenRefresh();
}

async function request<T>(path: string, options?: RequestInit, allowRetry = true): Promise<T> {
  // Admin changes (reciters, editions, templates…) must be visible immediately.
  if (options?.method && options.method !== 'GET' && path.startsWith('/admin')) clearStaticCache();
  const incomingHeaders = (options?.headers ?? {}) as Record<string, string>;
  const hasAuthHeader = Boolean(incomingHeaders.Authorization || incomingHeaders.authorization);

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...incomingHeaders,
    },
  });

  if (
    res.status === 401 &&
    allowRetry &&
    hasAuthHeader &&
    !path.startsWith('/auth/')
  ) {
    const refreshed = await performTokenRefresh();
    if (refreshed?.accessToken) {
      return request<T>(
        path,
        {
          ...options,
          headers: {
            ...incomingHeaders,
            Authorization: `Bearer ${refreshed.accessToken}`,
          },
        },
        false,
      );
    }
  }

  const data = (await res.json().catch(() => ({}))) as {
    error?: { code?: string; message?: string };
  };

  if (!res.ok) {
    throw new ApiError(
      res.status,
      data.error?.code ?? (res.status === 429 ? 'TOO_MANY_REQUESTS' : 'HTTP_ERROR'),
      data.error?.message ?? (res.status === 429 ? 'Too many requests from your network. Please wait a few minutes and try again.' : `Request failed with HTTP ${res.status}`),
    );
  }

  return data as T;
}

export interface AiDesignSuggestion {
  title: string;
  rationale: string;
  themeColor?: 'gold' | 'emerald' | 'teal' | 'sapphire' | 'ruby' | 'amethyst';
  highlightEffect?: string;
  highlightColor?: string;
  arabicFont?: string;
  translationFont?: string;
  arabicColor?: string;
  translationColor?: string;
  textStylePreset?: string;
  transition?: string;
  transitionMs?: number;
  filter?: string;
  frameBorder?: string;
  vignette?: number;
  particles?: boolean;
  layoutPreset?: 'center' | 'top' | 'bottom' | 'lower-third' | 'cinematic';
  backgroundId?: string;
  overlayColor?: string;
  overlayOpacity?: number;
  elements?: Array<{ assetKey: string; x: number; y: number; scale: number; color?: string }>;
}

/**
 * In-memory cache for data that does not change while the app is open (Surahs, editions,
 * translations, reciters, templates, Surah text). Moving between steps no longer re-downloads it.
 * Failed requests are not cached.
 */
const STATIC_TTL_MS = 10 * 60 * 1000;
const staticCache = new Map<string, { at: number; value: Promise<unknown> }>();
function cachedStatic<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = staticCache.get(key);
  if (hit && Date.now() - hit.at < STATIC_TTL_MS) return hit.value as Promise<T>;
  const value = load().catch((err) => {
    staticCache.delete(key);
    throw err;
  });
  staticCache.set(key, { at: Date.now(), value });
  return value;
}
/**
 * The source offers these tafsirs in five languages as raw machine translations with serious mistakes, so they are never
 * shown. Its other translated tafsirs (Al-Mukhtasar, Ma'ariful Qur'an, Tazkirul Quran, …) are published works.
 */
export const isMachineTafsir = (id: string) => /^(en|es|id|tr|ur)\.(muyassar|wasit|muyassarghareeb|ibnkathir|baghawi|jalalayn|saddi|tabari|osaimi|qurtubi|tanwiralmiqbas|qatayba)$/.test(id);

/**
 * The recording to play: our own copy where the browser can play it, with the source's file as the fallback.
 * Both have the same time line, so a switch in the middle of a surah goes on at the same word.
 */
export function pickRecording(m: { surahAudioUrl?: string | null; ownAudioUrl?: string | null }): { url: string | null; fallback: string | null } {
  const source = m.surahAudioUrl ?? null;
  const plays = Boolean(m.ownAudioUrl) && document.createElement('audio').canPlayType('audio/webm; codecs="opus"') !== '';
  return plays ? { url: m.ownAudioUrl!, fallback: source } : { url: source, fallback: null };
}

const RECITERS_SCHEMA = 6;

/** Fills coverage fields missing from an older/cached /discover/reciters response. */
export function normalizeReciter(r: DiscoverReciter): DiscoverReciter {
  const language = r.language ?? r.identifier.split('.')[0] ?? '';
  return {
    ...r,
    language,
    isQuranRecitation: r.isQuranRecitation ?? (language === 'ar' && r.narratorIdentifier === 'quran-hafs'),
    perAyahAudio: r.perAyahAudio ?? r.hasVerseByVerseAudio,
    wholeSurahAudio: r.wholeSurahAudio ?? r.hasSurahAudio,
  };
}

/** Drop cached catalogue data (e.g. after an admin edits recitations or templates). */
export function clearStaticCache(): void {
  staticCache.clear();
}

/** The source gives many translated tafsirs only their Arabic title. */
const TAFSIR_NAMES: Record<string, string> = {
  mukhtasar: 'Al-Mukhtasar',
  ahsanulbayaan: 'Ahsanul Bayaan',
  abubakrzakaria: 'Abu Bakr Zakaria',
  ibnkathir: 'Ibn Kathir',
  fathulmajid: 'Fathul Majid',
  tazkirulquran: 'Tazkirul Quran',
  maarifulquran: 'Maariful Quran',
  saddi: 'As-Saadi',
  rebar: 'Rebar',
  bayanulquran: 'Bayanul Quran',
  zilal: 'Fi Zilal al-Quran',
};
const withLatinName = (e: DiscoverEdition): DiscoverEdition => {
  const name = e.language !== 'ar' && /[ء-ي]/.test(e.englishName) ? TAFSIR_NAMES[e.identifier.split('.')[1]] : undefined;
  return name ? { ...e, englishName: name } : e;
};

/** Some tafsir texts carry "<br/>" as plain characters: show the line break, not the code. */
const withLineBreaks = <A extends { text: string }, T extends { ayahs: A[] }>(r: T & { ayahs: A[] }): T => ({
  ...r,
  ayahs: r.ayahs.map((a) => (/<br/i.test(a.text) ? { ...a, text: a.text.replace(/\s*<br\s*\/?>\s*/gi, '\n') } : a)),
});

export const api = {
  getHealth: () => request<HealthCheckResponse>('/health'),

  register: (payload: { email: string; password: string; displayName: string }) =>
    request<AuthResponse | { verificationRequired: true; message: string }>('/auth/register', {
      method: 'POST',
      credentials: 'include',
      headers: AUTH_HEADERS,
      body: JSON.stringify(payload),
    }),

  /** Signs in; with two-factor on, the code dialog (MfaPromptHost) finishes the sign-in. */
  login: async (payload: { email: string; password: string }): Promise<AuthResponse> => {
    const r = await request<AuthResponse | { mfaRequired: true; mfaToken: string }>('/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: AUTH_HEADERS,
      body: JSON.stringify(payload),
    });
    if ('mfaRequired' in r) return askMfaCode((input) => api.mfaLogin({ mfaToken: r.mfaToken, ...input }));
    return r;
  },

  mfaLogin: (payload: { mfaToken: string; code?: string; backupCode?: string }) =>
    request<AuthResponse & { backupCodesLeft?: number }>('/auth/mfa/login', {
      method: 'POST',
      credentials: 'include',
      headers: AUTH_HEADERS,
      body: JSON.stringify(payload),
    }),

  mfaStatus: (accessToken: string) =>
    request<{ available: boolean; enabled: boolean; enabledAt: string | null; backupCodesLeft: number; sessionVerified: boolean }>('/auth/mfa/status', {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  mfaSetup: (accessToken: string, password: string) =>
    request<{ secret: string; otpauthUri: string }>('/auth/mfa/setup', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ password }),
    }),

  mfaEnable: (accessToken: string, code: string) =>
    request<{ backupCodes: string[]; auth: AuthResponse | null }>('/auth/mfa/enable', {
      method: 'POST',
      credentials: 'include',
      headers: { ...AUTH_HEADERS, Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ code }),
    }),

  mfaBackupCodes: (accessToken: string, code: string) =>
    request<{ backupCodes: string[] }>('/auth/mfa/backup-codes', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ code }),
    }),

  mfaDisable: (accessToken: string, password: string, code: string) =>
    request<{ disabled: boolean }>('/auth/mfa/disable', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ password, code }),
    }),

  logout: () =>
    request<{ loggedOut: boolean }>('/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: AUTH_HEADERS,
      body: '{}',
    }),

  forgotPassword: (email: string) =>
    request<{ sent: boolean; message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetPassword: (token: string, password: string) =>
    request<{ reset: boolean; message: string }>('/auth/reset-password', {
      method: 'POST',
      credentials: 'include',
      body: JSON.stringify({ token, password }),
    }),

  verifyEmail: (token: string) =>
    request<{ verified: boolean; message: string }>('/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),

  resendVerification: (email: string) =>
    request<{ sent: boolean; message: string }>('/auth/resend-verification', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  changePassword: (accessToken: string, currentPassword: string, newPassword: string) =>
    request<{ changed: boolean; message: string }>('/auth/change-password', {
      method: 'POST',
      credentials: 'include',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  getMe: (accessToken: string) =>
    request<UserProfile>('/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  exportMyData: (accessToken: string) =>
    request<Record<string, unknown>>('/me/export', {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  deleteMyAccount: (accessToken: string) =>
    request<{ deleted: boolean }>('/me', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  // --- Discover: Qurani.ai free General APIs, always via our backend (validated, cached, attributed) ---
  discover: {
    status: () => request<DiscoverStatus>('/discover/status'),
    editions: (filter: { format?: 'text' | 'audio'; type?: string; language?: string }) => {
      const qs = new URLSearchParams(Object.entries(filter).filter(([, v]) => v) as [string, string][]).toString();
      const path = `/discover/editions?${qs}`;
      return cachedStatic(path, async () => {
        const r = await request<{ editions: DiscoverEdition[]; source: DiscoverSource }>(path);
        return { ...r, editions: r.editions.filter((e) => !isMachineTafsir(e.identifier)).map(withLatinName) };
      });
    },
    /**
     * The "v" parameter changes whenever the reciter fields change, so a browser never reuses a
     * cached list of an older shape; normalizeReciter also fills fields a stale response lacks.
     */
    reciters: () =>
      cachedStatic(`/discover/reciters?v=${RECITERS_SCHEMA}`, async () => {
        const res = await request<{ reciters: DiscoverReciter[]; source: DiscoverSource }>(`/discover/reciters?v=${RECITERS_SCHEMA}`);
        return { ...res, reciters: res.reciters.map(normalizeReciter) };
      }),
    ayah: (reference: string, editions: string[]) => {
      const path = `/discover/ayah/${encodeURIComponent(reference)}?editions=${editions.map(encodeURIComponent).join(',')}`;
      return cachedStatic(path, async () => withLineBreaks(await request<DiscoverAyahResult>(path)));
    },
    randomAyah: (editions: string[]) =>
      request<DiscoverAyahResult>(`/discover/ayah/random?editions=${editions.map(encodeURIComponent).join(',')}`),
    passage: (kind: 'surah' | 'juz' | 'hizb' | 'hizb-quarter' | 'page' | 'manzil' | 'ruku' | 'sajdas', number: number, edition: string) => {
      const path =
        kind === 'sajdas'
          ? `/discover/sajdas?edition=${encodeURIComponent(edition)}`
          : `/discover/${kind}/${number}?edition=${encodeURIComponent(edition)}`;
      return cachedStatic(path, async () => withLineBreaks(await request<DiscoverPassage>(path)));
    },
    search: (params: { q: string; language?: string; edition?: string; surah?: number; exact: boolean; limit: number; offset: number }) => {
      const qs = new URLSearchParams({ q: params.q, exact: String(params.exact), limit: String(params.limit), offset: String(params.offset) });
      if (params.edition) qs.set('edition', params.edition);
      else if (params.language) qs.set('language', params.language);
      if (params.surah) qs.set('surah', String(params.surah));
      return request<DiscoverSearchResult>(`/discover/search?${qs.toString()}`);
    },
    tajweed: (reference: string) => {
      const path = `/discover/tajweed/${encodeURIComponent(reference)}`;
      return cachedStatic(path, () => request<DiscoverTajweedResult>(path));
    },
    audio: (reciter: string, surah: number, from?: number, to?: number) => {
      const qs = new URLSearchParams({ reciter, surah: String(surah), v: '4' });
      if (from) qs.set('from', String(from));
      if (to) qs.set('to', String(to));
      const path = `/discover/audio?${qs.toString()}`;
      return cachedStatic(path, () => request<DiscoverAudioManifest>(path));
    },
    /** Ayah start/end times in a whole-surah recording ("library" = our own recording). */
    timings: (reciter: string, surah: number) => {
      const path = `/discover/timings?reciter=${encodeURIComponent(reciter)}&surah=${surah}&v=5`;
      return cachedStatic(path, () => request<DiscoverAyahTimings>(path));
    },
    /** Each verified word's time in a whole-surah recording (word-by-word highlighting). */
    wordTimings: (reciter: string, surah: number) => {
      const path = `/discover/word-timings?reciter=${encodeURIComponent(reciter)}&surah=${surah}&v=12`;
      return cachedStatic(path, () => request<DiscoverWordTimings>(path));
    },
    /** Who can be used for these ayahs in a video, and how long each one takes. */
    studioReciters: (surah: number, from: number, to: number) => {
      const path = `/discover/studio-reciters?surah=${surah}&from=${from}&to=${to}`;
      return cachedStatic(path, () => request<{ reciters: StudioReciterOption[] }>(path));
    },
    /** Cuts the chosen ayahs from a catalogue reciter's recording, with its word times. */
    importRecitation: (accessToken: string, body: { reciter: string; surah: number; from: number; to: number }) =>
      request<DiscoverRecitationImport>('/discover/recitations', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
  },

  getEditions: () => cachedStatic('editions', () => request<{ editions: QuranEdition[] }>('/quran/editions')),
  getSurahs: () => cachedStatic('surahs', () => request<{ surahs: QuranSurah[] }>('/quran/surahs')),
  getSurahAyahs: (surahNumber: number, editionId?: string, translationId?: string | null) => {
    const params = new URLSearchParams();
    if (editionId) params.set('editionId', editionId);
    if (translationId) params.set('translationId', translationId);
    const qs = params.toString();
    const path = `/quran/surahs/${surahNumber}/ayahs${qs ? `?${qs}` : ''}`;
    // Canonical Surah text never changes while the app is open.
    return cachedStatic(path, () => request<{ editionId: string; surahNumber: number; ayahs: QuranAyah[] }>(path));
  },

  searchQuran: (q: string) =>
    request<{
      query: string;
      results: Array<{
        ayahId: number;
        editionId: string;
        surahNumber: number;
        ayahNumber: number;
        surahNameArabic: string;
        surahNameTransliteration: string;
        textCanonical: string;
      }>;
    }>(`/quran/search?q=${encodeURIComponent(q)}`),

  getReciters: () => cachedStatic('reciters', () => request<{ reciters: Reciter[] }>('/reciters')),
  getRecitations: (
    params?: {
      surahNumber?: number;
      reading?: string;
      style?: string;
      q?: string;
      mine?: boolean;
    },
    accessToken?: string | null,
  ) => {
    const sp = new URLSearchParams();
    if (params?.surahNumber) sp.set('surahNumber', String(params.surahNumber));
    if (params?.reading) sp.set('reading', params.reading);
    if (params?.style) sp.set('style', params.style);
    if (params?.q) sp.set('q', params.q);
    if (params?.mine) sp.set('mine', 'true');
    const qs = sp.toString();
    return request<{ recitations: Recitation[] }>(`/recitations${qs ? `?${qs}` : ''}`, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    });
  },

  requestRecitationUploadIntent: (
    accessToken: string,
    payload: {
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      surahNumber: number;
      ayahStart: number;
      ayahEnd: number;
      reading?: string;
      durationMs?: number;
    },
  ) =>
    request<{
      recitationId: string;
      objectKey: string;
      presignedPutUrl: string;
      expiresAt: string;
      retentionNotice: string;
    }>('/recitations/upload-intent', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(payload),
    }),

  completeRecitationUpload: (accessToken: string, recitationId: string) =>
    request<{ recitationId: string; status: string; durationMs: number; sizeBytes: number | null }>(
      `/recitations/${recitationId}/complete`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      },
    ),

  getRecitationStreamUrl: (accessToken: string, recitationId: string) =>
    request<{ streamUrl: string; expiresAt: string | null }>(
      `/recitations/${recitationId}/stream-url`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    ),

  deleteRecitation: (accessToken: string, recitationId: string) =>
    request<{ deleted: boolean }>(`/recitations/${recitationId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  extractAudioFromVideo: (
    accessToken: string,
    payload: {
      mediaId: string;
      format: 'mp3' | 'wav';
      surahNumber: number;
      ayahStart: number;
      ayahEnd: number;
      reading?: string;
    },
  ) =>
    request<{ recitationId: string; status: string; format: string; durationMs: number }>(
      '/recitations/extract-from-video',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify(payload),
      },
    ),

  validateProjectRecitation: (
    accessToken: string,
    projectId: string,
    recitationId?: string | null,
  ) =>
    request<{
      compatible: boolean;
      missingVerses: Array<{ surahNumber: number; ayahNumber: number }>;
      checks: Array<{ code: string; label: string; passed: boolean; detail: string }>;
      summaryMessage: string;
    }>(`/projects/${projectId}/validate-recitation`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ recitationId }),
    }),

  getStudioSummary: (accessToken: string) =>
    request<{ summary: StudioSummaryStats }>('/studio/summary', {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  listProjects: (accessToken: string, page = 1, limit = 12) =>
    request<{
      projects: ProjectSummary[];
      pagination?: { page: number; limit: number; total: number };
    }>(`/projects?page=${page}&limit=${limit}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  createProject: (
    accessToken: string,
    payload: {
      title: string;
      editionId: string;
      translationId?: string | null;
      recitationId?: string | null;
      templateId?: string | null;
      backgroundMediaId?: string | null;
      targetDurationSec?: number;
      settings?: Partial<ProjectSetupSettings>;
      verses: Array<{ surahNumber: number; ayahNumber: number }>;
    },
  ) =>
    request<{ id: string; title: string; status: string }>('/projects', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(payload),
    }),

  getProject: (accessToken: string, projectId: string) =>
    request<{
      project: {
        id: string;
        title: string;
        editionId: string;
        translationId: string | null;
        recitationId: string | null;
        templateId: string | null;
        backgroundMediaId: string | null;
        targetDurationSec: number;
        status: string;
        settings: ProjectSetupSettings;
        verses: Array<{ sequenceOrder: number; surahNumber: number; ayahNumber: number }>;
      };
    }>(`/projects/${projectId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  updateProject: (
    accessToken: string,
    projectId: string,
    payload: {
      title?: string;
      editionId?: string;
      translationId?: string | null;
      recitationId?: string | null;
      templateId?: string | null;
      backgroundMediaId?: string | null;
      targetDurationSec?: number;
      settings?: Partial<ProjectSetupSettings>;
      verses?: Array<{ surahNumber: number; ayahNumber: number }>;
    },
  ) =>
    request<{ updated: boolean }>(`/projects/${projectId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(payload),
    }),

  validateProjectVerses: (accessToken: string, projectId: string) =>
    request<{
      valid: boolean;
      summaryMessage: string;
      checks: Array<{ code: string; label: string; passed: boolean; detail: string }>;
    }>(`/projects/${projectId}/validate-verses`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  getRendererCapabilities: () =>
    cachedStatic('capabilities', () => request<{ capabilities: RendererCapabilities }>('/rendering/capabilities')),

  runAlignment: (accessToken: string, projectId: string, recitationId?: string) =>
    request<{ jobId: string; status: string; wordCount: number }>(
      `/projects/${projectId}/alignment`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ recitationId }),
      },
    ),

  getLatestProjectAlignment: (accessToken: string, projectId: string) =>
    request<{
      project: {
        id: string;
        title: string;
        editionId: string;
        editionName: string;
        reading: string;
        recitationId: string | null;
        reciterName: string | null;
        recitationDurationMs: number;
      };
      ayahs: SyncCanonicalAyah[];
      alignment: AlignmentJobDetail | null;
      revisions: AlignmentRevisionItem[];
    }>(`/projects/${projectId}/alignment/latest`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  startAlignmentJob: (accessToken: string, projectId: string, recitationId?: string) =>
    request<{ jobId: string; status: string }>(
      `/projects/${projectId}/alignment/start`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ recitationId }),
      },
    ),

  retryAyahAlignment: (
    accessToken: string,
    jobId: string,
    surahNumber: number,
    ayahNumber: number,
  ) =>
    request<{ updatedWords: number }>(`/alignment/${jobId}/retry-ayah`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ surahNumber, ayahNumber }),
    }),

  getAlignmentJob: (accessToken: string, jobId: string) =>
    request<{ alignment: AlignmentJobDetail }>(`/alignment/${jobId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  saveAlignmentCorrections: (
    accessToken: string,
    jobId: string,
    payload: {
      approve: boolean;
      timings: Array<{ wordId: number; startMs: number; endMs: number }>;
    },
  ) =>
    request<{ jobId: string; status: string }>(`/alignment/${jobId}/corrections`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(payload),
    }),

  getTemplates: () => cachedStatic('templates', () => request<{ templates: TemplateItem[] }>('/templates')),

  verifyProject: (accessToken: string, projectId: string) =>
    request<{ report: VerificationReport }>(`/projects/${projectId}/verify`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  validateProjectDesign: (
    accessToken: string,
    projectId: string,
    payload: { templateId?: string; backgroundMediaId?: string | null; aspectRatio?: string },
  ) =>
    request<{
      valid: boolean;
      checks: Array<{ code: string; label: string; passed: boolean; detail: string }>;
      summaryMessage: string;
    }>(`/projects/${projectId}/validate-design`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(payload),
    }),

  getMediaStreamUrl: (accessToken: string, mediaId: string) =>
    request<{ streamUrl: string; expiresAt: string }>(`/media/${mediaId}/stream-url`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  submitRender: (accessToken: string, projectId: string, templateId: string) =>
    request<{ jobId: string; status: string; progressPct: number }>(
      `/projects/${projectId}/render`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Idempotency-Key': `render-${projectId}-${templateId}-${Date.now()}`,
        },
        body: JSON.stringify({ templateId }),
      },
    ),

  getRenderJob: (accessToken: string, jobId: string) =>
    request<{ renderJob: RenderJobStatusResponse }>(`/render-jobs/${jobId}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  cancelRenderJob: (accessToken: string, jobId: string) =>
    request<{ jobId: string; status: string }>(`/render-jobs/${jobId}/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  retryRenderJob: (accessToken: string, jobId: string) =>
    request<{ jobId: string; status: string; progressPct: number }>(`/render-jobs/${jobId}/retry`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  getEditorState: (accessToken: string, projectId: string) =>
    request<{
      tracks: EditorTrack[];
      clips: EditorClip[];
      revisions: EditorRevisionItem[];
      totalDurationMs: number;
    }>(`/projects/${projectId}/editor`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  saveEditorState: (
    accessToken: string,
    projectId: string,
    payload: {
      tracks: EditorTrack[];
      clips: EditorClip[];
      summary?: string;
      settings?: Partial<ProjectSetupSettings>;
    },
  ) =>
    request<{ saved: boolean; revisionNumber: number; savedAt: string }>(
      `/projects/${projectId}/editor/save`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify(payload),
      },
    ),

  validateExport: (
    accessToken: string,
    projectId: string,
    payload?: { aspectRatio?: string; resolution?: string; fps?: number },
  ) =>
    request<ExportValidationResult>(`/projects/${projectId}/export/validate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(payload ?? {}),
    }),

  getAdminSettings: (accessToken: string) =>
    request<{
      settings: Record<string, Record<string, unknown>>;
      lastUpdatedAt: string | null;
      trainingJobs: Array<{
        id: string;
        datasetName: string;
        modelName: string;
        versionLabel: string;
        experimentName?: string | null;
        trainingMode?: string;
        status: string;
        accuracyPct: number | null;
        progressPct: number;
        metrics?: Record<string, number> | null;
        epochMetrics?: Array<Record<string, number>>;
        checkpointPath?: string | null;
        isBestModel?: boolean;
        logsText?: string | null;
        createdAt: string;
        completedAt?: string | null;
      }>;
      smtpLogs: Array<{
        id: string;
        recipientEmail: string;
        subject: string;
        status: string;
        errorMessage: string | null;
        createdAt: string;
      }>;
    }>('/admin/settings', {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  saveAdminSettingsModule: (
    accessToken: string,
    moduleKey: string,
    value: Record<string, unknown>,
    secrets?: Record<string, string>,
  ) =>
    request<{ saved: boolean; module: string }>(`/admin/settings/${moduleKey}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ value, secrets }),
    }),

  startAdminTrainingJob: (
    accessToken: string,
    modelName: string,
    datasetName: string,
    config?: Record<string, unknown>,
    rules?: Record<string, unknown>,
    extra?: {
      datasetConfig?: Record<string, unknown>;
      audioProcessing?: Record<string, unknown>;
      outputManagement?: Record<string, unknown>;
    },
  ) =>
    request<{ jobId: string; versionLabel?: string; experimentName?: string; status: string; progressPct: number }>(
      '/admin/settings/training/start',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ modelName, datasetName, config, rules, ...(extra ?? {}) }),
      },
    ),

  testAdminSmtp: (
    accessToken: string,
    payload: { host: string; port: number; recipientEmail?: string },
  ) =>
    request<{ connected: boolean; status: string; errorMessage: string | null }>(
      '/admin/settings/smtp/test',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify(payload),
      },
    ),

  resetAdminSettings: (accessToken: string) =>
    request<{ reset: boolean }>('/admin/settings/reset', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  testAdminLlmProvider: (
    accessToken: string,
    payload: {
      providerId: string;
      type: string;
      model: string;
      endpointUrl: string;
      apiKey?: string;
      prompt?: string;
    },
  ) =>
    request<{
      connected: boolean;
      statusCode: number;
      latencyMs: number;
      model: string;
      responseText: string | null;
      usage?: { totalTokens?: number };
      message: string;
    }>('/admin/settings/llm/test', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(payload),
    }),

  fetchAdminLlmModels: (
    accessToken: string,
    payload: { providerId?: string; type: string; endpointUrl: string; apiKey?: string },
  ) =>
    request<{ models: string[] }>('/admin/settings/llm/models', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(payload),
    }),

  runAdminLiveSyncTest: (
    accessToken: string,
    payload: {
      surahNumber: number;
      ayahNumber: number;
      recitationId?: string;
      userId?: string;
      engine?: string;
      matchingMode?: string;
    },
  ) =>
    request<{
      surahNumber: number;
      ayahNumber: number;
      ayahs?: Array<{ ayahNumber: number; textCanonical: string }>;
      arabicText: string;
      engine: string;
      matchingMode: string;
      alignmentMethod?: string;
      reciterName: string;
      durationMs: number;
      overallConfidencePct: number;
      latencyMs: number;
      audioUrl: string | null;
      words: Array<{
        wordId: number;
        ayahNumber?: number;
        position: number;
        token: string;
        startMs: number;
        endMs: number;
        confidencePct: number;
        status: string;
      }>;
    }>('/admin/sync/live-test', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(payload),
    }),

  getAdminEditions: (accessToken: string) =>
    request<{
      editions: Array<{
        id: string;
        code: string;
        name: string;
        reading: string;
        script_type: string;
        source_name: string;
        license_name: string;
        version: string;
        is_approved: number | boolean;
        is_active: number | boolean;
        is_demo_sample: number | boolean;
      }>;
    }>('/admin/editions', {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  updateAdminEdition: (
    accessToken: string,
    editionId: string,
    payload: { isApproved?: boolean; isActive?: boolean },
  ) =>
    request<{ updated: boolean }>(`/admin/editions/${editionId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(payload),
    }),

  importAdminEdition: (
    accessToken: string,
    payload: {
      code: string;
      name: string;
      reading: string;
      scriptType: string;
      sourceName: string;
      licenseName: string;
      version: string;
      format: 'json' | 'txt' | 'pdf';
      contentBase64: string;
    },
  ) =>
    request<{ editionId: string; code: string; importedAyahs: number; importedWords: number; checksum: string }>(
      '/admin/editions/import',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify(payload),
      },
    ),

  getAdminRecitations: (accessToken: string) =>
    request<{
      recitations: Array<{
        id: string;
        reciterId: string | null;
        reciterName: string;
        reciterNameArabic: string | null;
        reading: string;
        style: string | null;
        surahNumber: number;
        ayahStart: number;
        ayahEnd: number;
        durationMs: number;
        licenseType: string;
        hasAudio: boolean;
        createdAt: string;
      }>;
    }>('/admin/recitations', {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  uploadAdminRecitation: (
    accessToken: string,
    payload: {
      qariName: string;
      qariNameArabic?: string;
      reading: string;
      style: string;
      surahNumber: number;
      ayahStart: number;
      ayahEnd: number;
      fullSurah?: boolean;
      fileName: string;
      mimeType: string;
      fileBase64: string;
      durationMs?: number;
    },
  ) =>
    request<{ reciterId: string; recitationId: string; durationMs: number }>(
      '/admin/recitations/upload',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify(payload),
      },
    ),

  deleteAdminRecitation: (accessToken: string, recitationId: string) =>
    request<{ deleted: boolean }>(`/admin/recitations/${recitationId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  importLocalQuranAudioFolder: (
    accessToken: string,
    payload?: { folderPath?: string; qariName?: string; reading?: string },
  ) =>
    request<{ reciterId: string; qariName: string; importedCount: number }>(
      '/admin/recitations/import-local-folder',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify(payload ?? {}),
      },
    ),

  getAdminUsers: (accessToken: string) =>
    request<{
      users: Array<{
        id: string;
        email: string;
        displayName: string;
        isActive: boolean;
        emailVerified: boolean;
        createdAt: string;
        roles: string[];
      }>;
    }>('/admin/users', {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  updateAdminUserRoles: (accessToken: string, userId: string, roles: string[]) =>
    request<{ updated: boolean; roles: string[] }>(`/admin/users/${userId}/roles`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ roles }),
    }),

  updateAdminUserStatus: (accessToken: string, userId: string, isActive: boolean) =>
    request<{ updated: boolean; isActive: boolean }>(`/admin/users/${userId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ isActive }),
    }),

  getAdminRoles: (accessToken: string) =>
    request<{
      roles: Array<{
        id: number;
        name: string;
        description: string;
        permissions: string[];
      }>;
    }>('/admin/roles', {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  createAdminRole: (
    accessToken: string,
    payload: { name: string; description: string; permissions: string[] },
  ) =>
    request<{ id: number; name: string; description: string; permissions: string[] }>('/admin/roles', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(payload),
    }),

  updateAdminRolePermissions: (accessToken: string, roleId: number, permissions: string[]) =>
    request<{ updated: boolean; permissions: string[] }>(`/admin/roles/${roleId}/permissions`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ permissions }),
    }),

  getAdminTrainingDatasets: (accessToken: string) =>
    request<{
      datasets: Array<{
        id: string;
        name: string;
        format: string;
        versionLabel?: string;
        datasetKind?: string;
        sampleCount: number;
        surahCoverage: string;
        status: string;
        validationSummary?: {
          totalSurahs: number;
          totalAyahs: number;
          totalArabicWords: number;
          totalAudioFiles: number;
          verifiedWordTimestamps: number;
          missingAudioFiles: number;
          invalidTimestamps: number;
          unverifiedRecords: number;
          isAudioTrainingReady: boolean;
        } | null;
        createdAt: string;
      }>;
    }>('/admin/training/datasets', {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  importAdminTrainingDataset: (
    accessToken: string,
    payload: { name: string; format: 'json' | 'jsonl' | 'csv' | 'studio_revisions'; contentBase64?: string },
  ) =>
    request<{
      id: string;
      name: string;
      format: string;
      versionLabel?: string;
      datasetKind?: string;
      sampleCount: number;
      surahCoverage: string;
      status: string;
      validationSummary?: Record<string, unknown>;
    }>('/admin/training/datasets/import', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(payload),
    }),

  runAdminTrainingPreflight: (
    accessToken: string,
    payload: {
      datasetName: string;
      trainSplitPct: number;
      valSplitPct: number;
      testSplitPct: number;
      includeUnverified: boolean;
    },
  ) =>
    request<{
      passed: boolean;
      checks: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; detail: string }>;
    }>('/admin/training/preflight', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(payload),
    }),

  getAdminSystemTelemetry: (accessToken: string) =>
    request<{
      cpuModel: string;
      cpuCores: number;
      loadAvg1m: number;
      totalRamGb: number;
      usedRamGb: number;
      ramUsagePct: number;
      gpuStatus: string;
    }>('/admin/training/system-telemetry', {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  promoteAdminTrainingJob: (accessToken: string, jobId: string) =>
    request<{ promoted: boolean; activeModelVersion: string }>(`/admin/training/jobs/${jobId}/promote`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  resumeAdminTrainingJob: (accessToken: string, jobId: string) =>
    request<{ resumed: boolean; status: string }>(`/admin/training/jobs/${jobId}/resume`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  exportAdminTrainingJob: (accessToken: string, jobId: string) =>
    request<{ manifest: Record<string, unknown> }>(`/admin/training/jobs/${jobId}/export`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  /** asFileName: get a link that saves the video as a file under that name (opened directly, not fetched). */
  getExportDownload: (accessToken: string, exportId: string, asFileName?: string) =>
    request<{ exportId: string; downloadUrl: string; fileExpiresAt: string }>(
      `/exports/${exportId}/download${asFileName ? `?download=1&name=${encodeURIComponent(asFileName)}` : ''}`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    ),

  getTranslations: () => cachedStatic('translations', () => request<{ translations: TranslationItem[] }>('/translations')),

  listMedia: (accessToken: string) =>
    request<{ media: MediaAssetItem[] }>('/media', {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  updateMedia: (accessToken: string, mediaId: string, patch: { isFavorite?: boolean; fileName?: string }) =>
    request<{ updated: boolean }>(`/media/${mediaId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(patch),
    }),

  suggestDesignWithAi: (
    accessToken: string,
    projectId: string,
    body: { prompt?: string; focus?: string; variation?: number; backgrounds?: Array<{ id: string; name: string; category: string }> },
  ) =>
    request<{ suggestion: AiDesignSuggestion; engine: 'ai' | 'rules'; provider?: string; model?: string; note?: string }>(
      `/projects/${projectId}/design/ai`,
      { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` }, body: JSON.stringify(body) },
    ),

  listRenderHistory: (accessToken: string) =>
    request<{ renders: RenderHistoryItem[] }>('/render-jobs', {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  updateExport: (accessToken: string, exportId: string, patch: { isFavorite: boolean }) =>
    request<{ updated: boolean }>(`/exports/${exportId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(patch),
    }),

  deleteMedia: (accessToken: string, mediaId: string) =>
    request<{ deleted: boolean }>(`/media/${mediaId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  listExports: (accessToken: string) =>
    request<{ exports: ExportItem[] }>('/exports', {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  deleteProject: (accessToken: string, projectId: string) =>
    request<{ deleted: boolean }>(`/projects/${projectId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  duplicateProject: (accessToken: string, projectId: string) =>
    request<{ id: string; title: string }>(`/projects/${projectId}/duplicate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  requestMediaUploadIntent: (
    accessToken: string,
    payload: {
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      assetType: 'video' | 'image' | 'audio';
    },
  ) =>
    request<UploadIntentResponse>('/media/upload-intent', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify(payload),
    }),

  completeMediaUpload: (accessToken: string, mediaId: string) =>
    request<{ mediaId: string; status: string }>(`/media/${mediaId}/complete`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  uploadFileDirectToR2: (
    presignedPutUrl: string,
    file: File,
    onProgress?: (pct: number) => void,
  ): Promise<void> =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open('PUT', presignedPutUrl);
      xhr.setRequestHeader('Content-Type', file.type);
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && onProgress) {
          onProgress(Math.round((ev.loaded / ev.total) * 100));
        }
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve();
        } else {
          reject(new Error(`Direct R2 upload failed with HTTP ${xhr.status}`));
        }
      };
      xhr.onerror = () => reject(new Error('Network/CORS error during direct R2 upload.'));
      xhr.send(file);
    }),
};

/** Calls the API with the same token refresh as `api` (for the admin panel). */
export const apiRequest = <T>(path: string, options?: RequestInit) => request<T>(path, options);
