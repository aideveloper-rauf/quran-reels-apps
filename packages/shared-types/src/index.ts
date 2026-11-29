import { z } from 'zod';

export const ServiceCheckStatusSchema = z.enum(['ok', 'degraded', 'unconfigured', 'error']);
export type ServiceCheckStatus = z.infer<typeof ServiceCheckStatusSchema>;

export const HealthCheckResponseSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  service: z.string(),
  version: z.string(),
  timestamp: z.string(),
  checks: z.object({
    api: z.object({
      status: ServiceCheckStatusSchema,
      uptimeSeconds: z.number(),
    }),
    mysql: z.object({
      status: ServiceCheckStatusSchema,
      latencyMs: z.number().nullable(),
      version: z.string().nullable(),
      message: z.string(),
    }),
    objectStorage: z.object({
      status: ServiceCheckStatusSchema,
      provider: z.literal('s3-compatible'),
      bucketConfigured: z.boolean(),
      message: z.string(),
    }),
  }),
});
export type HealthCheckResponse = z.infer<typeof HealthCheckResponseSchema>;

export const UploadIntentRequestSchema = z.object({
  fileName: z.string().min(1).max(255),
  mimeType: z.enum([
    'video/mp4',
    'video/quicktime',
    'image/jpeg',
    'image/png',
    'audio/mpeg',
    'audio/wav',
    'audio/mp4',
  ]),
  sizeBytes: z.number().int().positive().max(250 * 1024 * 1024),
  assetType: z.enum(['video', 'image', 'audio']),
});
export type UploadIntentRequest = z.infer<typeof UploadIntentRequestSchema>;

export const UploadIntentResponseSchema = z.object({
  mediaId: z.string(),
  objectKey: z.string(),
  presignedPutUrl: z.string().url(),
  expiresAt: z.string(),
  retentionNotice: z.string(),
});
export type UploadIntentResponse = z.infer<typeof UploadIntentResponseSchema>;

// --- Phase 1: Auth & Users ---
export const RegisterRequestSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
  displayName: z.string().min(2).max(120),
});
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const LoginRequestSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(1).max(128),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const UserPreferencesUpdateSchema = z.object({
  uiLanguage: z.string().min(2).max(16).optional(),
  theme: z.enum(['dark', 'light', 'system']).optional(),
  defaultQuranEditionId: z.string().max(64).nullable().optional(),
});
export type UserPreferencesUpdate = z.infer<typeof UserPreferencesUpdateSchema>;

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  roles: string[];
  preferences: {
    uiLanguage: string;
    theme: 'dark' | 'light' | 'system';
    defaultQuranEditionId: string | null;
  };
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
  user: UserProfile;
}

// --- Phase 1: Quran Library (Canonical Read-Only) ---
export interface QuranEdition {
  id: string;
  code: string;
  name: string;
  reading: string;
  scriptType: string;
  sourceName: string;
  licenseName: string;
  version: string;
  isApproved: boolean;
  isActive: boolean;
  isDemoSample: boolean;
}

export interface QuranSurah {
  surahNumber: number;
  nameArabic: string;
  nameTransliteration: string;
  nameEnglish: string;
  revelationPlace: 'makkah' | 'madinah';
  ayahCount: number;
}

export interface QuranWord {
  id: number;
  wordPosition: number;
  tokenCanonical: string;
}

export interface QuranAyah {
  id: number;
  editionId: string;
  surahNumber: number;
  ayahNumber: number;
  textCanonical: string;
  juzNumber: number | null;
  pageNumber: number | null;
  translationText: string | null;
  words: QuranWord[];
}
