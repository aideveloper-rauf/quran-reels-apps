/**
 * Keeps the page's title, description and canonical URL in step with in-app navigation (for
 * example moving from one surah to the next). The first load already has them in the HTML
 * written at build time (seo/seo-pages.ts).
 */
import { ARTICLE_SEO, seoFor } from './seo-meta.ts';
import { getLang, subscribeLang } from './site/lang.ts';
import { servedHead } from './site/pageText.ts';

let lastPage: { title: string; description: string; path: string } | null = null;
let following = false;

function setMeta(selector: string, attr: 'content' | 'href', value: string, create: () => HTMLElement) {
  let el = document.head.querySelector<HTMLElement>(selector);
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}

/** Language versions offered to search engines (English is the default; Arabic is fully translated). */
export const SEO_LANGS = ['en', 'ar'] as const;

function setAlternates(path: string, arabic: boolean) {
  document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach((l) => l.remove());
  if (!arabic) return;
  const base = `${window.location.origin}${path}`;
  for (const [hreflang, href] of [['en', base], ['ar', `${base}?lang=ar`], ['x-default', base]]) {
    const l = document.createElement('link');
    l.rel = 'alternate';
    l.hreflang = hreflang;
    l.href = href;
    document.head.appendChild(l);
  }
}

const ENGLISH_ONLY = new Set(['/privacy', '/terms', '/content-policy', ...ARTICLE_SEO.map((x) => x.route)]);

export function setPageSeo(page: { title: string; description: string; path: string }) {
  const { path } = page;
  lastPage = page;
  if (!following) {
    following = true;
    // Switching language retitles the open page.
    subscribeLang(() => lastPage && setPageSeo(lastPage));
  }
  const lang = getLang();
  // Section pages share one list of titles with the build-time pages, in English or Arabic.
  // The page the visitor opened keeps the exact title it was served with: two different ones confuse search engines.
  const known = servedHead(path, lang) ?? seoFor(path, lang);
  const arabic = !ENGLISH_ONLY.has(path);
  const title = known?.title ?? page.title;
  const description = known?.description ?? page.description;
  document.title = title;
  // A ?lang= version of a page is its own page for search engines, so it is its own canonical.
  const linked = new URLSearchParams(window.location.search).get('lang');
  const url = `${window.location.origin}${path}${arabic && linked && linked !== 'en' && linked === lang ? `?lang=${lang}` : ''}`;
  setAlternates(path, arabic);
  const meta = (key: string, attr: 'name' | 'property') => () => {
    const m = document.createElement('meta');
    m.setAttribute(attr, key);
    return m;
  };
  setMeta('meta[name="description"]', 'content', description, meta('description', 'name'));
  setMeta('link[rel="canonical"]', 'href', url, () => {
    const l = document.createElement('link');
    l.rel = 'canonical';
    return l;
  });
  setMeta('meta[property="og:title"]', 'content', title, meta('og:title', 'property'));
  setMeta('meta[property="og:description"]', 'content', description, meta('og:description', 'property'));
  setMeta('meta[property="og:url"]', 'content', url, meta('og:url', 'property'));
}
