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

/** A new id per build, compiled into the app and written to /version.json, so open tabs notice updates. */
const BUILD_ID = Date.now().toString(36);
const buildVersion = (): Plugin => ({
  name: 'build-version',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ id: BUILD_ID }) });
  },
});

export default defineConfig(({ mode }) => ({
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  // Public site address for canonical URLs, sitemap and structured data (apps/web/.env: VITE_SITE_URL).
  plugins: [react(), tailwindcss(), oldSafariCss(), buildVersion(), seoPages(loadEnv(mode, '.', 'VITE_').VITE_SITE_URL || 'https://quranreels.app')],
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
