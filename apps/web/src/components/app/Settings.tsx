/** App settings, Quran settings and appearance (app designs, pages 3 and 8). */
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AudioLines, Flag, LifeBuoy, MessageSquare, Bell, BookOpen, Check, ChevronRight, CloudDownload, Download, FileDown, FileUp, Globe, GraduationCap, Headphones, Highlighter, Info, Languages, MonitorSmartphone, Palette, ShieldCheck } from 'lucide-react';
import { LANGUAGES, setLang, useLang, type Lang } from '../../site/lang.ts';
import { QAyah } from '../quran-text/QuranWords.tsx';
import { QURAN_FONT } from '../listen/ReaderPanel.tsx';
import { listenStorage, type ListenPrefs } from '../listen/listenData.ts';
import { EditionPicker } from '../quran-text/EditionPicker.tsx';
import { applyQuranFont, MAX_SCALE, MIN_SCALE, quranFontOf } from '../quran-text/quranFont.ts';
import { QuranTextButton } from '../quran-text/QuranTextSettings.tsx';
import night from '../../assets/app/night.webp';
import { ReciterSelect } from './Mine.tsx';
import { editionName, exportBackup, importBackup, saveFile, useEditions, useNames, usePrefs, useReciters } from './store.ts';
import { applyTone, currentTone, TONE_KEY, TONES, type Tone } from './tone.ts';
import { CARD, FIELD, Free, GOLD, GOLD_CARD, Group, Header, Hero, Line, Row, Screen, Sheet, Toggle, useSay, type Two } from './ui.tsx';

type Set = (p: Partial<ListenPrefs>) => void;
const PAGES: [ListenPrefs['pageStyle'], Two, string, string][] = [
  ['cream', ['Classic', 'كلاسيكي'], '#FBF0D0', '#3A2A0A'],
  ['white', ['Clear', 'واضح'], '#FFFFFF', '#222222'],
  ['dark', ['High Contrast', 'تباين عالٍ'], '#0A0D0C', '#EDEDED'],
];

function PageStyles({ prefs, setPrefs }: { prefs: ListenPrefs; setPrefs: Set }) {
  const { say } = useSay();
  return (
    <div role="radiogroup" aria-label={say(['Page style', 'نمط الصفحة'])} className="grid grid-cols-3 gap-3 py-2">
      {PAGES.map(([k, label, bg, ink]) => (
        <button key={k} type="button" role="radio" aria-checked={prefs.pageStyle === k} onClick={() => setPrefs({ pageStyle: k })} className="text-center text-[14px] text-white">
          <span className={`relative mb-1.5 flex h-[84px] flex-col justify-center gap-[5px] rounded-xl border-2 px-3 ${prefs.pageStyle === k ? 'border-[color:var(--ap-on)]' : 'border-[#C9A24D]/60'}`} style={{ background: bg }}>
            {[88, 100, 94, 100, 78].map((w, i) => (
              <span key={i} className="ms-auto h-[4px] rounded-full opacity-60 rtl:me-auto rtl:ms-0" style={{ width: `${w}%`, background: ink }} />
            ))}
            {prefs.pageStyle === k && <Tick />}
          </span>
          {say(label)}
        </button>
      ))}
    </div>
  );
}
const Tick = () => (
  <span className="absolute -bottom-2 -end-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white/80 bg-[var(--ap-on2)] text-white">
    <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
  </span>
);

function TextSize({ prefs, setPrefs }: { prefs: ListenPrefs; setPrefs: Set }) {
  const { say } = useSay();
  return (
    <>
      <Line label={say(['Arabic Font', 'الخط العربي'])}>
        <QuranTextButton prefs={prefs} setPrefs={setPrefs} className="flex min-w-0 items-center gap-1.5 rounded-full border border-[#D4AF6A]/50 px-3.5 py-2 text-[15px] text-[#FDE68A]">
          <span className="truncate">{quranFontOf(prefs.arabicFont).label}</span> <ChevronRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
        </QuranTextButton>
      </Line>
      <Line label={say(['Text Size', 'حجم النص'])}>
        <span dir="ltr" className="flex w-[58%] items-center gap-2 text-white">
          <span className="text-[13px]">A</span>
          <input type="range" min={MIN_SCALE} max={MAX_SCALE} step={0.05} value={prefs.fontScale} onChange={(e) => setPrefs({ fontScale: Number(e.target.value) })} aria-label={say(['Arabic font size', 'حجم الخط العربي'])} className="h-8 min-w-0 flex-1 accent-[var(--ap-on1)]" />
          <span className="text-[21px]">A</span>
        </span>
      </Line>
      <p lang="ar" dir="rtl" className="overflow-hidden whitespace-nowrap border-b border-white/8 py-1 text-center text-white" style={{ fontFamily: QURAN_FONT, fontSize: 27 * prefs.fontScale, lineHeight: [2.1, 2.4, 2.8][prefs.lineSpacing] }}>
        <QAyah surah={1} ayah={1} text="بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ" />
      </p>
      <Line label={say(['Line Spacing', 'تباعد الأسطر'])}>
        <span className="flex gap-1.5">
          {([0, 1, 2] as const).map((n) => (
            <button key={n} type="button" aria-pressed={prefs.lineSpacing === n} onClick={() => setPrefs({ lineSpacing: n })} className={`h-10 rounded-full border px-3 text-[14px] text-white ${prefs.lineSpacing === n ? 'border-[color:var(--ap-on)] bg-[var(--ap-on2)]' : 'border-white/20'}`}>
              {say(([['Tight', 'ضيق'], ['Normal', 'عادي'], ['Wide', 'واسع']] as Two[])[n])}
            </button>
          ))}
        </span>
      </Line>
    </>
  );
}

