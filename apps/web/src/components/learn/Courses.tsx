/** Islamic Knowledge & Courses (app design 13): topics of HadeethEnc.com, each explained hadith a lesson. */
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Award, BookOpen, BookText, ChevronRight, CircleCheck, CirclePlay, GraduationCap, HandHeart, HeartHandshake, Landmark, List, Loader2, Medal, MoonStar, Play, ScrollText, Sparkles, Users, type LucideIcon } from 'lucide-react';
import { RTL, useOne } from '../hadith/parts.ts';
import { Failed, fetchContent, Loading } from '../site/PageKit.tsx';
import { useSession } from '../../site/session.ts';
import art from '../../assets/app/courses.webp';
import { Bar, CARD, Empty, GOLD, GOLD_CARD, Header, Heading, Hero, Row, Screen, Star, Tiles, useSay, type Two } from '../app/ui.tsx';
import { Certificate } from './Certificate.tsx';
import { courseName, COURSES, FIELDS, useCourses, type Course, type Field } from './learn.ts';

const FIELD_ICON: Record<Field, LucideIcon> = { aqeedah: MoonStar, fiqh: Landmark, seerah: Sparkles, hadith: ScrollText, manners: HandHeart, family: HeartHandshake, companions: Users };
const CREDIT: Two = ['Lessons: HadeethEnc.com, the encyclopedia of translated prophetic hadiths.', 'الدروس: HadeethEnc.com، موسوعة الأحاديث النبوية المترجمة.'];
interface ListPage {
  data: { id: string; title: string }[];
  meta: { last_page: number | string; total_items: number | string };
}

export function Courses() {
  const { say, lang } = useSay();
  const [params, setParams] = useSearchParams();
  const [done] = useCourses();
  const id = Number(params.get('c'));
  const course = COURSES.find((c) => c.id === id);
  const f = params.get('f') ?? '';
  useEffect(() => void window.scrollTo(0, 0), [f, id]);
  if (course) return <CourseScreen key={course.id} course={course} />;
  const sizeOf = (c: Course) => done[c.id]?.of || c.count;
  const part = (c: Course) => (done[c.id]?.done.length ?? 0) / Math.max(1, sizeOf(c));
  const going = COURSES.filter((c) => part(c) > 0 && part(c) < 1);
  const whole = COURSES.filter((c) => part(c) >= 1);
  const field = FIELDS.find(([k]) => k === f);
  const list = f === 'going' ? going : f === 'done' || f === 'cert' ? whole : COURSES.filter((c) => !field || c.field === f);
  const row = (c: Course) => {
    const p = part(c);
    const Icon = FIELD_ICON[c.field];
    return (
      <button key={c.id} type="button" onClick={() => setParams({ ...(f ? { f } : {}), c: String(c.id) })} className={`${CARD} mb-2 flex min-h-[68px] w-full items-center gap-3.5 px-3.5 py-2.5 text-start active:brightness-125`}>
        <Icon className="h-7 w-7 shrink-0 text-[#FACC15]" strokeWidth={1.7} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-semibold leading-snug text-white">{courseName(c, lang)}</span>
          <span className="mt-0.5 block text-[14px] text-[#C3D4CE]">
            {say([`${sizeOf(c)} lessons`, `${sizeOf(c)} درسًا`])}
            {p > 0 && ` • ${Math.floor(p * 100)}%`}
          </span>
          {p > 0 && (
            <span className="mt-1.5 block">
              <Bar share={p} label={courseName(c, lang)} />
            </span>
          )}
        </span>
        {p >= 1 ? <Award className="h-6 w-6 shrink-0 text-[#FACC15]" aria-label={say(['Completed', 'مكتملة'])} /> : <ChevronRight className="h-5 w-5 shrink-0 text-[#E3ECE9]" aria-hidden="true" />}
      </button>
    );
  };
  return (
    <Screen tab="library" header={<Header logo back="/learn" onBack={f ? () => setParams({}) : undefined} title={field ? say(field[1]) : say(['Knowledge & Courses', 'العلم والدورات'])} sub={say(['Learn Islam step by step', 'تعلّم الإسلام خطوة بخطوة'])} />}>
      <Hero src={art} className="h-[130px]" />
      <Tiles
        label={say(['My courses', 'دوراتي'])}
        value={['going', 'done', 'cert'].includes(f) ? f : f ? null : 'all'}
        onChange={(k) => setParams(k === 'all' ? {} : { f: k })}
        items={[
          ['all', say(['All Courses', 'كل الدورات']), BookOpen, COURSES.length],
          ['going', say(['In Progress', 'قيد التعلّم']), CirclePlay, going.length],
          ['done', say(['Completed', 'مكتملة']), CircleCheck, whole.length],
          ['cert', say(['Certificates', 'الشهادات']), Medal, whole.length],
        ]}
      />
      {!f && going.length > 0 && (
        <>
          <Heading>{say(['Continue Learning', 'تابع التعلّم'])}</Heading>
          {going.slice(0, 3).map(row)}
        </>
      )}
      {!f ? (
        <>
          <Heading>{say(['Course Categories', 'أقسام الدورات'])}</Heading>
          {FIELDS.map(([k, label]) => {
            const l = COURSES.filter((c) => c.field === k);
            const n = l.reduce((sum, c) => sum + c.count, 0);
            return <Row key={k} icon={FIELD_ICON[k]} title={say(label)} sub={say([`${l.length} courses • ${n} lessons`, `${l.length} دورات • ${n} درسًا`])} onClick={() => setParams({ f: k })} />;
          })}
        </>
      ) : list.length ? (
        list.map(row)
      ) : (
        <Empty icon={GraduationCap}>
          {f === 'going' ? say(['Open a course and finish a lesson to see it here.', 'افتح دورة وأكمل درسًا لتظهر هنا.']) : say(['When you finish every lesson of a course, it comes here with its certificate.', 'عند إكمال كل دروس دورة تظهر هنا مع شهادتها.'])}
        </Empty>
      )}
      <p className="mt-2 text-[13.5px] text-[#9FB5AE]">{say(CREDIT)}</p>
    </Screen>
  );
}

