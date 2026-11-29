import { Router } from 'express';
import type { HealthCheckResponse } from '@quran-reels/shared-types';
import { isObjectStorageConfigured } from '../../config/env.js';
import { checkMysqlHealth } from '../../database/mysql.js';
import { isLocalStorageDriver } from '../../providers/object-storage/r2.js';

export const healthRouter = Router();

healthRouter.get('/health', async (_req, res) => {
  const mysqlCheck = await checkMysqlHealth();
  const storageConfigured = isObjectStorageConfigured();
  const usingLocal = isLocalStorageDriver();

  const overallStatus: HealthCheckResponse['status'] =
    mysqlCheck.status === 'ok' && storageConfigured ? 'ok' : 'degraded';

  const payload: HealthCheckResponse = {
    status: overallStatus,
    service: 'quran-reels-api',
    version: '0.1.0',
    timestamp: new Date().toISOString(),
    checks: {
      api: {
        status: 'ok',
        uptimeSeconds: Math.floor(process.uptime()),
      },
      mysql: mysqlCheck,
      objectStorage: {
        status: storageConfigured ? 'ok' : 'unconfigured',
        provider: 's3-compatible',
        bucketConfigured: storageConfigured,
        message: usingLocal
          ? 'Local development storage driver active (tmp/local-storage).'
          : storageConfigured
            ? 'S3-compatible object storage credentials configured.'
            : 'Object storage environment variables are not configured.',
      },
    },
  };

  res.status(200).json(payload);
});