export function QuranSettings() {
  const { say, ar } = useSay();
  const [prefs, setPrefs] = usePrefs();
  const translations = useEditions('translation');
  const tafsirs = useEditions('tafsir');
  return (
    <Screen tab="quran" header={<Header back="/quran" title={say(['Quran Settings', 'إعدادات القرآن'])} />}>
      <Hero src={night} className="h-[112px]" />
      <Group icon={BookOpen} title={say(['Reading & Display', 'القراءة والعرض'])}>
        <TextSize prefs={prefs} setPrefs={setPrefs} />
        <p className="pt-2 text-[16px] text-white">{say(['Page Style', 'نمط الصفحة'])}</p>
        <PageStyles prefs={prefs} setPrefs={setPrefs} />
        <Line label={say(['Show the translation', 'إظهار الترجمة'])}>
          <Toggle on={prefs.showTranslation} onChange={(v) => setPrefs({ showTranslation: v })} label={say(['Show the translation', 'إظهار الترجمة'])} />
        </Line>
      </Group>
      <Group icon={Headphones} title={say(['Audio & Recitation', 'الصوت والتلاوة'])}>
        <div className="pb-2">
          <ReciterSelect value={prefs.reciter} onChange={(reciter) => setPrefs({ reciter })} />
        </div>
        <Line label={say(['Auto Play Next Ayah', 'تشغيل الآية التالية تلقائيًا'])}>
          <Toggle on={prefs.ayahAuto} onChange={(v) => setPrefs({ ayahAuto: v })} label={say(['Auto play the next ayah', 'تشغيل الآية التالية تلقائيًا'])} />
        </Line>
        <Line label={say(['Auto Play Next Surah', 'تشغيل السورة التالية تلقائيًا'])}>
          <Toggle on={prefs.autoNext} onChange={(v) => setPrefs({ autoNext: v })} label={say(['Auto play the next surah', 'تشغيل السورة التالية تلقائيًا'])} />
        </Line>
        <Line label={say(['Repeat', 'التكرار'])}>
          <select value={prefs.repeat === 'range' ? 'none' : prefs.repeat} onChange={(e) => setPrefs({ repeat: e.target.value as 'none' })} aria-label={say(['Repeat', 'التكرار'])} className={`${FIELD} !h-11 !w-auto`}>
            <option value="none">{say(['Off', 'بدون'])}</option>
            <option value="ayah">{say(['Ayah', 'الآية'])}</option>
            <option value="surah">{say(['Surah', 'السورة'])}</option>
          </select>
        </Line>
      </Group>
      <Group icon={Languages} title={say(['Translation & Tafsir', 'الترجمة والتفسير'])}>
        <div className="py-2 text-[16px] text-white">
          {say(['Translation', 'الترجمة'])}
          <EditionPicker value={prefs.translations[0]} editions={translations} onPick={(v) => setPrefs({ translations: [v] })} className={`${FIELD} mt-1.5 flex items-center gap-2 text-start`}>
            <span className="min-w-0 flex-1 truncate">{editionName(translations.find((e) => e.identifier === prefs.translations[0]), ar) || prefs.translations[0]}</span>
            <ChevronRight className="h-5 w-5 shrink-0 rtl:rotate-180" aria-hidden="true" />
          </EditionPicker>
        </div>
        <div className="py-2 text-[16px] text-white">
          {say(['Tafsir Source', 'مصدر التفسير'])}
          <EditionPicker kind="tafsir" value={prefs.tafsir} editions={tafsirs} onPick={(v) => setPrefs({ tafsir: v })} className={`${FIELD} mt-1.5 flex items-center gap-2 text-start`}>
            <span className="min-w-0 flex-1 truncate">{editionName(tafsirs.find((e) => e.identifier === prefs.tafsir), ar) || prefs.tafsir}</span>
            <ChevronRight className="h-5 w-5 shrink-0 rtl:rotate-180" aria-hidden="true" />
          </EditionPicker>
        </div>
      </Group>
    </Screen>
  );
}

