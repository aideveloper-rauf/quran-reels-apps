/**
 * Hadith Library (design 00). Collections, chapters and hadith (Arabic, English, Urdu, grade)
 * from HadithAPI; hadith of the day (an-Nawawi's forty) from UmmahAPI; meaning search from
 * Kalimat. All served through our API; the provider keys never reach the browser.
 */
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookMarked, BookOpen, Loader2, ChevronLeft, ChevronRight, Copy, Filter, Info, Layers, Search, Share2, ShieldCheck, Sparkles } from 'lucide-react';
import { CONTAINER, Failed, GoldFrame, ListButton, Loading, PageHero, PageShell, Panel, SourceNote, TileRow, fetchContent, useContent, type Tile } from '../components/site/PageKit.tsx';
import { setPageSeo } from '../seo.ts';
import { useLang } from '../site/lang.ts';
import { AVAILABLE, HadithTranslation, LangSelect, detectLang, langInfo, libBook, useHadithLang } from '../components/hadith/HadithTranslation.tsx';
import { HadeethEncSection } from '../components/hadith/HadeethEncSection.tsx';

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
  hadithNumber?: number | string;
  chapterEnglish?: string;
  sectionEnglish?: string;
  gradeEn?: string;
  gradeAr?: string;
  chapterArabic?: string;
  sourceBook?: string;
  sourceBookAr?: string;
  isnadEn?: string;
  matnAr?: string;
  matnEn?: string;
}

const SEARCH_BOOKS = [
  ['', 'All books'],
  ['bukhari', 'Sahih al-Bukhari'],
  ['muslim', 'Sahih Muslim'],
  ['abudaud', 'Sunan Abu Dawud'],
  ['tirmizi', "Jami' at-Tirmidhi"],
  ['nesai', "Sunan an-Nasa'i"],
  ['ibnmaja', 'Sunan Ibn Majah'],
] as const;
const SEARCH_GRADES = [
  ['', 'All grades'],
  ['sahih', 'Sahih'],
  ['hasan', 'Hasan'],
  ['daif', "Da'if"],
] as const;
const EXAMPLES = ['patience', 'kindness to parents', 'الصدق', 'பொறுமை', 'intention', 'charity'];

