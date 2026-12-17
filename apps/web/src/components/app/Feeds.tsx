/** News, Ummah community and quiz on the phone (app designs 15, 18, 20 and 23). The pages hand over their own data. */
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Award, Bell, Bookmark, Building2, CalendarDays, CircleHelp, Clock, Compass, Globe, HandHeart, Landmark, MessageCircle, MessagesSquare, Newspaper, PenLine, Search, SlidersHorizontal, Sparkles, Trophy, Users, type LucideIcon } from 'lucide-react';
import { Discussions } from '../community/Discussions.tsx';
import { ago, useCommunity, useUnread, type Post } from '../community/store.ts';
import { FACTS } from '../quiz/facts.ts';
import { Player, type Play } from '../quiz/Player.tsx';
import { CATS as QUIZ_CATS, LEVEL_STEP, LEVELS, type Cat, type Challenge, type Done, type Quiz } from '../quiz/quiz.ts';
import { Failed, Loading } from '../site/PageKit.tsx';
import { OrgsList, ReliefList, useUmmahData } from '../ummah/UmmahHome.tsx';
import { Snippet } from './Mine.tsx';
import cup from '../../assets/app/cup.webp';
import earth from '../../assets/app/earth.webp';
import globe from '../../assets/app/globe.webp';
import aqsa from '../../assets/app/news-aqsa.webp';
import { Bar, CARD, Empty, FIELD, Free, GOLD, GOLD_CARD, Header, Heading, Hero, More, PicRow, PlayDot, Radio, Row, Screen, SearchLink, Sheet, Tiles, useSay, type Two } from './ui.tsx';

/* ------------------------------------------------ news ---- */

