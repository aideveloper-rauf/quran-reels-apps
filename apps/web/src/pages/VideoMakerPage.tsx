/** The public page of the Creator Studio (the Studio itself needs a sign-in, so search engines cannot read it). */
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Clapperboard, Download, LayoutTemplate, Mic, ScrollText, Timer, type LucideIcon } from 'lucide-react';
import { PageShell } from '../components/site/PageKit.tsx';
import { TEMPLATE_CARDS } from '../components/home/homeData.ts';
import { setPageSeo } from '../seo.ts';
import { useLang } from '../site/lang.ts';

type Two = [string, string];
const STEPS: [LucideIcon, Two, Two][] = [
  [ScrollText, ['Choose the ayahs', 'اختر الآيات'], ['Any surah and any ayahs, from the verified Uthmani text.', 'أي سورة وأي آيات من النص العثماني الموثّق.']],
  [Mic, ['Choose the voice', 'اختر الصوت'], ['A well-known reciter, or upload your own recitation.', 'قارئ معروف، أو ارفع تلاوتك.']],
  [LayoutTemplate, ['Pick a design', 'اختر التصميم'], ['Ready templates and moving backgrounds, or your own picture or video.', 'قوالب جاهزة وخلفيات متحركة، أو صورتك أو مقطعك.']],
  [Timer, ['Check the timing', 'راجع التوقيت'], ['The words follow the recitation; correct any of them by hand.', 'الكلمات تتبع التلاوة، ويمكنك تصحيح أي منها يدويًا.']],
  [Download, ['Export and share', 'صدّر وشارك'], ['A vertical MP4 for Reels, TikTok, Shorts and Snapchat.', 'مقطع MP4 عمودي لـ Reels وTikTok وShorts وSnapchat.']],
];

export function VideoMakerPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const { lang } = useLang();
  const say = (t: Two) => t[lang === 'ar' ? 1 : 0];
  useEffect(() => setPageSeo({ title: 'Free Quran Video Maker | Quran Studio', description: '', path: '/quran-video-maker' }), []);
  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <div data-no-translate className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="font-display text-3xl font-bold sm:text-5xl">{say(['Free Quran Video Maker', 'صانع المقاطع القرآنية المجاني'])}</h1>
          <p className="mt-4 text-[17px] leading-relaxed text-[#CBD5E1]">
            {say(['Turn any ayah into a beautiful vertical video, with the verified Quran text and every word in time with the recitation.', 'حوّل أي آية إلى مقطع عمودي جميل بالنص القرآني الموثّق، مع تزامن كل كلمة مع التلاوة.'])}
          </p>
          <Link to={isAuthenticated ? '/app/studio' : '/register'} className="mt-7 inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#D4AF6A] px-6 text-[16px] font-bold text-[#07111F] hover:bg-[#e2c285]">
            <Clapperboard className="h-5 w-5" aria-hidden="true" /> {say(isAuthenticated ? ['Open Creator Studio', 'افتح استوديو المبدعين'] : ['Start free', 'ابدأ مجانًا'])}
          </Link>
          {!isAuthenticated && (
            <p className="mt-3 text-sm text-[#AAB5C3]">
              {say(['Already have an account?', 'لديك حساب؟'])} <Link to="/login" className="font-semibold text-[#E9C46A] underline">{say(['Sign in', 'سجّل الدخول'])}</Link>
            </p>
          )}
        </div>
        <h2 className="mt-12 text-2xl font-bold">{say(['How it works', 'كيف يعمل'])}</h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map(([Icon, title, text], i) => (
            <li key={title[0]} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
              <Icon className="h-7 w-7 text-[#E9C46A]" strokeWidth={1.7} aria-hidden="true" />
              <h3 className="mt-3 font-semibold">{lang === 'ar' ? ['١', '٢', '٣', '٤', '٥'][i] : i + 1}. {say(title)}</h3>
              <p className="mt-1 text-[15px] leading-relaxed text-[#CBD5E1]">{say(text)}</p>
            </li>
          ))}
        </ol>
        <h2 className="mt-12 text-2xl font-bold">{say(['Some of the designs', 'من التصاميم'])}</h2>
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {TEMPLATE_CARDS.slice(0, 6).map((c) => (
            <li key={c.id} className="overflow-hidden rounded-2xl border border-white/10">
              <img src={c.imageUrl} alt="" loading="lazy" className="aspect-[9/14] w-full object-cover" />
            </li>
          ))}
        </ul>
      </div>
    </PageShell>
  );
}