const TINTS: Record<Tone, string> = { emerald: '#10B981', blue: '#2563EB', purple: '#9333EA', amber: '#F59E0B' };

export function Appearance() {
  const { say } = useSay();
  const [prefs, setPrefs] = usePrefs();
  const [tone, setTone] = useState<Tone>(currentTone);
  const names: Record<Tone, Two> = { emerald: ['Emerald', 'زمردي'], blue: ['Blue', 'أزرق'], purple: ['Purple', 'بنفسجي'], amber: ['Amber', 'كهرماني'] };
  return (
    <Screen tab="profile" header={<Header back="/my/settings" title={say(['Appearance & Theme', 'المظهر والألوان'])} sub={say(['Customize the look and feel', 'خصّص شكل التطبيق'])} />}>
      <Group icon={Palette} title={say(['App Theme', 'لون التطبيق'])}>
        <div role="radiogroup" aria-label={say(['App theme', 'لون التطبيق'])} className="grid grid-cols-4 gap-3 py-2">
          {TONES.map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={tone === t}
              onClick={() => {
                localStorage.setItem(TONE_KEY, JSON.stringify(t));
                applyTone(t);
                setTone(t);
              }}
              className="text-center text-[14px] text-white"
            >
              <span className={`relative isolate mb-2 block h-[76px] rounded-xl border-2 ${tone === t ? 'border-[color:var(--ap-on)]' : 'border-white/30'}`}>
                <img src={night} alt="" className="h-full w-full rounded-[10px] object-cover" />
                <span className="absolute inset-0 rounded-[10px] mix-blend-color" style={{ background: TINTS[t] }} />
                {tone === t && <Tick />}
              </span>
              {say(names[t])}
            </button>
          ))}
        </div>
        <p className="pb-2 text-[13.5px] text-[#9FB5AE]">{say(['For the app screens: Quran, Listen, Library and Profile.', 'لشاشات التطبيق: القرآن والاستماع والمكتبة والحساب.'])}</p>
      </Group>
      <Group icon={BookOpen} title={say(['Quran Page Style', 'نمط صفحة القرآن'])}>
        <PageStyles prefs={prefs} setPrefs={setPrefs} />
      </Group>
      <section className={`${GOLD_CARD} px-4 py-1.5`}>
        <Line label={say(['Arabic Font', 'الخط العربي'])}>
          <span lang="ar" className="text-[18px] text-white" style={{ fontFamily: QURAN_FONT }}>
            خط عثماني
          </span>
        </Line>
        <TextSize prefs={prefs} setPrefs={setPrefs} />
        <Line icon={Highlighter} label={say(['Ayah Highlight', 'إبراز الآية'])}>
          <Toggle on={prefs.showWordHighlight} onChange={(v) => setPrefs({ showWordHighlight: v })} label={say(['Highlight the ayah being recited', 'إبراز الآية أثناء التلاوة'])} />
        </Line>
        <Line icon={MonitorSmartphone} label={say(['Keep Screen On (Reading)', 'إبقاء الشاشة مضاءة أثناء القراءة'])}>
          <Toggle on={prefs.keepAwake} onChange={(v) => setPrefs({ keepAwake: v })} label={say(['Keep the screen on', 'إبقاء الشاشة مضاءة'])} />
        </Line>
      </section>
    </Screen>
  );
}

