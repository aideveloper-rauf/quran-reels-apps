/** Islamic Stories & Prophets (app design 14): every story is the passages of the Quran that tell it, nothing retold. */
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronRight, Languages, Loader2, Pause, Play, Users } from 'lucide-react';
import { useKidSurah, useSound } from '../kids/kids.ts';
import { usePassage } from '../listen/ReaderPanel.tsx';
import { Failed, Loading } from '../site/PageKit.tsx';
import dusk from '../../assets/app/dusk.webp';
import ark from '../../assets/app/ark.webp';
import river from '../../assets/app/river.webp';
import sea from '../../assets/app/sea.webp';
import { useSurahs } from '../app/Explorer.tsx';
import { useNames, usePrefs } from '../app/store.ts';
import { GOLD, GOLD_CARD, Header, Heading, Hero, Pills, PlayDot, ROUND, Row, Screen, Star, useSay } from '../app/ui.tsx';
import { COURSES, STORIES, type Story } from './learn.ts';
import { NoSound } from './NoSound.tsx';

const ART: Record<string, string> = { nuh: ark, yusuf: river, musa: sea };

export function Stories() {
  const { say } = useSay();
  const [params, setParams] = useSearchParams();
  const asked = params.get('t') ?? '';
  const tab = ['prophets', 'others', 'sahabah'].includes(asked) ? asked : 'all';
  const key = params.get('s');
  const story = STORIES.find((s) => s.key === key);
  const q: Record<string, string> = tab === 'all' ? {} : { t: tab };
  useEffect(() => void window.scrollTo(0, 0), [tab, key]);
  if (story) return <StoryScreen key={story.key} story={story} onBack={() => setParams(q)} />;
  const prophets = STORIES.filter((s) => s.field === 'prophets');
  const open = (s: Story) => setParams({ ...q, s: s.key });
  const places = (s: Story) => say([`${s.parts.length} passage${s.parts.length > 1 ? 's' : ''} of the Quran`, s.parts.length === 1 ? 'موضع واحد من القرآن' : s.parts.length === 2 ? 'موضعان من القرآن' : `${s.parts.length} مواضع من القرآن`]);
  const row = (s: Story, n: number) => <Row key={s.key} lead={<Star n={n + 1} className="h-10 w-10 text-[14px]" />} title={say(s.name)} sub={s.sub ? say(s.sub) : places(s)} onClick={() => open(s)} />;
  return (
    <Screen tab="library" header={<Header logo back="/learn" title={say(['Islamic Stories & Prophets', 'قصص الأنبياء'])} sub={say(['In the words of the Quran', 'كما وردت في القرآن'])} />}>
      <Hero src={dusk} className="h-[120px]" />
      <Pills
        label={say(['Stories', 'القصص'])}
        value={tab}
        onChange={(t) => setParams(t === 'all' ? {} : { t }, { replace: true })}
        items={[
          ['all', say(['All', 'الكل'])],
          ['prophets', say([`Prophets (${prophets.length})`, `الأنبياء (${prophets.length})`])],
          ['others', say(['Quran Stories', 'قصص القرآن'])],
          ['sahabah', say(['Sahabah', 'الصحابة'])],
        ]}
      />
      {tab === 'all' && (
        <>
          <Heading>{say(['Featured Stories', 'قصص مختارة'])}</Heading>
          {STORIES.filter((s) => ART[s.key]).map((s) => (
            <button key={s.key} type="button" onClick={() => open(s)} className={`${GOLD_CARD} mb-2.5 flex w-full items-center gap-3.5 overflow-hidden pe-3 text-start active:brightness-125`}>
              <img src={ART[s.key]} alt="" width={372} height={240} className="h-[92px] w-[136px] shrink-0 object-cover" />
              <span className="min-w-0 flex-1 py-2">
                <span className="block text-[17px] font-bold text-white">{say(s.name)}</span>
                {s.sub && <span className="block text-[15px] leading-snug text-[#FDE68A]">{say(s.sub)}</span>}
                <span className="block text-[13.5px] text-[#C3D4CE]">{places(s)}</span>
              </span>
              <PlayDot />
            </button>
          ))}
        </>
      )}
      {(tab === 'all' || tab === 'prophets') && (
        <>
          <Heading>{say(['The Prophets', 'الأنبياء'])}</Heading>
          {prophets.map(row)}
        </>
      )}
      {(tab === 'all' || tab === 'others') && (
        <>
          <Heading>{say(['Stories of the Quran', 'قصص القرآن'])}</Heading>
          {STORIES.filter((s) => s.field === 'others').map(row)}
        </>
      )}
      {(tab === 'all' || tab === 'sahabah') && (
        <>
          <Heading>{say(['The Companions', 'الصحابة'])}</Heading>
          {COURSES.filter((c) => c.field === 'companions').map((c) => (
            <Row key={c.id} icon={Users} title={say([c.name.en, c.name.ar])} sub={say([`${c.count} explained hadiths`, `${c.count} حديثًا مشروحًا`])} to={`/learn/courses?c=${c.id}`} />
          ))}
        </>
      )}
      <p className="mt-2 text-[13.5px] leading-relaxed text-[#9FB5AE]">{say(['Nothing is retold: each story opens the ayahs themselves, with translation and recitation.', 'لا نعيد صياغة القصص: كل قصة تفتح الآيات نفسها مع التلاوة.'])}</p>
    </Screen>
  );
}

