import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { MfaPromptHost } from './components/MfaPromptHost.tsx';
import { reloadForNewBuild } from './components/app/resilience.tsx';
import { applyTone } from './components/app/tone.ts';
import { listenStorage } from './components/listen/listenData.ts';
import { applyQuranFont } from './components/quran-text/quranFont.ts';
import { initInstallCapture } from './components/InstallApp.tsx';
// Self-hosted fonts: the exact files the render worker uses, so editor text == rendered text.
import '@quran-reels/scene/fonts.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import './index.css';
// Sets the page language and reading direction (right to left for Arabic and Urdu) before the first paint.
import './site/lang.ts';
import { startAutoTranslate } from './site/autoTranslate.ts';

// Vite fires this when a preloaded chunk of an old build is missing: reload once for the new one.
window.addEventListener('vite:preloadError', (event) => {
  if (reloadForNewBuild()) event.preventDefault();
});

// Arabic: load the interface translations before the first render, so the page never flashes English.
void startAutoTranslate().finally(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
      <MfaPromptHost />
    </StrictMode>,
  );
});

applyTone();
applyQuranFont(listenStorage.prefs().arabicFont);

// Fade out the loading screen (index.html) once the app has painted its first frame.
requestAnimationFrame(() =>
  window.setTimeout(() => {
    const boot = document.getElementById('boot');
    if (!boot) return;
    boot.style.opacity = '0';
    window.setTimeout(() => boot.remove(), 400);
  }, 120),
);

// Installable app + offline reading (production builds only; dev keeps Vite's live reload untouched).
// The install prompt can fire before any page mounts: capture it now.
initInstallCapture();

// Not on the admin panel: it must always load fresh from the server.
if (import.meta.env.PROD && 'serviceWorker' in navigator && !location.hostname.startsWith('admin.')) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}
