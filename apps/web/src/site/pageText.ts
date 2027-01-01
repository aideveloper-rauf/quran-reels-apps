/**
 * The words the server put in the page (seo/seo-pages.ts), kept before the app takes their place.
 *
 * The app loads its content later, so without this most screens held a few dozen words when search
 * engines looked at them ("soft 404", "crawled - currently not indexed"). They are shown to everybody
 * at the foot of the screen (components/site/PageText.tsx) and are the whole of the article pages.
 */
interface Served {
  route: string;
  lang: string;
  html: string;
  title: string;
  description: string;
}
/** Pages that already show every one of these words themselves. */
const COMPLETE = new Set(['/', '/privacy', '/terms', '/content-policy']);

function take(doc: Document): Served | null {
  const main = doc.querySelector<HTMLElement>('#root > main[data-route]');
  if (!main) return null;
  return {
    route: main.dataset.route!,
    lang: main.dataset.lang ?? 'en',
    html: main.innerHTML,
    title: doc.title,
    description: doc.querySelector('meta[name="description"]')?.getAttribute('content') ?? '',
  };
}
const first = typeof document === 'undefined' ? null : take(document);

const same = (lang: string, s: Served) => (lang === 'ar') === (s.lang === 'ar');
/** /listen/36 is the same surah as /quran/36, and the children's screens are parts of one page. */
const routeOf = (path: string) => (path.replace(/(.)\/+$/, '$1') || '/').replace(/^\/listen\/(\d+)$/, '/quran/$1').replace(/^\/kids\/.+$/, '/kids/quran');

export function servedHead(path: string, lang: string): { title: string; description: string } | null {
  return first && first.route === path && same(lang, first) ? { title: first.title, description: first.description } : null;
}

/** What goes under the screen: without the breadcrumb, and with the page title as a heading of its own part. */
export function servedText(path: string, lang: string): string | null {
  if (!first || first.route !== routeOf(path) || !same(lang, first) || COMPLETE.has(first.route)) return null;
  return first.html.replace(/^\s*<p><a[\s\S]*?<\/p>/, '').replace(/<h1([^>]*)>([\s\S]*?)<\/h1>/, '<h2$1>$2</h2>');
}

/** The whole text of an article page: from the page itself, or fetched when it was opened from inside the app. */
const read = new Map<string, string>();
export async function articleText(path: string, lang: string): Promise<string | null> {
  const route = routeOf(path);
  // English-only articles are served in English to everybody.
  if (first?.route === route && (same(lang, first) || !document.querySelector('link[hreflang="ar"]'))) return first.html;
  const url = `${route}${lang === 'ar' ? '?lang=ar' : ''}`;
  const kept = read.get(url);
  if (kept) return kept;
  const res = await fetch(url, { headers: { Accept: 'text/html' } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(String(res.status));
  const got = take(new DOMParser().parseFromString(await res.text(), 'text/html'));
  // Offline the browser may hand back another saved page.
  if (got?.route !== route) throw new Error('another page');
  read.set(url, got.html);
  return got.html;
}
