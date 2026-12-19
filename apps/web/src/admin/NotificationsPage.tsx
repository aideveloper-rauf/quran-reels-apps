/** Notifications & Email (design "Notifications Dashboard"): delivery, the site's emails, mail settings and the delivery log. */
import { useMemo, useState } from 'react';
import {
  Bell, BellRing, Check, CircleAlert, Mail, MailCheck, MailX, Megaphone, Pencil, Plug, Search, Send, Server, Smartphone, Users, X, type LucideIcon,
} from 'lucide-react';
import { adminSend, ago, change, dateTime, num, useAdmin } from './data.ts';
import { BTN_GHOST, BTN_VIOLET, Banner, Empty, INPUT, Lines, Loading, Panel, Pill, Ring, Stat } from './ui.tsx';

interface Smtp { enabled: boolean; host: string; port: number; encryption: string; username: string; fromEmail: string; fromName: string; viaApi: boolean; hasPassword: boolean; updatedAt: string | null }
interface Template { key: string; name: string; subject: string; when: string; intro: string; action: string; footer: string; sent: number; lastAt: string | null }
interface Notify {
  appName: string;
  totals: { total: number; sent: number; failed: number; last30: number; prev30: number; lastAt: string | null };
  days: { date: string; sent: number; failed: number }[];
  logs: { id: string; to: string; subject: string; status: string; error: string | null; at: string }[];
  smtp: Smtp;
  templates: Template[];
  tests: { sent: number; lastAt: string | null };
  communityMembers: number;
}

const short = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export function NotificationsPage() {
  const { data, error, reload } = useAdmin<Notify>('/notifications');
  return (
    <>
      <Banner icon={Mail} title="Notifications &" gold="Email" sub="The emails Quran Studio sends, whether they arrive, the mail settings and the community notifications." />
      {data ? <Body d={data} reload={reload} /> : <Loading error={error} onRetry={reload} />}
    </>
  );
}