function StoryScreen({ story, onBack }: { story: Story; onBack: () => void }) {
  const { say, ar } = useSay();
  const names = useNames(useSurahs());
  const [prefs] = usePrefs();
  const [part, setPart] = useState(0);
  const [surah, from, to] = story.parts[part];
  const { text, failed, retry } = useKidSurah(surah);
  const meaning = usePassage(surah, ar ? null : (prefs.translations[0] ?? 'en.sahih'));
  const sound = useSound();
  const go = (n: number) => {
    sound.stop();
    setPart(n);
    window.scrollTo(0, 0);
  };
  const list = text?.ayahs.filter((a) => a.n >= from && a.n <= to) ?? [];
  // The ayah being recited stays in view.
  useEffect(() => {
    if (sound.ayah) document.getElementById(`story-${sound.ayah}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [sound.ayah]);
  return (
    <Screen tab="library" header={<Header logo onBack={onBack} title={say(story.name)} sub={story.sub && say(story.sub)} />}>
      <Pills label={say(['Passages', 'المواضع'])} value={String(part)} onChange={(k) => go(Number(k))} items={story.parts.map(([s, a, b], i) => [String(i), `${names.surah(s)} ${a === b ? a : `${a}–${b}`}`])} />
      {failed && <Failed message={say(['The ayahs could not be loaded.', 'تعذّر تحميل الآيات.'])} retry={retry} />}
      {!text && !failed && <Loading />}
      {list.map((a) => (
        <section key={a.n} id={`story-${a.n}`} className={`mb-2.5 rounded-2xl border px-4 py-3 ${sound.ayah === a.n ? 'border-[color:var(--ap-on)]' : 'border-[color:var(--ap-line)]'} bg-gradient-to-b from-[var(--ap-c1)] to-[var(--ap-c2)]`}>
          <p lang="ar" dir="rtl" className="font-quran text-[25px] leading-[2.1] text-white">
            {a.words.map((w) => (
              <span key={w.id} className={sound.word === w.id ? 'text-[#FACC15]' : ''}>
                {w.text}{' '}
              </span>
            ))}
            <Star n={a.n} className="h-9 w-9 align-middle text-[12px]" />
          </p>
          {meaning.map?.get(a.n) && (
            <p dir="auto" className="mt-2 border-t border-white/10 pt-2 text-[16px] leading-relaxed text-[#D5E2DE]">
              {meaning.map.get(a.n)}
            </p>
          )}
        </section>
      ))}
      {sound.failed && <NoSound />}
      <Row icon={Languages} title={say(['Read it with tafsir', 'اقرأها مع التفسير'])} to={`/quran/${surah}?ayah=${from}`} />
      <div className="sticky bottom-[calc(84px+env(safe-area-inset-bottom))] z-20 mt-3 flex gap-2.5 md:bottom-4">
        <button type="button" disabled={!text} onClick={() => (sound.key ? sound.stop() : sound.range(surah, from, to))} className={`${GOLD} disabled:!opacity-100`}>
          {sound.key && sound.loading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : sound.key ? <Pause className="h-5 w-5 fill-current" aria-hidden="true" /> : <Play className="h-5 w-5 fill-current rtl:-scale-x-100" aria-hidden="true" />}
          {sound.key ? say(['Stop', 'إيقاف']) : say(['Listen to this passage', 'استمع إلى هذا الموضع'])}
        </button>
        {part + 1 < story.parts.length && (
          <button type="button" aria-label={say(['Next passage', 'الموضع التالي'])} onClick={() => go(part + 1)} className={`${ROUND} !h-[54px] !w-[54px] !border-[#FACC15]/60`}>
            <ChevronRight className="h-6 w-6" aria-hidden="true" />
          </button>
        )}
      </div>
    </Screen>
  );
}
