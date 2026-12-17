/** From the first letter to reading the Quran (app design 22): the lessons of the children's part, with the same progress. */
import { useNavigate } from 'react-router-dom';
import { BookOpen, BookOpenText, Check, Mic, PenLine, Play, Type, Volume2, type LucideIcon } from 'lucide-react';
import readingArt from '../../assets/app/reading.webp';
import { Bar, Free, GOLD, GOLD_CARD, Header, Heading, Hero, Row, Screen, SearchLink, Star, Tiles, useSay, type Two } from '../app/ui.tsx';
import { MODULES, nextLesson, SURAHS, useChild } from '../kids/kids.ts';

const kids = (module: string, lesson = 0) => `/kids/quran?module=${module}${lesson ? `&lesson=${lesson}` : ''}`;
export function ReadingPath() {
  const { say } = useSay();
  const navigate = useNavigate();
  const { child } = useChild();
  const done = (m: string) => child.lessons.filter((l) => l.startsWith(`${m}-`)).length;
  const of = (m: string) => MODULES.find((x) => x.key === m)!.count;
  const steps: [LucideIcon, Two, Two, number, number, string][] = [
    [Type, ['Arabic Alphabet', 'الحروف العربية'], ['The letters, their names and sounds', 'الحروف وأسماؤها وأصواتها'], done('alphabet'), of('alphabet'), kids('alphabet')],
    [PenLine, ['Letters Joined and Vowels', 'وصل الحروف والحركات'], ['Noorani Qaida: forms, short and long vowels', 'القاعدة النورانية: الأشكال والحركات والمدود'], done('qaida'), of('qaida'), kids('qaida')],
    [BookOpen, ['Reading Short Surahs', 'قراءة السور القصيرة'], ['Word by word with the reciter', 'كلمة كلمة مع القارئ'], done('reading'), of('reading'), kids('reading')],
    [Volume2, ['Listen and Repeat', 'استمع وردّد'], ['Practise each surah aloud', 'تدرّب على كل سورة جهرًا'], child.practice.length, SURAHS.length, '/kids/quran?view=practice'],
    [BookOpenText, ['Reading with Tajweed', 'القراءة بالتجويد'], ['The first rules, with examples', 'الأحكام الأولى مع الأمثلة'], done('tajweed'), of('tajweed'), kids('tajweed')],
  ];
  const all = steps.reduce((n, s) => n + s[4], 0);
  const have = steps.reduce((n, s) => n + Math.min(s[3], s[4]), 0);
  const next = nextLesson(child);
  return (
    <Screen tab="library" header={<Header logo back="/learn" title={say(['Arabic & Quran Reading', 'العربية وقراءة القرآن'])} sub={say(['Learn to read step by step', 'تعلّم القراءة خطوة بخطوة'])} right={<SearchLink />} />}>
      <Hero src={readingArt} className="h-[144px]" />
      <Free />
      <Tiles
        cols={5}
        label={say(['Reading', 'القراءة'])}
        value={null}
        onChange={navigate}
        items={[
          ['/kids/quran?view=letters', say(['Letters', 'الحروف']), Type],
          [kids('qaida'), say(['Qaida', 'القاعدة']), BookOpen],
          [kids('reading'), say(['Reading', 'القراءة']), BookOpenText],
          ['/learn/tajweed', say(['Tajweed', 'التجويد']), Volume2],
          ['/learn/practice', say(['Record', 'سجّل']), Mic],
        ]}
      />
      <section className={`${GOLD_CARD} mb-1 px-4 py-3.5`}>
        <p className="mb-2 flex justify-between text-[16.5px] font-bold text-white">
          {say(['My Progress', 'تقدّمي'])}
          <span>{Math.round((have / all) * 100)}%</span>
        </p>
        <Bar share={have / all} label={say(['My progress', 'تقدّمي'])} />
      </section>
      <Heading>{say(['Learning Path', 'مسار التعلّم'])}</Heading>
      {steps.map(([Icon, name, text, n, total, to], i) => (
        <Row
          key={name[0]}
          lead={n >= total ? <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#15803D] text-white"><Check className="h-6 w-6" strokeWidth={3} aria-label={say(['Completed', 'مكتمل'])} /></span> : <Star n={i + 1} className="h-11 w-11 text-[15px]" />}
          title={say(name)}
          sub={say(text)}
          wrap
          right={
            <span className="flex flex-col items-center gap-1 text-[13.5px] text-[#FDE68A]">
              <Icon className="h-6 w-6 text-[#FACC15]" strokeWidth={1.7} aria-hidden="true" />
              <bdi dir="ltr">
                {Math.min(n, total)}/{total}
              </bdi>
            </span>
          }
          to={to}
        />
      ))}
      <button type="button" onClick={() => navigate(next ? kids(next.module, next.lesson) : '/quran')} className={`${GOLD} mt-3`}>
        <Play className="h-5 w-5 fill-current rtl:-scale-x-100" aria-hidden="true" /> {have ? say(['Continue Learning', 'تابع التعلّم']) : say(['Start Learning', 'ابدأ التعلّم'])}
      </button>
      <p className="mt-3 text-[13.5px] leading-relaxed text-[#9FB5AE]">{say(['For adults and children alike; progress is shared with the children’s lessons on this device. Nothing replaces a teacher who listens to you.', 'للكبار والصغار معًا، والتقدم مشترك مع دروس الأطفال على هذا الجهاز. ولا شيء يغني عن معلّم يسمع قراءتك.'])}</p>
    </Screen>
  );
}
