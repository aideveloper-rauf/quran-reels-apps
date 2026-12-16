import cascadeLayers from '@csstools/postcss-cascade-layers';
import postcss from 'postcss';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { seoPages } from './seo/seo-pages.ts';

/** Safari before 15.4 ignores everything inside @layer, which is all of Tailwind: the page would be bare text. */
const oldSafariCss = (): Plugin => ({
  name: 'old-safari-css',
  apply: 'build',
  enforce: 'post',
  async generateBundle(_o, bundle) {
    for (const f of Object.values(bundle))
      if (f.type === 'asset' && f.fileName.endsWith('.css')) f.source = (await postcss([cascadeLayers()]).process(String(f.source), { from: undefined })).css;
  },
});

export default defineConfig(({ mode }) => ({
  // Public site address for canonical URLs, sitemap and structured data (apps/web/.env: VITE_SITE_URL).
  plugins: [react(), tailwindcss(), oldSafariCss(), seoPages(loadEnv(mode, '.', 'VITE_').VITE_SITE_URL || 'https://quranreels.app')],
  // Frontend env is read ONLY from apps/web/.env* and ONLY VITE_-prefixed keys are exposed.
  // The repository-root .env (database, JWT, R2, SMTP, LLM keys) is backend-only and is
  // never bundled into the browser build.
  envDir: '.',
  // Own folder since 16 Dec 2026: phones may hold web pages saved under the old file names (see boot.js).
  build: { assetsDir: 'assets/b2' },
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
