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
  mimeType: z.enum(['video/mp4', 'video/quicktime', 'image/jpeg', 'image/png', 'audio/mpeg', 'audio/wav', 'audio/mp4']),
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
