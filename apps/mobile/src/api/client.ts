export interface MobileApiConfig {
  baseUrl: string;
}

export function createMobileApiClient(config: MobileApiConfig) {
  async function request<T>(path: string, options?: RequestInit): Promise<T> {
    const res = await fetch(`${config.baseUrl}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options?.headers ?? {}),
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message ?? `HTTP ${res.status}`);
    }
    return data as T;
  }

  return {
    getHealth: () => request<{ status: string; version: string }>('/health'),
    getEditions: () => request<{ editions: Array<{ id: string; name: string }> }>('/quran/editions'),
    getSurahs: () =>
      request<{
        surahs: Array<{ surahNumber: number; nameArabic: string; nameTransliteration: string }>;
      }>('/quran/surahs'),
    login: (email: string, password: string) =>
      request<{ accessToken: string; refreshToken: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
  };
}
