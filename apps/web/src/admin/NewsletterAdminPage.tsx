/**
 * Daily Newsletter management: automation status and settings, every issue (preview, edit a section,
 * make again, publish / unpublish, test email, send), subscribers, delivery and automation logs.
 */
import { useEffect, useState, type ReactNode } from 'react';
import {
  CalendarCheck, CheckCircle2, Eye, FileText, Mail, MailCheck, MailX, Pencil, RefreshCw, Send, Settings2, TriangleAlert, UserPlus, Users, X,
} from 'lucide-react';
import { SITE, adminSend, ago, dateTime, num, useAdmin } from './data.ts';
import { BTN_GHOST, BTN_VIOLET, Banner, Empty, INPUT, Loading, Panel, Pill, Stat } from './ui.tsx';

interface Settings { autoGenerate: boolean; autoPublish: boolean; autoSend: boolean; sendTime: string; includeMembers: boolean; includeUnverified: boolean }
interface IssueSummary {
  id: number; date: string; status: 'draft' | 'published' | 'unpublished'; generatedAt: string; publishedAt: string | null; emailStartedAt: string | null;
  emailFinishedAt: string | null; emailSent: number; emailFailed: number; editedAt: string | null; missing: string[]; ayah: string | null;
}
interface Overview {
  today: string;
  settings: Settings;
  verifiedMembers: number;
  unverifiedMembers: number;
  subscribers: { status: string; source: string; count: number }[];
  issues: IssueSummary[];
  runs: { id: number; at: string; kind: string; date: string | null; ok: boolean; message: string }[];
}
type Sec = { ok: true; data: Record<string, unknown>; source: { name: string; url: string } } | { ok: false; message: string };
interface IssueDetail { issue: IssueSummary & { content: Record<string, Sec> & { longDate: string } }; previewHtml: string; subject: string }

const SECTIONS: [string, string][] = [
  ['ayah', 'Quran Ayah'], ['hadith', 'Hadith'], ['dua', 'Dua'], ['dhikr', 'Adhkar'], ['news', 'News'], ['prayer', 'Prayer Times'], ['talk', 'Talk'],
];
const STATUS_LOOK: Record<string, string> = {
  published: 'bg-[#16A34A]/20 text-[#BBF7D0]',
  draft: 'bg-[#D97706]/20 text-[#FDE68A]',
  unpublished: 'bg-white/10 text-[#C9D3EA]',
};

export function NewsletterAdminPage() {
  const { data, error, reload } = useAdmin<Overview>('/newsletter');
  return (
    <>
      <Banner icon={Mail} title="Daily" gold="Newsletter" sub="Made every morning from our own Quran, hadith, dua, adhkar, news, talks and prayer-time sources; published on the website and emailed to confirmed subscribers." />
      {data ? <Body d={data} reload={reload} /> : <Loading error={error} onRetry={reload} />}
    </>
  );
}

