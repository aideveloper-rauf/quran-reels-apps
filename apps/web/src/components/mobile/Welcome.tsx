/**
 * First opening on a phone (app design, screens 1–2): the night splash with an ayah, what is inside, then language and
 * install. Shown once over the home page; search engines never see it. The ayah (76:23) is copied from our verified text.
 */
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronRight, Download } from 'lucide-react';
import { BrandLogo } from '../BrandLogo.tsx';
import { IosInstallSheet, useInstallApp } from '../InstallApp.tsx';
import { LANGUAGES, setLang, useLang } from '../../site/lang.ts';
import { useSession } from '../../site/session.ts';
import arch from '../../assets/app/arch.webp';
import night from '../../assets/app/night.webp';
import windowArt from '../../assets/app/window.webp';
import iQuran from '../../assets/app/i-quran.webp';
import iHadith from '../../assets/app/i-hadith.webp';
import iStudio from '../../assets/app/i-studio.webp';
import { QAyah } from '../quran-text/QuranWords.tsx';
import AYAH from '../../assets/app/ayah.json';

const KEY = 'qs.welcome.v1';
type Two = [string, string];

export function welcomeDue(): boolean {
  if (typeof window === 'undefined') return false;
  if (new URLSearchParams(location.search).has('welcome')) return true;
  if (/bot|crawl|spider|lighthouse|preview|facebookexternalhit/i.test(navigator.userAgent)) return false;
  try {
    return localStorage.getItem(KEY) !== '1';
  } catch {
    return false;
  }
}

const GOLD_BTN = 'flex h-[54px] w-full items-center justify-center gap-3 rounded-full bg-gradient-to-b from-[#FFE27A] via-[#FBC93B] to-[#EFAE1B] text-[19px] font-bold text-[#1A1405] shadow-[0_6px_26px_rgba(251,201,59,0.35)] active:scale-[0.98]';

function Name({ className }: { className: string }) {
  return (
    <span dir="ltr" className={`block font-bold tracking-tight text-white ${className}`}>
      Quran <span className="bg-gradient-to-b from-[#FFE27A] to-[#F2B01E] bg-clip-text text-transparent">Studio</span>
    </span>
  );
}