function HadithSearch() {
  const [q, setQ] = useState('');
  const [book, setBook] = useState('');
  const [grade, setGrade] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [total, setTotal] = useState(0);
  const [asked, setAsked] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [lang, setLang] = useHadithLang();
  const ar = useLang().lang === 'ar';

  const run = async (query: string, start = 0) => {
    const text = query.trim();
    if (text.length < 2) return;
    const typed = detectLang(text);
    if (typed && !start) setLang(typed); // searched in Tamil: show Tamil
    setBusy(true);
    setErr(null);
    try {
      const qs = new URLSearchParams({ type: 'hadith', q: text, start: String(start), ...(book ? { book } : {}), ...(grade ? { grade } : {}) });
      const r = await fetchContent<{ results: SearchHit[]; total_results_num: number }>(`/search?${qs}`);
      const items = r.data.results.filter((x) => x.translatedText || x.text);
      setHits((h) => (start ? [...h, ...items] : items));
      setTotal(r.data.total_results_num ?? items.length);
      setAsked(text);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`${CONTAINER} pt-5`} aria-labelledby="hadith-search-title">
      <div className="rounded-2xl border border-[#D4AF6A]/35 bg-gradient-to-r from-[#0C2230]/95 via-[#0A1A26]/95 to-[#0C2230]/95 p-4 shadow-[0_10px_40px_rgba(0,0,0,0.35)] sm:p-5">
        <h2 id="hadith-search-title" className="flex items-center gap-2 text-lg font-semibold text-white">
          <Search className="h-5 w-5 text-[#E9C46A]" aria-hidden="true" /> Search the Hadith
        </h2>
        <p className="mt-0.5 text-sm text-[#C8D2DC]">Search by meaning in any language — English, العربية, தமிழ், اردو, Bahasa and more.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(q);
          }}
          className="mt-3 flex flex-col gap-2 lg:flex-row"
        >
          <label htmlFor="hadith-q" className="sr-only">
            Search hadith
          </label>
          <input
            id="hadith-q"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="e.g. patience in hardship, honesty in trade, الرحمة…"
            dir="auto"
            className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#06101C] px-4 py-3 text-[15px] text-white placeholder:text-[#7D8DA0] focus:border-[#34D399]/70 focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <LangSelect value={lang} onChange={setLang} />
            <select aria-label="Book" value={book} onChange={(e) => setBook(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#06101C] px-3 py-3 text-sm text-white lg:w-44">
              {SEARCH_BOOKS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            <select aria-label="Grade" value={grade} onChange={(e) => setGrade(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-white/15 bg-[#06101C] px-3 py-3 text-sm text-white lg:w-36">
              {SEARCH_GRADES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            <button type="submit" disabled={busy} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-b from-[#34D399] to-[#059669] px-5 font-semibold text-white disabled:opacity-60">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Search className="h-4 w-4" aria-hidden="true" />} Search
            </button>
          </div>
        </form>
        {!asked && (
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            <span className="text-[#9FB0C2]">Try:</span>
            {EXAMPLES.map((x) => (
              <button
                key={x}
                type="button"
                dir="auto"
                onClick={() => {
                  setQ(x);
                  void run(x);
                }}
                className="rounded-full border border-white/15 px-3 py-0.5 text-[#D5DCE6] hover:border-[#34D399]/60"
              >
                {x}
              </button>
            ))}
          </div>
        )}
        {err && <p className="mt-3 text-sm text-rose-200">{err}</p>}
        {asked && (
          <div className="mt-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
              <p className="text-[#C8D2DC]" aria-live="polite">
                {hits.length ? `Showing ${hits.length} of ${total} results for “${asked}”` : `No hadith found for “${asked}”.`}
              </p>
              <button
                type="button"
                onClick={() => {
                  setAsked('');
                  setHits([]);
                }}
                className="text-[#E9C46A] hover:underline"
              >
                Clear results
              </button>
            </div>
            <ul className="grid gap-3 xl:grid-cols-2">
              {hits.map((x) => {
                const expanded = open === x.id;
                const arabic = x.matnAr || x.text || '';
                const english = x.matnEn ? `${x.isnadEn ? `${x.isnadEn} ` : ''}${x.matnEn}` : x.translatedText || '';
                return (
                  <li key={x.id} className="rounded-xl border border-white/10 bg-[#06101C]/70 p-4">
                    <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                      {x.sourceBook && <span className="rounded-full bg-[#E9C46A]/15 px-2.5 py-0.5 font-semibold text-[#F5D27A]">{(ar && x.sourceBookAr) || x.sourceBook}{x.hadithNumber ? ` · ${x.hadithNumber}` : ''}</span>}
                      {x.gradeEn && <span className={`rounded-full border px-2.5 py-0.5 ${gradeCls(x.gradeEn)}`}>{(ar && x.gradeAr) || x.gradeEn}</span>}
                      {x.chapterEnglish && <span className="truncate text-[#9FB0C2]">{(ar && x.chapterArabic) || x.chapterEnglish}</span>}
                    </div>
                    {arabic && (
                      <p lang="ar" dir="rtl" className={`font-quran text-xl leading-[2] text-[#F5F1E8] ${expanded ? '' : 'line-clamp-3'}`}>
                        {arabic}
                      </p>
                    )}
                    {lang === 'ara' ? null : lang !== 'eng' ? (
                      <div className="mt-2 rounded-lg border border-[#34D399]/25 bg-[#0B3B2E]/35 px-3 py-2">
                        <HadithTranslation book={libBook(x.sourceBook)} number={x.hadithNumber} lang={lang} arabic={arabic} clamp={!expanded} english={english} />
                      </div>
                    ) : (
                      <p className={`mt-2 text-[15px] leading-relaxed text-[#D5DCE6] ${expanded ? '' : 'line-clamp-4'}`}>{english}</p>
                    )}
                    <div className="mt-2 flex items-center gap-3 text-sm">
                      <button type="button" onClick={() => setOpen(expanded ? null : x.id)} className="text-[#E9C46A] hover:underline">
                        {expanded ? 'Show less' : 'Read full hadith'}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigator.clipboard?.writeText(`${arabic}\n\n${english}\n— ${x.sourceBook ?? ''} ${x.hadithNumber ?? ''} (${x.gradeEn ?? ''})`)}
                        className="inline-flex items-center gap-1 text-[#C8D2DC] hover:text-white"
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copy
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
            {hits.length > 0 && hits.length < Math.min(total, 100) && (
              <div className="mt-3 text-center">
                <button type="button" disabled={busy} onClick={() => void run(asked, hits.length)} className="rounded-full border border-white/20 px-5 py-2 text-sm text-white hover:bg-white/10 disabled:opacity-50">
                  {busy ? 'Loading…' : 'Show more results'}
                </button>
              </div>
            )}
            <p className="mt-3 text-xs text-[#9FB0C2]">
              Search powered by{' '}
              <a href="https://www.kalimat.dev" target="_blank" rel="noopener noreferrer" className="text-[#E9C46A] hover:underline">
                Kalimat
              </a>
              . Translations in Tamil, Urdu, Bengali, Indonesian, Turkish, French and Russian come from the public-domain{' '}
              <a href="https://github.com/fawazahmed0/hadith-api" target="_blank" rel="noopener noreferrer" className="text-[#E9C46A] hover:underline">
                hadith-api
              </a>{' '}
              collection; Tamil is available for Sahih al-Bukhari and Sahih Muslim.
            </p>
          </div>
        )}
      </div>
    </section>
  );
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
  const [lang, setLang] = useHadithLang();
  const ar = useLang().lang === 'ar';
  const lib = libBook(slug);

  useEffect(() => setPageSeo({ title: 'Hadith Library — Sahih al-Bukhari, Muslim and more | Quran Studio', description: 'Explore and search authentic hadith in Arabic with translations in English, Tamil, Urdu, Bengali, Indonesian, Turkish, French, Russian and more.', path: '/hadith' }), []);
  useEffect(() => setIndex(0), [qs, slug]);

  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) v ? next.set(k, v) : next.delete(k);
    setParams(next, { replace: true });
  };

  const hadiths = list.data?.hadiths ?? [];
  const h = hadiths[Math.min(index, hadiths.length - 1)];
  const chapterOf = (c?: Chapter) => (c ? (ar && c.chapterArabic) || c.chapterEnglish : undefined);
  const chapterName = chapterOf(h?.chapter) ?? chapterOf(chapters.data?.find((c) => c.chapterNumber === chapter));
  const reference = h && book ? `${book.bookName}, Hadith ${h.hadithNumber}` : '';

  const step = (dir: 1 | -1) => {
    if (index + dir >= 0 && index + dir < hadiths.length) return setIndex(index + dir);
    const p = page + dir;
    if (p >= 1 && p <= (list.data?.lastPage ?? 1)) update({ page: String(p) });
  };
  const position = list.data ? (page - 1) * 10 + index + 1 : 0;

  const tiles: Tile[] = available.slice(0, 7).map((b) => ({ key: b.bookSlug, label: b.bookName, arabic: ARABIC_BOOK[b.bookSlug], icon: BookOpen }));



  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <PageHero crumb="Hadith Library" title="Hadith" gold="Library" arabic="الحديث النبوي" subtitle="Explore authentic hadith collections of the Prophet Muhammad ﷺ with reliable references." icon={BookMarked} />
      <HadithSearch />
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
                  {c.chapterNumber}. {chapterOf(c)}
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

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-sm text-[#9FB0C2]">Translation:</span>
                <LangSelect value={lang} onChange={setLang} codes={lib ? AVAILABLE[lib] : ['eng', 'urd']} />
              </div>
              {lang !== 'ara' && (
              <blockquote className="mt-3 rounded-xl border border-[#34D399]/30 bg-[#0B3B2E]/45 px-4 py-3 text-[15px] leading-relaxed text-[#ECFDF5]">
                {lang === 'urd' && h.hadithUrdu ? (
                  <span lang="ur" dir="rtl" className="block text-right text-lg leading-loose">
                    {h.hadithUrdu}
                  </span>
                ) : lang === 'eng' || !lib ? (
                  <>
                    {h.englishNarrator && <span className="mb-1 block font-semibold text-[#A7F3D0]">{h.englishNarrator}</span>}
                    {h.hadithEnglish || 'No English translation for this hadith.'}
                  </>
                ) : (
                  <>
                    <HadithTranslation book={lib} number={h.hadithNumber} lang={lang} arabic={h.hadithArabic ?? ''} english={`${h.englishNarrator ?? ''} ${h.hadithEnglish ?? ''}`.trim()} />
                  </>
                )}
              </blockquote>
              )}
              {lang !== 'eng' && lang !== 'urd' && lang !== 'ara' && lib && (
                <p className="mt-1 text-xs text-[#9FB0C2]">{langInfo(lang).english} translation: hadith-api (public domain).</p>
              )}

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
                  <p className="mt-1 text-sm text-[#C8D2DC]">{chapterName ?? '—'}</p>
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
                <p className="text-sm leading-relaxed text-[#D5DCE6]">{(ar ? h.headingArabic : h.headingEnglish) || `From ${book?.bookName}, compiled by ${book?.writerName}.`}</p>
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
                {daily.data.english && <p className="en-only mt-2 line-clamp-6 text-sm leading-relaxed text-[#D5DCE6]">{daily.data.english}</p>}
                <p className="mt-2 text-xs text-[#F5D27A]">
                  {daily.data.collection_name}, no. {daily.data.hadithnumber}
                </p>
              </>
            )}
          </Panel>

        </div>
      </div>
      <HadeethEncSection lang={langInfo(lang).he} />
    </PageShell>
  );
}
