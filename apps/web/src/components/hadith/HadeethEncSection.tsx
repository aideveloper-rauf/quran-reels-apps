/**
 * "Hadith Explained": hadith with translation, explanation and lessons in 70+ languages, from
 * HadeethEnc.com (Encyclopedia of Translated Prophetic Hadiths). Their terms allow republishing
 * when the text is unchanged and they are credited, so the text is shown exactly as received.
 */
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, GraduationCap, Languages, Lightbulb, ScrollText } from 'lucide-react';
import { CONTAINER, Failed, Loading, useContent } from '../site/PageKit.tsx';

interface Language {
  code: string;
  native: string;
}
interface Category {
  id: string;
  title: string;
  hadeeths_count: string;
}
interface ListItem {
  id: string;
  title: string;
}
interface One {
  id: string;
  title: string;
  hadeeth: string;
  attribution?: string;
  grade?: string;
  explanation?: string;
  hints?: string[];
  hadeeth_ar?: string;
  attribution_ar?: string;
  grade_ar?: string;
}
const RTL = new Set(['ar', 'ur', 'fa', 'ps', 'ug', 'ku', 'prs']);

export function HadeethEncSection({ lang: preferred }: { lang: string }) {
  const languages = useContent<Language[]>('/hadeethenc/languages');
  const [lang, setLang] = useState(preferred);
  useEffect(() => setLang(preferred), [preferred]);
  const categories = useContent<Category[]>(`/hadeethenc/categories?lang=${lang}`);
  const [category, setCategory] = useState<string | null>(null);
  const cat = category && categories.data?.some((c) => c.id === category) ? category : categories.data?.[0]?.id ?? null;
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [cat, lang]);
  const list = useContent<{ data: ListItem[]; meta: { current_page: string; last_page: number; total_items: number } }>(cat ? `/hadeethenc/list?lang=${lang}&category=${cat}&page=${page}` : null);
  const [openId, setOpenId] = useState<string | null>(null);
  const shownId = openId && list.data?.data.some((x) => x.id === openId) ? openId : list.data?.data[0]?.id ?? null;
  const one = useContent<One>(shownId ? `/hadeethenc/${shownId}?lang=${lang}` : null);
  const rtl = RTL.has(lang);
  const h = one.data;

  return (
    <section className={`${CONTAINER} pb-8`} aria-labelledby="hadeethenc-title">
      <div className="rounded-2xl border border-[#D4AF6A]/30 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 p-4 shadow-[0_10px_40px_rgba(0,0,0,0.35)] sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="hadeethenc-title" className="flex items-center gap-2 text-xl font-semibold text-white">
              <GraduationCap className="h-6 w-6 text-[#E9C46A]" aria-hidden="true" /> Hadith Explained
            </h2>
            <p className="mt-0.5 text-sm text-[#C8D2DC]">Authentic hadith with translation, explanation and lessons — in {languages.data?.length ?? 70}+ languages.</p>
          </div>
          <label className="flex items-center gap-2 text-sm text-[#C8D2DC]">
            <Languages className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> Language
            <select value={lang} onChange={(e) => setLang(e.target.value)} className="rounded-xl border border-white/15 bg-[#06101C] px-3 py-2 text-sm text-white">
              {(languages.data ?? [{ code: lang, native: lang }]).map((l) => (
                <option key={l.code} value={l.code}>
                  {l.native}
                </option>
              ))}
            </select>
          </label>
        </div>

        {categories.loading && <Loading />}
        {categories.error && <Failed message={categories.error} retry={categories.retry} />}
        {categories.data && (
          <div className="mt-4 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]" dir={rtl ? 'rtl' : 'ltr'}>
            {categories.data.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setCategory(c.id);
                  setOpenId(null);
                }}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm ${c.id === cat ? 'border-[#34D399]/70 bg-[#10B981]/25 text-white' : 'border-white/15 text-[#C8D2DC] hover:text-white'}`}
              >
                {c.title} <span className="text-xs text-[#9FB0C2]">{c.hadeeths_count}</span>
              </button>
            ))}
          </div>
        )}

        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <div className="min-w-0">
            {list.loading && <Loading />}
            {list.error && <Failed message={list.error} retry={list.retry} />}
            <ul className="flex max-h-[620px] flex-col gap-1 overflow-y-auto pr-1 [scrollbar-width:thin]" dir={rtl ? 'rtl' : 'ltr'}>
              {list.data?.data.map((x) => (
                <li key={x.id}>
                  <button type="button" onClick={() => setOpenId(x.id)} className={`w-full rounded-lg px-3 py-2 text-start text-sm leading-snug ${x.id === shownId ? 'bg-[#10B981]/20 text-white' : 'text-[#D5DCE6] hover:bg-white/5'}`}>
                    <span className="line-clamp-2">{x.title}</span>
                  </button>
                </li>
              ))}
            </ul>
            {list.data && list.data.meta.last_page > 1 && (
              <div className="mt-2 flex items-center justify-between text-sm text-[#C8D2DC]">
                <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)} className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 disabled:opacity-30">
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span>
                  Page {page} of {list.data.meta.last_page}
                </span>
                <button type="button" aria-label="Next page" disabled={page >= list.data.meta.last_page} onClick={() => setPage(page + 1)} className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 disabled:opacity-30">
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          <article className="min-w-0 rounded-xl border border-white/10 bg-[#06101C]/60 p-4">
            {one.loading && <Loading />}
            {one.error && <Failed message={one.error} retry={one.retry} />}
            {h && !one.loading && (
              <>
                {h.hadeeth_ar && lang !== 'ar' && (
                  <p lang="ar" dir="rtl" className="font-quran text-xl leading-[2.1] text-[#F5F1E8]">
                    {h.hadeeth_ar}
                  </p>
                )}
                <div dir={rtl ? 'rtl' : 'ltr'} lang={lang}>
                  <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-[#ECFDF5]">{h.hadeeth}</p>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    {h.grade && <span className="rounded-full border border-[#34D399]/60 bg-[#10B981]/20 px-2.5 py-0.5 text-[#A7F3D0]">{h.grade}</span>}
                    {h.attribution && <span className="rounded-full bg-[#E9C46A]/15 px-2.5 py-0.5 text-[#F5D27A]">{h.attribution}</span>}
                  </div>
                  {h.explanation && (
                    <>
                      <h3 className="mt-4 flex items-center gap-1.5 font-semibold text-white">
                        <ScrollText className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> Explanation
                      </h3>
                      <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[#D5DCE6]">{h.explanation}</p>
                    </>
                  )}
                  {h.hints && h.hints.length > 0 && (
                    <>
                      <h3 className="mt-4 flex items-center gap-1.5 font-semibold text-white">
                        <Lightbulb className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> Lessons and benefits
                      </h3>
                      <ul className="mt-1 list-disc space-y-1 ps-5 text-sm leading-relaxed text-[#D5DCE6]">
                        {h.hints.map((x, i) => (
                          <li key={i}>{x}</li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
                <p className="mt-4 text-xs text-[#9FB0C2]">
                  Source:{' '}
                  <a href={`https://hadeethenc.com/${lang}/browse/hadith/${h.id}`} target="_blank" rel="noopener noreferrer" className="text-[#E9C46A] hover:underline">
                    HadeethEnc.com
                  </a>{' '}
                  — Encyclopedia of Translated Prophetic Hadiths. Shown unchanged.
                </p>
              </>
            )}
          </article>
        </div>
      </div>
    </section>
  );
}
