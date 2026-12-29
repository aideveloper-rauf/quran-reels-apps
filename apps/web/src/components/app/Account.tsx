/**
 * Account screens on a phone (app designs 28 and 29): sign up, log in, the email check, forgotten and new password, and continuing as a guest.
 * They use the same API as the computer's AuthPanel. There is no sign-in with Google, Apple or Facebook, and no code by SMS or WhatsApp.
 */
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Bookmark, Check, CircleCheck, CloudUpload, Eye, EyeOff, Headphones, Home, LockKeyhole, LogIn, Mail, Pencil, Play, RotateCcw, Send, ShieldCheck, Sparkles, User, UserPlus, Users } from 'lucide-react';
import type { AuthResponse } from '@quran-reels/shared-types';
import { BrandLogo } from '../BrandLogo.tsx';
import { api, ApiError } from '../../services/api.ts';
import { useSay, type Two } from './ui.tsx';
import kaaba from '../../assets/app/welcome-kaaba.webp';
import mailLock from '../../assets/app/mail-lock.webp';
import envelope from '../../assets/app/envelope.webp';
import shieldKey from '../../assets/app/shield-key.webp';
import doneCheck from '../../assets/app/done-check.webp';
import guestBook from '../../assets/app/guest-book.webp';
import { useBack } from '../../site/back.ts';

const GREEN = 'flex h-[54px] w-full items-center justify-center gap-2.5 rounded-full border border-[#86EFAC]/70 bg-gradient-to-b from-[#22C55E] to-[#15803D] text-[18px] font-bold text-white shadow-[0_0_22px_rgba(34,197,94,0.45)] active:scale-[0.99] disabled:opacity-50';
const OUTLINE = 'flex h-12 w-full items-center justify-center gap-2.5 rounded-full border border-[#FACC15]/70 bg-black/20 text-[16px] font-semibold text-white active:brightness-125';
const INPUT = 'h-[52px] w-full rounded-2xl border border-[#4ADE80]/45 bg-[#0B2A20]/85 ps-12 pe-12 text-[16px] text-white placeholder:text-[#B9CCC5] outline-none focus:border-[#FACC15]';
const LINK = 'font-bold text-[#FACC15]';

type Mode = 'signup' | 'login' | 'sent' | 'forgot' | 'forgot-sent' | 'reset' | 'updated' | 'verify' | 'guest';

/** Page frame: our logo, an arch of light, the picture, then the content. */
function Frame({ pic, title, sub, children, back }: { pic?: string; title: ReactNode; sub?: ReactNode; children: ReactNode; back?: string | (() => void) }) {
  const { say } = useSay();
  const goBack = useBack(typeof back === 'string' ? back : '/', typeof back === 'function' ? back : undefined);
  return (
    <div data-no-translate className="min-h-[100dvh] bg-[#04140F] text-white [background-image:radial-gradient(520px_360px_at_50%_0%,rgba(250,204,21,0.16),transparent_70%),linear-gradient(#0A2E22,#04140F_70%)]">
      <main className="mx-auto w-full max-w-[480px] px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-[max(10px,env(safe-area-inset-top))]">
        <div className="pointer-events-none sticky top-[max(10px,env(safe-area-inset-top))] z-30 flex h-11 items-center">
          <button type="button" onClick={goBack} aria-label={say(['Back', 'رجوع'])} className="pointer-events-auto -ms-2 flex h-11 w-11 items-center justify-center rounded-full bg-[#0A2E22]/90 active:bg-white/10">
            <ArrowLeft className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
        <div className="-mt-6 flex flex-col items-center text-center">
          <BrandLogo variant="mark" className="h-[64px] w-[64px] drop-shadow-[0_0_20px_rgba(250,204,21,0.45)]" />
          <p dir="ltr" className="text-[25px] font-bold leading-tight">
            Quran <span className="text-[#FACC15]">Studio</span>
          </p>
          <p className="text-[14px] text-[#D9E7E2]">{say(['Free Knowledge for a Better Ummah', 'علم مجاني لأمة أفضل'])}</p>
        </div>
        {pic && <img src={pic} alt="" className="mx-auto mt-3 h-[130px] w-full rounded-2xl object-cover [mask-image:linear-gradient(transparent,black_18%,black_80%,transparent)]" />}
        <h1 className="mt-3 text-center text-[27px] font-bold leading-tight">{title}</h1>
        {sub && <p className="mx-auto mt-1.5 max-w-[360px] text-center text-[16px] leading-snug text-[#D9E7E2]">{sub}</p>}
        <div className="mt-5">{children}</div>
      </main>
    </div>
  );
}