function Body({ d, reload }: { d: Notify; reload: () => void }) {
  const t = d.totals;
  const days: { date: string; sent: number; failed: number }[] = [];
  const map = new Map(d.days.map((x) => [x.date, x]));
  for (let i = 29; i >= 0; i--) {
    const k = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
    days.push(map.get(k) ?? { date: k, sent: 0, failed: 0 });
  }
  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <Stat icon={MailCheck} label="Emails Delivered" value={num(t.sent)} sub="handed to the mail service" tone="green" />
        <Stat icon={MailX} label="Failed" value={num(t.failed)} sub={t.total ? `${((t.failed / t.total) * 100).toFixed(1)}% of all` : 'none'} tone="rose" />
        <Stat icon={Mail} label="Last 30 Days" value={num(t.last30)} trend={change(t.last30, t.prev30)} sub="emails" tone="violet" />
        <Stat icon={Server} label="Mail Service" value={d.smtp.enabled ? 'Connected' : 'Off'} sub={d.smtp.enabled ? (d.smtp.viaApi ? 'Brevo (secure web link)' : d.smtp.host) : 'emails are not sent'} tone={d.smtp.enabled ? 'teal' : 'amber'} />
        <Stat icon={Users} label="Ummah Members" value={num(d.communityMembers)} sub="get in-app notifications" tone="blue" />
        <Stat icon={Smartphone} label="Push Notifications" value="Not built" sub="needs your decision" tone="slate" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[440px_1fr]">
        <SmtpCard smtp={d.smtp} reload={reload} />
        <Panel icon={MailCheck} title="Email Delivery" note="last 30 days">
          {days.some((x) => x.sent || x.failed) ? (
            <>
              <Lines
                height={250}
                labels={days.map((x) => short(x.date))}
                series={[
                  { name: 'Delivered', color: '#22C55E', values: days.map((x) => x.sent) },
                  { name: 'Failed', color: '#FB7185', values: days.map((x) => x.failed) },
                ]}
              />
              <p className="mt-2 flex flex-wrap gap-5 text-[13.5px] text-[#C9D3EA]">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#22C55E]" /> Delivered
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#FB7185]" /> Failed
                </span>
                {t.lastAt && <span className="ms-auto">Last email {ago(t.lastAt)}</span>}
              </p>
            </>
          ) : (
            <Empty>No emails in the last 30 days.</Empty>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        <Panel icon={BellRing} title="Notification Channels">
          <ul className="space-y-3">
            <Channel icon={Mail} name="Email" what="Account emails: verification and password reset" on={d.smtp.enabled} state={d.smtp.enabled ? 'On' : 'Off'} />
            <Channel icon={Bell} name="In-app (Ummah)" what="Answers, best-answer marks and moderation news for members" on state="On" />
            <Channel icon={Smartphone} name="Push" what="Phone and browser alerts: not built yet" on={false} state="Not built" />
          </ul>
        </Panel>
        <Templates d={d} />
        <Panel icon={Megaphone} title="Messages to Many People" className="lg:col-span-2 2xl:col-span-1">
          <p className="text-[14.5px] leading-relaxed text-[#DCE3F2]">
            Sending one message to all users (news, a new feature, Ramadan reminders) is not built yet. Before it is, three things need your decision:
          </p>
          <ul className="mt-3 space-y-2 text-[14px] text-[#C9D3EA]">
            {[
              'Who may receive it: only people who said yes to news, as the law in many countries requires.',
              'An unsubscribe link in every message, and a page to manage it.',
              'Whether to use email, push notifications, or both.',
            ].map((x) => (
              <li key={x} className="flex gap-2">
                <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#FBBF24]" aria-hidden="true" /> {x}
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <Logs d={d} />
        <Panel icon={Send} title="Delivery">
          <div className="flex flex-col items-center gap-4">
            <Ring
              parts={[
                { value: t.sent, color: '#22C55E' },
                { value: t.failed, color: '#FB7185' },
              ]}
              center={num(t.total)}
              sub="emails in all"
            />
            <ul className="w-full space-y-2 text-[14.5px]">
              {(
                [
                  ['Delivered', t.sent, '#22C55E'],
                  ['Failed', t.failed, '#FB7185'],
                  ['Test emails', d.tests.sent, '#A78BFA'],
                ] as [string, number, string][]
              ).map(([l, v, c]) => (
                <li key={l} className="flex items-center gap-2 text-white">
                  <span className="h-3 w-3 rounded-full" style={{ background: c }} />
                  <span className="flex-1">{l}</span>
                  <span className="tabular-nums">{num(v)}</span>
                </li>
              ))}
            </ul>
            <p className="text-[12.5px] leading-relaxed text-[#9AA8C7]">
              "Delivered" means the mail service accepted it. Opens and clicks are not tracked: the emails carry no tracking pictures or links.
            </p>
          </div>
        </Panel>
      </div>
    </>
  );
}

function Channel({ icon: Icon, name, what, on, state }: { icon: LucideIcon; name: string; what: string; on: boolean; state: string }) {
  return (
    <li className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3">
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${on ? 'bg-[#15803D]/30 text-[#4ADE80]' : 'bg-white/8 text-[#9AA8C7]'}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-white">{name}</span>
        <span className="text-[13px] text-[#9AA8C7]">{what}</span>
      </span>
      <span className={`inline-flex h-6 shrink-0 items-center rounded-md px-2.5 text-[12.5px] font-semibold ${on ? 'bg-[#15803D] text-white' : 'bg-white/10 text-[#C9D3EA]'}`}>{state}</span>
    </li>
  );
}

function Templates({ d }: { d: Notify }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Panel icon={Mail} title="Emails the Site Sends" note={`${d.templates.length}`}>
      <ul className="space-y-2.5">
        {d.templates.map((x) => (
          <li key={x.key} className="rounded-xl border border-white/10 bg-white/[0.02]">
            <button type="button" onClick={() => setOpen(open === x.key ? null : x.key)} aria-expanded={open === x.key} className="flex w-full items-center gap-3 p-3 text-start">
              <Mail className="h-5 w-5 shrink-0 text-[#A5B4FC]" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-white">{x.name}</span>
                <span className="text-[13px] text-[#9AA8C7]">
                  {num(x.sent)} sent{x.lastAt ? `, last ${ago(x.lastAt)}` : ''}
                </span>
              </span>
              <span className="inline-flex h-6 items-center rounded-md bg-[#15803D] px-2.5 text-[12.5px] font-semibold text-white">Active</span>
            </button>
            {open === x.key && (
              <div className="space-y-2 border-t border-white/10 p-3 text-[13.5px]">
                <p className="text-[#9AA8C7]">{x.when}</p>
                <div className="rounded-lg bg-[#F8FAFC] p-3 text-[#1E293B]">
                  <p className="font-semibold">{x.subject}</p>
                  <p className="mt-2">Assalamu alaikum,</p>
                  <p className="mt-1">{x.intro}</p>
                  <span className="mt-2 inline-block rounded-md bg-[#15803D] px-3 py-1.5 text-[13px] font-semibold text-white">{x.action}</span>
                  <p className="mt-2 text-[12.5px] text-[#64748B]">{x.footer}</p>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[12.5px] text-[#9AA8C7]">The texts are part of the site and change with an update; editing them here can come later.</p>
    </Panel>
  );
}

function Logs({ d }: { d: Notify }) {
  const [q, setQ] = useState('');
  const [st, setSt] = useState<'' | 'sent' | 'failed'>('');
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return d.logs.filter((l) => (!st || l.status === st) && (!n || `${l.to} ${l.subject}`.toLowerCase().includes(n)));
  }, [d.logs, q, st]);
  return (
    <Panel icon={Mail} title="Email Log" note="latest 100">
      <div className="mb-3 flex flex-wrap gap-2">
        <label className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA8C7]" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search address or subject…" aria-label="Search the email log" className={`${INPUT} w-full ps-9`} />
        </label>
        {(
          [
            ['', 'All'],
            ['sent', 'Delivered'],
            ['failed', 'Failed'],
          ] as ['' | 'sent' | 'failed', string][]
        ).map(([k, l]) => (
          <Pill key={k} on={st === k} onClick={() => setSt(k)}>
            {l}
          </Pill>
        ))}
      </div>
      {shown.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-[14.5px]">
            <thead>
              <tr className="border-b border-white/10 text-[13.5px] text-[#C9D3EA]">
                {['Subject', 'To', 'Status', 'Time'].map((h) => (
                  <th key={h} scope="col" className="px-2 py-2.5 text-start font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((l) => (
                <tr key={l.id} className="border-b border-white/6 align-top">
                  <td className="px-2 py-2.5 text-white">
                    {l.subject}
                    {l.error && <span className="block text-[12.5px] text-[#FDA4AF]">{l.error}</span>}
                  </td>
                  <td className="px-2 py-2.5 text-[#C9D3EA]">{l.to}</td>
                  <td className="px-2 py-2.5">
                    {l.status === 'sent' ? (
                      <span className="inline-flex h-6 items-center gap-1 rounded-md bg-[#15803D] px-2.5 text-[12.5px] font-semibold text-white">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" /> Delivered
                      </span>
                    ) : (
                      <span className="inline-flex h-6 items-center rounded-md bg-[#BE123C] px-2.5 text-[12.5px] font-semibold text-white">Failed</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-[#C9D3EA]">{dateTime(l.at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No emails match.</Empty>
      )}
    </Panel>
  );
}

function SmtpCard({ smtp, reload }: { smtp: Smtp; reload: () => void }) {
  const [edit, setEdit] = useState(false);
  const [f, setF] = useState({ ...smtp, password: '' });
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (k: keyof typeof f, v: string | number | boolean) => setF((x) => ({ ...x, [k]: v }));

  async function save() {
    setBusy('save');
    setMsg(null);
    try {
      const value = { enabled: f.enabled, host: f.host.trim(), port: Number(f.port), encryption: f.encryption, username: f.username.trim(), fromEmail: f.fromEmail.trim(), fromName: f.fromName.trim() };
      await adminSend('/settings/smtp', 'PUT', { value, secrets: f.password ? { password: f.password } : {} });
      setMsg({ ok: true, text: 'Mail settings saved.' });
      setEdit(false);
      reload();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Could not save.' });
    } finally {
      setBusy(null);
    }
  }
  async function testConnection() {
    setBusy('conn');
    setMsg(null);
    try {
      const r = await adminSend<{ connected: boolean; errorMessage: string | null }>('/settings/smtp/test', 'POST', { host: smtp.host, port: smtp.viaApi ? 443 : smtp.port });
      setMsg(r.connected ? { ok: true, text: `The mail server ${smtp.host} answers.` } : { ok: false, text: r.errorMessage ?? 'No answer from the mail server.' });
      reload();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Test failed.' });
    } finally {
      setBusy(null);
    }
  }
  async function testEmail() {
    setBusy('mail');
    setMsg(null);
    try {
      const r = await adminSend<{ sent: boolean; to: string }>('/notifications/test-email', 'POST', {});
      setMsg(r.sent ? { ok: true, text: `Test email sent to ${r.to}. Check that inbox (and spam).` } : { ok: false, text: 'The test email could not be sent. See the log below.' });
      reload();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Test failed.' });
    } finally {
      setBusy(null);
    }
  }

  return (
    <Panel
      icon={Server}
      title="Mail Settings"
      right={
        !edit && (
          <button type="button" onClick={() => (setF({ ...smtp, password: '' }), setEdit(true))} className={`${BTN_GHOST} h-9`}>
            <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
          </button>
        )
      }
    >
      {!edit ? (
        <>
          <div className="mb-3 flex items-center gap-3">
            <span className={`flex h-14 w-14 items-center justify-center rounded-2xl ${smtp.enabled ? 'bg-gradient-to-b from-[#0284C7] to-[#0C4A6E]' : 'bg-white/10'} text-white`}>
              <Mail className="h-7 w-7" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-[17px] font-semibold text-white">{smtp.host || 'Not set up'}</span>
              <span className={`inline-flex h-6 items-center gap-1 rounded-md px-2.5 text-[12.5px] font-semibold text-white ${smtp.enabled ? 'bg-[#15803D]' : 'bg-[#B45309]'}`}>
                {smtp.enabled ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <X className="h-3.5 w-3.5" aria-hidden="true" />} {smtp.enabled ? 'On' : 'Off'}
              </span>
            </span>
          </div>
          <dl className="space-y-1.5 text-[14px]">
            {(
              [
                ['Sends as', smtp.fromName ? `${smtp.fromName} <${smtp.fromEmail}>` : smtp.fromEmail || '—'],
                ['Connection', smtp.viaApi ? 'Brevo secure web link (HTTPS)' : `Port ${smtp.port}, ${smtp.encryption}`],
                ['User name', smtp.username || '—'],
                ['Password / key', smtp.hasPassword ? 'saved (hidden)' : 'not saved'],
                ['Last changed', smtp.updatedAt ? ago(smtp.updatedAt) : '—'],
              ] as [string, string][]
            ).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-white/6 pb-1.5">
                <dt className="shrink-0 text-[#9AA8C7]">{k}</dt>
                <dd className="min-w-0 break-all text-end text-white">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button type="button" disabled={!smtp.host || busy !== null} onClick={() => void testConnection()} className={BTN_GHOST}>
              <Plug className="h-4 w-4" aria-hidden="true" /> {busy === 'conn' ? 'Testing…' : 'Test connection'}
            </button>
            <button type="button" disabled={!smtp.enabled || busy !== null} onClick={() => void testEmail()} className={BTN_VIOLET}>
              <Send className="h-4 w-4" aria-hidden="true" /> {busy === 'mail' ? 'Sending…' : 'Send test email'}
            </button>
          </div>
          <p className="mt-2 text-[12.5px] text-[#9AA8C7]">The test email goes to your own address only.</p>
        </>
      ) : (
        <form
          className="space-y-2.5 text-[14px]"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <label className="flex items-center gap-2 text-white">
            <input type="checkbox" checked={f.enabled} onChange={(e) => set('enabled', e.target.checked)} className="h-4 w-4 accent-[#7C3AED]" /> Send emails
          </label>
          {(
            [
              ['host', 'Mail server', 'smtp.example.com or api.brevo.com'],
              ['fromName', 'Sender name', 'Quran Studio'],
              ['fromEmail', 'Sender address', 'noreply@quranstudio.org'],
              ['username', 'User name', ''],
            ] as [keyof typeof f, string, string][]
          ).map(([k, l, ph]) => (
            <label key={k} className="block">
              <span className="mb-1 block text-[#C9D3EA]">{l}</span>
              <input value={String(f[k])} onChange={(e) => set(k, e.target.value)} placeholder={ph} className={`${INPUT} w-full`} />
            </label>
          ))}
          <div className="grid grid-cols-2 gap-2">
            <label className="block">
              <span className="mb-1 block text-[#C9D3EA]">Port</span>
              <input type="number" min={1} max={65535} value={f.port} onChange={(e) => set('port', Number(e.target.value))} className={`${INPUT} w-full`} />
            </label>
            <label className="block">
              <span className="mb-1 block text-[#C9D3EA]">Security</span>
              <select value={f.encryption} onChange={(e) => set('encryption', e.target.value)} className={`${INPUT} w-full`}>
                <option value="TLS">TLS</option>
                <option value="SSL">SSL</option>
                <option value="NONE">None</option>
              </select>
            </label>
          </div>
          <label className="block">
            <span className="mb-1 block text-[#C9D3EA]">Password or API key</span>
            <input type="password" autoComplete="new-password" value={f.password} onChange={(e) => set('password', e.target.value)} placeholder={smtp.hasPassword ? 'Leave empty to keep the saved one' : ''} className={`${INPUT} w-full`} />
          </label>
          <div className="flex gap-2 pt-1">
            <button type="submit" disabled={busy !== null || !f.host.trim()} className={`${BTN_VIOLET} flex-1`}>
              {busy === 'save' ? 'Saving…' : 'Save'}
            </button>
            <button type="button" onClick={() => setEdit(false)} className={BTN_GHOST}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {msg && (
        <p role="status" className={`mt-3 text-[13.5px] ${msg.ok ? 'text-[#86EFAC]' : 'text-[#FDA4AF]'}`}>
          {msg.text}
        </p>
      )}
    </Panel>
  );
}