export interface NewsItem {
  url: string;
  src: string;
  title: string;
  text: string;
  at: string;
  cat: string;
  region: string;
  lang: string;
}
interface NewsProps {
  found: NewsItem[];
  pics: string[];
  shown: number;
  more: () => void;
  loading: boolean;
  error: string | null;
  retry: () => void;
  saved: NewsItem[];
  keep: (i: NewsItem) => void;
  day: (iso: string) => string;
  source: Map<string, { name: string }>;
  get: (k: string) => string;
  put: (p: Record<string, string>) => void;
  q: string;
  setQ: (q: string) => void;
  cats: { key: string; label: Two; icon: LucideIcon }[];
  regions: [string, Two][];
  dates: [string, Two][];
}
export function NewsPhone({ found, pics, shown, more, loading, error, retry, saved, keep, day, source, get, put, q, setQ, cats, regions, dates }: NewsProps) {
  const { say } = useSay();
  const [sheet, setSheet] = useState(false);
  const cat = get('c');
  const value = get('saved') ? 'saved' : get('topic') === '1' ? 'palestine' : ['ummah', 'events', 'opinion'].includes(cat) ? cat : cat || get('topic') ? null : 'all';
  const pick = (k: string) => put({ c: ['ummah', 'events', 'opinion'].includes(k) ? k : '', topic: k === 'palestine' ? '1' : '', saved: k === 'saved' ? '1' : '' });
  const chosen = [get('region'), get('date'), get('lang'), value === null ? cat : ''].filter(Boolean).length;
  const radios = (title: Two, key: string, rows: [string, Two][]) => (
    <section className="border-b border-white/10 py-2.5 last:border-0">
      <h3 className="text-[16px] font-bold text-[#FDE68A]">{say(title)}</h3>
      <div role="radiogroup" aria-label={say(title)}>
        {rows.map(([k, l]) => (
          <Radio key={k} on={get(key) === k} onClick={() => put(key === 'c' ? { c: k, topic: '', saved: '' } : { [key]: k })}>
            {say(l)}
          </Radio>
        ))}
      </div>
    </section>
  );
  return (
    <Screen
      tab="library"
      header={
        <Header
          logo
          title={say(['Islamic News & Articles', 'الأخبار والمقالات'])}
          sub={say(['From named publishers', 'من ناشرين معروفين'])}
          right={
            <button type="button" onClick={() => setSheet(true)} aria-label={say(['Filter', 'تصفية'])} className="relative flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-[var(--ap-c1)] text-white">
              <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
              {chosen > 0 && <span className="absolute -end-0.5 -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#FACC15] text-[12px] font-bold text-[#1A1405]">{chosen}</span>}
            </button>
          }
        />
      }
    >
      <Hero src={globe} className="h-[132px]" />
      <Tiles
        cols={5}
        label={say(['News', 'الأخبار'])}
        value={value}
        onChange={pick}
        items={[
          ['all', say(['All News', 'الكل']), Newspaper],
          ['ummah', say(['Ummah', 'الأمة']), Users],
          ['palestine', say(['Palestine', 'فلسطين']), Landmark],
          ['events', say(['Events', 'مناسبات']), CalendarDays],
          ['opinion', say(['Articles', 'مقالات']), PenLine],
        ]}
      />
      <label className="relative mb-3 block">
        <Search className="pointer-events-none absolute start-3.5 top-3.5 h-5 w-5 text-[#FACC15]" aria-hidden="true" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={say(['Search the news', 'ابحث في الأخبار'])} aria-label={say(['Search the news', 'ابحث في الأخبار'])} className={`${FIELD} ps-11`} />
      </label>
      <Heading
        right={
          <button type="button" aria-pressed={value === 'saved'} onClick={() => pick(value === 'saved' ? 'all' : 'saved')} className="flex min-h-9 items-center gap-1.5 text-[14.5px] text-[#FDE68A]">
            <Bookmark className={`h-4 w-4 ${value === 'saved' ? 'fill-current' : ''}`} aria-hidden="true" /> {say(['Saved', 'المحفوظة'])} ({saved.length})
          </button>
        }
      >
        {value === 'saved' ? say(['Saved Articles', 'الأخبار المحفوظة']) : value === null ? say(cats.find((c) => c.key === cat)?.label ?? ['News', 'الأخبار']) : say(['Latest News', 'أحدث الأخبار'])}
      </Heading>
      {loading && <Loading label={say(['Loading…', 'جارٍ التحميل…'])} />}
      {error && <Failed message={say(['The news could not be loaded.', 'تعذّر تحميل الأخبار.'])} retry={retry} />}
      {found.slice(0, shown).map((i, n) => {
        const kept = saved.some((s) => s.url === i.url);
        const fresh = Date.now() - Date.parse(i.at) < 3 * 36e5;
        return (
          <article key={i.url} className={`${CARD} mb-2.5 flex items-stretch overflow-hidden`}>
            <a href={i.url} target="_blank" rel="noopener noreferrer" className="flex min-w-0 flex-1 gap-3 active:brightness-125">
              <img src={value === 'palestine' && n === 0 ? aqsa : pics[n]} alt="" loading="lazy" className="min-h-[112px] w-[116px] shrink-0 object-cover" />
              <span className="min-w-0 flex-1 py-2.5">
                <span dir="auto" className="line-clamp-3 text-start text-[16px] font-semibold leading-snug text-white">{i.title}</span>
                <span className="mt-1 block truncate text-[13.5px] text-[#C3D4CE]">
                  {fresh && <span className="me-1.5 rounded bg-[#15803D] px-1.5 py-0.5 text-[12px] font-semibold text-white">{say(['New', 'جديد'])}</span>}
                  {day(i.at)} • <bdi>{source.get(i.src)?.name}</bdi>
                </span>
              </span>
            </a>
            <button type="button" aria-pressed={kept} aria-label={`${say(['Save', 'حفظ'])}: ${i.title}`} onClick={() => keep(i)} className="flex w-12 shrink-0 items-center justify-center">
              <Bookmark className={`h-6 w-6 ${kept ? 'fill-current text-[#FACC15]' : 'text-[#E3ECE9]'}`} aria-hidden="true" />
            </button>
          </article>
        );
      })}
      {!loading && !error && found.length === 0 && <Empty icon={Newspaper}>{say(['No stories here.', 'لا توجد أخبار هنا.'])}</Empty>}
      {found.length > shown && (
        <button type="button" onClick={more} className={`${GOLD} mt-3`}>
          {say(['Load More', 'عرض المزيد'])}
        </button>
      )}
      <p className="mt-3 text-[13.5px] leading-relaxed text-[#9FB5AE]">{say(['The full story opens on the publisher’s site. Pictures are illustrations, not press photos.', 'يُفتح الخبر كاملًا في موقع الناشر. والصور توضيحية وليست صورًا صحفية.'])}</p>
      {sheet && (
        <Sheet title={say(['Filter News', 'تصفية الأخبار'])} onClose={() => setSheet(false)}>
          {radios(['Subject', 'الموضوع'], 'c', cats.map((c) => [c.key === 'all' ? '' : c.key, c.label]))}
          {radios(['Region', 'المنطقة'], 'region', regions)}
          {radios(['Date', 'التاريخ'], 'date', dates)}
          {radios(['Language', 'اللغة'], 'lang', [['', ['All languages', 'كل اللغات']], ['en', ['English', 'الإنجليزية']], ['ar', ['Arabic', 'العربية']]])}
          <button type="button" onClick={() => setSheet(false)} className={`${GOLD} mt-2`}>
            {say([`Show ${found.length} stories`, `عرض ${found.length} خبرًا`])}
          </button>
        </Sheet>
      )}
    </Screen>
  );
}

