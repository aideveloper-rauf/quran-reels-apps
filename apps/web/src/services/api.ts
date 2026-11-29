import type {
  AuthResponse,
  HealthCheckResponse,
  QuranAyah,
  QuranEdition,
  QuranSurah,
  UserProfile,
} from '@quran-reels/shared-types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
  });

  const data = (await res.json().catch(() => ({}))) as {
    error?: { code?: string; message?: string };
  };

  if (!res.ok) {
    throw new ApiError(
      res.status,
      data.error?.code ?? 'HTTP_ERROR',
      data.error?.message ?? `Request failed with HTTP ${res.status}`,
    );
  }

  return data as T;
}

export const api = {
  getHealth: () => request<HealthCheckResponse>('/health'),

  register: (payload: { email: string; password: string; displayName: string }) =>
    request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  logout: (refreshToken: string) =>
    request<{ loggedOut: boolean }>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken }),
    }),

  getMe: (accessToken: string) =>
    request<UserProfile>('/me', {
      headers: { Authorization: `Bearer ${accessToken}` },
    }),

  getEditions: () => request<{ editions: QuranEdition[] }>('/quran/editions'),
  getSurahs: () => request<{ surahs: QuranSurah[] }>('/quran/surahs'),
  getSurahAyahs: (surahNumber: number, editionId?: string) =>
    request<{ editionId: string; surahNumber: number; ayahs: QuranAyah[] }>(
      `/quran/surahs/${surahNumber}/ayahs${editionId ? `?editionId=${encodeURIComponent(editionId)}` : ''}`,
    ),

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
};
