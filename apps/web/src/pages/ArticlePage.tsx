/** Pages that are only text: each juz, the 99 Names, Ayatul Kursi and the short collections (written by seo/seo-pages.ts). */
import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { PageShell } from '../components/site/PageKit.tsx';
import { BuiltText } from '../components/site/PageText.tsx';
import { seoFor } from '../seo-meta.ts';
import { setPageSeo } from '../seo.ts';
import { useLang } from '../site/lang.ts';
import { articleText } from '../site/pageText.ts';

export function ArticlePage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const path = useLocation().pathname.replace(/(.)\/+$/, '$1');
  const { lang } = useLang();
  const [page, setPage] = useState<{ of: string; html: string | null; failed?: boolean } | null>(null);
  const [again, setAgain] = useState(0);
  const ar = lang === 'ar';
  const of = `${path} ${ar}`;
  useEffect(() => {
    const seo = seoFor(path, lang);
    if (seo) setPageSeo({ ...seo, path });
    let alive = true;
    articleText(path, lang).then(
      (html) => alive && setPage({ of, html }),
      () => alive && setPage({ of, html: '', failed: true }),
    );
    return () => {
      alive = false;
    };
  }, [path, lang, of, again]);
  const now = page?.of === of ? page : null;
  if (now && now.html === null) return <Navigate to="/juz" replace />;
  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <div className="min-h-[100dvh]">
        {now?.html ? (
          <BuiltText html={now.html} ar={ar && path.startsWith('/juz/')} className="page-article" />
        ) : now?.failed ? (
          <p data-no-translate className="px-4 py-20 text-center text-[16px] text-[#CBD5E1]">
            {ar ? 'تعذّر تحميل الصفحة. تحقق من الاتصال.' : 'The page could not be loaded. Please check your connection.'}{' '}
            <button type="button" className="font-semibold text-[#E9C46A] underline" onClick={() => setAgain((n) => n + 1)}>
              {ar ? 'حاول مرة أخرى' : 'Try again'}
            </button>
          </p>
        ) : null}
      </div>
    </PageShell>
  );
}