export function Welcome({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const { lang } = useLang();
  const ar = lang === 'ar';
  const say = (t: Two) => t[ar ? 1 : 0];
  const navigate = useNavigate();
  const { user } = useSession();
  const app = useInstallApp();
  const x = useRef<number | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    box.current?.focus();
    return () => {
      document.body.style.overflow = before;
    };
  }, []);

  const done = (to?: string) => {
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* private mode: it is shown again next time */
    }
    onDone();
    if (to) navigate(to);
  };
  const go = (n: number) => setStep(Math.max(0, Math.min(2, n)));
  const dots = (
    <div className="flex justify-center gap-3" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <span key={i} className={`h-3 w-3 rounded-full ${i === step ? 'bg-[#FFD54A]' : 'bg-white/30'}`} />
      ))}
    </div>
  );
  const cards: { icon: string; title: Two; text: Two; to: string; ring: string }[] = [
    { icon: iQuran, title: ['Read & Listen', 'اقرأ واستمع'], text: ['The Holy Quran with renowned reciters and translations', 'القرآن الكريم بأصوات كبار القراء مع الترجمات'], to: '/quran', ring: 'border-[#4ADE80]/50' },
    { icon: iHadith, title: ['Learn & Explore', 'تعلّم واستكشف'], text: ['Hadith, duas, adhkar, talks and lessons for children', 'الحديث والأدعية والأذكار والمحاضرات ودروس الأطفال'], to: '/hadith', ring: 'border-[#FACC15]/50' },
    { icon: iStudio, title: ['Create & Share', 'أنشئ وشارك'], text: ['Make beautiful Quran videos with the free Studio', 'اصنع مقاطع قرآنية جميلة في الاستوديو المجاني'], to: '/app/studio', ring: 'border-[#C084FC]/50' },
  ];

  return (
    <div
      ref={box}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={say(['Welcome to Quran Studio', 'مرحبًا بك في Quran Studio'])}
      data-no-translate
      data-welcome={step}
      className="fixed inset-0 z-[80] overflow-y-auto overscroll-contain bg-[#030A1C] text-white outline-none md:hidden"
      onTouchStart={(e) => (x.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (x.current === null) return;
        const dx = (e.changedTouches[0].clientX - x.current) * (ar ? -1 : 1);
        x.current = null;
        if (Math.abs(dx) > 60) go(step + (dx < 0 ? 1 : -1));
      }}
    >
      {step === 0 && (
        <section className="relative flex min-h-full flex-col items-center bg-gradient-to-b from-[#04102B] via-[#081a3f] to-[#030814] text-center">
          <img src={arch} alt="" className="absolute inset-x-0 top-0 w-full [mask-image:linear-gradient(black_80%,transparent)]" />
          <img src={night} alt="" className="absolute inset-x-0 bottom-[118px] w-full [mask-image:linear-gradient(transparent,black_30%,black_82%,transparent)]" />
          <div className="relative flex flex-1 flex-col items-center px-6 pt-[calc(env(safe-area-inset-top)+min(27vw,14vh))]">
            <BrandLogo variant="mark" className="h-[min(40vw,19vh)] w-[min(40vw,19vh)] [@media(max-height:700px)]:h-[15vh] [@media(max-height:700px)]:w-[15vh] drop-shadow-[0_0_34px_rgba(59,130,246,0.6)]" />
            <h1>
              <Name className="text-[min(10vw,42px)] leading-none" />
            </h1>
            <p className="mt-2 text-[17px] text-[#E8EDF7]">{say(['The Holy Quran in Your Daily Life', 'القرآن الكريم في حياتك اليومية'])}</p>
            <p lang="ar" dir="rtl" className="mt-3 font-quran text-[min(6.9vw,29px)] leading-[1.9] [text-shadow:0_2px_14px_rgba(0,0,0,0.8)]">
              <QAyah surah={76} ayah={23} text={AYAH.arabic} />
            </p>
            {!ar && <p className="mt-1 max-w-[340px] text-[16px] leading-snug text-[#F1F5F9] [text-shadow:0_1px_10px_rgba(0,0,0,0.9)]">“Indeed, it is We who have sent down to you, [O Muhammad], the Qur&apos;an progressively.”</p>}
            <span className="mt-3 rounded-full border border-[#FACC15]/80 bg-[#061233]/80 px-5 py-1 text-[15px] text-[#FFE27A]">{say(['Surah Al-Insan (76:23)', 'سورة الإنسان (76:23)'])}</span>
          </div>
          <div className="relative w-full space-y-4 px-6 pb-[max(18px,env(safe-area-inset-bottom))] pt-[min(46vw,24vh)] [@media(max-height:700px)]:pt-9">
            {dots}
            <button type="button" onClick={() => go(1)} className={GOLD_BTN}>
              {say(['Get Started', 'ابدأ الآن'])} <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </button>
            {!user && (
              <p className="text-[15px] text-[#E3E8F2]">
                {say(['Already have an account?', 'لديك حساب؟'])}{' '}
                <button type="button" onClick={() => done('/login')} className="p-1 font-bold text-[#FFD54A]">
                  {say(['Sign In', 'تسجيل الدخول'])}
                </button>
              </p>
            )}
          </div>
        </section>
      )}

      {step === 1 && (
        <section className="relative flex min-h-full flex-col bg-gradient-to-b from-[#06302A] via-[#04201D] to-[#031310] text-center">
          <img src={windowArt} alt="" className="w-full [@media(max-height:700px)]:h-[150px] [@media(max-height:700px)]:object-cover [mask-image:linear-gradient(black_78%,transparent)]" />
          <button type="button" onClick={() => done()} className="absolute end-4 top-[max(12px,env(safe-area-inset-top))] rounded-full bg-black/35 px-4 py-2 text-[16px]">
            {say(['Skip', 'تخطٍّ'])}
          </button>
          <div className="flex flex-1 flex-col px-5">
            <h1 className="mt-1 text-[29px] font-semibold leading-tight">
              {say(['Welcome to', 'مرحبًا بك في'])}
              <Name className="text-[36px] leading-tight" />
            </h1>
            <p className="mx-auto mt-1.5 max-w-[320px] text-[17px] leading-snug text-[#E2EBE8]">{say(['Read, listen, learn and create Islamic content, all in one app.', 'اقرأ واستمع وتعلّم وأنشئ محتوى إسلاميًا في تطبيق واحد.'])}</p>
            <ul className="mt-6 space-y-3">
              {cards.map((c) => (
                <li key={c.to}>
                  <button type="button" onClick={() => done(c.to)} className="flex w-full items-center gap-4 rounded-2xl border border-[#2C7A73]/80 bg-gradient-to-r from-[#0B3A38] to-[#06231F] p-2.5 text-start shadow-[0_6px_20px_rgba(0,0,0,0.35)] active:scale-[0.99]">
                    <span className={`flex h-[74px] w-[74px] shrink-0 items-center justify-center rounded-xl border bg-[#05201C] ${c.ring}`}>
                      <img src={c.icon} alt="" className="h-12 w-12" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[18px] font-semibold">{say(c.title)}</span>
                      <span className="mt-0.5 block text-[14.5px] leading-snug text-[#D5E2DE]">{say(c.text)}</span>
                    </span>
                    <ChevronRight className="h-6 w-6 shrink-0" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="sticky bottom-0 -mx-5 mt-auto space-y-5 bg-gradient-to-t from-[#031310] from-70% to-transparent px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-6 [@media(max-height:700px)]:space-y-3">
              {dots}
              <button type="button" onClick={() => go(2)} className={GOLD_BTN}>
                {say(['Next', 'التالي'])} <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="relative flex min-h-full flex-col bg-gradient-to-b from-[#06302A] via-[#04201D] to-[#031310] px-5 pb-[max(22px,env(safe-area-inset-bottom))] pt-[max(34px,calc(env(safe-area-inset-top)+16px))] text-center">
          <BrandLogo variant="mark" className="mx-auto h-24 w-24" />
          <h1 className="mt-2 text-[26px] font-bold">{say(['Choose your language', 'اختر لغتك'])}</h1>
          <p className="mx-auto mt-1 max-w-[320px] text-[15px] leading-snug text-[#D5E2DE]">{say(['For the menus and the translation. The Arabic text of the Quran is never changed.', 'للقوائم والترجمة. نص القرآن العربي لا يتغيّر أبدًا.'])}</p>
          <div className="mt-5 grid grid-cols-2 gap-3" role="radiogroup" aria-label={say(['Language', 'اللغة'])}>
            {LANGUAGES.map((l) => (
              <button key={l.code} type="button" role="radio" aria-checked={lang === l.code} lang={l.code} onClick={() => setLang(l.code)} className={`rounded-2xl border px-3 py-3 ${lang === l.code ? 'border-[#4ADE80] bg-gradient-to-b from-[#12936F] to-[#0B6B52] font-bold' : 'border-[#2C7A73]/80 bg-[#06231F]'}`}>
                <span className="block text-[17px]">{l.name}</span>
                <span className="block text-xs text-[#CFE0DB]">{l.english}</span>
              </button>
            ))}
          </div>
          {app.available && (
            <button type="button" onClick={() => void app.install()} className="mt-5 flex items-center gap-3 rounded-2xl border border-[#FACC15]/60 bg-[#FACC15]/10 p-3 text-start">
              <Download className="h-7 w-7 shrink-0 text-[#FFD54A]" aria-hidden="true" />
              <span>
                <span className="block font-semibold">{say(['Install the app', 'ثبّت التطبيق'])}</span>
                <span className="block text-sm text-[#D5E2DE]">{say(['Full screen, from your home screen. Free.', 'بملء الشاشة ومن شاشتك الرئيسية. مجانًا.'])}</span>
              </span>
            </button>
          )}
          <div className="mt-auto space-y-6 pt-6">
            {dots}
            <button type="button" onClick={() => done()} className={GOLD_BTN}>
              {say(['Start', 'ابدأ'])} <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}
      <IosInstallSheet open={app.iosHelp} onClose={app.closeIosHelp} />
    </div>
  );
}