function Body({ d, reload }: { d: Overview; reload: () => void }) {
  const [selected, setSelected] = useState<string>(d.issues[0]?.date ?? d.today);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const count = (status: string, source?: string) => d.subscribers.filter((s) => s.status === status && (!source || s.source === source)).reduce((a, s) => a + s.count, 0);
  const today = d.issues.find((i) => i.date === d.today);
  const lastSent = d.issues.find((i) => i.emailFinishedAt);

  async function act(fn: () => Promise<unknown>, ok: string) {
    setMsg(null);
    try {
      await fn();
      setMsg({ ok: true, text: ok });
      reload();
    } catch (e) {
      if (!(e instanceof Error && e.message === 'Cancelled.')) setMsg({ ok: false, text: e instanceof Error ? e.message : 'That did not work.' });
    }
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Users} label="Confirmed Subscribers" value={num(count('confirmed'))} sub={`${count('confirmed', 'account')} members · ${count('confirmed', 'form')} from the form`} tone="green" />
        <Stat icon={Mail} label="Waiting to Confirm" value={num(count('pending'))} sub={`${num(count('unsubscribed'))} unsubscribed`} tone="amber" />
        <Stat icon={CalendarCheck} label="Today’s Issue" value={today ? today.status[0].toUpperCase() + today.status.slice(1) : 'Not made yet'} sub={today ? `${7 - today.missing.length} of 7 sections` : `${d.today} · made automatically`} tone={today?.status === 'published' ? 'teal' : 'slate'} />
        <Stat icon={MailCheck} label="Last Email" value={lastSent ? `${num(lastSent.emailSent)} sent` : 'Not sent yet'} sub={lastSent ? `${lastSent.date}${lastSent.emailFailed ? ` · ${lastSent.emailFailed} failed` : ''}` : `at ${d.settings.sendTime}, each reader’s time`} tone={lastSent?.emailFailed ? 'rose' : 'violet'} />
      </div>

      {msg && (
        <p role="status" className={`rounded-xl border px-4 py-2.5 text-[14.5px] ${msg.ok ? 'border-[#16A34A]/50 bg-[#16A34A]/10 text-[#BBF7D0]' : 'border-[#BE123C]/50 bg-[#BE123C]/10 text-[#FECDD3]'}`}>{msg.text}</p>
      )}

      <div className="grid gap-4 xl:grid-cols-[360px_1fr]">
        <div className="space-y-4">
          <SettingsCard s={d.settings} members={d.verifiedMembers} unverified={d.unverifiedMembers} act={act} />
          <Panel icon={FileText} title="Issues" note={`${d.issues.length}`}>
            {!today && (
              <button type="button" onClick={() => void act(() => adminSend(`/newsletter/issues/${d.today}/generate`, 'POST', {}), `The issue for ${d.today} was made.`).then(() => setSelected(d.today))} className={`${BTN_VIOLET} mb-3 w-full`}>
                <RefreshCw className="h-4 w-4" aria-hidden="true" /> Make today’s issue now
              </button>
            )}
            {d.issues.length ? (
              <ul className="max-h-[520px] space-y-1.5 overflow-y-auto pe-1">
                {d.issues.map((i) => (
                  <li key={i.date}>
                    <button type="button" onClick={() => setSelected(i.date)} className={`w-full rounded-xl border px-3 py-2 text-start ${selected === i.date ? 'border-[#A78BFA] bg-[#7C3AED]/15' : 'border-white/10 hover:border-white/30'}`}>
                      <span className="flex items-center gap-2">
                        <span className="flex-1 text-[14.5px] font-semibold text-white">{i.date}</span>
                        <span className={`rounded-md px-1.5 py-0.5 text-[12px] ${STATUS_LOOK[i.status]}`}>{i.status}</span>
                      </span>
                      <span className="block truncate text-[12.5px] text-[#9AA8C7]">
                        {i.ayah ?? 'no ayah'} · {i.emailFinishedAt ? `${i.emailSent} emailed` : 'not emailed'}
                        {i.missing.length ? ` · missing ${i.missing.join(', ')}` : ''}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No issues yet. The first one is made automatically the next time the job runs (every 10 minutes).</Empty>
            )}
          </Panel>
        </div>
        <IssuePanel key={selected} date={selected} act={act} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
        <Subscribers act={act} />
        <Panel icon={Settings2} title="Automation Log" note="latest 60">
          {d.runs.length ? (
            <ul className="max-h-[440px] space-y-2 overflow-y-auto pe-1">
              {d.runs.map((r) => (
                <li key={r.id} className="flex gap-2.5 text-[13.5px]">
                  {r.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4ADE80]" aria-hidden="true" /> : <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#FBBF24]" aria-hidden="true" />}
                  <span className="min-w-0 flex-1 text-[#D6DEF0]">
                    <span className="font-semibold capitalize text-white">{r.kind}</span>
                    {r.date && <span className="text-[#9AA8C7]"> · {r.date}</span>} — {r.message}
                  </span>
                  <span className="shrink-0 text-[12px] text-[#9AA8C7]">{ago(r.at)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Nothing has run yet.</Empty>
          )}
        </Panel>
      </div>
    </>
  );
}

function Toggle({ on, onChange, label, sub }: { on: boolean; onChange: (v: boolean) => void; label: string; sub: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 py-1.5">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-4 w-4 accent-[#7C3AED]" />
      <span>
        <span className="block text-[14.5px] font-semibold text-white">{label}</span>
        <span className="block text-[12.5px] text-[#9AA8C7]">{sub}</span>
      </span>
    </label>
  );
}

function SettingsCard({ s, members, unverified, act }: { s: Settings; members: number; unverified: number; act: (fn: () => Promise<unknown>, ok: string) => Promise<void> }) {
  const [f, setF] = useState(s);
  const changed = JSON.stringify(f) !== JSON.stringify(s);
  return (
    <Panel icon={Settings2} title="Automation">
      <Toggle on={f.autoGenerate} onChange={(v) => setF({ ...f, autoGenerate: v })} label="Make each day’s issue" sub="Every morning after midnight, Qatar time" />
      <Toggle on={f.autoPublish} onChange={(v) => setF({ ...f, autoPublish: v })} label="Publish it on the website" sub="Off: it waits as a draft for you to check" />
      <Toggle on={f.autoSend} onChange={(v) => setF({ ...f, autoSend: v })} label="Email it to subscribers" sub="Only published issues are emailed" />
      <label className="flex items-center gap-3 py-1.5 text-[14px] text-[#D6DEF0]">
        Send at
        <input type="time" value={f.sendTime} onChange={(e) => setF({ ...f, sendTime: e.target.value })} className={`${INPUT} h-9 w-[7.5rem]`} />
        each reader’s own time
      </label>
      <Toggle on={f.includeMembers} onChange={(v) => setF({ ...f, includeMembers: v })} label="Include registered members" sub={`${members} member${members === 1 ? '' : 's'} with a verified email; each email has a one-tap unsubscribe`} />
      <Toggle on={f.includeUnverified} onChange={(v) => setF({ ...f, includeUnverified: v })} label="Include unverified members" sub={`${unverified} member${unverified === 1 ? '' : 's'} who have not confirmed their email address`} />
      <button type="button" disabled={!changed} onClick={() => void act(() => adminSend('/newsletter/settings', 'PUT', f), 'Automation settings saved.')} className={`${BTN_VIOLET} mt-2 w-full`}>
        Save
      </button>
    </Panel>
  );
}

function IssuePanel({ date, act }: { date: string; act: (fn: () => Promise<unknown>, ok: string) => Promise<void> }) {
  const { data, error, reload } = useAdmin<IssueDetail>(`/newsletter/issues/${date}`);
  const [tab, setTab] = useState<'preview' | 'edit' | 'sends'>('preview');
  const run = (fn: () => Promise<unknown>, ok: string) => act(fn, ok).then(reload);
  if (!data)
    return (
      <Panel icon={Eye} title={`Issue ${date}`}>
        {error && /no issue/i.test(error) ? (
          <div className="space-y-3">
            <p className="text-[14.5px] text-[#C9D3EA]">There is no issue for this date yet.</p>
            <button type="button" onClick={() => void run(() => adminSend(`/newsletter/issues/${date}/generate`, 'POST', {}), `The issue for ${date} was made.`)} className={BTN_VIOLET}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" /> Make it now
            </button>
          </div>
        ) : (
          <Loading error={error} onRetry={reload} />
        )}
      </Panel>
    );
  const i = data.issue;
  return (
    <Panel
      icon={Eye}
      title={`Issue ${i.date}`}
      note={i.status}
      right={
        <a href={`${SITE}/daily-newsletter/${i.date}`} target="_blank" rel="noreferrer" className={`${BTN_GHOST} h-9`}>
          Open on the website
        </a>
      }
    >
      <div className="mb-3 flex flex-wrap gap-2">
        {i.status !== 'published' ? (
          <button type="button" onClick={() => void run(() => adminSend(`/newsletter/issues/${i.date}/status`, 'POST', { status: 'published' }), `${i.date} is published.`)} className={`${BTN_VIOLET} h-9`}>
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Publish
          </button>
        ) : (
          <button type="button" onClick={() => void run(() => adminSend(`/newsletter/issues/${i.date}/status`, 'POST', { status: 'unpublished' }), `${i.date} is no longer on the website.`)} className={`${BTN_GHOST} h-9`}>
            <MailX className="h-4 w-4" aria-hidden="true" /> Unpublish
          </button>
        )}
        <button
          type="button"
          onClick={() => window.confirm(`Make the ${i.date} issue again from the sources? Your edits to it will be replaced.`) && void run(() => adminSend(`/newsletter/issues/${i.date}/generate`, 'POST', { replace: true }), `${i.date} was made again.`)}
          className={`${BTN_GHOST} h-9`}
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" /> Make again
        </button>
        <button type="button" onClick={() => void run(() => adminSend<{ to: string }>(`/newsletter/issues/${i.date}/test`, 'POST', {}), 'A test copy was sent to your email.')} className={`${BTN_GHOST} h-9`}>
          <Mail className="h-4 w-4" aria-hidden="true" /> Send me a test
        </button>
        <button
          type="button"
          disabled={i.status !== 'published'}
          title={i.status !== 'published' ? 'Publish it first' : undefined}
          onClick={() =>
            window.confirm(`Email the ${i.date} issue to every confirmed subscriber who has not received it yet?`) &&
            void run(() => adminSend<{ sent: number; failed: number }>(`/newsletter/issues/${i.date}/send`, 'POST', {}, `Email the ${i.date} newsletter to all subscribers.`), 'Sending finished. The numbers are in Delivery.')
          }
          className={`${BTN_VIOLET} h-9`}
        >
          <Send className="h-4 w-4" aria-hidden="true" /> Send to subscribers
        </button>
      </div>
      <p className="mb-3 text-[13px] text-[#9AA8C7]">
        Made {dateTime(i.generatedAt)}{i.editedAt ? ` · edited ${ago(i.editedAt)}` : ''} · {i.emailFinishedAt ? `emailed to ${i.emailSent}${i.emailFailed ? ` (${i.emailFailed} failed)` : ''}` : 'not emailed yet'}
        {i.missing.length > 0 && <span className="text-[#FDE68A]"> · not available: {i.missing.join(', ')}</span>}
      </p>
      <div className="mb-3 flex gap-2">
        <Pill on={tab === 'preview'} onClick={() => setTab('preview')}>Preview</Pill>
        <Pill on={tab === 'edit'} onClick={() => setTab('edit')}>Edit sections</Pill>
        <Pill on={tab === 'sends'} onClick={() => setTab('sends')}>Delivery</Pill>
      </div>
      {tab === 'preview' && (
        <>
          <p className="mb-2 text-[13.5px] text-[#C9D3EA]">Email subject: <span className="text-white">{data.subject}</span></p>
          <iframe title="Newsletter preview" sandbox="allow-popups" srcDoc={data.previewHtml} className="h-[900px] w-full rounded-xl border border-white/10 bg-[#EDE5D3]" />
        </>
      )}
      {tab === 'edit' && <EditSections detail={data} onSaved={reload} act={act} />}
      {tab === 'sends' && <Sends date={i.date} />}
    </Panel>
  );
}

const FIELDS: Record<string, [string, string, 'text' | 'area' | 'number'][]> = {
  hadith: [['arabic', 'Arabic', 'area'], ['english', 'English', 'area'], ['attribution', 'Reference (collection and number)', 'text'], ['grade', 'Grade (as given by the source)', 'text'], ['title', 'Short title', 'text'], ['link', 'Link', 'text']],
  dua: [['title', 'Title', 'text'], ['arabic', 'Arabic', 'area'], ['transliteration', 'Transliteration', 'area'], ['translation', 'Translation', 'area'], ['reference', 'Reference', 'text'], ['repeat', 'Repeat', 'number'], ['link', 'Link', 'text']],
  dhikr: [['chapter', 'Chapter', 'text'], ['reference', 'Reference (book and number)', 'text'], ['arabic', 'Arabic', 'area'], ['transliteration', 'Transliteration', 'area'], ['translation', 'Translation', 'area'], ['repeat', 'Repeat', 'number'], ['link', 'Link', 'text']],
  talk: [['id', 'YouTube video id (11 characters)', 'text'], ['title', 'Title', 'text'], ['speaker', 'Speaker', 'text'], ['text', 'Short description', 'area'], ['date', 'Date (YYYY-MM-DD)', 'text']],
};

function EditSections({ detail, onSaved, act }: { detail: IssueDetail; onSaved: () => void; act: (fn: () => Promise<unknown>, ok: string) => Promise<void> }) {
  const [open, setOpen] = useState<string | null>(null);
  const c = detail.issue.content;
  return (
    <ul className="divide-y divide-white/10">
      {SECTIONS.map(([key, label]) => {
        const s = c[key];
        return (
          <li key={key} className="py-3">
            <div className="flex flex-wrap items-center gap-2">
              {s?.ok ? <CheckCircle2 className="h-4 w-4 text-[#4ADE80]" aria-hidden="true" /> : <TriangleAlert className="h-4 w-4 text-[#FBBF24]" aria-hidden="true" />}
              <span className="flex-1 text-[15px] font-semibold text-white">{label}</span>
              <span className="max-w-[55%] truncate text-[12.5px] text-[#9AA8C7]">{s?.ok ? s.source.name : s?.message}</span>
              <button type="button" onClick={() => setOpen(open === key ? null : key)} className={`${BTN_GHOST} h-8 px-3 text-[13px]`}>
                {open === key ? <X className="h-4 w-4" /> : <Pencil className="h-4 w-4" />} {open === key ? 'Close' : 'Edit'}
              </button>
            </div>
            {open === key && <SectionForm date={detail.issue.date} name={key} s={s} done={() => (setOpen(null), onSaved())} act={act} />}
          </li>
        );
      })}
    </ul>
  );
}

function SectionForm({ date, name, s, done, act }: { date: string; name: string; s: Sec; done: () => void; act: (fn: () => Promise<unknown>, ok: string) => Promise<void> }) {
  const initial = s?.ok ? s.data : {};
  const [vals, setVals] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(initial).map(([k, v]) => [k, String(v ?? '')])));
  const [src, setSrc] = useState(s?.ok ? s.source : { name: '', url: '' });
  const [offMsg, setOffMsg] = useState(s && !s.ok ? s.message : 'This section is not available today.');
  const path = `/newsletter/issues/${date}/sections/${name}`;
  const save = (body: unknown, ok: string) => void act(() => adminSend(path, 'PUT', body), ok).then(done);
  const box = 'mt-3 space-y-2.5 rounded-xl border border-white/10 bg-white/[0.02] p-3';

  const off = (
    <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-2.5">
      <input value={offMsg} onChange={(e) => setOffMsg(e.target.value)} aria-label="Message shown instead" className={`${INPUT} h-9 min-w-0 flex-1`} />
      <button type="button" onClick={() => save({ off: true, message: offMsg }, 'The section now shows the message.')} className={`${BTN_GHOST} h-9`}>
        Show this message instead
      </button>
    </div>
  );

  if (name === 'ayah')
    return (
      <div className={box}>
        <p className="text-[13px] text-[#9AA8C7]">Choose the ayah by reference. Its Arabic text and translation are read from the verified edition; they cannot be typed here.</p>
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Surah"><input type="number" min={1} max={114} value={vals.surah ?? ''} onChange={(e) => setVals({ ...vals, surah: e.target.value })} className={`${INPUT} h-9 w-24`} /></Field>
          <Field label="Ayah"><input type="number" min={1} max={286} value={vals.ayah ?? ''} onChange={(e) => setVals({ ...vals, ayah: e.target.value })} className={`${INPUT} h-9 w-24`} /></Field>
          <button type="button" onClick={() => save({ data: { surah: vals.surah, ayah: vals.ayah } }, 'The ayah was changed.')} className={`${BTN_VIOLET} h-9`}>Use this ayah</button>
        </div>
        {off}
      </div>
    );
  if (name === 'news' || name === 'prayer')
    return (
      <div className={box}>
        <p className="text-[13px] text-[#9AA8C7]">{name === 'news' ? 'News comes from the publishers’ feeds; “Make again” takes the latest headlines. Single headlines can be hidden in Content Management.' : 'Prayer times are calculated for Doha (Qatar method) and cannot be typed by hand.'}</p>
        {off}
      </div>
    );
  return (
    <div className={box}>
      {FIELDS[name].map(([k, label, kind]) => (
        <Field key={k} label={label}>
          {kind === 'area' ? (
            <textarea dir={k === 'arabic' ? 'rtl' : undefined} rows={k === 'arabic' ? 3 : 2} value={vals[k] ?? ''} onChange={(e) => setVals({ ...vals, [k]: e.target.value })} className={`${INPUT} h-auto w-full py-2 ${k === 'arabic' ? 'font-quran text-[18px]' : ''}`} />
          ) : (
            <input type={kind === 'number' ? 'number' : 'text'} value={vals[k] ?? ''} onChange={(e) => setVals({ ...vals, [k]: e.target.value })} className={`${INPUT} h-9 w-full`} />
          )}
        </Field>
      ))}
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Source name (required)"><input value={src.name} onChange={(e) => setSrc({ ...src, name: e.target.value })} className={`${INPUT} h-9 w-full`} /></Field>
        <Field label="Source link (required)"><input value={src.url} onChange={(e) => setSrc({ ...src, url: e.target.value })} className={`${INPUT} h-9 w-full`} /></Field>
      </div>
      <p className="text-[12.5px] text-[#FDE68A]">Copy the text exactly from the cited source. Never write or change hadith, dua or dhikr wording yourself.</p>
      <button type="button" onClick={() => save({ data: vals, source: src }, 'The section was saved.')} className={`${BTN_VIOLET} h-9`}>Save section</button>
      {off}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1 text-[13px] text-[#C9D3EA]">
      <span>{label}</span>
      {children}
    </label>
  );
}

function Sends({ date }: { date: string }) {
  const { data, error, reload } = useAdmin<{ items: { email: string; status: string; error: string | null; attempts: number; at: string }[] }>(`/newsletter/issues/${date}/sends`);
  if (!data) return <Loading error={error} onRetry={reload} />;
  if (!data.items.length) return <Empty>Not emailed yet.</Empty>;
  return (
    <ul className="max-h-[520px] divide-y divide-white/10 overflow-y-auto">
      {data.items.map((s) => (
        <li key={s.email} className="flex items-center gap-2 py-2 text-[13.5px]">
          {s.status === 'sent' ? <MailCheck className="h-4 w-4 text-[#4ADE80]" aria-hidden="true" /> : <MailX className="h-4 w-4 text-[#FB7185]" aria-hidden="true" />}
          <span className="min-w-0 flex-1 truncate text-white">{s.email}</span>
          <span className="text-[#9AA8C7]">{s.status === 'sent' ? 'sent' : `failed (${s.attempts} tries)`} · {ago(s.at)}</span>
        </li>
      ))}
    </ul>
  );
}

function Subscribers({ act }: { act: (fn: () => Promise<unknown>, ok: string) => Promise<void> }) {
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    const t = window.setTimeout(() => setQuery(q.trim()), 300);
    return () => window.clearTimeout(t);
  }, [q]);
  const { data, error, reload } = useAdmin<{ items: { id: number; email: string; source: string; status: string; lang: string; place: string | null; createdAt: string; lastSent: string | null }[] }>(
    `/newsletter/subscribers?${new URLSearchParams({ ...(status ? { status } : {}), ...(query ? { q: query } : {}) })}`,
  );
  const [invite, setInvite] = useState('');
  const run = (fn: () => Promise<unknown>, ok: string) => act(fn, ok).then(reload);
  return (
    <Panel icon={Users} title="Subscribers" note={data ? `${data.items.length}${data.items.length === 500 ? '+' : ''}` : undefined}>
      <div className="mb-3 flex flex-wrap gap-2">
        {['', 'confirmed', 'pending', 'unsubscribed'].map((s) => (
          <Pill key={s} on={status === s} onClick={() => setStatus(s)}>{s ? s[0].toUpperCase() + s.slice(1) : 'All'}</Pill>
        ))}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search email…" aria-label="Search subscribers" className={`${INPUT} h-9 min-w-0 flex-1`} />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(() => adminSend('/newsletter/subscribers', 'POST', { email: invite }), `A confirmation email was sent to ${invite}. They are added once they confirm.`).then(() => setInvite(''));
        }}
        className="mb-3 flex gap-2"
      >
        <input type="email" required value={invite} onChange={(e) => setInvite(e.target.value)} placeholder="Invite an email address" aria-label="Invite an email address" className={`${INPUT} h-9 min-w-0 flex-1`} />
        <button type="submit" className={`${BTN_VIOLET} h-9`}><UserPlus className="h-4 w-4" aria-hidden="true" /> Invite</button>
      </form>
      {data ? (
        data.items.length ? (
          <ul className="max-h-[420px] divide-y divide-white/10 overflow-y-auto pe-1">
            {data.items.map((s) => (
              <li key={s.id} className="flex items-center gap-2 py-2 text-[13.5px]">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-white">{s.email}</span>
                  <span className="text-[12px] text-[#9AA8C7]">{s.status} · {s.source === 'account' ? 'member' : s.source} · {s.lang.toUpperCase()}{s.place ? ` · ${s.place}` : ''} · {s.lastSent ? `last sent ${s.lastSent}` : `added ${ago(s.createdAt)}`}</span>
                </span>
                {s.status !== 'unsubscribed' && (
                  <button type="button" onClick={() => window.confirm(`Stop sending the newsletter to ${s.email}?`) && void run(() => adminSend(`/newsletter/subscribers/${s.id}`, 'DELETE'), `${s.email} will not receive it any more.`)} className={`${BTN_GHOST} h-8 px-3 text-[13px]`}>
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No subscribers here.</Empty>
        )
      ) : (
        <Loading error={error} onRetry={reload} />
      )}
    </Panel>
  );
}

