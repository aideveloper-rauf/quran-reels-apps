/**
 * Hadith Library (design 00). Collections, chapters and hadith (Arabic, English, Urdu, grade)
 * from HadithAPI; hadith of the day (an-Nawawi's forty) from UmmahAPI; meaning search from
 * Kalimat. All served through our API; the provider keys never reach the browser.
 */
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookMarked, BookOpen, ChevronLeft, ChevronRight, Copy, Filter, Info, Layers, Search, Share2, ShieldCheck, Sparkles } from 'lucide-react';
import { CONTAINER, Failed, GoldFrame, ListButton, Loading, PageHero, PageShell, Panel, SourceNote, TileRow, fetchContent, useContent, type Source, type Tile } from '../components/site/PageKit.tsx';
import { setPageSeo } from '../seo.ts';

interface Book {
  id: number;
  bookName: string;
  writerName: string;
  bookSlug: string;
  hadiths_count: number | string;
  chapters_count: number | string;
}
interface Chapter {
  id: number | string;
  chapterNumber: string;
  chapterEnglish: string;
  chapterArabic?: string;
  chapterUrdu?: string;
}
interface Hadith {
  id: number;
  hadithNumber: string;
  englishNarrator?: string;
  hadithEnglish?: string;
  hadithUrdu?: string;
  hadithArabic?: string;
  headingEnglish?: string;
  headingArabic?: string;
  status?: string;
  chapter?: Chapter;
  bookSlug: string;
}
interface Daily {
  collection_name: string;
  hadithnumber: string | number;
  arabic: string;
  english?: string;
}
interface SearchHit {
  id: string;
  text?: string;
  translatedText?: string;
  hadithNumber?: number;
  chapterEnglish?: string;
  gradeEn?: string;
}

const ARABIC_BOOK: Record<string, string> = {
  'sahih-bukhari': 'صحيح البخاري', 'sahih-muslim': 'صحيح مسلم', 'al-tirmidhi': 'جامع الترمذي', 'abu-dawood': 'سنن أبي داود', 'ibn-e-majah': 'سنن ابن ماجه',
  'sunan-nasai': 'سنن النسائي', mishkat: 'مشكاة المصابيح', 'musnad-ahmad': 'مسند أحمد', 'al-silsila-sahiha': 'السلسلة الصحيحة',
};
const num = (v: number | string) => Number(v) || 0;
const gradeCls = (g?: string) =>
  /sahih/i.test(g ?? '') ? 'border-[#34D399]/60 bg-[#10B981]/20 text-[#A7F3D0]' : /hasan/i.test(g ?? '') ? 'border-sky-400/50 bg-sky-500/15 text-sky-100' : 'border-amber-400/50 bg-amber-500/15 text-amber-100';