/* ------------------------------------------------ Ummah ---- */

export function UmmahPhone() {
  const { say, ar } = useSay();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const data = useUmmahData();
  const unread = useUnread();
  const posts = useCommunity<{ posts: Post[]; total?: number }>('/posts?sort=active');
  const tab = params.get('t') ?? 'community';
  if (tab === 'discussions')
    return (
      <Screen tab="library" header={<Header logo back="/ummah" title={say(['Questions & Discussions', 'الأسئلة والنقاشات'])} sub={say(['Ask, answer and learn together', 'اسأل وأجب وتعلّم مع إخوانك'])} right={<SearchLink />} />}>
        <Discussions key={`${params.get('new') ?? ''}${params.get('sort') ?? ''}`} />
      </Screen>
    );
  if (tab === 'relief' || tab === 'orgs')
    return (
      <Screen tab="library" header={<Header logo back="/ummah" title={tab === 'relief' ? say(['Support & Charity', 'الدعم والخير']) : say(['Organizations', 'منظمات ومؤسسات'])} right={<SearchLink />} />}>
        <div className="space-y-4">{tab === 'relief' ? <ReliefList news={data.news.data} /> : <OrgsList />}</div>
      </Screen>
    );
  const news = (data.news.data?.items ?? []).filter((i) => i.cat === 'ummah' && i.lang === (ar ? 'ar' : 'en')).slice(0, 1)[0];
  return (
    <Screen
      tab="library"
      header={
        <Header
          logo
          title={say(['Islamic Ummah Community', 'مجتمع الأمة الإسلامية'])}
          sub={say(['Connect • Learn • Support', 'تواصل • تعلّم • تعاون'])}
          right={
            <Link to="/my/activity" aria-label={say(['Activity center', 'مركز النشاط'])} className="relative flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-[var(--ap-c1)] text-white">
              <Bell className="h-5 w-5" aria-hidden="true" />
              {unread > 0 && <span className="absolute end-0 top-0 h-3 w-3 rounded-full bg-[#4ADE80]" />}
            </Link>
          }
        />
      }
    >
      <Hero src={earth} className="h-[142px]" />
      <Free />
      <Tiles
        cols={5}
        label={say(['Community', 'المجتمع'])}
        value={null}
        onChange={(k) => navigate(k)}
        items={[
          ['/news?c=ummah', say(['News', 'الأخبار']), Newspaper],
          ['/ummah?t=discussions', say(['Discuss', 'نقاشات']), MessagesSquare],
          ['/ummah?t=discussions&sort=open', say(['Q & A', 'أسئلة']), CircleHelp],
          ['/ummah?t=events', say(['Events', 'مناسبات']), CalendarDays],
          ['/ummah?t=relief', say(['Support', 'الدعم']), HandHeart],
        ]}
      />
      <Heading>{say(['Community Highlights', 'أبرز ما في المجتمع'])}</Heading>
      <PicRow src={aqsa} icon={Globe} title={say(['Ummah Updates', 'أخبار الأمة'])} sub={news ? <bdi>{news.title}</bdi> : say(['News from the Muslim world', 'أخبار العالم الإسلامي'])} to="/news?c=ummah" />
      <Row icon={HandHeart} title={say(['Support & Charity', 'الدعم والخير'])} sub={say(['Relief organisations and their own sites', 'هيئات الإغاثة ومواقعها الرسمية'])} to="/ummah?t=relief" />
      <Heading right={<More to="/ummah?t=discussions">{say(['View all', 'عرض الكل'])}</More>}>{say(['Discussions', 'النقاشات'])}</Heading>
      {posts.loading && !posts.data && <Loading label={say(['Loading…', 'جارٍ التحميل…'])} />}
      {posts.data?.posts.slice(0, 4).map((p) => (
        <Row
          key={p.id}
          icon={p.kind === 'question' ? CircleHelp : MessageCircle}
          title={<bdi>{p.title}</bdi>}
          sub={
            <>
              <bdi>{p.author.name}</bdi> • {ago(p.at, ar)} • {say([`${p.answers} answer${p.answers === 1 ? '' : 's'}`, `الردود: ${p.answers}`])}
            </>
          }
          to={`/ummah?t=discussions&post=${p.id}`}
        />
      ))}
      {posts.data && !posts.data.posts.length && <p className={`${CARD} mb-2.5 px-4 py-4 text-[15.5px] leading-relaxed text-[#E3ECE9]`}>{say(['No one has written yet. Ask the first question.', 'لم يكتب أحد بعد. اطرح السؤال الأول.'])}</p>}
      <Heading>{say(['Tools for Every Day', 'أدوات لكل يوم'])}</Heading>
      <Tiles
        label={say(['Tools', 'أدوات'])}
        value={null}
        onChange={(k) => navigate(`/ummah?t=${k}`)}
        items={[
          ['prayer', say(['Prayer Times', 'المواقيت']), Clock],
          ['qibla', say(['Qibla', 'القبلة']), Compass],
          ['calendar', say(['Hijri Calendar', 'التقويم الهجري']), CalendarDays],
          ['names', say(['99 Names', 'الأسماء الحسنى']), Sparkles],
        ]}
      />
      <Row icon={Building2} title={say(['Organizations', 'منظمات ومؤسسات'])} sub={say(['Bodies and institutes of the Muslim world', 'هيئات ومعاهد العالم الإسلامي'])} to="/ummah?t=orgs" />
      <div className={`${GOLD_CARD} my-3 px-5 py-4 text-center`}>
        <p className="text-[18px] font-bold text-[#FACC15]">{say(['One Ummah', 'أمة واحدة'])}</p>
        <span className="block [&>span]:!h-auto [&>span]:!whitespace-normal [&>span]:!text-[21px] [&>span]:!leading-[2]">
          <Snippet surah={49} ayah={10} />
        </span>
        <Link to="/quran/49?ayah=10" className="text-[14px] text-[#E9C46A] underline underline-offset-4">
          {say(['Al-Hujurat 49:10', 'الحجرات ٤٩:١٠'])}
        </Link>
      </div>
      <Link to="/ummah?t=discussions&new=1" className={GOLD}>
        <PenLine className="h-5 w-5" aria-hidden="true" /> {say(['Create Post', 'اكتب مشاركة'])}
      </Link>
    </Screen>
  );
}

