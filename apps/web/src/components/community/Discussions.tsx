/**
 * Ummah discussions: members' questions, discussions and answers. Open to read; writing needs an account. Everything is shown
 * as plain text exactly as written, and nothing here is counted or named that is not real.
 */
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Bookmark, Check, CircleHelp, Flag, Heart, MessageCircle, MessagesSquare, PenLine, Search, Send, Share2, ShieldCheck, Trash2, X } from 'lucide-react';
import { useLang } from '../../site/lang.ts';
import { useSession } from '../../site/session.ts';
import { GREEN } from '../site/Board.tsx';
import { Failed, Loading, Panel, useLocalState } from '../site/PageKit.tsx';
import { ago, call, CommunityError, REASONS, setUnread, TOPICS, topicOf, useCommunity, type Answer, type Author, type Post, type PostKind, type Report, type Two } from './store.ts';

const useSay = () => {
  const ar = useLang().lang === 'ar';
  return { ar, say: (t: Two) => t[ar ? 1 : 0] };
};
/** The server's refusals, in Arabic too. */
const REFUSED: Record<string, string> = {
  BLOCKED: 'أوقف أحد المشرفين الكتابة من هذا الحساب في المجتمع.',
  EMAIL_NOT_VERIFIED: 'يرجى تأكيد بريدك الإلكتروني أولًا من الرابط الذي أرسلناه إليك.',
  TOO_MANY_POSTS: 'كتبت عدة مشاركات خلال هذه الساعة. عُد بعد قليل من فضلك.',
  DUPLICATE: 'سبق أن نشرت هذه المشاركة.',
  NOT_FOUND: 'لم تعد هذه المشاركة موجودة.',
  UNAUTHORIZED: 'سجّل الدخول من جديد من فضلك.',
  INVALID_TOKEN: 'سجّل الدخول من جديد من فضلك.',
  VALIDATION_ERROR: 'تحقّق من النص: العنوان 8 أحرف على الأقل، والنص 10 أحرف على الأقل، ورابطان على الأكثر.',
};
const reasonOf = (e: unknown, ar: boolean) => (e instanceof CommunityError ? (ar ? (REFUSED[e.code] ?? 'تعذّر ذلك الآن. حاول مرة أخرى.') : e.message.replace(/^Invalid value for "\w+": /, '')) : ar ? 'تعذّر الاتصال. حاول مرة أخرى.' : 'No connection. Please try again.');

const INPUT = 'w-full rounded-xl border border-white/15 bg-[#07141C] px-3.5 py-2.5 text-[16px] text-white placeholder:text-[#8FA1B3] focus:border-[#34D399] focus:outline-none';
const CARD = 'rounded-2xl border border-white/10 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95';
const ACT = 'inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-white/12 px-3 py-1 text-sm text-[#E3E8EE] hover:border-[#34D399]/70';
const useSaved = () => useLocalState<string[]>('qs.community.saved', []);

function SignIn({ text }: { text: Two }) {
  const { say } = useSay();
  const from = `${location.pathname}${location.search}`;
  return (
    <div className={`${CARD} flex flex-wrap items-center justify-between gap-3 p-4`}>
      <p className="text-[15px] text-white">{say(text)}</p>
      <span className="flex gap-2">
        <Link to="/login" state={{ from }} className={`rounded-full border px-5 py-2 text-sm font-semibold ${GREEN}`}>
          {say(['Sign in', 'تسجيل الدخول'])}
        </Link>
        <Link to="/register" state={{ from }} className="rounded-full border border-[#E9C46A]/60 px-5 py-2 text-sm font-semibold text-[#F5D27A]">
          {say(['Create account', 'إنشاء حساب'])}
        </Link>
      </span>
    </div>
  );
}

