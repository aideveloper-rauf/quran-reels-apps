/** Profile: account, language, what is kept on this device, every section and the app itself. The phone's last tab. */
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, BookOpen, ChevronRight, Clapperboard, Download, FileText, Globe, GraduationCap, ListMusic, LogOut, MessageCircle, Search, ShieldCheck, UserRound, type LucideIcon } from 'lucide-react';
import { AuthPanel } from '../components/AuthPanel.tsx';
import { useUnread } from '../components/community/store.ts';
import { IosInstallSheet, useInstallApp } from '../components/InstallApp.tsx';
import { listenStorage } from '../components/listen/listenData.ts';
import { PageShell } from '../components/site/PageKit.tsx';
import { FEATURES, type FeatureKey } from '../features.ts';
import { setPageSeo } from '../seo.ts';
import { LANGUAGES, setLang, useLang, type Lang } from '../site/lang.ts';
import { useSession } from '../site/session.ts';

type Two = [string, string];
const SECTIONS: FeatureKey[] = ['quran', 'listen', 'adhkar', 'duas', 'hadith', 'manzil', 'qiraat', 'talks', 'nasheeds', 'news', 'kids', 'quiz', 'ummah'];

export function ProfilePage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const { lang, t } = useLang();
  const ar = lang === 'ar';
  const say = (x: Two) => x[ar ? 1 : 0];
  const { user, token, ready, logout } = useSession();
  const unread = useUnread();
  const app = useInstallApp();
  const [account, setAccount] = useState(false);
  const [kept] = useState(() => ({ marks: listenStorage.bookmarks().length, lists: listenStorage.playlists().length }));
  useEffect(() => setPageSeo({ title: 'Your profile | Quran Studio', description: 'Your account, language, bookmarks and the Quran Studio app.', path: '/profile' }), []);

  const card = 'overflow-hidden rounded-2xl border border-[#1F6B55]/70 bg-gradient-to-b from-[#0A2723] to-[#061815]';
  const line = 'flex min-h-[54px] w-full items-center gap-3.5 border-b border-white/8 px-4 py-2.5 text-start text-[16px] text-white last:border-0 active:bg-white/5 md:hover:bg-white/5';
  const item = (Icon: LucideIcon, label: string, to: string, right?: ReactNode) => (
    <Link key={to} to={to} className={line}>
      <Icon className="h-5 w-5 shrink-0 text-[#FACC15]" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {right}
      <ChevronRight className="h-4 w-4 shrink-0 text-[#9FB5AE]" aria-hidden="true" />
    </Link>
  );
  const count = (n: number) => (n > 0 ? <span className="text-sm tabular-nums text-[#B6C9C3]">{n}</span> : null);
  const head = 'mb-2 mt-6 px-1 text-[15px] font-semibold text-[#FACC15]';

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <div data-no-translate className="mx-auto w-full max-w-2xl px-4 pb-10 pt-5">
        <h1 className="mb-4 text-center text-[22px] font-bold text-white">{say(['My Profile', 'ملفي الشخصي'])}</h1>
        <section className={`${card} p-4`}>
          <div className="flex items-center gap-4">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-2 border-[#D4AF6A]/70 bg-[#0C2F29] text-2xl font-bold text-[#FACC15]" aria-hidden="true">
              {user ? [...user.displayName.trim()][0]?.toUpperCase() : <UserRound className="h-8 w-8" />}
            </span>
            <div className="min-w-0 flex-1">
              <p dir="auto" className="truncate text-start text-[19px] font-semibold text-white">
                {user ? user.displayName : ready ? say(['Welcome', 'مرحبًا بك']) : '…'}
              </p>
              <p className="truncate text-sm text-[#B6C9C3]">{user ? <bdi>{user.email}</bdi> : say(['Reading and listening need no account.', 'القراءة والاستماع لا يحتاجان إلى حساب.'])}</p>
            </div>
          </div>
          {ready && !user && (
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Link to="/login" state={{ from: '/profile' }} className="flex h-12 items-center justify-center rounded-xl bg-gradient-to-b from-[#FFE27A] to-[#EFAE1B] font-bold text-[#1A1405]">
                {say(['Sign In', 'تسجيل الدخول'])}
              </Link>
              <Link to="/register" state={{ from: '/profile' }} className="flex h-12 items-center justify-center rounded-xl border border-[#FACC15]/70 font-bold text-[#FFE27A]">
                {say(['Create account', 'إنشاء حساب'])}
              </Link>
            </div>
          )}
        </section>

        <h2 className={head}>{say(['My things', 'ما يخصني'])}</h2>
        <div className={card}>
          {item(Bookmark, say(['Bookmarks & progress', 'المحفوظات والتقدم']), '/quran?panel=library', count(kept.marks))}
          {item(ListMusic, say(['Playlists', 'قوائم التشغيل']), '/quran?panel=playlists', count(kept.lists))}
          {item(GraduationCap, say(['Learn & memorise', 'التعلّم والحفظ']), '/quran?learn=1')}
          {item(MessageCircle, say(['My questions & posts', 'أسئلتي ومشاركاتي']), '/ummah?t=discussions&mine=1', unread > 0 ? <span className="rounded-full bg-[#EF4444] px-2 text-sm font-bold text-white">{unread}</span> : null)}
          {item(Clapperboard, say(['Creator Studio', 'استوديو المبدعين']), '/app/studio')}
        </div>

        <h2 className={head}>{say(['Settings', 'الإعدادات'])}</h2>
        <div className={card}>
          <label className={line}>
            <Globe className="h-5 w-5 shrink-0 text-[#FACC15]" aria-hidden="true" />
            <span className="flex-1">{t('language')}</span>
            <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="rounded-lg border border-white/15 bg-[#06201B] px-3 py-2 text-white">
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          {app.available && (
            <button type="button" onClick={() => void app.install()} className={line}>
              <Download className="h-5 w-5 shrink-0 text-[#FACC15]" aria-hidden="true" /> {say(['Install the Quran Studio app', 'ثبّت تطبيق Quran Studio'])}
            </button>
          )}
          {user && (
            <button type="button" aria-expanded={account} onClick={() => setAccount((a) => !a)} className={line}>
              <ShieldCheck className="h-5 w-5 shrink-0 text-[#FACC15]" aria-hidden="true" />
              <span className="flex-1">{say(['Password, my data, delete account', 'كلمة المرور وبياناتي وحذف الحساب'])}</span>
              <ChevronRight className={`h-4 w-4 shrink-0 ${account ? 'rotate-90' : ''}`} aria-hidden="true" />
            </button>
          )}
          {user && (
            <button type="button" onClick={() => void logout()} className={`${line} !text-rose-200`}>
              <LogOut className="h-5 w-5 shrink-0" aria-hidden="true" /> {say(['Sign out', 'تسجيل الخروج'])}
            </button>
          )}
        </div>
        {user && account && (
          <div dir="ltr" className="mt-3">
            <AuthPanel user={user} accessToken={token} onAuthenticated={() => undefined} onLogout={() => void logout()} />
          </div>
        )}

        <h2 className={head}>{say(['All sections', 'كل الأقسام'])}</h2>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          <Link to="/search" className={`${card} flex items-center gap-3 px-3.5 py-3.5 text-[15px] text-white`}>
            <Search className="h-5 w-5 shrink-0 text-[#FACC15]" aria-hidden="true" /> {t('search')}
          </Link>
          {SECTIONS.map((k) => {
            const Icon = FEATURES[k].icon;
            return (
              <Link key={k} to={FEATURES[k].path} className={`${card} flex items-center gap-3 px-3.5 py-3.5 text-[15px] text-white`}>
                <Icon className="h-5 w-5 shrink-0 text-[#FACC15]" aria-hidden="true" /> <span className="truncate">{t(k)}</span>
              </Link>
            );
          })}
        </div>

        <h2 className={head}>{say(['About', 'حول'])}</h2>
        <div className={card}>
          {item(BookOpen, say(['Content sources', 'مصادر المحتوى']), '/content-sources')}
          {item(ShieldCheck, say(['Privacy policy', 'سياسة الخصوصية']), '/privacy')}
          {item(FileText, say(['Terms of use', 'شروط الاستخدام']), '/terms')}
          {item(FileText, say(['Content policy', 'سياسة المحتوى']), '/content-policy')}
        </div>
      </div>
      <IosInstallSheet open={app.iosHelp} onClose={app.closeIosHelp} />
    </PageShell>
  );
}