/* ------------------------------------------------ quiz ---- */

interface QuizProps {
  quizzes: Quiz[];
  now: Challenge[];
  play: Play | null;
  start: (key: string) => void;
  stop: () => void;
  done: (right: number, of: number, sec: number) => void;
  tab: string;
  go: (t: string) => void;
  log: Done[];
  best: Record<string, number>;
  tried: Record<string, Done>;
  awards: { icon: LucideIcon; label: Two; how: Two; cls: string; has: boolean }[];
  xp: number;
  days: number;
  pics: Record<Cat, string>;
  count: number;
  span: (c: Challenge) => string;
}
export function QuizPhone({ quizzes, now, play, start, stop, done, tab, go, log, best, tried, awards, xp, days, pics, count, span }: QuizProps) {
  const { say } = useSay();
  const cat = QUIZ_CATS.find((c) => c.key === tab);
  const view = tab === 'challenges' || tab === 'results' || tab === 'badges' ? tab : 'overview';
  const hits = log.reduce((n, d) => n + d.right, 0);
  const asks = log.reduce((n, d) => n + d.of, 0);
  const level = Math.floor(xp / LEVEL_STEP) + 1;
  if (play)
    return (
      <Screen tab="library" header={<Header logo onBack={stop} title={say(['Islamic Quiz', 'المسابقة الإسلامية'])} />}>
        <Player key={play.quiz + (play.seed ?? '')} play={play} onDone={done} onClose={stop} />
      </Screen>
    );
  const row = (q: Quiz) => (
    <PicRow key={q.key} src={pics[q.cat]} icon={q.icon} title={say(q.label)} sub={`${say([`${count} questions`, `${count} أسئلة`])} • ${say(LEVELS[q.level].label)}${best[q.key] ? ` • ${say(['Best', 'الأفضل'])} ${best[q.key]}/${count}` : ''}`} right={<span className="me-3"><PlayDot /></span>} onClick={() => start(q.key)} />
  );
  const facts = (k: Cat) => FACTS.filter((f) => f.c === k).length;
  return (
    <Screen tab="library" header={<Header logo onBack={cat ? () => go('overview') : undefined} title={cat ? say(cat.label) : say(['Islamic Quiz & Competitions', 'المسابقات الإسلامية'])} sub={say(['Test your knowledge and earn rewards', 'اختبر معلوماتك واكسب الأوسمة'])} right={<SearchLink />} />}>
      {!cat && (
        <>
          <Hero src={cup} className="h-[148px]" />
          <Tiles
            label={say(['Quiz', 'المسابقة'])}
            value={view}
            onChange={go}
            items={[
              ['overview', say(['Quiz', 'الاختبارات']), CircleHelp],
              ['challenges', say(['Challenges', 'التحديات']), Trophy],
              ['results', say(['My Results', 'نتائجي']), Sparkles],
              ['badges', say(['Badges', 'الأوسمة']), Award],
            ]}
          />
        </>
      )}
      {cat && quizzes.filter((q) => q.cat === cat.key).map(row)}
      {!cat && view === 'overview' && (
        <>
          <Heading>{say(['Quiz Categories', 'أقسام الاختبارات'])}</Heading>
          {QUIZ_CATS.map((c) => {
            const own = quizzes.filter((q) => q.cat === c.key);
            if (!own.length) return null;
            const n = facts(c.key);
            return (
              <PicRow key={c.key} src={pics[c.key]} icon={c.icon} title={say(c.label)} sub={`${say([`${own.length} ${own.length === 1 ? 'quiz' : 'quizzes'}`, `الاختبارات: ${own.length}`])}${n ? ` • ${say([`${n} questions`, `الأسئلة: ${n}`])}` : ` • ${say(['New questions each time', 'أسئلة جديدة كل مرة'])}`}`} onClick={() => (own.length === 1 ? start(own[0].key) : go(c.key))} />
            );
          })}
          <button type="button" onClick={() => start(quizzes.some((q) => q.key === 'mix') ? 'mix' : quizzes[0].key)} className={`${GOLD} mt-3`}>
            <Trophy className="h-5 w-5" aria-hidden="true" /> {say(['Start Quiz Now', 'ابدأ الآن'])}
          </button>
        </>
      )}
      {view === 'challenges' &&
        now.map((c) => {
          const t = tried[c.id];
          return (
            <section key={c.id} className={`${GOLD_CARD} mb-3 px-4 py-4`}>
              <div className="flex items-start gap-3.5">
                <Trophy className="h-10 w-10 shrink-0 text-[#FACC15]" strokeWidth={1.5} aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <h2 className="text-[18px] font-bold text-white">{say(c.label)}</h2>
                  <p className="text-[14.5px] text-[#C3D4CE]">
                    {span(c)} • {say([`${c.count} questions`, `${c.count} سؤالًا`])}
                  </p>
                  {t && (
                    <p className="text-[15px] font-semibold text-[#86EFAC]">
                      {say(['Your result:', 'نتيجتك:'])} <bdi dir="ltr">{t.right} / {t.of}</bdi>
                    </p>
                  )}
                </div>
              </div>
              <button type="button" onClick={() => start(c.key)} className={`${GOLD} mt-3 !h-12`}>
                {t ? say(['Practise again', 'تدرّب مرة أخرى']) : say(['Start', 'ابدأ'])}
              </button>
            </section>
          );
        })}
      {view === 'challenges' && <p className="text-[14px] leading-relaxed text-[#9FB5AE]">{say(['Everyone gets the same questions. The first try counts; the results are yours and stay on this device.', 'الأسئلة نفسها للجميع. تُحسب المحاولة الأولى، ونتائجك لك وتبقى على هذا الجهاز.'])}</p>}
      {view === 'results' && (
        <>
          <section className={`${GOLD_CARD} mb-3 px-4 py-4`}>
            <p className="mb-2 flex justify-between text-[17px] font-bold text-white">
              {say([`Level ${level}`, `المستوى ${level}`])}
              <bdi dir="ltr" className="text-[15px] font-normal text-[#D5E2DE]">{xp} / {level * LEVEL_STEP} XP</bdi>
            </p>
            <Bar share={(xp % LEVEL_STEP) / LEVEL_STEP} label={say(['Way to the next level', 'نحو المستوى التالي'])} />
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {([[log.length, ['Quizzes', 'اختبارات']], [asks ? `${Math.round((hits / asks) * 100)}%` : '–', ['Right', 'صحيحة']], [days, ['Days in a row', 'أيام متتالية']]] as [string | number, Two][]).map(([n, l]) => (
                <div key={l[0]}>
                  <p className="text-[24px] font-bold text-[#FACC15]">{n}</p>
                  <p className="text-[14px] text-[#D5E2DE]">{say(l)}</p>
                </div>
              ))}
            </div>
          </section>
          {log.slice(0, 30).map((d, i) => {
            const c = now.find((x) => x.key === d.k);
            const q = quizzes.find((x) => x.key === d.k);
            return <Row key={i} icon={q?.icon ?? Trophy} title={say(q?.label ?? c?.label ?? ['Quiz', 'اختبار'])} sub={d.at.replace('T', ' ')} right={<bdi dir="ltr" className="text-[17px] font-bold text-[#FDE68A]">{d.right}/{d.of}</bdi>} />;
          })}
          {!log.length && <Empty icon={Trophy}>{say(['Play a quiz and your results will stand here.', 'العب اختبارًا لتظهر نتائجك هنا.'])}</Empty>}
        </>
      )}
      {view === 'badges' && (
        <ul className="grid grid-cols-2 gap-2.5">
          {awards.map((a) => (
            <li key={a.label[0]} className={`${a.has ? GOLD_CARD : CARD} flex flex-col items-center px-3 py-4 text-center`}>
              <span className={`flex h-[72px] w-[66px] items-center justify-center bg-gradient-to-b ${a.cls} [clip-path:polygon(50%_0,100%_25%,100%_75%,50%_100%,0_75%,0_25%)] ${a.has ? '' : 'opacity-40 grayscale'}`}>
                <a.icon className="h-9 w-9 text-white" aria-hidden="true" />
              </span>
              <span className="mt-2 text-[16px] font-semibold text-white">{say(a.label)}</span>
              <span className="text-[13.5px] leading-snug text-[#C3D4CE]">{a.has ? say(['Earned', 'حصلت عليه']) : say(a.how)}</span>
            </li>
          ))}
        </ul>
      )}
    </Screen>
  );
}