export function AppSettings() {
  const { say, ar } = useSay();
  const navigate = useNavigate();
  const { lang } = useLang();
  const [prefs] = usePrefs();
  const { reciters } = useReciters();
  const names = useNames([], reciters);
  const tr = useEditions('translation').find((e) => e.identifier === prefs.translations[0]);
  const tf = useEditions('tafsir').find((e) => e.identifier === prefs.tafsir);
  const [sheet, setSheet] = useState(false);
  const [bad, setBad] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  return (
    <Screen tab="profile" header={<Header back="/profile" title={say(['App Settings', 'إعدادات التطبيق'])} sub={say(['Set the app as you like it', 'اضبط التطبيق كما تحب'])} />}>
      <div className="h-2" />
      <Free>{say(['100% Free for Everyone', 'مجاني 100% للجميع'])}</Free>
      <Row icon={Bell} title={say(['Notifications', 'التذكيرات'])} sub={say(['Daily reminders and prayer times', 'تذكيرات يومية ومواقيت الصلاة'])} to="/my/notifications" />
      <Row icon={GraduationCap} title={say(['Learning & Goals', 'التعلّم والأهداف'])} sub={say(['Daily goals for reading and listening', 'أهداف يومية للقراءة والاستماع'])} to="/my/goals" />
      <Row icon={Download} title={say(['Downloads & Offline', 'التحميلات دون اتصال'])} sub={say(['Recitations on this device', 'التلاوات المحفوظة على الجهاز'])} to="/my/downloads" />
      <Row icon={AudioLines} title={say(['Audio & Playback', 'الصوت والتشغيل'])} sub={names.reciter(prefs.reciter)} to="/my/audio" />
      <Row icon={Globe} title={say(['Language', 'اللغة'])} sub={LANGUAGES.find((l) => l.code === lang)?.name} to="/my/languages" />
      <Row icon={Languages} title={say(['Translation', 'الترجمة'])} sub={editionName(tr, ar)} to="/my/quran" />
      <Row icon={BookOpen} title={say(['Tafsir (Explanation)', 'التفسير'])} sub={editionName(tf, ar)} to="/my/quran" />
      <Row icon={Palette} title={say(['Appearance & Theme', 'المظهر والألوان'])} sub={say(['Colours, page style, font size', 'الألوان ونمط الصفحة وحجم الخط'])} to="/my/appearance" />
      <Row icon={CloudDownload} title={say(['Backup', 'نسخة احتياطية'])} sub={say(['Take your data to another device', 'انقل بياناتك إلى جهاز آخر'])} onClick={() => setSheet(true)} />
      <Row icon={ShieldCheck} title={say(['Privacy & Security', 'الخصوصية والأمان'])} sub={say(['Account, data and permissions', 'الحساب والبيانات والأذونات'])} to="/my/privacy" />
      <Row icon={Info} title={say(['About Quran Studio', 'حول Quran Studio'])} sub={say(['Mission, sources and credits', 'الرسالة والمصادر والشكر'])} to="/my/about" />
      <Row icon={LifeBuoy} title={say(['Help Centre & Support', 'مركز المساعدة والدعم'])} sub={say(['Answers to common questions', 'إجابات الأسئلة الشائعة'])} to="/my/help" />
      <Row icon={MessageSquare} title={say(['Feedback & Suggestions', 'الملاحظات والاقتراحات'])} sub={say(['Tell us what to improve', 'أخبرنا بما نحسّنه'])} to="/my/feedback" />
      <Row icon={Flag} title={say(['Report Content & Safety', 'الإبلاغ والسلامة'])} sub={say(['Wrong text, abuse or a bug', 'نص خاطئ أو إساءة أو خلل'])} to="/my/report" />
      {sheet && (
        <Sheet title={say(['Backup', 'نسخة احتياطية'])} onClose={() => setSheet(false)}>
          <p className="mb-4 text-[15.5px] leading-relaxed text-[#D5E2DE]">{say(['Your bookmarks, playlists, notes, history, memorization and settings are kept on this device only. Save them to a file, then open that file on your other device. Recordings are not part of the file.', 'تُحفظ إشاراتك وقوائمك وملاحظاتك وسجلك وحفظك وإعداداتك على هذا الجهاز فقط. احفظها في ملف ثم افتحه على جهازك الآخر. التلاوات ليست ضمن الملف.'])}</p>
          <button type="button" onClick={() => saveFile(`quran-studio-${new Date().toISOString().slice(0, 10)}.json`, exportBackup())} className={GOLD}>
            <FileDown className="h-5 w-5" aria-hidden="true" /> {say(['Save to a file', 'احفظ في ملف'])}
          </button>
          <button type="button" onClick={() => file.current?.click()} className="mt-3 flex h-[52px] w-full items-center justify-center gap-2 rounded-full border border-white/30 text-[16px] font-semibold text-white">
            <FileUp className="h-5 w-5" aria-hidden="true" /> {say(['Open a saved file', 'افتح ملفًا محفوظًا'])}
          </button>
          <p className="mt-2 text-center text-[14px] text-[#C3D4CE]">{say(['Opening a file replaces what is on this device.', 'فتح الملف يستبدل ما على هذا الجهاز.'])}</p>
          {bad && <p role="alert" className="mt-2 text-center text-[15px] text-rose-200">{say(['This is not a Quran Studio backup file.', 'هذا ليس ملف نسخة احتياطية من Quran Studio.'])}</p>}
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              void f.text().then((t) => {
                if (importBackup(t)) {
                  applyTone();
                  applyQuranFont(listenStorage.prefs().arabicFont);
                  setSheet(false);
                  navigate('/my/library');
                } else setBad(true);
              });
            }}
          />
        </Sheet>
      )}
    </Screen>
  );
}
