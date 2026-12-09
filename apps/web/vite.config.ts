import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { seoPages } from './seo/seo-pages.ts';

export default defineConfig(({ mode }) => ({
  // Public site address for canonical URLs, sitemap and structured data (apps/web/.env: VITE_SITE_URL).
  plugins: [react(), tailwindcss(), seoPages(loadEnv(mode, '.', 'VITE_').VITE_SITE_URL || 'https://quranreels.app')],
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
}));
