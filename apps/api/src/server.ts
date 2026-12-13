import { createApp } from './app.js';
import { env } from './config/env.js';
import { startRenderWorkerSupervisor } from './lib/render-supervisor.js';
import { repairRecitationDurations } from './lib/audio-probe.js';
import { getMysqlPool } from './database/mysql.js';

const app = createApp();

const onListening = () => {
  console.log(`AI Quran Reels API listening on http://${env.HOST || 'localhost'}:${env.PORT}/api/v1/health`);
  startRenderWorkerSupervisor();
  // Re-measure recitations whose length was never measured from the audio (runs once per row).
  const pool = getMysqlPool();
  if (pool) {
    void repairRecitationDurations(pool)
      .then((r) => {
        if (r.checked) console.log(`[recitations] measured ${r.checked} audio files, corrected ${r.corrected} lengths, ${r.missing} files missing`);
      })
      .catch((err) => console.error('[recitations] duration repair failed:', err instanceof Error ? err.message : err));
  }
};

if (env.HOST) app.listen(env.PORT, env.HOST, onListening);
else app.listen(env.PORT, onListening);
