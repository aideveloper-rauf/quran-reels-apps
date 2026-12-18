/**
 * Support screens (app design 26, 27 and 30): Privacy & Security, Help Centre, About, Feedback, Contact and Report.
 * Messages are written in the visitor's own email app to info@quranstudio.org: the site sends nothing by itself.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle, BadgeCheck, BookOpen, Bug, CircleHelp, Database, Download, EyeOff, Flag, Globe, Handshake, Info, Lightbulb, LockKeyhole, Mail,
  MessageSquare, Rocket, Search, Send, ShieldCheck, Smartphone, Sparkles, Target, Eye, UserCheck, UserX, Users, Wrench, type LucideIcon,
} from 'lucide-react';
import { AuthPanel } from '../AuthPanel.tsx';
import { useSession } from '../../site/session.ts';
import { CONTACT_EMAIL, mailTo } from '../../site/contact.ts';
import { CARD, FIELD, Free, GOLD, GOLD_CARD, Header, Hero, Row, Screen, SearchLink, Sheet, Tiles, useSay, type Two } from './ui.tsx';
import pkg from '../../../package.json';
import shieldLock from '../../assets/app/shield-lock.webp';
import headset from '../../assets/app/headset.webp';
import aboutBook from '../../assets/app/about-book.webp';
import chat from '../../assets/app/chat.webp';
import envelope from '../../assets/app/envelope.webp';
import shieldCheck from '../../assets/app/shield-check.webp';

const P = 'text-[16px] leading-relaxed text-[#E3ECE9]';
const LINK = 'text-[#E9C46A] underline underline-offset-4';

/** One bilingual paragraph list inside a sheet. */
function Texts({ list }: { list: Two[] }) {
  const { say } = useSay();
  return (
    <div className="space-y-3 pb-2">
      {list.map((t, i) => (
        <p key={i} className={P}>
          {say(t)}
        </p>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- 81 Privacy & Security

type PrivacyKey = 'data' | 'account' | 'manage' | 'tracking' | 'rights' | 'children';
const PRIVACY: [PrivacyKey, LucideIcon, Two, Two, Two[]][] = [
  ['data', ShieldCheck, ['Data Privacy', 'خصوصية البيانات'], ['How we collect, use and protect your data', 'كيف نجمع بياناتك ونستعملها ونحميها'], [
    ['What you read and hear, your bookmarks, playlists, notes, memorization, goals, prayer and worship marks and your photo are kept on this device only. We do not receive them.', 'ما تقرؤه وتسمعه، وعلاماتك وقوائمك وملاحظاتك وحفظك وأهدافك وعلامات صلاتك وعبادتك وصورتك تبقى على هذا الجهاز فقط، ولا تصل إلينا.'],
    ['With an account we keep your email address, your display name and a protected hash of your password, never the password itself.', 'مع الحساب نحفظ بريدك واسمك الظاهر وبصمة محمية لكلمة المرور، لا كلمة المرور نفسها.'],
    ['What you search for is sent to our server to find the answer, without your name.', 'ما تبحث عنه يُرسل إلى خادمنا ليجد الجواب، دون اسمك.'],
  ]],
  ['account', LockKeyhole, ['Account Security', 'أمان الحساب'], ['Keep your account safe and secure', 'حافظ على حسابك آمنًا'], [
    ['Passwords are stored with Argon2id, a slow and salted hash, and sign-in attempts are limited against guessing.', 'تُحفظ كلمات المرور ببصمة Argon2id بطيئة وممزوجة، وعدد محاولات الدخول محدود ضد التخمين.'],
    ['Use a password of at least 8 characters that you do not use anywhere else. You can change it in your account.', 'استعمل كلمة مرور من 8 أحرف على الأقل لا تستعملها في مكان آخر، ويمكنك تغييرها من حسابك.'],
    ['We never ask for your password by email or message.', 'لا نطلب كلمة مرورك أبدًا بالبريد أو بالرسائل.'],
  ]],
  ['manage', Database, ['Data Management', 'إدارة البيانات'], ['Downloads, cache and stored content', 'التحميلات والذاكرة والمحتوى المحفوظ'], [
    ['Downloaded recitations stay in this browser. You can remove them under Downloads & Offline.', 'التلاوات المحمّلة تبقى في هذا المتصفح، ويمكنك حذفها من التحميلات.'],
    ['Settings → Backup saves everything you keep on this device to a file, to move it to another phone or computer.', 'الإعدادات ← نسخة احتياطية تحفظ كل ما على هذا الجهاز في ملف لتنقله إلى جهاز آخر.'],
    ['Clearing the site data in your browser removes all of it from this device.', 'مسح بيانات الموقع من المتصفح يحذفها كلها من هذا الجهاز.'],
  ]],
  ['tracking', EyeOff, ['No Tracking', 'بلا تتبّع'], ['We do not track or sell your personal data', 'لا نتتبعك ولا نبيع بياناتك'], [
    ['Quran Studio has no advertising and no advertising trackers, and we do not sell personal data.', 'لا إعلانات في Quran Studio ولا أدوات تتبّع إعلانية، ولا نبيع البيانات الشخصية.'],
    ['Our server keeps IP addresses and times for security and to stop abuse.', 'يحفظ خادمنا عناوين IP والأوقات للأمان ومنع الإساءة.'],
    ['Talks and nasheeds play in YouTube’s privacy-enhanced player; nothing loads from YouTube until you press play.', 'المحاضرات والأناشيد تعمل في مشغّل يوتيوب المحسّن للخصوصية، ولا يُحمّل منه شيء حتى تضغط تشغيل.'],
  ]],
  ['rights', UserCheck, ['Your Rights', 'حقوقك'], ['Access, update or delete your data', 'الاطلاع على بياناتك وتعديلها وحذفها'], [
    ['Signed in, you can download a copy of your account data and delete your account for good. Deleting it also deletes your community posts.', 'عند تسجيل الدخول يمكنك تنزيل نسخة من بيانات حسابك وحذف حسابك نهائيًا، ويحذف ذلك مشاركاتك أيضًا.'],
  ]],
  ['children', BadgeCheck, ['Child Safety', 'سلامة الأطفال'], ['A safe and beneficial experience for children', 'تجربة آمنة ونافعة للأطفال'], [
    ['The children’s section has no account, no chat and no adverts. What a child does stays on the device.', 'قسم الأطفال بلا حساب ولا محادثة ولا إعلانات، وما يفعله الطفل يبقى على الجهاز.'],
    ['Parents can switch on “Step by step” so lessons open one after another.', 'يمكن للوالدين تفعيل «خطوة بخطوة» لتُفتح الدروس واحدًا بعد آخر.'],
  ]],
];

export function PrivacyPage() {
  const { say } = useSay();
  const { user, token, logout } = useSession();
  const [open, setOpen] = useState<PrivacyKey | null>(null);
  const item = PRIVACY.find((p) => p[0] === open);
  return (
    <Screen tab="profile" header={<Header logo back="/my/settings" title={say(['Privacy & Security', 'الخصوصية والأمان'])} sub={say(['Your privacy, data and safety', 'خصوصيتك وبياناتك وأمانك'])} right={<SearchLink />} />}>
      <Hero src={shieldLock} />
      <Free>{say(['Free • Safe • Respectful • For Everyone', 'مجاني • آمن • محترم • للجميع'])}</Free>
      {PRIVACY.map(([k, Icon, title, sub]) => (
        <Row key={k} icon={Icon} title={say(title)} sub={say(sub)} onClick={() => setOpen(k)} />
      ))}
      <p className={`${GOLD_CARD} mt-3 flex items-center gap-3.5 px-4 py-3.5 text-[16px] leading-snug text-white`}>
        <ShieldCheck className="h-9 w-9 shrink-0 text-[#FACC15]" aria-hidden="true" />
        {say(['Quran Studio is a non-commercial, free knowledge platform for the benefit of the whole Ummah.', 'Quran Studio منصة معرفة مجانية غير تجارية لنفع الأمة كلها.'])}
      </p>
      <p className="mt-3 text-center text-[15px]">
        <Link to="/privacy" className={LINK}>{say(['Read the full privacy policy', 'اقرأ سياسة الخصوصية كاملة'])}</Link>
      </p>
      {item && (
        <Sheet title={say(item[2])} onClose={() => setOpen(null)}>
          <Texts list={item[4]} />
          {open === 'rights' && (user ? <AuthPanel user={user} accessToken={token} onAuthenticated={() => undefined} onLogout={() => void logout()} /> : (
            <p className={P}>
              {say(['Without an account nothing of yours is on our server. ', 'دون حساب لا شيء لك على خادمنا. '])}
              <Link to="/my/settings" className={LINK}>{say(['Backup', 'نسخة احتياطية'])}</Link>
            </p>
          ))}
          {open === 'children' && <Link to="/kids/quran" className={`${GOLD} mt-2`}>{say(['Children’s Quran Learning', 'القرآن للأطفال'])}</Link>}
          {open === 'manage' && <Link to="/my/downloads" className={`${GOLD} mt-2`}>{say(['Downloads & Offline', 'التحميلات دون اتصال'])}</Link>}
        </Sheet>
      )}
    </Screen>
  );
}

// ---------------------------------------------------------------- 82 Help Centre

type HelpKind = 'faq' | 'guide' | 'trouble' | 'downloads' | 'device' | 'contact';
const FAQ: { k: HelpKind; q: Two; a: Two; to?: [string, Two] }[] = [
  { k: 'faq', q: ['Is Quran Studio free?', 'هل Quran Studio مجاني؟'], a: ['Yes. Everything is free for everyone, with no premium plan and no adverts.', 'نعم، كل شيء مجاني للجميع، بلا اشتراك مدفوع ولا إعلانات.'] },
  { k: 'faq', q: ['Do I need an account?', 'هل أحتاج إلى حساب؟'], a: ['No. Reading, listening, learning and your progress work without one. An account is only needed for the video Studio and for writing in the community.', 'لا. القراءة والاستماع والتعلّم وتقدّمك تعمل دون حساب. الحساب للاستوديو وللكتابة في المجتمع فقط.'], to: ['/my/guest', ['Continue as guest', 'تابع كضيف']] },
  { k: 'faq', q: ['Where is my progress kept?', 'أين يُحفظ تقدّمي؟'], a: ['On this device. Use Settings → Backup to move it to another phone or computer.', 'على هذا الجهاز. استعمل الإعدادات ← نسخة احتياطية لنقله إلى جهاز آخر.'], to: ['/my/settings', ['App Settings', 'الإعدادات']] },
  { k: 'downloads', q: ['How to listen to the Quran offline?', 'كيف أستمع إلى القرآن دون اتصال؟'], a: ['Open Downloads & Offline, choose a surah and a reciter and press Download, or tick a whole set such as Juz ‘Amma. Saved recitations play without a connection.', 'افتح التحميلات، واختر السورة والقارئ واضغط تحميل، أو اختر مجموعة كاملة مثل جزء عمّ. التلاوات المحفوظة تعمل دون اتصال.'], to: ['/my/downloads', ['Downloads & Offline', 'التحميلات']] },
  { k: 'downloads', q: ['How to download recitations?', 'كيف أحمّل التلاوات؟'], a: ['In Downloads & Offline, or with the download button of the player. They stay in this browser until you remove them.', 'من صفحة التحميلات أو بزر التحميل في المشغّل، وتبقى في هذا المتصفح حتى تحذفها.'], to: ['/my/downloads', ['Downloads & Offline', 'التحميلات']] },
  { k: 'guide', q: ['How to change the language?', 'كيف أغيّر اللغة؟'], a: ['Profile → Settings → Language. The Quran translation is chosen separately under Translation.', 'الملف ← الإعدادات ← اللغة. وتُختار ترجمة القرآن منفصلة من «الترجمة».'], to: ['/my/languages', ['Language', 'اللغة']] },
  { k: 'guide', q: ['How to follow a recitation word by word?', 'كيف أتابع التلاوة كلمة بكلمة؟'], a: ['Open a surah in Listen and choose the Words view. Each word lights up as it is recited, for the reciters whose timings are measured; more are added every day.', 'افتح السورة في الاستماع واختر عرض الكلمات، فتضيء كل كلمة عند تلاوتها للقراء الذين قيست أوقاتهم، ويُضاف غيرهم كل يوم.'], to: ['/listen/1', ['Listen', 'استماع']] },
  { k: 'guide', q: ['How to memorize a surah?', 'كيف أحفظ سورة؟'], a: ['Memorization (Hifz) gives a daily target, revision and a small test. Mark what you know by heart; it is kept on this device.', 'صفحة الحفظ تعطيك وردًا يوميًا ومراجعة واختبارًا قصيرًا. علّم ما تحفظه، ويُحفظ على هذا الجهاز.'], to: ['/my/hifz', ['Memorization', 'الحفظ']] },
  { k: 'device', q: ['How to install the app?', 'كيف أثبّت التطبيق؟'], a: ['On Android press Install in your profile or in the browser menu. On iPhone open the site in Safari, press Share, then Add to Home Screen.', 'على أندرويد اضغط «تثبيت» في ملفك أو في قائمة المتصفح. وعلى آيفون افتح الموقع في سفاري واضغط مشاركة ثم «إضافة إلى الشاشة الرئيسية».'], to: ['/profile', ['Profile', 'الملف']] },
  { k: 'device', q: ['How to update the app (PWA)?', 'كيف أحدّث التطبيق؟'], a: ['It updates itself when it opens with a connection. Close it completely and open it again to load the newest version.', 'يتحدّث وحده عند فتحه مع اتصال. أغلقه تمامًا ثم افتحه من جديد لتحميل أحدث نسخة.'] },
  { k: 'device', q: ['Why do prayer reminders not ring?', 'لماذا لا ترنّ تنبيهات الصلاة؟'], a: ['For now the bells ring only while Quran Studio is open. For reminders on a closed phone, add the times to your phone’s calendar from Reminders.', 'حاليًا ترنّ التنبيهات فقط والتطبيق مفتوح. للتنبيه والهاتف مغلق أضف الأوقات إلى تقويم هاتفك من «التذكيرات».'], to: ['/my/notifications', ['Reminders', 'التذكيرات']] },
  { k: 'trouble', q: ['The recitation does not play', 'التلاوة لا تعمل'], a: ['Check the connection and, on iPhone, the silent switch. Try another reciter; if one surah still fails, tell us which one.', 'تأكد من الاتصال ومن زر الصامت في آيفون. جرّب قارئًا آخر، وإن بقيت سورة لا تعمل فأخبرنا بها.'], to: ['/my/report?k=tech', ['Report a technical issue', 'بلّغ عن مشكلة تقنية']] },
  { k: 'trouble', q: ['The Qibla compass does not move', 'بوصلة القبلة لا تتحرك'], a: ['The phone needs a compass sensor, and on iPhone motion access must be allowed. Without it, use the map, which needs no sensor.', 'يحتاج الهاتف إلى مستشعر بوصلة، وفي آيفون يجب السماح بالحركة. ودونه استعمل الخريطة فهي لا تحتاج مستشعرًا.'], to: ['/ummah?t=qibla', ['Qibla', 'القبلة']] },
  { k: 'trouble', q: ['Prayer times differ from my mosque', 'المواقيت تختلف عن مسجدي'], a: ['Choose your exact place. The times are calculated with the Muslim World League angles; follow your local mosque where it differs.', 'اختر مكانك بدقة. تُحسب المواقيت بزوايا رابطة العالم الإسلامي، واتبع مسجدك حيث تختلف.'], to: ['/ummah?t=prayer', ['Prayer Times', 'مواقيت الصلاة']] },
  { k: 'trouble', q: ['I did not receive an email from you', 'لم تصلني رسالة منكم'], a: ['Look in the spam folder. If nothing arrives within a few minutes, write to us and we will help.', 'انظر في مجلد الرسائل غير المرغوبة، وإن لم يصل شيء خلال دقائق فراسلنا لنساعدك.'] },
];

export function HelpPage() {
  const { say } = useSay();
  const navigate = useNavigate();
  const [kind, setKind] = useState<HelpKind | null>(null);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const list = useMemo(() => {
    const words = q.trim().toLowerCase();
    return FAQ.map((f, i) => [f, i] as const).filter(([f]) => (!kind || f.k === kind) && (!words || `${f.q.join(' ')} ${f.a.join(' ')}`.toLowerCase().includes(words)));
  }, [q, kind]);
  const item = open === null ? null : FAQ[open];
  return (
    <Screen tab="profile" header={<Header logo back="/profile" title={say(['Help Centre & Support', 'مركز المساعدة والدعم'])} sub={say(['Answers and how to reach us', 'إجابات وطرق التواصل معنا'])} right={<SearchLink />} />}>
      <Hero src={headset} />
      <label className="relative mb-3 block">
        <Search className="pointer-events-none absolute start-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#E9C46A]" aria-hidden="true" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={say(['Search help articles…', 'ابحث في المساعدة…'])} aria-label={say(['Search help articles', 'ابحث في المساعدة'])} className={`${FIELD} rounded-full border-[color:var(--ap-on)] ps-11`} />
      </label>
      <Tiles
        cols={3}
        value={kind}
        onChange={(k) => (k === 'contact' ? navigate('/my/contact') : setKind(kind === k ? null : k))}
        label={say(['Help topics', 'أقسام المساعدة'])}
        items={[
          ['faq', say(['FAQs', 'أسئلة شائعة']), CircleHelp],
          ['guide', say(['User Guide', 'دليل الاستخدام']), BookOpen],
          ['trouble', say(['Troubleshooting', 'حل المشكلات']), Wrench],
          ['downloads', say(['Downloads', 'التحميلات']), Download],
          ['device', say(['App & Device', 'التطبيق والجهاز']), Smartphone],
          ['contact', say(['Contact Us', 'تواصل معنا']), Mail],
        ]}
      />
      <h2 className="mb-2 text-[19px] font-bold text-white">{kind || q ? say([`${list.length} answers`, `${list.length} إجابة`]) : say(['Popular Help Topics', 'أكثر المواضيع طلبًا'])}</h2>
      {list.map(([f, i]) => (
        <Row key={i} title={say(f.q)} wrap onClick={() => setOpen(i)} />
      ))}
      {list.length === 0 && <p className={`${CARD} px-4 py-5 text-center ${P}`}>{say(['No answer found. Write to us and we will help.', 'لم نجد جوابًا. راسلنا وسنساعدك.'])}</p>}
      {item && (
        <Sheet title={say(item.q)} onClose={() => setOpen(null)}>
          <p className={`${P} pb-3`}>{say(item.a)}</p>
          {item.to && <Link to={item.to[0]} className={GOLD}>{say(item.to[1])}</Link>}
        </Sheet>
      )}
    </Screen>
  );
}

// ---------------------------------------------------------------- 83 About

export function AboutPage() {
  const { say } = useSay();
  const [open, setOpen] = useState<'mission' | 'vision' | 'team' | null>(null);
  const text: Record<'mission' | 'vision' | 'team', [Two, Two[]]> = {
    mission: [['Our Mission', 'رسالتنا'], [['To make the Quran and authentic Islamic knowledge easy to reach for everyone, everywhere, free of charge.', 'أن نيسّر القرآن والعلم الشرعي الصحيح للجميع في كل مكان، مجانًا.'], ['Every ayah is shown from published, checked editions, and every hadith with its book and number.', 'كل آية تُعرض من طبعات منشورة مراجعة، وكل حديث مع كتابه ورقمه.']]],
    vision: [['Our Vision', 'رؤيتنا'], [['A knowledgeable, connected and righteous Muslim Ummah, learning the Book of Allah together.', 'أمة مسلمة عالمة متواصلة صالحة، تتعلّم كتاب الله معًا.']]],
    team: [['Our Team & Contributors', 'فريقنا والمساهمون'], [['Quran Studio is built and run by a small team. The knowledge itself comes from the scholars, reciters and institutions whose published work we show, each one named with its source.', 'يبني Quran Studio ويديره فريق صغير. أما العلم نفسه فمن العلماء والقراء والمؤسسات الذين نعرض أعمالهم المنشورة، وكلٌّ مذكور مع مصدره.']]],
  };
  return (
    <Screen tab="profile" header={<Header logo back="/my/settings" title={say(['About Quran Studio', 'حول Quran Studio'])} sub={say(['Our mission, vision and the project', 'رسالتنا ورؤيتنا والمشروع'])} right={<SearchLink />} />}>
      <Hero src={aboutBook} />
      <p className="mx-auto mb-3 w-fit rounded-full border border-[#FACC15]/80 px-5 py-1.5 text-[15.5px] text-white">{say(['Free Knowledge for a Better Ummah', 'علم مجاني لأمة أفضل'])}</p>
      <Row icon={Target} title={say(['Our Mission', 'رسالتنا'])} sub={say(['The Quran and authentic knowledge for everyone', 'القرآن والعلم الصحيح للجميع'])} onClick={() => setOpen('mission')} />
      <Row icon={Eye} title={say(['Our Vision', 'رؤيتنا'])} sub={say(['A knowledgeable, connected Ummah', 'أمة عالمة متواصلة'])} onClick={() => setOpen('vision')} />
      <Row icon={Users} title={say(['Our Team & Contributors', 'فريقنا والمساهمون'])} sub={say(['Who builds it, and whose work it shows', 'من يبنيه، وأعمال من يعرض'])} onClick={() => setOpen('team')} />
      <Row icon={Handshake} title={say(['Partners & Acknowledgements', 'الشركاء والشكر'])} sub={say(['Our sources, libraries and content partners', 'مصادرنا ومكتباتنا وشركاء المحتوى'])} to="/content-sources" />
      <Row icon={Info} title={say(['App Information', 'معلومات التطبيق'])} sub={<bdi dir="ltr">{`Version ${pkg.version} (PWA) • Open & Free`}</bdi>} right={null} />
      <Row icon={Mail} title={say(['Contact Us', 'تواصل معنا'])} sub={<bdi dir="ltr">{CONTACT_EMAIL}</bdi>} to="/my/contact" />
      <p className={`${GOLD_CARD} mt-3 px-4 py-3.5 text-center text-[17px] font-bold text-white`}>{say(['100% Free • For Everyone • Always', 'مجاني 100% • للجميع • دائمًا'])}</p>
      {open && (
        <Sheet title={say(text[open][0])} onClose={() => setOpen(null)}>
          <Texts list={text[open][1]} />
        </Sheet>
      )}
    </Screen>
  );
}

// ---------------------------------------------------------------- 84 Feedback & 92 Report: one form

type MsgKind = 'feedback' | 'idea' | 'issue' | 'feature' | 'content' | 'wrong' | 'user' | 'tech';
const KIND_NAME: Record<MsgKind, Two> = {
  feedback: ['Feedback', 'ملاحظات'],
  idea: ['Suggestion', 'اقتراح'],
  issue: ['Report Issue', 'إبلاغ عن مشكلة'],
  feature: ['Feature Request', 'طلب ميزة'],
  content: ['Inappropriate content', 'محتوى غير لائق'],
  wrong: ['Incorrect information', 'معلومة خاطئة'],
  user: ['A user', 'مستخدم'],
  tech: ['Technical issue', 'مشكلة تقنية'],
};
const CATEGORIES: Two[] = [['Quran reading & listening', 'قراءة القرآن والاستماع'], ['Hadith, duas & adhkar', 'الحديث والأدعية والأذكار'], ['Learning & kids', 'التعلّم والأطفال'], ['Prayer times & Qibla', 'المواقيت والقبلة'], ['Community (Ummah)', 'المجتمع'], ['Video Studio', 'استوديو الفيديو'], ['Account', 'الحساب'], ['Something else', 'شيء آخر']];

function MessageForm({ kind, place }: { kind: MsgKind; place?: boolean }) {
  const { say } = useSay();
  const [text, setText] = useState('');
  const [cat, setCat] = useState('');
  const [where, setWhere] = useState('');
  const [reply, setReply] = useState('');
  const [sent, setSent] = useState(false);
  const ok = text.trim().length >= 5 && (place || cat);
  const send = () => {
    const lines = [text.trim(), '', place && where ? `Where: ${where}` : '', cat ? `Category: ${cat}` : '', reply ? `Reply to: ${reply}` : '', `Page: ${document.referrer || location.href}`, `Device: ${navigator.userAgent}`].filter(Boolean);
    window.location.href = mailTo(`[${KIND_NAME[kind][0]}] Quran Studio`, lines.join('\n'));
    setSent(true);
  };
  const label = 'mb-1.5 mt-3 block text-[17px] font-bold text-white';
  return (
    <div>
      <label className={label} htmlFor="msg-text">
        {say(['Your Message', 'رسالتك'])} <span className="text-[#F87171]">*</span>
      </label>
      <textarea id="msg-text" value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={3000} placeholder={say(['Share your feedback, suggestion, or report an issue…', 'شاركنا ملاحظتك أو اقتراحك أو بلّغ عن مشكلة…'])} className={`${FIELD} h-auto py-3 leading-relaxed`} />
      {place ? (
        <>
          <label className={label} htmlFor="msg-where">{say(['Where is it?', 'أين هو؟'])}</label>
          <input id="msg-where" value={where} onChange={(e) => setWhere(e.target.value)} placeholder={say(['For example: Surah 2, ayah 255, or the link', 'مثال: سورة 2 آية 255، أو الرابط'])} className={FIELD} />
        </>
      ) : (
        <>
          <label className={label} htmlFor="msg-cat">
            {say(['Category', 'القسم'])} <span className="text-[#F87171]">*</span>
          </label>
          <select id="msg-cat" value={cat} onChange={(e) => setCat(e.target.value)} className={FIELD}>
            <option value="">{say(['Select a category', 'اختر قسمًا'])}</option>
            {CATEGORIES.map((c) => (
              <option key={c[0]} value={c[0]}>{say(c)}</option>
            ))}
          </select>
        </>
      )}
      <label className={`${label} font-normal`} htmlFor="msg-mail">{say(['Optional (for a reply)', 'اختياري (للرد)'])}</label>
      <input id="msg-mail" type="email" value={reply} onChange={(e) => setReply(e.target.value)} placeholder={say(['Your email address', 'بريدك الإلكتروني'])} autoComplete="email" className={FIELD} />
      <button type="button" disabled={!ok} onClick={send} className={`${GOLD} mt-5 disabled:opacity-50`}>
        <Send className="h-5 w-5" aria-hidden="true" /> {place ? say(['Submit a Report', 'أرسل البلاغ']) : say(['Send Feedback', 'أرسل الملاحظة'])}
      </button>
      <p className="mt-2 text-center text-[14px] text-[#C3D4CE]">
        {sent
          ? say(['Your email app opened with the message. Press send there.', 'فُتح تطبيق البريد برسالتك، اضغط إرسال هناك.'])
          : say([`It opens your email app, addressed to ${CONTACT_EMAIL}.`, `يفتح تطبيق بريدك موجّهًا إلى ${CONTACT_EMAIL}.`])}
      </p>
    </div>
  );
}

export function FeedbackPage() {
  const { say } = useSay();
  const [params] = useSearchParams();
  const first = params.get('k');
  const [kind, setKind] = useState<'feedback' | 'idea' | 'issue' | 'feature'>(first === 'idea' || first === 'issue' || first === 'feature' ? first : 'feedback');
  return (
    <Screen tab="profile" header={<Header logo back="/profile" title={say(['Feedback & Suggestions', 'الملاحظات والاقتراحات'])} sub={say(['Help us improve Quran Studio', 'ساعدنا على تحسين Quran Studio'])} right={<SearchLink />} />}>
      <Hero src={chat} />
      <Tiles
        value={kind}
        onChange={setKind}
        label={say(['Kind of message', 'نوع الرسالة'])}
        items={[
          ['feedback', say(KIND_NAME.feedback), MessageSquare],
          ['idea', say(KIND_NAME.idea), Lightbulb],
          ['issue', say(KIND_NAME.issue), AlertTriangle],
          ['feature', say(KIND_NAME.feature), Rocket],
        ]}
      />
      <MessageForm key={kind} kind={kind} />
      <p className={`${GOLD_CARD} mt-4 flex items-center gap-3.5 px-4 py-3.5 text-[15.5px] leading-snug text-white`}>
        <Users className="h-9 w-9 shrink-0 text-[#FACC15]" aria-hidden="true" />
        {say(['Your feedback helps us make Quran Studio better for the whole Muslim community. Jazakum Allahu khairan!', 'ملاحظاتك تساعدنا على تحسين Quran Studio للمسلمين جميعًا. جزاكم الله خيرًا!'])}
      </p>
    </Screen>
  );
}

// ---------------------------------------------------------------- 85 Contact

export function ContactPage() {
  const { say } = useSay();
  const big = (Icon: LucideIcon, title: Two, props: { href?: string; to?: string }) => {
    const cls = `${CARD} flex min-h-[86px] flex-col items-center justify-center gap-1.5 text-[15px] font-semibold text-white active:brightness-125`;
    const body = (
      <>
        <Icon className="h-8 w-8 text-[#FACC15]" strokeWidth={1.7} aria-hidden="true" /> {say(title)}
      </>
    );
    return props.to ? <Link to={props.to} className={cls}>{body}</Link> : <a href={props.href} className={cls}>{body}</a>;
  };
  return (
    <Screen tab="profile" header={<Header logo back="/profile" title={say(['Contact Us', 'تواصل معنا'])} sub={say(['Get in touch with Quran Studio', 'تواصل مع Quran Studio'])} right={<SearchLink />} />}>
      <Hero src={envelope} />
      <div className="mb-3 grid grid-cols-3 gap-2">
        {big(Mail, ['Email', 'البريد'], { href: mailTo('Quran Studio') })}
        {big(CircleHelp, ['Support', 'المساعدة'], { to: '/my/help' })}
        {big(MessageSquare, ['Feedback', 'ملاحظات'], { to: '/my/feedback' })}
      </div>
      <Row icon={Mail} title={say(['Write to us', 'راسلنا'])} sub={<bdi dir="ltr">{CONTACT_EMAIL}</bdi>} onClick={() => (window.location.href = mailTo('Quran Studio'))} />
      <Row icon={Globe} title={say(['Website', 'الموقع'])} sub={<bdi dir="ltr">www.quranstudio.org</bdi>} to="/" />
      <Row icon={Flag} title={say(['Report a problem', 'أبلغ عن مشكلة'])} sub={say(['Wrong text, abuse or a bug', 'نص خاطئ أو إساءة أو خلل'])} to="/my/report" />
      <section className={`${GOLD_CARD} mt-3 px-4 py-4`}>
        <h2 className="mb-2 flex items-center gap-3 text-[19px] font-bold text-white">
          <Users className="h-7 w-7 text-[#FACC15]" aria-hidden="true" /> {say(['About Quran Studio', 'حول Quran Studio'])}
        </h2>
        <p className={P}>{say(['A free, non-commercial platform for spreading the Quran, the Sunnah and authentic Islamic learning, for everyone, everywhere.', 'منصة مجانية غير تجارية لنشر القرآن والسنة والعلم الشرعي الصحيح، للجميع في كل مكان.'])}</p>
        <Link to="/my/about" className={`${LINK} mt-2 inline-block text-[15px]`}>{say(['More about us', 'المزيد عنا'])}</Link>
      </section>
    </Screen>
  );
}

// ---------------------------------------------------------------- 92 Report

export function ReportPage() {
  const { say } = useSay();
  const [params] = useSearchParams();
  const first = params.get('k') as MsgKind | null;
  const [kind, setKind] = useState<MsgKind | null>(first && first in KIND_NAME ? first : null);
  useEffect(() => void window.scrollTo(0, 0), [kind]);
  const rows: [MsgKind, LucideIcon, Two, Two][] = [
    ['content', Flag, ['Report Inappropriate Content', 'الإبلاغ عن محتوى غير لائق'], ['Spam, abuse or harmful posts', 'رسائل مزعجة أو إساءة أو منشورات ضارة']],
    ['wrong', BookOpen, ['Report Incorrect Information', 'الإبلاغ عن معلومة خاطئة'], ['Quran, hadith or other Islamic content', 'القرآن أو الحديث أو غيرهما']],
    ['user', UserX, ['Report a User', 'الإبلاغ عن مستخدم'], ['Misuse, harassment or a rule broken', 'سوء استعمال أو مضايقة أو مخالفة']],
    ['tech', Bug, ['Report Technical Issue', 'الإبلاغ عن مشكلة تقنية'], ['Bug, error or app problem', 'خلل أو خطأ أو مشكلة في التطبيق']],
  ];
  const rules: Two[] = [
    ['Authentic and verified Islamic content only', 'محتوى إسلامي صحيح موثّق فقط'],
    ['Respectful and beneficial discussions', 'نقاشات محترمة نافعة'],
    ['No hate, harassment or misleading content', 'لا كراهية ولا مضايقة ولا تضليل'],
    ['A safe and family-friendly place', 'مكان آمن يناسب العائلة'],
  ];
  return (
    <Screen tab="profile" header={<Header logo back="/profile" onBack={kind ? () => setKind(null) : undefined} title={kind ? say(KIND_NAME[kind]) : say(['Report Content & Safety', 'الإبلاغ والسلامة'])} sub={say(['Keep Quran Studio safe and authentic', 'لنحافظ على Quran Studio آمنًا موثوقًا'])} right={<SearchLink />} />}>
      {!kind ? (
        <>
          <Hero src={shieldCheck} />
          {rows.map(([k, Icon, title, sub]) => (
            <Row key={k} icon={Icon} title={say(title)} sub={say(sub)} onClick={() => setKind(k)} />
          ))}
          <Row icon={Lightbulb} title={say(['Suggest Improvement', 'اقترح تحسينًا'])} sub={say(['Help us make Quran Studio better', 'ساعدنا على تحسين Quran Studio'])} to="/my/feedback?k=idea" />
          <section className={`${GOLD_CARD} mt-3 px-4 py-3.5`}>
            <h2 className="mb-2 flex items-center gap-2.5 text-[18px] font-bold text-white">
              <ShieldCheck className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> {say(['Our Community Safety Guidelines', 'إرشادات السلامة في مجتمعنا'])}
            </h2>
            {rules.map((r) => (
              <p key={r[0]} className="flex items-center gap-2.5 py-1 text-[15.5px] text-[#E3ECE9]">
                <BadgeCheck className="h-5 w-5 shrink-0 text-[#22C55E]" aria-hidden="true" /> {say(r)}
              </p>
            ))}
            <Link to="/content-policy" className={`${LINK} mt-1 inline-block text-[15px]`}>{say(['Read the community rules', 'اقرأ قواعد المجتمع'])}</Link>
          </section>
          <button type="button" onClick={() => setKind('wrong')} className={`${GOLD} mt-4`}>
            <Send className="h-5 w-5" aria-hidden="true" /> {say(['Submit a Report', 'أرسل بلاغًا'])}
          </button>
        </>
      ) : (
        <>
          <Hint kind={kind} />
          <MessageForm kind={kind} place />
        </>
      )}
    </Screen>
  );
}

function Hint({ kind }: { kind: MsgKind }) {
  const { say } = useSay();
  const text: Partial<Record<MsgKind, ReactNode>> = {
    content: (
      <>
        {say(['For a post or answer in the community, the quickest way is the flag button under it: posts reported by three members are hidden until a moderator looks at them. ', 'لمنشور أو جواب في المجتمع، أسرع طريق زر العلم تحته: المنشور الذي يبلّغ عنه ثلاثة أعضاء يُخفى حتى ينظر فيه مشرف. '])}
        <Link to="/ummah?t=discussions" className={LINK}>{say(['Discussions', 'النقاشات'])}</Link>
      </>
    ),
    wrong: say(['Tell us the surah and ayah, or the hadith book and number, and what looks wrong. We check every report against the source.', 'اذكر السورة والآية، أو كتاب الحديث ورقمه، وما يبدو خطأً. نراجع كل بلاغ على المصدر.']),
    user: say(['Give the member’s name as it is shown and a link to the post.', 'اذكر اسم العضو كما يظهر ورابط المنشور.']),
    tech: say(['Say what you pressed and what happened. Your device type is added to the message.', 'اذكر ما ضغطته وما حدث، ويُضاف نوع جهازك إلى الرسالة.']),
  };
  return <p className={`${CARD} mb-1 mt-2 px-4 py-3.5 text-[15.5px] leading-relaxed text-[#E3ECE9]`}>{text[kind]}</p>;
}