function By({ author, at, kind, topic }: { author: Author; at: string; kind?: PostKind; topic?: string }) {
  const { ar, say } = useSay();
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#E9C46A]/60 bg-[#0D3B33] font-bold text-[#F5D27A]">
        {[...author.name][0]?.toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 font-semibold text-white">
          <bdi className="truncate">{author.name}</bdi>
          {author.team && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#34D399]/60 bg-[#065F46]/60 px-2 text-xs font-medium">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" /> {say(['Moderator', 'مشرف'])}
            </span>
          )}
        </p>
        <p className="truncate text-xs text-[#9FB0C2]">
          {ago(at, ar)}
          {topic && ` · ${say(topicOf(topic).label)}`}
        </p>
      </div>
      {kind && (
        <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs ${kind === 'question' ? 'border-[#E9C46A]/60 text-[#F5D27A]' : 'border-[#60A5FA]/60 text-[#BFDBFE]'}`}>{kind === 'question' ? say(['Question', 'سؤال']) : say(['Discussion', 'نقاش'])}</span>
      )}
    </div>
  );
}

/** Like, share, save, report, delete, for a post or an answer. */
function Actions({ type, item, title, onChange, onGone, children }: { type: 'posts' | 'answers'; item: Post | Answer; title?: string; onChange: (p: { likes: number; liked: boolean }) => void; onGone: () => void; children?: ReactNode }) {
  const { ar, say } = useSay();
  const { user } = useSession();
  const [saved, setSaved] = useSaved();
  const [note, setNote] = useState<string | null>(null);
  const [ask, setAsk] = useState<'report' | 'delete' | null>(null);
  const moderator = item.author.id !== undefined;
  const act = async (f: () => Promise<void>) => {
    if (!user) return setNote(say(['Please sign in first.', 'سجّل الدخول أولًا من فضلك.']));
    try {
      setNote(null);
      await f();
    } catch (e) {
      setNote(reasonOf(e, ar));
    }
  };
  const share = async () => {
    const url = `${location.origin}/ummah?t=discussions&post=${item.id}`;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        setNote(say(['Link copied.', 'نُسخ الرابط.']));
      }
    } catch {
      /* closed by the visitor */
    }
  };
  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-2">
        {children}
        <button type="button" aria-pressed={item.liked} aria-label={`${say(['Like', 'إعجاب'])} (${item.likes})`} onClick={() => void act(async () => onChange(await call(`/${type}/${item.id}/like`, { method: 'POST', body: { on: !item.liked } })))} className={ACT}>
          <Heart className={`h-4 w-4 ${item.liked ? 'fill-[#F43F5E] text-[#F43F5E]' : ''}`} aria-hidden="true" /> {item.likes}
        </button>
        {type === 'posts' && (
          <>
            <button type="button" onClick={() => void share()} aria-label={say(['Share', 'مشاركة'])} className={ACT}>
              <Share2 className="h-4 w-4" aria-hidden="true" />
            </button>
            <button type="button" aria-pressed={saved.includes(item.id)} aria-label={say(['Save', 'حفظ'])} onClick={() => setSaved(saved.includes(item.id) ? saved.filter((i) => i !== item.id) : [item.id, ...saved].slice(0, 100))} className={ACT}>
              <Bookmark className={`h-4 w-4 ${saved.includes(item.id) ? 'fill-[#E9C46A] text-[#E9C46A]' : ''}`} aria-hidden="true" />
            </button>
          </>
        )}
        {!item.mine && (
          <button type="button" aria-label={say(['Report', 'إبلاغ'])} onClick={() => (user ? setAsk('report') : setNote(say(['Please sign in first.', 'سجّل الدخول أولًا من فضلك.'])))} className={`${ACT} ms-auto`}>
            <Flag className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
        {(item.mine || moderator) && (
          <button type="button" aria-label={say(['Delete', 'حذف'])} onClick={() => setAsk('delete')} className={`${ACT} ${item.mine ? 'ms-auto' : ''}`}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
      {ask && (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-white/12 bg-black/20 p-2.5">
          <span className="text-sm text-white">{ask === 'delete' ? say(['Delete it for good?', 'حذف نهائي؟']) : say(['What is wrong with it?', 'ما المشكلة؟'])}</span>
          {ask === 'delete' ? (
            <button
              type="button"
              onClick={() =>
                void act(async () => {
                  await call(`/${type}/${item.id}`, { method: 'DELETE' });
                  onGone();
                })
              }
              className={`${ACT} !border-rose-400/60 text-rose-200`}
            >
              {say(['Delete', 'حذف'])}
            </button>
          ) : (
            REASONS.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() =>
                  void act(async () => {
                    await call(`/${type}/${item.id}/report`, { method: 'POST', body: { reason: r.key } });
                    setAsk(null);
                    setNote(say(['Thank you. A moderator will look at it.', 'شكرًا لك. سيراجعها أحد المشرفين.']));
                  })
                }
                className={ACT}
              >
                {say(r.label)}
              </button>
            ))
          )}
          <button type="button" aria-label={say(['Cancel', 'إلغاء'])} onClick={() => setAsk(null)} className={ACT}>
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
      {note && (
        <p role="status" className="mt-2 text-sm text-[#F5D27A]">
          {note}
        </p>
      )}
      {item.hidden && <p className="mt-2 text-sm text-[#F5D27A]">{say(['Hidden until a moderator has looked at it.', 'مخفية حتى يراجعها أحد المشرفين.'])}</p>}
    </div>
  );
}

function Composer({ onDone, onCancel }: { onDone: (p: Post) => void; onCancel: () => void }) {
  const { ar, say } = useSay();
  const { user } = useSession();
  const [draft, setDraft] = useLocalState('qs.community.draft', { kind: 'question' as PostKind, topic: 'general', title: '', body: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { post } = await call<{ post: Post }>('/posts', { method: 'POST', body: draft });
      setDraft({ ...draft, title: '', body: '' });
      onDone(post);
    } catch (err) {
      setError(reasonOf(err, ar));
      setBusy(false);
    }
  };
  return (
    <form onSubmit={(e) => void send(e)} className={`${CARD} space-y-3 p-4`}>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={say(['Kind', 'النوع'])}>
        {(['question', 'discussion'] as const).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={draft.kind === k} onClick={() => setDraft({ ...draft, kind: k })} className={`flex h-11 items-center justify-center gap-2 rounded-xl border text-[15px] font-semibold text-white ${draft.kind === k ? GREEN : 'border-white/15'}`}>
            {k === 'question' ? <CircleHelp className="h-5 w-5" aria-hidden="true" /> : <MessagesSquare className="h-5 w-5" aria-hidden="true" />}
            {k === 'question' ? say(['Ask a question', 'اطرح سؤالًا']) : say(['Start a discussion', 'ابدأ نقاشًا'])}
          </button>
        ))}
      </div>
      <label className="block text-sm text-[#C8D2DC]">
        {say(['Topic', 'الموضوع'])}
        <select value={draft.topic} onChange={(e) => setDraft({ ...draft, topic: e.target.value })} className={`${INPUT} mt-1`}>
          {TOPICS.map((t) => (
            <option key={t.key} value={t.key}>
              {say(t.label)}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm text-[#C8D2DC]">
        {say(['Title', 'العنوان'])}
        <input dir="auto" required minLength={8} maxLength={150} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} className={`${INPUT} mt-1`} />
      </label>
      <label className="block text-sm text-[#C8D2DC]">
        {say(['Your text', 'النص'])}
        <textarea dir="auto" required minLength={10} maxLength={4000} rows={6} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} className={`${INPUT} mt-1 resize-y`} />
      </label>
      <p className="text-xs leading-relaxed text-[#9FB0C2]">
        {say([
          `Everyone can read this, with your name “${user?.displayName ?? ''}”. Please give the source when you quote the Quran or a hadith, and do not write private details.`,
          `يمكن للجميع قراءة هذا مع اسمك «${user?.displayName ?? ''}». اذكر المصدر عند الاستشهاد بالقرآن أو الحديث، ولا تكتب بيانات خاصة.`,
        ])}
      </p>
      {error && (
        <p role="alert" className="text-sm text-rose-200">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-full border border-white/20 px-5 py-2 text-white">
          {say(['Cancel', 'إلغاء'])}
        </button>
        <button type="submit" disabled={busy} className={`inline-flex items-center gap-2 rounded-full border px-6 py-2 font-semibold disabled:opacity-60 ${GREEN}`}>
          <Send className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" /> {say(['Publish', 'نشر'])}
        </button>
      </div>
    </form>
  );
}

function Thread({ id, back }: { id: string; back: () => void }) {
  const { ar, say } = useSay();
  const { user } = useSession();
  const { data, error, loading, change, reload } = useCommunity<{ post: Post; answers: Answer[] }>(`/posts/${id}`);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [fault, setFault] = useState<string | null>(null);
  useEffect(() => void window.scrollTo({ top: 0 }), [id]);
  const send = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFault(null);
    try {
      const r = await call<{ answers: Answer[] }>(`/posts/${id}/answers`, { method: 'POST', body: { body: text } });
      change((d) => ({ ...d, answers: r.answers }));
      setText('');
    } catch (err) {
      setFault(reasonOf(err, ar));
    }
    setBusy(false);
  };
  const best = async (answerId: string | null) => {
    try {
      await call(`/posts/${id}/best`, { method: 'POST', body: { answerId } });
      change((d) => ({ ...d, post: { ...d.post, best: answerId } }));
    } catch (err) {
      setFault(reasonOf(err, ar));
    }
  };
  const post = data?.post;
  const answers = data ? [...data.answers].sort((a, b) => Number(b.id === post?.best) - Number(a.id === post?.best)) : [];
  return (
    <div className="space-y-4">
      <button type="button" onClick={back} className={ACT}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {say(['All discussions', 'كل النقاشات'])}
      </button>
      {loading && !data && <Loading />}
      {error && <Failed message={reasonOf(error, ar)} retry={reload} />}
      {post && (
        <>
          <article className={`${CARD} p-4 sm:p-5`}>
            <By author={post.author} at={post.at} kind={post.kind} topic={post.topic} />
            <h2 dir="auto" className="mt-3 break-words text-xl font-bold leading-snug text-white">
              {post.title}
            </h2>
            <p dir="auto" className="mt-2 whitespace-pre-wrap break-words text-[16px] leading-relaxed text-[#E3E8EE]">
              {post.body}
            </p>
            <Actions type="posts" item={post} title={post.title} onChange={(l) => change((d) => ({ ...d, post: { ...d.post, ...l } }))} onGone={back} />
          </article>
          <h3 className="px-1 text-lg font-semibold text-white">{answers.length ? say([`Answers (${answers.length})`, `الردود (${answers.length})`]) : say(['No answers yet', 'لا ردود بعد'])}</h3>
          <ul className="space-y-3">
            {answers.map((a) => (
              <li key={a.id} className={`${CARD} p-4 ${a.id === post.best ? '!border-[#34D399]/70' : ''}`}>
                {a.id === post.best && (
                  <p className="mb-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[#6EE7B7]">
                    <Check className="h-4 w-4" aria-hidden="true" /> {say(['Helped the asker', 'أفاد صاحب السؤال'])}
                  </p>
                )}
                <By author={a.author} at={a.at} />
                <p dir="auto" className="mt-2.5 whitespace-pre-wrap break-words text-[16px] leading-relaxed text-[#E3E8EE]">
                  {a.body}
                </p>
                <Actions type="answers" item={a} onChange={(l) => change((d) => ({ ...d, answers: d.answers.map((x) => (x.id === a.id ? { ...x, ...l } : x)) }))} onGone={reload}>
                  {post.mine && post.kind === 'question' && (
                    <button type="button" aria-pressed={a.id === post.best} onClick={() => void best(a.id === post.best ? null : a.id)} className={ACT}>
                      <Check className="h-4 w-4" aria-hidden="true" /> {say(['This helped', 'هذا أفادني'])}
                    </button>
                  )}
                </Actions>
              </li>
            ))}
          </ul>
          {user ? (
            <form onSubmit={(e) => void send(e)} className={`${CARD} space-y-3 p-4`}>
              <label className="block text-sm text-[#C8D2DC]">
                {say(['Your answer', 'ردّك'])}
                <textarea dir="auto" required minLength={2} maxLength={4000} rows={4} value={text} onChange={(e) => setText(e.target.value)} className={`${INPUT} mt-1 resize-y`} />
              </label>
              {fault && (
                <p role="alert" className="text-sm text-rose-200">
                  {fault}
                </p>
              )}
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-[#9FB0C2]">{say(['Shown with your name. Give the source for an ayah or a hadith.', 'يظهر مع اسمك. اذكر مصدر الآية أو الحديث.'])}</p>
                <button type="submit" disabled={busy} className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-6 py-2 font-semibold disabled:opacity-60 ${GREEN}`}>
                  <Send className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" /> {say(['Answer', 'أرسل'])}
                </button>
              </div>
            </form>
          ) : (
            <SignIn text={['Sign in to answer.', 'سجّل الدخول لتردّ.']} />
          )}
        </>
      )}
    </div>
  );
}

