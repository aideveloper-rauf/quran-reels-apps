/** The page's own words (site/pageText.ts) at the foot of a screen; on screens reached from inside the app, its questions and answers. */
import type { MouseEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useLang } from '../../site/lang.ts';
import { ARTICLE_SEO } from '../../seo-meta.ts';
import { servedText } from '../../site/pageText.ts';
import { SectionFaq } from './SectionFaq.tsx';

/** Our own built text: its links open inside the app. */
export function BuiltText({ html, ar, className = '' }: { html: string; ar: boolean; className?: string }) {
  const navigate = useNavigate();
  const onClick = (e: MouseEvent<HTMLElement>) => {
    const to = (e.target as Element).closest('a')?.getAttribute('href');
    if (!to?.startsWith('/') || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    navigate(to);
  };
  return <section data-no-translate lang={ar ? 'ar' : 'en'} dir={ar ? 'rtl' : 'ltr'} onClick={onClick} className={`page-text mx-auto w-full max-w-4xl px-4 py-8 ${className}`} dangerouslySetInnerHTML={{ __html: html }} />;
}

const isArticle = (path: string) => /^\/juz\/\d+\/?$/.test(path) || ARTICLE_SEO.some((x) => x.route === path.replace(/\/+$/, ''));

export function PageText() {
  const { pathname } = useLocation();
  const { lang } = useLang();
  // An article is the screen itself: nothing of it is repeated at the foot.
  if (isArticle(pathname)) return null;
  const html = servedText(pathname, lang);
  return html ? <BuiltText html={html} ar={lang === 'ar'} /> : <SectionFaq />;
}
