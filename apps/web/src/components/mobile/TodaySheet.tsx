/** Behind the bell on the phone's home screen: new answers to one's own posts, the next prayer and the coming Islamic days. */
import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CalendarCheck, Sparkles, CalendarDays, ChevronRight, Clock, MessageCircle, X } from 'lucide-react';
import { nextPrayer, usePlace, type PrayerData } from '../../pages/UmmahPage.tsx';
import { comingDays, MONTHS } from '../../site/hijri.ts';
import { useLang } from '../../site/lang.ts';
import { useSession } from '../../site/session.ts';
import { ago, call, setUnread, useCommunity, type Note } from '../community/store.ts';
import { useContent } from '../site/PageKit.tsx';

type Two = [string, string];
const PRAYER_AR: Record<string, string> = { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
const DAYS: { month: number; day: number; name: Two }[] = [
  { month: 1, day: 1, name: ['Islamic New Year', 'رأس السنة الهجرية'] },
  { month: 1, day: 10, name: ['Day of Ashura', 'يوم عاشوراء'] },
  { month: 9, day: 1, name: ['First day of Ramadan', 'أول رمضان'] },
  { month: 10, day: 1, name: ['Eid al-Fitr', 'عيد الفطر'] },
  { month: 12, day: 9, name: ['Day of Arafah', 'يوم عرفة'] },
  { month: 12, day: 10, name: ['Eid al-Adha', 'عيد الأضحى'] },
];

export function TodaySheet({ onClose }: { onClose: () => void }) {
  const { lang } = useLang();
  const ar = lang === 'ar';
  const say = (t: Two) => t[ar ? 1 : 0];
  const { user } = useSession();
  const notes = useCommunity<{ notes: Note[] }>(user ? '/notifications' : null);
  const loaded = Boolean(notes.data);
  useEffect(() => {
    if (loaded) void call('/seen', { method: 'POST', body: {} }).then(() => setUnread(0), () => undefined);
  }, [loaded]);
  const { place } = usePlace();
  const prayer = useContent<PrayerData>(place ? `/prayer-times?lat=${place.lat}&lng=${place.lng}` : null);
  const next = nextPrayer(prayer.data?.prayer);
  const days = useMemo(() => comingDays(DAYS).slice(0, 2), []);
  const inDays = (n: number) => new Intl.RelativeTimeFormat(ar ? 'ar-u-nu-latn' : 'en', { numeric: 'auto' }).format(n, 'day');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const row = 'flex items-center gap-3 rounded-xl border border-white/12 bg-[#0A211E] px-3.5 py-3 text-start text-[15px] text-white';
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-black/60 backdrop-blur-sm" onClick={onClose} role="presentation">
      <div role="dialog" aria-modal="true" aria-label={say(['Today', 'اليوم'])} onClick={(e) => e.stopPropagation()} className="max-h-[80vh] w-full space-y-2.5 overflow-y-auto rounded-t-3xl border-t border-[#D4AF6A]/40 bg-[#051A17] p-4 pb-[max(20px,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">{say(['Today', 'اليوم'])}</h2>
          <button type="button" autoFocus onClick={onClose} aria-label={say(['Close', 'إغلاق'])} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <Link to="/my/today" className={`${row} !border-[#FACC15]/60`}>
          <Sparkles className="h-5 w-5 shrink-0 text-[#FACC15]" aria-hidden="true" />
          <span className="flex-1 font-semibold">{say(['Today’s learning: ayah, dua, lesson', 'تعلّم اليوم: آية ودعاء ودرس'])}</span>
          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </Link>
        <div className="grid grid-cols-2 gap-2">
          <Link to="/my/activity" className={row}>
            <Bell className="h-5 w-5 shrink-0 text-[#4ADE80]" aria-hidden="true" /> {say(['Activity', 'النشاط'])}
          </Link>
          <Link to="/my/worship" className={row}>
            <CalendarCheck className="h-5 w-5 shrink-0 text-[#4ADE80]" aria-hidden="true" /> {say(['My Salah', 'صلاتي'])}
          </Link>
        </div>
        <h3 className="pt-1 text-sm font-semibold text-[#FACC15]">{say(['Answers to your posts', 'الردود على مشاركاتك'])}</h3>
        {!user ? (
          <Link to="/login" state={{ from: '/ummah' }} className={row}>
            <MessageCircle className="h-5 w-5 shrink-0 text-[#4ADE80]" aria-hidden="true" />
            <span className="flex-1">{say(['Sign in to ask and answer in the community', 'سجّل الدخول لتسأل وتجيب في المجتمع'])}</span>
            <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
        ) : notes.data?.notes.length ? (
          notes.data.notes.slice(0, 5).map((n) => (
            <Link key={n.id} to={`/ummah?t=discussions&post=${n.postId}`} className={`${row} ${n.fresh ? '!border-[#4ADE80]/60' : ''}`}>
              <MessageCircle className="h-5 w-5 shrink-0 text-[#4ADE80]" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span dir="auto" className="block truncate text-start font-semibold">
                  {n.who}: {n.text}
                </span>
                <span dir="auto" className="block truncate text-start text-[13px] text-[#B6C9C3]">
                  {n.title} · {ago(n.at, ar)}
                </span>
              </span>
            </Link>
          ))
        ) : (
          <p className={row}>{notes.loading ? say(['Loading…', 'جارٍ التحميل…']) : say(['No answers yet.', 'لا ردود بعد.'])}</p>
        )}
        <h3 className="pt-1 text-sm font-semibold text-[#FACC15]">{say(['Prayer', 'الصلاة'])}</h3>
        <Link to="/ummah?t=prayer" className={row}>
          <Clock className="h-5 w-5 shrink-0 text-[#4ADE80]" aria-hidden="true" />
          <span className="flex-1">
            {next
              ? say([`Next: ${next.label} at ${next.time}`, `التالية: ${PRAYER_AR[next.key]} ${next.time}`])
              : place
                ? say(['Prayer times for your city', 'مواقيت الصلاة لمدينتك'])
                : say(['Choose your city for prayer times', 'اختر مدينتك لمواقيت الصلاة'])}
          </span>
          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </Link>
        <h3 className="pt-1 text-sm font-semibold text-[#FACC15]">{say(['Coming Islamic days', 'المناسبات القادمة'])}</h3>
        {days.map((d) => (
          <Link key={d.name[0]} to="/ummah?t=calendar" className={row}>
            <CalendarDays className="h-5 w-5 shrink-0 text-[#4ADE80]" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{say(d.name)}</span>
              <span className="block text-[13px] text-[#B6C9C3]">
                {d.day} {say(MONTHS[d.month - 1])} · {inDays(d.inDays)}
              </span>
            </span>
          </Link>
        ))}
        <p className="text-xs text-[#93A8A1]">{say(['Dates by the Umm al-Qura calendar; they can differ by a day where the moon is sighted.', 'التواريخ بتقويم أم القرى، وقد تختلف يومًا بحسب رؤية الهلال.'])}</p>
      </div>
    </div>
  );
}