function CourseScreen({ course }: { course: Course }) {
  const { say, ar, lang } = useSay();
  const { user } = useSession();
  const [params, setParams] = useSearchParams();
  const [all, setAll] = useCourses();
  const mine = all[course.id] ?? { done: [], of: 0 };
  // Where a topic is not translated, the English list.
  const use = course.name[lang] ? lang : 'en';
  const [got, setGot] = useState<{ items: { id: number; title: string }[]; page: number; last: number; total: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [print, setPrint] = useState(false);
  const load = (page: number) => {
    setBusy(true);
    setFailed(false);
    fetchContent<ListPage>(`/hadeethenc/list?category=${course.id}&lang=${use}&page=${page}`)
      .then(({ data: d }) => setGot((g) => ({ items: [...(page > 1 ? (g?.items ?? []) : []), ...d.data.map((x) => ({ id: Number(x.id), title: x.title }))], page, last: Number(d.meta.last_page), total: Number(d.meta.total_items) })))
      .catch(() => setFailed(true))
      .finally(() => setBusy(false));
  };
  useEffect(() => {
    load(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course.id, use]);
  const lesson = Number(params.get('l')) || 0;
  useEffect(() => void window.scrollTo(0, 0), [lesson]);
  const read = useOne(lesson || null, lang);
  const title = courseName(course, lang);
  const total = got?.total || mine.of || course.count;
  const at = got?.items.findIndex((i) => i.id === lesson) ?? -1;
  const open = (id: number, replace = false) => setParams((p) => ({ ...Object.fromEntries(p), l: String(id) }), { replace });
  const close = () => setParams((p) => Object.fromEntries([...p].filter(([k]) => k !== 'l')));
  // The next page of the list comes while its last lesson is being read, or when the lesson to go on with is further down.
  const start = got?.items.find((i) => !mine.done.includes(i.id));
  useEffect(() => {
    if (got && !busy && !failed && got.page < got.last && (lesson ? at === got.items.length - 1 : !start)) load(got.page + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson, at, got, busy, failed, start]);

  if (lesson) {
    const next = at >= 0 ? got?.items[at + 1] : undefined;
    const isDone = mine.done.includes(lesson);
    const one = read?.one;
    const shown = read?.lang ?? lang;
    return (
      <Screen tab="library" header={<Header logo onBack={close} title={title} sub={at >= 0 ? say([`Lesson ${at + 1} of ${total}`, `الدرس ${at + 1} من ${total}`]) : undefined} />}>
        {!read && <Loading />}
        {read && !one && <Failed message={say(['This lesson could not be loaded.', 'تعذّر تحميل هذا الدرس.'])} retry={() => location.reload()} />}
        {one && (
          <>
            <div lang={shown} dir={RTL.has(shown) ? 'rtl' : 'ltr'}>
              <section className={`${GOLD_CARD} mb-3 px-4 py-4`}>
                <p className="whitespace-pre-line text-[17.5px] leading-[1.85] text-white">{one.hadeeth}</p>
                <p className="mt-3 text-[14.5px] text-[#FDE68A]">{[one.grade, one.attribution].filter(Boolean).join(' • ')}</p>
              </section>
              {one.explanation && (
                <section className={`${CARD} mb-3 px-4 py-4`}>
                  <h2 className="mb-1.5 flex items-center gap-2 text-[18px] font-bold text-[#FACC15]">
                    <BookText className="h-5 w-5" aria-hidden="true" /> {say(['Explanation', 'الشرح'])}
                  </h2>
                  <p className="whitespace-pre-line text-[16.5px] leading-[1.85] text-[#E9F0EE]">{one.explanation}</p>
                </section>
              )}
              {one.hints && one.hints.length > 0 && (
                <section className={`${CARD} mb-3 px-4 py-4`}>
                  <h2 className="mb-1.5 flex items-center gap-2 text-[18px] font-bold text-[#FACC15]">
                    <List className="h-5 w-5" aria-hidden="true" /> {say(['What we learn', 'من الفوائد'])}
                  </h2>
                  <ul className="list-disc space-y-1.5 ps-5 text-[16.5px] leading-[1.75] text-[#E9F0EE] marker:text-[#FACC15]">
                    {one.hints.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
            <button
              type="button"
              className={GOLD}
              onClick={() => {
                if (!isDone) setAll((a) => ({ ...a, [course.id]: { done: [...(a[course.id]?.done ?? []), lesson], of: total } }));
                if (next) open(next.id, true);
                else close();
              }}
            >
              <CircleCheck className="h-5 w-5" aria-hidden="true" /> {next ? (isDone ? say(['Next lesson', 'الدرس التالي']) : say(['Done, next lesson', 'أتممته، الدرس التالي'])) : isDone ? say(['Back to the course', 'العودة إلى الدورة']) : say(['Done', 'أتممته'])}
            </button>
          </>
        )}
        <p className="mt-3 text-[13.5px]">
          <a href={`https://hadeethenc.com/${shown}/browse/hadith/${lesson}`} target="_blank" rel="noopener noreferrer" className="text-[#E9C46A] underline">
            HadeethEnc.com
          </a>
        </p>
      </Screen>
    );
  }
  return (
    <Screen tab="library" header={<Header logo onBack={() => setParams((p): Record<string, string> => (p.get('f') ? { f: p.get('f')! } : {}))} title={title} sub={say([`${total} lessons`, `${total} درسًا`])} />}>
      <section className={`${GOLD_CARD} mb-3 px-4 py-4`}>
        <p className="mb-2 flex justify-between text-[16.5px] font-bold text-white">
          {say(['My progress', 'تقدّمي'])}{' '}
          <bdi dir="ltr">
            {mine.done.length} / {total}
          </bdi>
        </p>
        <Bar share={mine.done.length / total} label={title} />
        {mine.done.length >= total ? (
          <button type="button" onClick={() => setPrint(true)} className={`${GOLD} mt-4`}>
            <Award className="h-5 w-5" aria-hidden="true" /> {say(['My certificate', 'شهادتي'])}
          </button>
        ) : (
          start && (
            <button type="button" onClick={() => open(start.id)} className={`${GOLD} mt-4`}>
              <Play className="h-5 w-5 fill-current rtl:-scale-x-100" aria-hidden="true" /> {mine.done.length ? say(['Continue', 'تابع']) : say(['Start', 'ابدأ'])}
            </button>
          )
        )}
      </section>
      {got?.items.map((i, n) => (
        <button key={i.id} type="button" onClick={() => open(i.id)} className={`${CARD} mb-2 flex min-h-[62px] w-full items-center gap-3 px-3 py-2.5 text-start active:brightness-125`}>
          {mine.done.includes(i.id) ? <CircleCheck className="h-9 w-9 shrink-0 text-[#FACC15]" aria-label={say(['Done', 'تمّ'])} /> : <Star n={n + 1} className="h-9 w-9 text-[12.5px]" />}
          <span dir="auto" className="line-clamp-2 min-w-0 flex-1 text-start text-[15.5px] leading-snug text-white">
            {i.title}
          </span>
          <ChevronRight className="h-5 w-5 shrink-0 text-[#E3ECE9]" aria-hidden="true" />
        </button>
      ))}
      {!got && !failed && <Loading />}
      {failed && <Failed message={say(['The lessons could not be loaded.', 'تعذّر تحميل الدروس.'])} retry={() => load(got ? got.page + 1 : 1)} />}
      {got && got.page < got.last && !failed && (
        <button type="button" disabled={busy} onClick={() => load(got.page + 1)} className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-white/25 text-[15.5px] font-semibold text-white">
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} {say(['More lessons', 'مزيد من الدروس'])}
        </button>
      )}
      <p className="mt-3 text-[13.5px] text-[#9FB5AE]">{say(CREDIT)}</p>
      {print && <Certificate ar={ar} name={user?.displayName ?? ''} what={title} url="quranstudio.org/learn" onDone={() => setPrint(false)} />}
    </Screen>
  );
}
