import { createApp } from './app.js';
import { env } from './config/env.js';
import { startRenderWorkerSupervisor } from './lib/render-supervisor.js';

const app = createApp();

app.listen(env.PORT, () => {
  console.log(`AI Quran Reels API listening on http://localhost:${env.PORT}/api/v1/health`);
  startRenderWorkerSupervisor();
});