export function HadithPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [params, setParams] = useSearchParams();
  const books = useContent<Book[]>('/hadith/books');
  const available = useMemo(() => (books.data ?? []).filter((b) => num(b.hadiths_count) > 0), [books.data]);
  const slug = params.get('book') && available.some((b) => b.bookSlug === params.get('book')) ? params.get('book')! : 'sahih-bukhari';
  const chapter = params.get('chapter') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const grade = params.get('grade') ?? '';
  const book = available.find((b) => b.bookSlug === slug);
  const chapters = useContent<Chapter[]>(`/hadith/${slug}/chapters`);
  const qs = new URLSearchParams({ page: String(page), ...(chapter ? { chapter } : {}), ...(grade ? { status: grade } : {}) }).toString();
  const list = useContent<{ hadiths: Hadith[]; page: number; lastPage: number; total: number }>(`/hadith/${slug}?${qs}`);
  const daily = useContent<Daily>('/hadith/daily');
  const [index, setIndex] = useState(0);
  const [lang, setLang] = useState<'en' | 'ur'>('en');
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<{ items: SearchHit[]; sources: Source[] } | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState<string | null>(null);

  useEffect(() => setPageSeo({ title: 'Hadith Library — Sahih al-Bukhari, Muslim and more | Quran Studio', description: 'Explore authentic hadith collections in Arabic, English and Urdu, with grades and references.', path: '/hadith' }), []);
  useEffect(() => setIndex(0), [qs, slug]);

  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) v ? next.set(k, v) : next.delete(k);
    setParams(next, { replace: true });
  };

  const hadiths = list.data?.hadiths ?? [];
  const h = hadiths[Math.min(index, hadiths.length - 1)];
  const chapterName = h?.chapter?.chapterEnglish ?? chapters.data?.find((c) => c.chapterNumber === chapter)?.chapterEnglish;
  const reference = h && book ? `${book.bookName}, Hadith ${h.hadithNumber}` : '';

  const step = (dir: 1 | -1) => {
    if (index + dir >= 0 && index + dir < hadiths.length) return setIndex(index + dir);
    const p = page + dir;
    if (p >= 1 && p <= (list.data?.lastPage ?? 1)) update({ page: String(p) });
  };
  const position = list.data ? (page - 1) * 10 + index + 1 : 0;

  const tiles: Tile[] = available.slice(0, 7).map((b) => ({ key: b.bookSlug, label: b.bookName, arabic: ARABIC_BOOK[b.bookSlug], icon: BookOpen }));

  const runSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (q.trim().length < 2) return;
    setSearching(true);
    setSearchErr(null);
    try {
      const r = await fetchContent<{ results: SearchHit[] }>(`/search?type=hadith&q=${encodeURIComponent(q.trim())}`);
      setHits({ items: r.data.results.filter((x) => x.translatedText || x.text), sources: r.sources });
    } catch (err) {
      setSearchErr((err as Error).message);
    } finally {
      setSearching(false);
    }
  };

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <PageHero crumb="Hadith Library" title="Hadith" gold="Library" arabic="الحديث النبوي" subtitle="Explore authentic hadith collections of the Prophet Muhammad ﷺ with reliable references." icon={BookMarked} />
      {tiles.length > 0 && <TileRow tiles={tiles} value={slug} onChange={(b) => setParams({ book: b }, { replace: true })} label="Hadith collections" />}

      <div className={`${CONTAINER} grid gap-4 py-5 lg:grid-cols-[290px_minmax(0,1fr)] xl:grid-cols-[310px_minmax(0,1fr)_330px]`}>
        <div className="flex flex-col gap-4">
          <Panel title="Hadith Collections" icon={BookOpen}>
            {books.loading && <Loading />}
            {books.error && <Failed message={books.error} retry={books.retry} />}
            <div className="flex flex-col gap-1">
              {available.map((b) => (
                <ListButton key={b.bookSlug} active={b.bookSlug === slug} onClick={() => setParams({ book: b.bookSlug }, { replace: true })} icon={BookOpen} label={b.bookName} sub={b.writerName} count={num(b.hadiths_count).toLocaleString()} />
              ))}
            </div>
          </Panel>
          <Panel title="Filter" icon={Filter}>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#9FB0C2]" htmlFor="h-chapter">
              Chapter (book)
            </label>
            <select id="h-chapter" value={chapter} onChange={(e) => update({ chapter: e.target.value, page: '' })} className="mt-1 w-full rounded-xl border border-white/15 bg-[#0A1626] px-3 py-2 text-sm text-white">
              <option value="">All chapters</option>
              {(chapters.data ?? []).map((c) => (
                <option key={c.id} value={c.chapterNumber}>
                  {c.chapterNumber}. {c.chapterEnglish}
                </option>
              ))}
            </select>
            <label className="mt-3 block text-xs font-semibold uppercase tracking-wider text-[#9FB0C2]" htmlFor="h-grade">
              Grade (authenticity)
            </label>
            <select id="h-grade" value={grade} onChange={(e) => update({ grade: e.target.value, page: '' })} className="mt-1 w-full rounded-xl border border-white/15 bg-[#0A1626] px-3 py-2 text-sm text-white">
              <option value="">All grades</option>
              <option value="Sahih">Sahih (authentic)</option>
              <option value="Hasan">Hasan (good)</option>
              <option value="Da`eef">Da'if (weak)</option>
            </select>
          </Panel>
        </div>

        <section className="min-w-0 rounded-2xl border border-[#D4AF6A]/30 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 p-4 shadow-[0_10px_40px_rgba(0,0,0,0.35)]">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <BookOpen className="h-9 w-9 shrink-0 text-[#E9C46A]" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <h2 className="text-xl font-semibold text-white">{book?.bookName ?? 'Hadith'}</h2>
              <p className="truncate text-sm text-[#C8D2DC]">{chapterName ?? 'All chapters'}</p>
            </div>
            {h && (
              <div className="flex items-center gap-1.5">
                <button type="button" aria-label="Previous hadith" onClick={() => step(-1)} disabled={position <= 1} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-white disabled:opacity-30">
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="min-w-[100px] text-center text-sm text-white">Hadith No. {h.hadithNumber}</span>
                <button type="button" aria-label="Next hadith" onClick={() => step(1)} disabled={list.data ? position >= list.data.total : true} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-white disabled:opacity-30">
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {list.loading && <Loading label="Loading hadith…" />}
          {list.error && <Failed message={list.error} retry={list.retry} />}
          {!list.loading && !list.error && !h && <p className="py-10 text-center text-sm text-[#9FB0C2]">No hadith match these filters.</p>}

          {h && !list.loading && (
            <>
              <GoldFrame>
                {h.headingArabic && (
                  <p lang="ar" dir="rtl" className="mb-2 text-center font-quran text-lg text-[#F5D27A]">
                    {h.headingArabic}
                  </p>
                )}
                <p lang="ar" dir="rtl" className="max-h-[340px] overflow-y-auto text-center font-quran text-[22px] leading-[2.1] text-[#F5F1E8] sm:text-[26px]">
                  {h.hadithArabic}
                </p>
              </GoldFrame>

              <div className="mt-4 flex items-center gap-2">
                {(['en', 'ur'] as const).map((l) => (
                  <button key={l} type="button" onClick={() => setLang(l)} className={`rounded-full border px-4 py-1.5 text-sm ${lang === l ? 'border-[#34D399]/70 bg-[#10B981]/25 text-white' : 'border-white/15 text-[#C8D2DC] hover:text-white'}`}>
                    {l === 'en' ? 'English' : 'اردو Urdu'}
                  </button>
                ))}
              </div>
              <blockquote className="mt-3 rounded-xl border border-[#34D399]/30 bg-[#0B3B2E]/45 px-4 py-3 text-[15px] leading-relaxed text-[#ECFDF5]">
                {lang === 'en' ? (
                  <>
                    {h.englishNarrator && <span className="mb-1 block font-semibold text-[#A7F3D0]">{h.englishNarrator}</span>}
                    {h.hadithEnglish || 'No English translation for this hadith.'}
                  </>
                ) : (
                  <span lang="ur" dir="rtl" className="block text-right text-lg leading-loose">
                    {h.hadithUrdu || 'اس حدیث کا اردو ترجمہ دستیاب نہیں۔'}
                  </span>
                )}
              </blockquote>

              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-white">
                    <Layers className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> Reference
                  </p>
                  <p className="mt-1 text-sm text-[#C8D2DC]">{reference}</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-white">
                    <ShieldCheck className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> Grade
                  </p>
                  <span className={`mt-1.5 inline-block rounded-full border px-3 py-0.5 text-sm ${gradeCls(h.status)}`}>{h.status || 'Not graded'}</span>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-white">
                    <BookOpen className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" /> Chapter
                  </p>
                  <p className="mt-1 text-sm text-[#C8D2DC]">{h.chapter?.chapterEnglish ?? chapterName ?? '—'}</p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2">
                <button type="button" onClick={() => step(-1)} disabled={position <= 1} className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-4 py-2 text-sm text-white disabled:opacity-30">
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Previous Hadith
                </button>
                <span className="text-sm tabular-nums text-[#C8D2DC]">
                  {position.toLocaleString()} / {(list.data?.total ?? 0).toLocaleString()}
                </span>
                <button type="button" onClick={() => step(1)} disabled={list.data ? position >= list.data.total : true} className="inline-flex items-center gap-1.5 rounded-full border border-[#34D399]/60 bg-[#10B981]/25 px-4 py-2 text-sm font-semibold text-white disabled:opacity-30">
                  Next Hadith <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="mt-3">
                <SourceNote sources={list.sources} />
              </div>
            </>
          )}
        </section>

        <div className="flex flex-col gap-4 lg:col-span-2 lg:grid lg:grid-cols-2 xl:col-span-1 xl:flex">
          <Panel title="About this Hadith" icon={Info}>
            {h ? (
              <>
                <p className="text-sm leading-relaxed text-[#D5DCE6]">{h.headingEnglish || `From ${book?.bookName}, compiled by ${book?.writerName}.`}</p>
                <div className="mt-3 flex flex-col gap-1.5">
                  <button type="button" onClick={() => navigator.clipboard?.writeText(reference)} className="flex items-center justify-between rounded-lg px-2 py-2 text-sm text-[#E3E8EE] hover:bg-white/5">
                    Copy reference <Copy className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const text = `${h.hadithEnglish ?? ''}\n— ${reference}`;
                      if (navigator.share) navigator.share({ title: reference, text, url: location.href }).catch(() => undefined);
                      else navigator.clipboard?.writeText(`${text}\n${location.href}`);
                    }}
                    className="flex items-center justify-between rounded-lg px-2 py-2 text-sm text-[#E3E8EE] hover:bg-white/5"
                  >
                    Share <Share2 className="h-4 w-4 text-[#E9C46A]" aria-hidden="true" />
                  </button>
                </div>
              </>
            ) : (
              <p className="text-sm text-[#9FB0C2]">Choose a hadith to see its details.</p>
            )}
          </Panel>

          <Panel title="Hadith of the Day" icon={Sparkles}>
            {daily.loading && <Loading />}
            {daily.data && (
              <>
                <p lang="ar" dir="rtl" className="line-clamp-4 font-quran text-lg leading-loose text-[#F5F1E8]">
                  {daily.data.arabic}
                </p>
                {daily.data.english && <p className="mt-2 line-clamp-6 text-sm leading-relaxed text-[#D5DCE6]">{daily.data.english}</p>}
                <p className="mt-2 text-xs text-[#F5D27A]">
                  {daily.data.collection_name}, no. {daily.data.hadithnumber}
                </p>
              </>
            )}
          </Panel>

          <Panel title="Search by meaning" icon={Search} className="lg:col-span-2 xl:col-span-1">
            <form onSubmit={runSearch} className="flex gap-2">
              <label htmlFor="h-search" className="sr-only">
                Search hadith
              </label>
              <input id="h-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. patience, kindness to parents" className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#0A1626] px-3 py-2 text-sm text-white placeholder:text-[#7D8DA0]" />
              <button type="submit" className="rounded-xl bg-[#10B981] px-3 text-sm font-semibold text-white hover:bg-[#0EA371]" aria-label="Search">
                <Search className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
            {searching && <Loading label="Searching…" />}
            {searchErr && <p className="mt-2 text-sm text-rose-200">{searchErr}</p>}
            {hits && (
              <>
                <ul className="mt-3 flex max-h-[420px] flex-col gap-2 overflow-y-auto pr-1">
                  {hits.items.map((x) => (
                    <li key={x.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-sm">
                      <p className="line-clamp-4 leading-relaxed text-[#E3E8EE]">{x.translatedText || x.text}</p>
                      {(x.gradeEn || x.chapterEnglish) && (
                        <p className="mt-1 text-xs text-[#9FB0C2]">
                          {x.chapterEnglish}
                          {x.hadithNumber ? ` · no. ${x.hadithNumber}` : ''}
                          {x.gradeEn ? ` · ${x.gradeEn}` : ''}
                        </p>
                      )}
                    </li>
                  ))}
                  {!hits.items.length && <li className="text-sm text-[#9FB0C2]">No results.</li>}
                </ul>
                <p className="mt-2 text-xs text-[#9FB0C2]">
                  Powered by{' '}
                  <a href="https://www.kalimat.dev" target="_blank" rel="noopener noreferrer" className="text-[#E9C46A] hover:underline">
                    Kalimat
                  </a>
                </p>
              </>
            )}
          </Panel>
        </div>
      </div>
    </PageShell>
  );
}
