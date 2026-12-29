/**
 * Support Quran Studio with a voluntary sadaqah. The site takes no payment itself: until a payment
 * page is chosen (VITE_SADAQAH_URL) a donor writes to us, and no bank or card details are shown or asked for.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AudioLines, ExternalLink, HandHeart, Mail, Server, ShieldCheck, Sparkles, type LucideIcon } from 'lucide-react';
import { api } from '../../services/api.ts';
import { CONTACT_EMAIL, mailTo } from '../../site/contact.ts';
import { LANGUAGES, useLang } from '../../site/lang.ts';
import givePlant from '../../assets/app/give-plant.webp';
import { QAyah } from '../quran-text/QuranWords.tsx';
import { CARD, GOLD, GOLD_CARD, Header, Heading, Hero, Screen, SearchLink, useSay, type Two } from './ui.tsx';

const GIVE_URL: string = /^https:\/\//.test(import.meta.env?.VITE_SADAQAH_URL ?? '') ? import.meta.env.VITE_SADAQAH_URL! : '';
const USES: [LucideIcon, Two, Two][] = [
  [Server, ['Servers', 'الخوادم'], ['Keeping the website and app online, day and night', 'إبقاء الموقع والتطبيق متاحين ليلًا ونهارًا']],
  [AudioLines, ['Quran recitations', 'تلاوات القرآن'], ['Space to store the reciters’ audio and deliver it quickly', 'مساحة لحفظ تسجيلات القراء وإيصالها بسرعة']],
  [Sparkles, ['New features', 'ميزات جديدة'], ['More languages, lessons and tools, free for everyone', 'مزيد من اللغات والدروس والأدوات، مجانًا للجميع']],
];

export function SadaqahPage() {
  const { say, ar } = useSay();
  const { lang } = useLang();
  const [ayah, setAyah] = useState<{ arabic: string; translation?: string } | null>(null);
  useEffect(() => {
    let alive = true;
    const edition = ar ? '' : (LANGUAGES.find((l) => l.code === lang)?.translation ?? 'en.sahih');
    void Promise.all([
      api.getSurahAyahs(2).catch(() => null),
      edition ? api.discover.ayah('2:274', [edition]).catch(() => null) : null,
    ]).then(([a, t]) => {
      const arabic = a?.ayahs.find((x) => x.ayahNumber === 274)?.textCanonical;
      if (alive && arabic) setAyah({ arabic, translation: t?.ayahs[0]?.text });
    });
    return () => {
      alive = false;
    };
  }, [lang, ar]);
  const mail = mailTo(
    say(['Sadaqah for Quran Studio', 'صدقة لدعم Quran Studio']),
    say(['Assalamu alaikum,\n\nI would like to support Quran Studio. Please tell me how I can give.\n\nMy country: ', 'السلام عليكم،\n\nأودّ دعم Quran Studio، فأرجو إخباري بطريقة التبرع.\n\nبلدي: ']),
  );
  return (
    <Screen tab="profile" header={<Header logo back="/" title={say(['Sadaka Now', 'تصدّق الآن'])} sub={say(['Support Quran Studio', 'ادعم Quran Studio'])} right={<SearchLink />} />}>
      <Hero src={givePlant} />
      {ayah && (
        <Link to="/quran/2?ayah=274" className={`${GOLD_CARD} mb-3 block px-4 py-4 text-center`}>
          <p lang="ar" dir="rtl" className="font-quran text-[24px] leading-[2.1] text-white"><QAyah surah={2} ayah={274} text={ayah.arabic} /></p>
          {ayah.translation && <p dir="auto" data-no-translate className="mt-2 text-[15.5px] leading-relaxed text-[#E3ECE9]">{ayah.translation}</p>}
          <p className="mt-2 text-[14px] text-[#E9C46A]">{say(['Al-Baqarah', 'البقرة'])} <bdi>2:274</bdi></p>
        </Link>
      )}
      <p className="mb-4 text-[16px] leading-relaxed text-[#E3ECE9]">
        {say([
          'Quran Studio is free for everyone, without ads. If you would like to help keep it running, you can support it with a voluntary sadaqah of any amount.',
          'منصة Quran Studio مجانية للجميع ودون إعلانات. إن أحببت أن تساعد على استمرارها، فيمكنك دعمها بصدقة تطوّع بأي مبلغ.',
        ])}
      </p>
      <a href={GIVE_URL || mail} {...(GIVE_URL ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className={GOLD}>
        {GIVE_URL ? <ExternalLink className="h-5 w-5" aria-hidden="true" /> : <Mail className="h-5 w-5" aria-hidden="true" />}
        {GIVE_URL ? say(['Give Sadaqah', 'تصدّق']) : say(['Write to us to give', 'راسلنا للتبرع'])}
      </a>
      {!GIVE_URL && (
        <p className="mb-4 mt-2.5 text-center text-[14.5px] leading-relaxed text-[#C3D4CE]">
          {say(['Online payment is not open yet. Write to us and we will reply with how to give:', 'الدفع عبر الإنترنت غير متاح بعد. راسلنا وسنردّ عليك بطريقة التبرع:'])}{' '}
          <a href={mail} dir="ltr" className="text-[#E9C46A] underline underline-offset-4">{CONTACT_EMAIL}</a>
        </p>
      )}
      <Heading>{say(['What your sadaqah helps with', 'فيمَ تساعد صدقتك'])}</Heading>
      {USES.map(([Icon, title, sub]) => (
        <div key={title[0]} className={`${CARD} mb-2 flex items-center gap-3.5 px-4 py-3`}>
          <Icon className="h-7 w-7 shrink-0 text-[#FACC15]" strokeWidth={1.7} aria-hidden="true" />
          <p className="min-w-0 text-[14.5px] leading-snug text-[#C3D4CE]"><span className="block text-[16px] font-semibold text-white">{say(title)}</span>{say(sub)}</p>
        </div>
      ))}
      <section className={`${GOLD_CARD} mt-3 flex gap-3 px-4 py-3.5 text-[15px] leading-relaxed text-white`}>
        <ShieldCheck className="mt-0.5 h-7 w-7 shrink-0 text-[#22C55E]" aria-hidden="true" />
        <p>
          {say([
            'Everything stays free, whether you give or not. This is for voluntary sadaqah: please do not send zakat here. We never ask for your card number or password by email.',
            'يبقى كل شيء مجانيًا سواء تبرعت أم لا. هذا لصدقة التطوّع، فنرجو عدم إرسال الزكاة هنا. ولا نطلب رقم بطاقتك أو كلمة مرورك بالبريد أبدًا.',
          ])}
        </p>
      </section>
      <Link to="/my/give" className="mt-4 flex items-center justify-center gap-2 text-center text-[15px] text-[#E9C46A] underline underline-offset-4">
        <HandHeart className="h-5 w-5 shrink-0" aria-hidden="true" /> {say(['Give to relief organisations instead', 'أو تبرّع لهيئات الإغاثة'])}
      </Link>
    </Screen>
  );
}
