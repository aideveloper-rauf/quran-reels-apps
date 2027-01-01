/** Qira'at Learning on the phone (app design 12): what they are, the ten readers, the modules and who recites them. The lessons open in the full page. */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpenText, ChartNoAxesColumn, GraduationCap, Headphones, Info, Search } from 'lucide-react';
import { LESSONS, MODULES, NARRATORS, narrationName, READINGS } from '../qiraat/qiraat.ts';
import { Loading, useLocalState } from '../site/PageKit.tsx';
import rehal from '../../assets/app/rehal.webp';
import { slugOf, useReciters } from '../app/store.ts';
import { Bar, GOLD_CARD, Header, Heading, Hero, ROUND, Row, Screen, Star, Tiles, useSay } from '../app/ui.tsx';

export function QiraatPhone() {
  const { say, ar } = useSay();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'overview' | 'readers' | 'reciters'>('overview');
  const [progress, setProgress] = useLocalState<{ done: number[]; lesson: number }>('qs.qiraat.progress', { done: [], lesson: 2 });
  const { reciters } = useReciters(true);
  useEffect(() => void window.scrollTo(0, 0), [tab]);
  const open = (i: number) => {
    const l = LESSONS[i];
    setProgress((p) => ({ ...p, lesson: i }));
    navigate(`/qiraat?view=${l.view ?? 'overview'}${l.narrator ? `&r=${l.narrator}` : ''}${l.at ? `&surah=${l.at[0]}&ayah=${l.at[1]}` : ''}`);
  };
  const lessonsOf = (m: number) => LESSONS.map((l, i) => ({ l, i })).filter((x) => x.l.module === m);
  const done = progress.done.filter((i) => i < LESSONS.length);
  const card = (r: (typeof READINGS)[number], n: number) => {
    const i = LESSONS.findIndex((l) => l.module === 1 && r.narrators.some((x) => x.id === l.narrator));
    return { key: r.id, n: n + 1, go: () => (i >= 0 ? open(i) : navigate(`/qiraat?view=overview&r=${r.narrators[0].id}`)), r };
  };
  return (
    <Screen
      tab="library"
      header={
        <Header
          logo
          back="/learn"
          title={say(['Qira’at Learning', 'تعلّم القراءات'])}
          sub={say(['The Authentic Modes of Recitation', 'القراءات المتواترة'])}
          right={
            <button type="button" aria-label={say(['Search', 'بحث'])} onClick={() => navigate('/search')} className={ROUND}>
              <Search className="h-5 w-5" aria-hidden="true" />
            </button>
          }
        />
      }
    >
      <Hero src={rehal} className="h-[140px]" />
      <Tiles
        cols={3}
        label={say(['Sections', 'الأقسام'])}
        value={tab}
        onChange={setTab}
        items={[
          ['overview', say(['Overview', 'نظرة عامة']), ChartNoAxesColumn],
          ['readers', say(['Qira’at', 'القراءات']), BookOpenText],
          ['reciters', say(['Reciters', 'القرّاء']), Headphones],
        ]}
      />
      {tab === 'overview' && (
        <>
          <button type="button" onClick={() => open(0)} className={`${GOLD_CARD} flex w-full gap-3.5 px-4 py-3.5 text-start active:brightness-125`}>
            <Info className="mt-0.5 h-7 w-7 shrink-0 text-[#FACC15]" aria-hidden="true" />
            <span>
              <span className="block text-[17.5px] font-bold text-white">{say(LESSONS[0].title)}</span>
              <span className="mt-1 block text-[15px] leading-relaxed text-[#D5E2DE]">{LESSONS[0].text[0] && say(LESSONS[0].text[0])}</span>
            </span>
          </button>
          <Heading
            right={
              <button type="button" onClick={() => setTab('readers')} className="min-h-9 text-[14.5px] text-[#FDE68A]">
                {say(['View all', 'عرض الكل'])}
              </button>
            }
          >
            {say(['The 10 Readers', 'القرّاء العشرة'])}
          </Heading>
          <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
            {READINGS.map(card).map(({ key, n, go, r }) => (
              <button key={key} type="button" onClick={go} className={`${GOLD_CARD} flex w-[104px] shrink-0 flex-col items-center px-1.5 py-3 text-center`}>
                <Star n={n} />
                <span className="mt-1.5 text-[15px] font-semibold leading-tight text-white">{say(r.name)}</span>
                <span className="text-[13px] leading-tight text-[#C3D4CE]">{say(r.city)}</span>
              </button>
            ))}
          </div>
          <Heading>{say(['Learning Modules', 'وحدات التعلّم'])}</Heading>
          <div className="mb-3">
            <p className="mb-1.5 flex justify-between text-[15px] text-white">
              {say(['My progress', 'تقدّمي'])}{' '}
              <bdi dir="ltr">
                {done.length} / {LESSONS.length}
              </bdi>
            </p>
            <Bar share={done.length / LESSONS.length} label={say(['My progress', 'تقدّمي'])} />
          </div>
          {MODULES.map((m, k) => {
            const list = lessonsOf(k);
            const have = list.filter((x) => done.includes(x.i)).length;
            return list.length > 0 && <Row key={m[0]} icon={GraduationCap} title={say(m)} sub={say([`${have} of ${list.length} lessons done`, `${have} من ${list.length} دروس مكتملة`])} onClick={() => open((list.find((x) => !done.includes(x.i)) ?? list[0]).i)} />;
          })}
        </>
      )}
      {tab === 'readers' &&
        READINGS.map(card).map(({ key, n, go, r }) => (
          <button key={key} type="button" onClick={go} className={`${GOLD_CARD} mb-2.5 flex w-full items-center gap-3.5 px-3.5 py-3 text-start active:brightness-125`}>
            <Star n={n} />
            <span className="min-w-0 flex-1">
              <span className="block text-[17px] font-bold text-white">{say(r.name)}</span>
              <span className="block text-[14px] text-[#D5E2DE]">
                {say(r.city)} • {say([`d. ${r.died[0]} AH`, `ت ${r.died[0]} هـ`])}
              </span>
              <span className="block text-[14px] text-[#FDE68A]">
                {say(['Narrators:', 'الراويان:'])} {r.narrators.map((x) => say(x.name)).join(ar ? '، ' : ', ')}
              </span>
            </span>
          </button>
        ))}
      {tab === 'reciters' &&
        (reciters.length ? (
          NARRATORS.map((n, i) => {
            // The hundred and more of Hafs are in the library of reciters.
            const list = n.key && n.key !== 'hafs' && NARRATORS.findIndex((x) => x.key === n.key) === i ? reciters.filter((r) => r.narratorIdentifier === `quran-${n.key}`) : [];
            return (
              list.length > 0 && (
                <section key={n.id}>
                  <Heading>{say(narrationName(`quran-${n.key}`) ?? n.name)}</Heading>
                  {list.map((r) => (
                    <Row key={r.identifier} icon={Headphones} title={ar ? r.name : r.englishName} to={`/reciters/${slugOf(r.identifier)}`} />
                  ))}
                </section>
              )
            );
          }).concat(<Row key="hafs" icon={Headphones} title={say(['Hafs: all other reciters', 'حفص: بقية القرّاء'])} to="/reciters" />)
        ) : (
          <Loading />
        ))}
    </Screen>
  );
}