/** What members have reported, for moderators. */
function Reports({ open }: { open: (id: string) => void }) {
  const { ar, say } = useSay();
  const { data, error, loading, reload } = useCommunity<{ reports: Report[] }>('/reports');
  const [fault, setFault] = useState<string | null>(null);
  const act = async (r: Report, action: string) => {
    if (action === 'block' && !window.confirm(say([`Stop ${r.author.name} from writing in the community?`, `منع ${r.author.name} من الكتابة في المجتمع؟`]))) return;
    try {
      setFault(null);
      await call('/moderate', { method: 'POST', body: { type: r.type, id: r.id, action } });
      reload();
    } catch (e) {
      setFault(reasonOf(e, ar));
    }
  };
  return (
    <div className="space-y-3">
      {loading && !data && <Loading />}
      {error && <Failed message={reasonOf(error, ar)} retry={reload} />}
      {fault && <p className="text-sm text-rose-200">{fault}</p>}
      {data && !data.reports.length && <p className={`${CARD} p-5 text-center text-white`}>{say(['Nothing to look at.', 'لا شيء للمراجعة.'])}</p>}
      {data?.reports.map((r) => (
        <article key={r.id} className={`${CARD} p-4`}>
          <By author={r.author} at={r.at} />
          <p className="mt-2 text-sm text-[#F5D27A]">
            {say([`Reported by ${r.reports}`, `عدد البلاغات: ${r.reports}`])}: {r.reasons.map((k) => say(REASONS.find((x) => x.key === k)?.label ?? [k, k])).join(', ')}
            {r.hidden && ` · ${say(['hidden now', 'مخفية الآن'])}`}
          </p>
          {r.title && (
            <h3 dir="auto" className="mt-2 break-words font-semibold text-white">
              {r.title}
            </h3>
          )}
          <p dir="auto" className="mt-1 whitespace-pre-wrap break-words text-[#E3E8EE]">
            {r.body}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(
              [
                ['keep', ['Keep it', 'إبقاء']],
                ['hide', ['Hide it', 'إخفاء']],
                ['delete', ['Delete it', 'حذف']],
                ['block', ['Stop this member', 'منع العضو']],
              ] as [string, Two][]
            ).map(([k, l]) => (
              <button key={k} type="button" onClick={() => void act(r, k)} className={ACT}>
                {say(l)}
              </button>
            ))}
            <button type="button" onClick={() => open(r.postId)} className={ACT}>
              {say(['Open', 'فتح'])}
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}

interface Listing {
  posts: Post[];
  total: number;
  page: number;
  pages: number;
}
const SORTS: { key: string; label: Two }[] = [
  { key: 'new', label: ['Newest', 'الأحدث'] },
  { key: 'active', label: ['Active', 'النشطة'] },
  { key: 'liked', label: ['Most liked', 'الأكثر إعجابًا'] },
  { key: 'open', label: ['Unanswered', 'بلا ردود'] },
];

export function Discussions() {
  const { ar, say } = useSay();
  const { user, ready } = useSession();
  const [params, setParams] = useSearchParams();
  const [saved] = useSaved();
  const [words, setWords] = useState(params.get('q') ?? '');
  const [writing, setWriting] = useState(params.has('new'));
  const me = useCommunity<{ unread: number; moderator: boolean; reports: number }>(user ? '/me' : null);
  const set = (p: Record<string, string | null>) => {
    const n = new URLSearchParams(params);
    for (const [k, v] of Object.entries(p)) if (v) n.set(k, v);
      else n.delete(k);
    n.set('t', 'discussions');
    setParams(n);
  };
  const post = params.get('post');
  const view = params.get('view') ?? (params.get('mine') ? 'mine' : '');
  const topic = params.get('topic') ?? '';
  const sort = SORTS.some((s) => s.key === params.get('sort')) ? params.get('sort')! : 'new';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const query = new URLSearchParams({ sort, page: String(page) });
  if (topic) query.set('topic', topic);
  if (params.get('q')) query.set('q', params.get('q')!);
  if (view === 'mine') query.set('mine', '1');
  if (view === 'saved') query.set('ids', saved.join(','));
  const off = Boolean(post) || view === 'reports' || (view === 'mine' && !user);
  const list = useCommunity<Listing>(off ? null : `/posts?${query}`);
  // "My posts" also shows the new answers: they count as seen.
  useEffect(() => {
    if (user && (view === 'mine' || post)) void call('/seen', { method: 'POST', body: {} }).then(() => setUnread(0), () => undefined);
  }, [user, view, post]);

  if (post)
    return (
      <div data-no-translate>
        <Thread key={post} id={post} back={() => set({ post: null })} />
      </div>
    );
  const tab = (on: boolean) => `whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-medium ${on ? GREEN : 'border-white/15 text-[#E3E8EE] hover:border-[#34D399]/70'}`;
  const row = '-mx-3 flex gap-2 overflow-x-auto px-3 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0';
  return (
    <div data-no-translate className="space-y-4">
      <div className={`${CARD} space-y-3 p-3 sm:p-4`}>
        <div className="flex gap-2">
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              set({ q: words.trim() || null, page: null });
            }}
            className="relative min-w-0 flex-1"
          >
            <Search className="pointer-events-none absolute start-3 top-1/2 h-5 w-5 -translate-y-1/2 text-[#9FB0C2]" aria-hidden="true" />
            <input type="search" enterKeyHint="search" value={words} onChange={(e) => setWords(e.target.value)} aria-label={say(['Search the discussions', 'ابحث في النقاشات'])} placeholder={say(['Search the discussions', 'ابحث في النقاشات'])} className={`${INPUT} ps-10`} />
          </form>
          <button type="button" onClick={() => setWriting(true)} className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-4 font-semibold ${GREEN}`}>
            <PenLine className="h-5 w-5" aria-hidden="true" /> {say(['Write', 'اكتب'])}
          </button>
        </div>
        <div className={row}>
          <button type="button" aria-pressed={!topic} onClick={() => set({ topic: null, page: null })} className={tab(!topic)}>
            {say(['All topics', 'كل المواضيع'])}
          </button>
          {TOPICS.map((t) => (
            <button key={t.key} type="button" aria-pressed={topic === t.key} onClick={() => set({ topic: t.key, page: null })} className={`inline-flex items-center gap-1.5 ${tab(topic === t.key)}`}>
              <t.icon className="h-4 w-4" aria-hidden="true" /> {say(t.label)}
            </button>
          ))}
        </div>
        <div className={row}>
          {SORTS.map((s) => (
            <button key={s.key} type="button" aria-pressed={!view && sort === s.key} onClick={() => set({ sort: s.key, view: null, mine: null, page: null })} className={tab(!view && sort === s.key)}>
              {say(s.label)}
            </button>
          ))}
          {(
            [
              ['mine', ['My posts', 'مشاركاتي']],
              ['saved', ['Saved', 'المحفوظة']],
              ...(me.data?.moderator ? [['reports', [`Reports (${me.data.reports})`, `البلاغات (${me.data.reports})`]]] : []),
            ] as [string, Two][]
          ).map(([k, l]) => (
            <button key={k} type="button" aria-pressed={view === k} onClick={() => set({ view: k, mine: null, page: null })} className={tab(view === k)}>
              {say(l)}
            </button>
          ))}
        </div>
      </div>
      {writing && ready && (user ? <Composer onCancel={() => setWriting(false)} onDone={(p) => (setWriting(false), set({ post: p.id, new: null }))} /> : <SignIn text={['Sign in to ask a question or start a discussion.', 'سجّل الدخول لتطرح سؤالًا أو تبدأ نقاشًا.']} />)}
      {view === 'mine' && ready && !user && <SignIn text={['Sign in to see your posts.', 'سجّل الدخول لترى مشاركاتك.']} />}
      {view === 'reports' ? (
        <Reports open={(id) => set({ post: id })} />
      ) : (
        !off && (
          <>
            {list.loading && !list.data && <Loading />}
            {list.error && <Failed message={reasonOf(list.error, ar)} retry={list.reload} />}
            {list.data && !list.data.posts.length && (
              <div className={`${CARD} p-8 text-center`}>
                <MessagesSquare className="mx-auto h-10 w-10 text-[#E9C46A]" aria-hidden="true" />
                <p className="mt-3 text-lg font-semibold text-white">{topic || view || params.get('q') || sort === 'open' ? say(['Nothing here yet.', 'لا شيء هنا بعد.']) : say(['Be the first to begin.', 'كن أول من يبدأ.'])}</p>
                <p className="mt-1 text-sm text-[#C8D2DC]">{say(['Ask a question or start a discussion about faith and daily life.', 'اطرح سؤالًا أو ابدأ نقاشًا عن الإيمان والحياة اليومية.'])}</p>
              </div>
            )}
            <ul className="space-y-3">
              {list.data?.posts.map((p) => (
                <li key={p.id} className={`${CARD} p-4`}>
                  <By author={p.author} at={p.at} kind={p.kind} topic={p.topic} />
                  <button type="button" onClick={() => set({ post: p.id })} className="mt-2.5 block w-full text-start">
                    <span dir="auto" className="block break-words text-start text-[17px] font-semibold leading-snug text-white hover:text-[#F5D27A]">
                      {p.title}
                    </span>
                    <span dir="auto" className="mt-1 line-clamp-3 break-words text-start text-[15px] leading-relaxed text-[#C8D2DC]">
                      {p.body}
                    </span>
                  </button>
                  <Actions type="posts" item={p} title={p.title} onChange={(l) => list.change((d) => ({ ...d, posts: d.posts.map((x) => (x.id === p.id ? { ...x, ...l } : x)) }))} onGone={list.reload}>
                    <button type="button" onClick={() => set({ post: p.id })} className={`${ACT} ${p.best ? '!border-[#34D399]/70 text-[#A7F3D0]' : ''}`}>
                      {p.best ? <Check className="h-4 w-4" aria-hidden="true" /> : <MessageCircle className="h-4 w-4" aria-hidden="true" />} {say([`${p.answers} answer${p.answers === 1 ? '' : 's'}`, `الردود: ${p.answers}`])}
                    </button>
                  </Actions>
                </li>
              ))}
            </ul>
            {list.data && list.data.pages > 1 && (
              <nav aria-label={say(['Pages', 'الصفحات'])} className="flex items-center justify-center gap-3 text-sm text-white">
                <button type="button" disabled={page <= 1} onClick={() => set({ page: String(page - 1) })} className={`${ACT} disabled:opacity-40`}>
                  {say(['Newer', 'السابق'])}
                </button>
                {page} / {list.data.pages}
                <button type="button" disabled={page >= list.data.pages} onClick={() => set({ page: String(page + 1) })} className={`${ACT} disabled:opacity-40`}>
                  {say(['More', 'التالي'])}
                </button>
              </nav>
            )}
          </>
        )
      )}
      <p className="px-1 text-xs leading-relaxed text-[#9FB0C2]">
        {say([
          'Posts are the members’ own words and opinions, not a fatwa. For a ruling, ask a scholar you trust. Report what is wrong and a moderator will look at it.',
          'المشاركات آراء أصحابها وليست فتوى. للحكم الشرعي اسأل عالمًا تثق به. أبلغ عما تراه خطأ وسيراجعه أحد المشرفين.',
        ])}{' '}
        <Link to="/content-policy" className="underline">
          {say(['Community rules', 'قواعد المجتمع'])}
        </Link>
      </p>
    </div>
  );
}

/** The newest posts beside the Ummah page. */
export function LatestPosts({ open }: { open: (p: Record<string, string>) => void }) {
  const { ar, say } = useSay();
  const { data } = useCommunity<Listing>('/posts?sort=active');
  return (
    <Panel title={say(['Community Discussions', 'نقاشات المجتمع'])} icon={MessagesSquare}>
      <div data-no-translate>
        <ul>
          {data?.posts.slice(0, 4).map((p) => (
            <li key={p.id} className="border-b border-white/8 last:border-0">
              <button type="button" onClick={() => open({ post: p.id })} className="block w-full py-2.5 text-start">
                <span dir="auto" className="line-clamp-2 break-words text-start font-semibold text-white">
                  {p.title}
                </span>
                <span className="block text-xs text-[#9FB0C2]">
                  <bdi>{p.author.name}</bdi> · {ago(p.at, ar)} · {say([`${p.answers} answer${p.answers === 1 ? '' : 's'}`, `الردود: ${p.answers}`])}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {data && !data.posts.length && <p className="text-sm leading-relaxed text-[#D5DCE6]">{say(['Ask a question or start a discussion. Be the first to begin.', 'اطرح سؤالًا أو ابدأ نقاشًا. كن أول من يبدأ.'])}</p>}
        <button type="button" onClick={() => open({ new: '1' })} className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 font-semibold ${GREEN}`}>
          <PenLine className="h-4 w-4" aria-hidden="true" /> {say(['Ask or discuss', 'اسأل أو ناقش'])}
        </button>
      </div>
    </Panel>
  );
}