function Field({ icon: Icon, label, type = 'text', value, onChange, auto, eye }: { icon: typeof Mail; label: string; type?: string; value: string; onChange: (v: string) => void; auto?: string; eye?: boolean }) {
  const { say } = useSay();
  const [show, setShow] = useState(false);
  return (
    <label className="relative mb-3 block">
      <span className="sr-only">{label}</span>
      <Icon className="pointer-events-none absolute start-4 top-1/2 h-5 w-5 -translate-y-1/2 text-white" aria-hidden="true" />
      <input type={eye && show ? 'text' : type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={label} autoComplete={auto} required className={INPUT} dir="auto" />
      {eye && (
        <button type="button" onClick={() => setShow(!show)} aria-label={show ? say(['Hide password', 'إخفاء كلمة المرور']) : say(['Show password', 'إظهار كلمة المرور'])} className="absolute end-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-white">
          {show ? <Eye className="h-5 w-5" aria-hidden="true" /> : <EyeOff className="h-5 w-5" aria-hidden="true" />}
        </button>
      )}
    </label>
  );
}

function Alert({ ok, children }: { ok?: boolean; children: ReactNode }) {
  return (
    <p role={ok ? 'status' : 'alert'} className={`mb-3 rounded-2xl border px-4 py-3 text-[15px] leading-snug ${ok ? 'border-emerald-400/50 bg-emerald-950/50 text-emerald-100' : 'border-rose-400/50 bg-rose-950/50 text-rose-100'}`}>
      {children}
    </p>
  );
}

const reason = (err: unknown, say: (t: Two) => string) =>
  err instanceof ApiError && err.status === 429 ? say([err.message, 'محاولات كثيرة. يُرجى الانتظار قليلًا ثم المحاولة مجددًا.']) : err instanceof ApiError && err.status !== 0 && err.code !== 'HTTP_ERROR' ? err.message : say(['Cannot reach the server. Check your connection and try again.', 'تعذّر الوصول إلى الخادم. تحقق من الاتصال وحاول مجددًا.']);

const Or = ({ children }: { children: ReactNode }) => (
  <p className="my-4 flex items-center gap-3 text-[15px] text-[#D9E7E2] before:h-px before:flex-1 before:bg-white/25 after:h-px after:flex-1 after:bg-white/25">{children}</p>
);

/** Password rules: 8 characters are required by the server; the others make it stronger. */
function Rules({ pw }: { pw: string }) {
  const { say } = useSay();
  const rules: [boolean, Two][] = [
    [pw.length >= 8, ['At least 8 characters (required)', '8 أحرف على الأقل (مطلوب)']],
    [/[A-Z]/.test(pw), ['An uppercase letter (A–Z)', 'حرف كبير (A–Z)']],
    [/\d/.test(pw), ['A number (0–9)', 'رقم (0–9)']],
    [/[^A-Za-z0-9]/.test(pw), ['A special character (!@#$%)', 'رمز خاص (!@#$%)']],
  ];
  return (
    <div className="mb-4 rounded-2xl border border-[#FACC15]/50 bg-black/25 px-4 py-3">
      <p className="mb-1.5 flex items-center gap-2 text-[16px] font-bold"><ShieldCheck className="h-5 w-5 text-[#FACC15]" aria-hidden="true" /> {say(['Password Requirements', 'شروط كلمة المرور'])}</p>
      {rules.map(([ok, t]) => (
        <p key={t[0]} className={`flex items-center gap-2 py-0.5 text-[14.5px] ${ok ? 'text-white' : 'text-[#9FB3AD]'}`}>
          <CircleCheck className={`h-[18px] w-[18px] ${ok ? 'text-[#22C55E]' : 'text-[#53625F]'}`} aria-hidden="true" /> {say(t)}
        </p>
      ))}
    </div>
  );
}

export function AccountPhone({ mode: first, onAuthenticated, returnTo = '/profile' }: { mode: Mode; onAuthenticated?: (auth: AuthResponse) => void; returnTo?: string }) {
  const { say } = useSay();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [mode, setMode] = useState<Mode>(first);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const started = useRef(false);
  const [verified, setVerified] = useState<'pending' | 'ok' | 'bad'>(token ? 'pending' : 'bad');

  useEffect(() => void window.scrollTo(0, 0), [mode]);
  useEffect(() => {
    if (wait <= 0) return;
    const t = window.setTimeout(() => setWait(wait - 1), 1000);
    return () => window.clearTimeout(t);
  }, [wait]);
  useEffect(() => {
    if (mode !== 'verify' || !token || started.current) return;
    started.current = true; // tokens are single-use
    api.verifyEmail(token).then((r) => { setVerified('ok'); setInfo(r.message); }).catch((e) => { setVerified('bad'); setError(reason(e, say)); });
  }, [mode, token, say]);

  const go = (m: Mode) => {
    setError(null);
    setErrorCode(null);
    setInfo(null);
    setMode(m);
  };
  const run = async (e: FormEvent, job: () => Promise<void>) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setErrorCode(null);
    try {
      await job();
    } catch (err) {
      if (err instanceof ApiError) setErrorCode(err.code);
      setError(reason(err, say));
    } finally {
      setBusy(false);
    }
  };
  const resend = () =>
    void api.resendVerification(email.trim()).then((r) => { setError(null); setInfo(r.message); setWait(60); }).catch((e) => setError(reason(e, say)));

  if (mode === 'signup')
    return (
      <Frame back="/" title={<>{say(['Create Your ', 'أنشئ حسابك '])}<span className="text-[#FACC15]">{say(['Free', 'المجاني'])}</span>{say([' Account', ''])}</>} sub={say(['Join the Muslim community and keep your Studio projects and posts.', 'انضم إلى مجتمع المسلمين واحفظ مشاريعك ومشاركاتك.'])}>
        {error && <Alert>{error}</Alert>}
        <form
          onSubmit={(e) =>
            void run(e, async () => {
              if (pw !== pw2) throw new ApiError(400, 'MISMATCH', say(['The passwords do not match.', 'كلمتا المرور غير متطابقتين.']));
              const r = await api.register({ email: email.trim(), password: pw, displayName: name.trim() });
              if ('verificationRequired' in r) { setInfo(r.message); setWait(60); setMode('sent'); }
              else { onAuthenticated?.(r); navigate(returnTo, { replace: true }); }
            })
          }
        >
          <Field icon={User} label={say(['Full Name', 'الاسم الكامل'])} value={name} onChange={setName} auto="name" />
          <Field icon={Mail} type="email" label={say(['Email Address', 'البريد الإلكتروني'])} value={email} onChange={setEmail} auto="email" />
          <Field icon={LockKeyhole} type="password" eye label={say(['Password (8 characters or more)', 'كلمة المرور (8 أحرف أو أكثر)'])} value={pw} onChange={setPw} auto="new-password" />
          <Field icon={LockKeyhole} type="password" eye label={say(['Confirm Password', 'تأكيد كلمة المرور'])} value={pw2} onChange={setPw2} auto="new-password" />
          <label className="mb-4 flex items-start gap-3 text-[15px] leading-snug">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 h-6 w-6 shrink-0 accent-[#22C55E]" />
            <span>
              {say(['I agree to the ', 'أوافق على '])}<Link to="/terms" className={LINK}>{say(['Terms of Service', 'شروط الخدمة'])}</Link>{say([' and ', ' و'])}<Link to="/privacy" className={LINK}>{say(['Privacy Policy', 'سياسة الخصوصية'])}</Link>
            </span>
          </label>
          <button type="submit" disabled={busy || !agree || pw.length < 8} className={GREEN}>
            {busy ? say(['Creating…', 'جارٍ الإنشاء…']) : say(['Sign Up', 'إنشاء الحساب'])} <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </form>
        <Or>{say(['or', 'أو'])}</Or>
        <Link to="/my/guest" className={OUTLINE}><Play className="h-5 w-5 text-[#FACC15] rtl:-scale-x-100" aria-hidden="true" /> {say(['Continue as Guest', 'تابع كضيف'])}</Link>
        <p className="mt-5 text-center text-[16px]">{say(['Already have an account? ', 'لديك حساب؟ '])}<button type="button" onClick={() => go('login')} className={`${LINK} p-1`}>{say(['Log In', 'سجّل الدخول'])}</button></p>
      </Frame>
    );

  if (mode === 'login')
    return (
      <Frame back="/" pic={kaaba} title={say(['Log In to Your Account', 'سجّل الدخول إلى حسابك'])} sub={say(['Welcome back! Continue your learning journey.', 'مرحبًا بعودتك! تابع رحلة تعلّمك.'])}>
        {info && <Alert ok>{info}</Alert>}
        {error && (
          <Alert>
            {error}
            {errorCode === 'EMAIL_NOT_VERIFIED' && <button type="button" onClick={resend} className={`${LINK} mt-1 block`}>{say(['Send the confirmation email again', 'أعد إرسال رسالة التأكيد'])}</button>}
          </Alert>
        )}
        <form onSubmit={(e) => void run(e, async () => {
          const r = await api.login({ email: email.trim(), password: pw });
          onAuthenticated?.(r);
          navigate(returnTo, { replace: true });
        })}>
          <Field icon={Mail} type="email" label={say(['Email Address', 'البريد الإلكتروني'])} value={email} onChange={setEmail} auto="email" />
          <Field icon={LockKeyhole} type="password" eye label={say(['Password', 'كلمة المرور'])} value={pw} onChange={setPw} auto="current-password" />
          <p className="-mt-1 mb-4 text-end"><button type="button" onClick={() => go('forgot')} className={`${LINK} p-1 text-[15.5px]`}>{say(['Forgot Password?', 'نسيت كلمة المرور؟'])}</button></p>
          <button type="submit" disabled={busy} className={GREEN}>
            {busy ? say(['Logging in…', 'جارٍ الدخول…']) : say(['Log In', 'تسجيل الدخول'])} <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </form>
        <Or>{say(['or', 'أو'])}</Or>
        <Link to="/my/guest" className={OUTLINE}><Play className="h-5 w-5 text-[#FACC15] rtl:-scale-x-100" aria-hidden="true" /> {say(['Continue as Guest', 'تابع كضيف'])}</Link>
        <p className="mt-5 text-center text-[16px]">{say(['Don’t have an account? ', 'ليس لديك حساب؟ '])}<button type="button" onClick={() => go('signup')} className={`${LINK} p-1`}>{say(['Sign Up', 'أنشئ حسابًا'])}</button></p>
      </Frame>
    );

  if (mode === 'sent')
    return (
      <Frame back={() => go('signup')} pic={envelope} title={say(['Verify Your Email', 'أكّد بريدك الإلكتروني'])} sub={<>{say(['We have sent a confirmation link to', 'أرسلنا رابط تأكيد إلى'])}<br /><bdi dir="ltr" className="font-bold text-white">{email}</bdi></>}>
        {info && <Alert ok>{info}</Alert>}
        {error && <Alert>{error}</Alert>}
        <p className="mb-4 text-center text-[15.5px] leading-snug text-[#D9E7E2]">{say(['Open the email and press the link to activate your account. Look in the spam folder too.', 'افتح الرسالة واضغط الرابط لتفعيل حسابك، وانظر في مجلد الرسائل غير المرغوبة أيضًا.'])}</p>
        <button type="button" onClick={resend} disabled={wait > 0} className={GREEN}>
          <RotateCcw className="h-5 w-5" aria-hidden="true" /> {wait > 0 ? say([`Resend link in 0:${String(wait).padStart(2, '0')}`, `إعادة الإرسال بعد 0:${String(wait).padStart(2, '0')}`]) : say(['Resend Link', 'أعد إرسال الرابط'])}
        </button>
        <button type="button" onClick={() => go('login')} className={`${OUTLINE} mt-3`}><LogIn className="h-5 w-5 text-[#FACC15]" aria-hidden="true" /> {say(['I have confirmed, Log In', 'أكّدت، سجّل الدخول'])}</button>
        <button type="button" onClick={() => go('signup')} className={`${OUTLINE} mt-3`}><Pencil className="h-5 w-5 text-[#FACC15]" aria-hidden="true" /> {say(['Change Email Address', 'غيّر البريد الإلكتروني'])}</button>
      </Frame>
    );

  if (mode === 'verify')
    return (
      <Frame back="/" pic={verified === 'ok' ? doneCheck : envelope} title={verified === 'pending' ? say(['Confirming…', 'جارٍ التأكيد…']) : verified === 'ok' ? <>{say(['Email ', 'تم تأكيد '])}<span className="text-[#FACC15]">{say(['Confirmed!', 'البريد!'])}</span></> : say(['Link not valid', 'الرابط غير صالح'])}>
        {verified === 'ok' && info && <Alert ok>{info}</Alert>}
        {verified === 'bad' && token && <Alert>{error ?? say(['This link is invalid or has expired.', 'هذا الرابط غير صالح أو انتهت مدته.'])}</Alert>}
        {!token && <Alert>{say(['This confirmation link is incomplete.', 'رابط التأكيد هذا ناقص.'])}</Alert>}
        <button type="button" onClick={() => go('login')} className={GREEN}><LogIn className="h-5 w-5" aria-hidden="true" /> {say(['Go to Log In', 'اذهب لتسجيل الدخول'])}</button>
      </Frame>
    );

  if (mode === 'forgot' || mode === 'forgot-sent')
    return (
      <Frame back={() => go('login')} pic={mailLock} title={<>{say(['Forgot ', 'نسيت '])}<span className="text-[#FACC15]">{say(['Password?', 'كلمة المرور؟'])}</span></>} sub={say(['No worries! Enter your email address and we will send you a link to choose a new password.', 'لا بأس! اكتب بريدك وسنرسل لك رابطًا لاختيار كلمة مرور جديدة.'])}>
        {info && <Alert ok>{info}</Alert>}
        {error && <Alert>{error}</Alert>}
        <form onSubmit={(e) => void run(e, async () => { const r = await api.forgotPassword(email.trim()); setInfo(r.message); setMode('forgot-sent'); })}>
          <Field icon={Mail} type="email" label={say(['Email Address', 'البريد الإلكتروني'])} value={email} onChange={setEmail} auto="email" />
          <button type="submit" disabled={busy} className={GREEN}>
            <Send className="h-5 w-5 rtl:-scale-x-100" aria-hidden="true" /> {mode === 'forgot-sent' ? say(['Send Again', 'أرسل مرة أخرى']) : say(['Send Reset Link', 'أرسل رابط الاستعادة'])}
          </button>
        </form>
        <p className="mt-5 rounded-full border border-[#FACC15]/50 py-3 text-center text-[15.5px]">{say(['Remember your password? ', 'تذكرت كلمة المرور؟ '])}<button type="button" onClick={() => go('login')} className={`${LINK} p-1`}>{say(['Log In', 'سجّل الدخول'])}</button></p>
      </Frame>
    );

  if (mode === 'reset')
    return (
      <Frame back="/" pic={shieldKey} title={say(['Reset Your Password', 'أعد تعيين كلمة المرور'])} sub={say(['Create a new password for your Quran Studio account.', 'أنشئ كلمة مرور جديدة لحسابك في Quran Studio.'])}>
        {!token && <Alert>{say(['This reset link is incomplete. Ask for a new one.', 'رابط الاستعادة هذا ناقص، اطلب رابطًا جديدًا.'])}</Alert>}
        {error && <Alert>{error}</Alert>}
        <form onSubmit={(e) => void run(e, async () => {
          if (pw !== pw2) throw new ApiError(400, 'MISMATCH', say(['The passwords do not match.', 'كلمتا المرور غير متطابقتين.']));
          await api.resetPassword(token, pw);
          setMode('updated');
        })}>
          <Field icon={LockKeyhole} type="password" eye label={say(['New Password', 'كلمة المرور الجديدة'])} value={pw} onChange={setPw} auto="new-password" />
          <Field icon={LockKeyhole} type="password" eye label={say(['Confirm New Password', 'أكّد كلمة المرور الجديدة'])} value={pw2} onChange={setPw2} auto="new-password" />
          <Rules pw={pw} />
          <button type="submit" disabled={busy || !token || pw.length < 8 || pw !== pw2} className={GREEN}>
            <RotateCcw className="h-5 w-5" aria-hidden="true" /> {say(['Reset Password', 'أعد تعيين كلمة المرور'])}
          </button>
        </form>
        {!token && <button type="button" onClick={() => go('forgot')} className={`${OUTLINE} mt-3`}>{say(['Ask for a new link', 'اطلب رابطًا جديدًا'])}</button>}
      </Frame>
    );

  if (mode === 'updated')
    return (
      <Frame back="/" pic={doneCheck} title={<>{say(['Password ', 'تم تحديث '])}<span className="text-[#FACC15]">{say(['Updated!', 'كلمة المرور!'])}</span></>} sub={say(['Your password has been changed. You can now log in with the new password.', 'تم تغيير كلمة مرورك، ويمكنك الآن الدخول بكلمة المرور الجديدة.'])}>
        <div className="mb-5 rounded-2xl border border-[#FACC15]/50 bg-black/25 px-4">
          {([[User, ['Your account is secure', 'حسابك آمن']], [ShieldCheck, ['Other signed-in devices were signed out', 'خرجت الأجهزة الأخرى من الحساب']], [BookOpen, ['Your learning on this device is unchanged', 'تعلّمك على هذا الجهاز لم يتغير']]] as [typeof User, Two][]).map(([Icon, t]) => (
            <p key={t[0]} className="flex items-center gap-3 border-b border-white/10 py-3 text-[15.5px] last:border-0"><Icon className="h-6 w-6 shrink-0 text-[#FACC15]" aria-hidden="true" /> {say(t)}</p>
          ))}
        </div>
        <button type="button" onClick={() => go('login')} className={GREEN}><LogIn className="h-5 w-5" aria-hidden="true" /> {say(['Go to Log In', 'اذهب لتسجيل الدخول'])}</button>
        <Link to="/" className="mt-4 flex items-center justify-center gap-2 py-2 text-[16px]"><Home className="h-5 w-5" aria-hidden="true" /> {say(['Back to Home', 'العودة إلى الرئيسية'])}</Link>
      </Frame>
    );

  // guest
  return (
    <Frame back="/" pic={guestBook} title={<>{say(['Continue as ', 'تابع '])}<span className="text-[#FACC15]">{say(['Guest', 'كضيف'])}</span></>} sub={say(['Use almost all of Quran Studio without an account.', 'استعمل معظم Quran Studio دون حساب.'])}>
      <div className="mb-4 grid grid-cols-4 gap-2">
        {([[Headphones, ['Listen Quran', 'استمع'], '/listen'], [BookOpen, ['Read Quran', 'اقرأ'], '/quran'], [Play, ['Learn Basics', 'تعلّم'], '/learn'], [Users, ['Explore', 'استكشف'], '/ummah']] as [typeof User, Two, string][]).map(([Icon, t, to]) => (
          <Link key={to} to={to} className="flex min-h-[80px] flex-col items-center justify-center gap-1.5 rounded-2xl border border-[#4ADE80]/45 bg-[#0B2A20]/85 text-center text-[13.5px] leading-tight active:brightness-125">
            <Icon className="h-7 w-7 text-[#FACC15] rtl:[&.lucide-play]:-scale-x-100" aria-hidden="true" /> {say(t)}
          </Link>
        ))}
      </div>
      {([['Read & listen to the Holy Quran', 'اقرأ القرآن الكريم واستمع إليه'], ['Duas, adhkar and hadith', 'الأدعية والأذكار والحديث'], ['Learning, kids and prayer tools', 'التعلّم والأطفال وأدوات الصلاة'], ['No account required: progress stays on this device', 'دون حساب: يبقى التقدّم على هذا الجهاز']] as Two[]).map((t) => (
        <p key={t[0]} className="flex items-center gap-3 py-1 text-[16px]"><Check className="h-5 w-5 shrink-0 rounded-full bg-[#22C55E] p-0.5 text-white" strokeWidth={3} aria-hidden="true" /> {say(t)}</p>
      ))}
      <Link to="/" className={`${GREEN} mt-4`}><Play className="h-5 w-5 rtl:-scale-x-100" aria-hidden="true" /> {say(['Continue as Guest', 'تابع كضيف'])} <ArrowRight className="h-5 w-5" aria-hidden="true" /></Link>
      <Or>{say(['or create a free account to', 'أو أنشئ حسابًا مجانيًا لـ'])}</Or>
      <div className="mb-4 grid grid-cols-3 text-center text-[14px] leading-tight">
        {([[CloudUpload, ['Make Quran videos', 'صنع مقاطع القرآن']], [Sparkles, ['Write in the community', 'الكتابة في المجتمع']], [Bookmark, ['Keep your projects', 'حفظ مشاريعك']]] as [typeof User, Two][]).map(([Icon, t]) => (
          <span key={t[0]} className="flex flex-col items-center gap-1.5 border-e border-white/15 px-1 last:border-0"><Icon className="h-7 w-7 text-[#FACC15]" aria-hidden="true" /> {say(t)}</span>
        ))}
      </div>
      <Link to="/register" className={GREEN}><UserPlus className="h-5 w-5" aria-hidden="true" /> {say(['Create Free Account', 'أنشئ حسابًا مجانيًا'])} <ArrowRight className="h-5 w-5" aria-hidden="true" /></Link>
    </Frame>
  );
}
