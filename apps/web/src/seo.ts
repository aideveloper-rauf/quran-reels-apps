/**
 * Keeps the page's title, description and canonical URL in step with in-app navigation (for
 * example moving from one surah to the next). The first load already has them in the HTML
 * written at build time (seo/seo-pages.ts).
 */
function setMeta(selector: string, attr: 'content' | 'href', value: string, create: () => HTMLElement) {
  let el = document.head.querySelector<HTMLElement>(selector);
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}

export function setPageSeo({ title, description, path }: { title: string; description: string; path: string }) {
  document.title = title;
  const url = `${window.location.origin}${path}`;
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
