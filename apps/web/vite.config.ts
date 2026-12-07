import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Frontend env is read ONLY from apps/web/.env* and ONLY VITE_-prefixed keys are exposed.
  // The repository-root .env (database, JWT, R2, SMTP, LLM keys) is backend-only and is
  // never bundled into the browser build.
  envDir: '.',
  envPrefix: 'VITE_',
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
});
