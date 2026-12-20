/**
 * Daily Islamic Newsletter, scheduled step (every 10 minutes via /etc/cron.d/quranstudio):
 * makes and publishes today's issue (Asia/Qatar date) when missing and sends it once the send time
 * set in the admin panel has passed. Running it again does nothing new: one issue per date, and
 * each subscriber gets an issue at most once.
 *   quranstudio-job newsletter.ts
 */
import { closeMysqlPool, getMysqlPool } from '../../apps/api/src/database/mysql.js';
import { logRun, scheduledRun } from '../../apps/api/src/lib/newsletter/service.js';

async function main() {
  const pool = getMysqlPool();
  if (!pool) {
    console.error('[newsletter] database not configured');
    process.exit(1);
  }
  try {
    console.log(`[newsletter] ${await scheduledRun(pool)}`);
  } catch (e) {
    console.error('[newsletter] failed:', (e as Error).message);
    await logRun(pool, 'schedule', null, false, `The scheduled step failed: ${(e as Error).message}`);
    process.exitCode = 1;
  } finally {
    await closeMysqlPool();
    // Cached source requests may keep timers alive; the job is done.
    setTimeout(() => process.exit(process.exitCode ?? 0), 500).unref();
  }
}

void main();
