/**
 * Email (mail server): mailboxes, addresses that forward (aliases), the mail services, the
 * deliverability check and the links to the inbox apps. Sending settings stay in Notifications.
 */
import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  AtSign, CheckCircle2, ExternalLink, Inbox, KeyRound, Mail, MailPlus, Pencil, Power, Server, ShieldCheck, Trash2, TriangleAlert, X,
} from 'lucide-react';
import { adminSend, ago, bytes, useAdmin } from './data.ts';
import { BTN_GHOST, BTN_VIOLET, Banner, Empty, INPUT, Loading, PANEL, Panel, Stat } from './ui.tsx';

interface Mailbox { address: string; name: string; quotaBytes: number; usedBytes: number | null; active: boolean; created: string; modified: string }
interface Alias { address: string; goto: string[]; active: boolean; required: boolean; created: string; modified: string }
interface MailData {
  domains: { domain: string; description: string; active: boolean }[];
  mailboxes: Mailbox[];
  aliases: Alias[];
  services: { name: string; label: string; active: boolean }[];
  queued: number | null;
  measuredAt: string | null;
  webmail: { name: string; url: string; note: string }[];
  imap: { host: string; imapPort: number; smtpPort: number; security: string };
}
interface Check { key: string; label: string; ok: boolean; value: string; fix: string | null }

type Dialog =
  | { kind: 'mailbox' }
  | { kind: 'edit'; box: Mailbox }
  | { kind: 'password'; box: Mailbox }
  | { kind: 'alias'; alias?: Alias }
  | null;

export function EmailPage() {
  const { data, error, reload } = useAdmin<MailData>('/mail');
  return (
    <>
      <Banner icon={Inbox} title="Email &" gold="Mailboxes" sub="The @quranstudio.org mailboxes and addresses, whether the mail server is healthy, and what decides if our emails reach the inbox." />
      {data ? <Body d={data} reload={reload} /> : <Loading error={error} onRetry={reload} />}
    </>
  );
}

function Body({ d, reload }: { d: MailData; reload: () => void }) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const domain = d.domains[0]?.domain ?? 'quranstudio.org';
  const down = d.services.filter((s) => !s.active);

  async function act(fn: () => Promise<unknown>, ok: string) {
    setMsg(null);
    try {
      await fn();
      setMsg({ ok: true, text: ok });
      reload();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'That did not work.' });
    }
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Inbox} label="Mailboxes" value={d.mailboxes.length} sub={`${d.mailboxes.filter((m) => m.active).length} active`} tone="violet" />
        <Stat icon={AtSign} label="Forwarding Addresses" value={d.aliases.length} sub="deliver to a mailbox" tone="blue" />
        <Stat icon={Server} label="Mail Services" value={down.length ? `${down.length} down` : 'All running'} sub={down.length ? down.map((s) => s.name).join(', ') : `${d.services.length} services`} tone={down.length ? 'rose' : 'green'} />
        <Stat icon={Mail} label="Waiting to Send" value={d.queued ?? '?'} sub={d.measuredAt ? `in the queue · checked ${ago(d.measuredAt)}` : 'in the queue'} tone={d.queued ? 'amber' : 'teal'} />
      </div>

      {msg && (
        <p role="status" className={`rounded-xl border px-4 py-2.5 text-[14.5px] ${msg.ok ? 'border-[#16A34A]/50 bg-[#16A34A]/10 text-[#BBF7D0]' : 'border-[#BE123C]/50 bg-[#BE123C]/10 text-[#FECDD3]'}`}>
          {msg.text}
        </p>
      )}

      <div className="grid gap-4 xl:grid-cols-[1fr_400px]">
        <Panel
          icon={Inbox}
          title="Mailboxes"
          note={`${d.mailboxes.length}`}
          right={
            <button type="button" onClick={() => setDialog({ kind: 'mailbox' })} className={`${BTN_VIOLET} h-9`}>
              <MailPlus className="h-4 w-4" aria-hidden="true" /> New Mailbox
            </button>
          }
        >
          {d.mailboxes.length ? (
            <ul className="divide-y divide-white/10">
              {d.mailboxes.map((m) => (
                <li key={m.address} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${m.active ? 'bg-[#7C3AED]/25 text-[#E9D5FF]' : 'bg-white/10 text-[#9AA8C7]'}`}>
                    <Mail className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-[13rem] flex-1">
                    <p className="truncate text-[15px] font-semibold text-white">
                      {m.address} {!m.active && <span className="ms-1 rounded-md bg-white/10 px-1.5 py-0.5 text-[12px] font-normal text-[#C9D3EA]">Off</span>}
                    </p>
                    <p className="truncate text-[13px] text-[#9AA8C7]">
                      {m.name || 'No name'} · {m.usedBytes === null ? 'size not measured yet' : `${bytes(m.usedBytes)} used`} of {m.quotaBytes ? bytes(m.quotaBytes) : 'no limit'} · changed {ago(m.modified)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <IconBtn label="Edit" onClick={() => setDialog({ kind: 'edit', box: m })}><Pencil className="h-4 w-4" /></IconBtn>
                    <IconBtn label="Change password" onClick={() => setDialog({ kind: 'password', box: m })}><KeyRound className="h-4 w-4" /></IconBtn>
                    <IconBtn
                      label={m.active ? 'Turn off (stops sign-in and delivery)' : 'Turn on'}
                      onClick={() => void act(() => adminSend(`/mail/mailboxes/${encodeURIComponent(m.address)}`, 'PATCH', { active: !m.active }), m.active ? `${m.address} is off.` : `${m.address} is on.`)}
                    >
                      <Power className="h-4 w-4" />
                    </IconBtn>
                    <IconBtn
                      label="Delete"
                      danger
                      onClick={() =>
                        window.confirm(`Delete the mailbox ${m.address}? It can no longer sign in or receive mail. Its stored messages stay on the server.`) &&
                        void act(() => adminSend(`/mail/mailboxes/${encodeURIComponent(m.address)}`, 'DELETE', undefined, `Delete the mailbox ${m.address}.`), `${m.address} was deleted.`)
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </IconBtn>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No mailboxes yet.</Empty>
          )}
        </Panel>

        <div className="space-y-4">
          <Panel icon={ExternalLink} title="Open Mail">
            <div className="grid gap-2">
              {d.webmail.map((w) => (
                <a key={w.url} href={w.url} target="_blank" rel="noreferrer" className={`${BTN_GHOST} !justify-between`}>
                  <span>
                    {w.name} <span className="font-normal text-[#9AA8C7]">· {w.note}</span>
                  </span>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              ))}
            </div>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13.5px]">
              <dt className="text-[#9AA8C7]">Mail app server</dt>
              <dd className="truncate text-white">{d.imap.host}</dd>
              <dt className="text-[#9AA8C7]">Incoming (IMAP)</dt>
              <dd className="text-white">port {d.imap.imapPort}, SSL/TLS</dd>
              <dt className="text-[#9AA8C7]">Outgoing (SMTP)</dt>
              <dd className="text-white">port {d.imap.smtpPort}, STARTTLS</dd>
              <dt className="text-[#9AA8C7]">Sign in with</dt>
              <dd className="text-white">the full email address and its password</dd>
            </dl>
          </Panel>
          <Panel icon={Server} title="Mail Services">
            <ul className="space-y-2">
              {d.services.map((s) => (
                <li key={s.name} className="flex items-center gap-2 text-[14px]">
                  {s.active ? <CheckCircle2 className="h-4.5 w-4.5 text-[#4ADE80]" aria-hidden="true" /> : <TriangleAlert className="h-4.5 w-4.5 text-[#FB7185]" aria-hidden="true" />}
                  <span className="flex-1 text-[#D6DEF0]">{s.label}</span>
                  <span className={s.active ? 'text-[#86EFAC]' : 'text-[#FDA4AF]'}>{s.active ? 'Running' : 'Stopped'}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[13px] text-[#9AA8C7]">
              The site's sending settings and test email are in <Link to="/notifications" className="text-[#C4B5FD] underline">Notifications</Link>.
            </p>
          </Panel>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
        <Panel
          icon={AtSign}
          title="Forwarding Addresses"
          note={`${d.aliases.length}`}
          right={
            <button type="button" onClick={() => setDialog({ kind: 'alias' })} className={`${BTN_VIOLET} h-9`}>
              <AtSign className="h-4 w-4" aria-hidden="true" /> New Address
            </button>
          }
        >
          {d.aliases.length ? (
            <ul className="divide-y divide-white/10">
              {d.aliases.map((a) => (
                <li key={a.address} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14.5px] font-semibold text-white">
                      {a.address}
                      {a.required && <span className="ms-1.5 rounded-md bg-[#0284C7]/25 px-1.5 py-0.5 text-[11.5px] font-normal text-[#BAE6FD]">required</span>}
                      {!a.active && <span className="ms-1.5 rounded-md bg-white/10 px-1.5 py-0.5 text-[11.5px] font-normal text-[#C9D3EA]">Off</span>}
                    </p>
                    <p className="truncate text-[13px] text-[#9AA8C7]">→ {a.goto.join(', ')}</p>
                  </div>
                  <IconBtn label="Edit" onClick={() => setDialog({ kind: 'alias', alias: a })}><Pencil className="h-4 w-4" /></IconBtn>
                  {!a.required && (
                    <IconBtn
                      label="Delete"
                      danger
                      onClick={() =>
                        window.confirm(`Delete ${a.address}? Mail sent to it will bounce.`) &&
                        void act(() => adminSend(`/mail/aliases/${encodeURIComponent(a.address)}`, 'DELETE', undefined, `Delete the address ${a.address}.`), `${a.address} was deleted.`)
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </IconBtn>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No forwarding addresses.</Empty>
          )}
        </Panel>
        <Deliverability domain={domain} />
      </div>

      {dialog && <MailDialog dialog={dialog} domain={domain} mailboxes={d.mailboxes} close={() => setDialog(null)} done={(text) => (setDialog(null), setMsg({ ok: true, text }), reload())} />}
    </>
  );
}

function IconBtn({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={`flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/[0.03] ${danger ? 'text-[#FDA4AF] hover:border-[#FB7185]/60' : 'text-[#D6DEF0] hover:border-white/40'}`}
    >
      {children}
    </button>
  );
}

function Deliverability({ domain }: { domain: string }) {
  const { data, error, reload } = useAdmin<{ checks: Check[]; checkedAt: string }>(`/mail/deliverability?domain=${encodeURIComponent(domain)}`);
  const bad = data?.checks.filter((c) => !c.ok).length ?? 0;
  return (
    <Panel
      icon={ShieldCheck}
      title="Reaching the Inbox"
      note={data ? (bad ? `${bad} to fix` : 'all good') : undefined}
      right={
        <button type="button" onClick={reload} className={`${BTN_GHOST} h-9`}>
          Check again
        </button>
      }
    >
      {data ? (
        <ul className="space-y-2.5">
          {data.checks.map((c) => (
            <li key={c.key} className="flex gap-2.5">
              {c.ok ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#4ADE80]" aria-hidden="true" /> : <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#FBBF24]" aria-hidden="true" />}
              <div className="min-w-0">
                <p className="text-[14.5px] font-semibold text-white">{c.label}</p>
                <p className="break-all text-[12.5px] text-[#9AA8C7]">{c.value}</p>
                {c.fix && <p className="mt-0.5 text-[13.5px] text-[#FDE68A]">{c.fix}</p>}
              </div>
            </li>
          ))}
          <li className="pt-1 text-[13px] text-[#9AA8C7]">
            A new domain also needs a few weeks of normal, wanted email before Gmail and Outlook fully trust it. Never send bulk mail to lists people did not ask for.
          </li>
        </ul>
      ) : (
        <Loading error={error} onRetry={reload} />
      )}
    </Panel>
  );
}

function MailDialog({ dialog, domain, mailboxes, close, done }: { dialog: NonNullable<Dialog>; domain: string; mailboxes: Mailbox[]; close: () => void; done: (text: string) => void }) {
  const box = dialog.kind === 'edit' || dialog.kind === 'password' ? dialog.box : null;
  const alias = dialog.kind === 'alias' ? dialog.alias : undefined;
  const [local, setLocal] = useState('');
  const [name, setName] = useState(box?.name ?? '');
  const [quota, setQuota] = useState(String(box ? Math.round(box.quotaBytes / 1048576) : 2048));
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [goto, setGoto] = useState(alias ? alias.goto.join(', ') : (mailboxes[0]?.address ?? ''));
  const [active, setActive] = useState(alias?.active ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const title = { mailbox: 'New Mailbox', edit: `Edit ${box?.address}`, password: `New password for ${box?.address}`, alias: alias ? `Edit ${alias.address}` : 'New Forwarding Address' }[dialog.kind];
  const needsPw = dialog.kind === 'mailbox' || dialog.kind === 'password';

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (needsPw && pw !== pw2) return setError('The two passwords are not the same.');
    setBusy(true);
    setError(null);
    try {
      const gotoList = goto.split(/[\s,;]+/).map((g) => g.trim().toLowerCase()).filter(Boolean);
      if (dialog.kind === 'mailbox') {
        await adminSend('/mail/mailboxes', 'POST', { localPart: local, domain, name, password: pw, quotaMb: Number(quota) }, `Create the mailbox ${local}@${domain}.`);
        done(`${local}@${domain} was created. Sign in at inbox.quranstudio.org with the full address and the password.`);
      } else if (dialog.kind === 'edit' && box) {
        await adminSend(`/mail/mailboxes/${encodeURIComponent(box.address)}`, 'PATCH', { name, quotaMb: Number(quota) });
        done(`${box.address} was saved.`);
      } else if (dialog.kind === 'password' && box) {
        await adminSend(`/mail/mailboxes/${encodeURIComponent(box.address)}/password`, 'POST', { password: pw }, `Change the password of ${box.address}.`);
        done(`The password of ${box.address} was changed. Mail apps signed in with the old one need the new password.`);
      } else if (alias) {
        await adminSend(`/mail/aliases/${encodeURIComponent(alias.address)}`, 'PUT', { goto: gotoList, active });
        done(`${alias.address} was saved.`);
      } else {
        await adminSend('/mail/aliases', 'POST', { localPart: local, domain, goto: gotoList, active });
        done(`${local}@${domain} now delivers to ${gotoList.join(', ')}.`);
      }
    } catch (err) {
      if (!(err instanceof Error && err.message === 'Cancelled.')) setError(err instanceof Error ? err.message : 'That did not work.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[900] flex items-center justify-center bg-black/65 p-4" role="dialog" aria-modal="true" aria-labelledby="mail-dlg">
      <form onSubmit={submit} className={`${PANEL} max-h-[92dvh] w-full max-w-[460px] space-y-3 overflow-y-auto !p-5`}>
        <div className="flex items-center gap-2">
          <h2 id="mail-dlg" className="min-w-0 flex-1 truncate text-[18px] font-bold text-white">{title}</h2>
          <button type="button" onClick={close} aria-label="Close" className="rounded-lg p-1.5 text-[#C9D3EA] hover:bg-white/10">
            <X className="h-5 w-5" />
          </button>
        </div>
        {(dialog.kind === 'mailbox' || (dialog.kind === 'alias' && !alias)) && (
          <Field label="Address">
            <div className="flex items-center gap-1.5">
              <input required autoFocus value={local} onChange={(e) => setLocal(e.target.value.toLowerCase())} placeholder="support" className={`${INPUT} min-w-0 flex-1`} />
              <span className="shrink-0 text-[14.5px] text-[#C9D3EA]">@{domain}</span>
            </div>
          </Field>
        )}
        {(dialog.kind === 'mailbox' || dialog.kind === 'edit') && (
          <>
            <Field label="Name shown to people (optional)">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Quran Studio Support" className={`${INPUT} w-full`} />
            </Field>
            <Field label="Storage limit">
              <select value={quota} onChange={(e) => setQuota(e.target.value)} className={`${INPUT} w-full`}>
                {[512, 1024, 2048, 5120, 10240].map((q) => (
                  <option key={q} value={q}>{q >= 1024 ? `${q / 1024} GB` : `${q} MB`}</option>
                ))}
                {!['512', '1024', '2048', '5120', '10240'].includes(quota) && <option value={quota}>{quota} MB</option>}
              </select>
            </Field>
          </>
        )}
        {needsPw && (
          <>
            <Field label="Password (at least 10 characters)">
              <input type="password" required minLength={10} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} className={`${INPUT} w-full`} />
            </Field>
            <Field label="Password again">
              <input type="password" required minLength={10} autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} className={`${INPUT} w-full`} />
            </Field>
          </>
        )}
        {dialog.kind === 'alias' && (
          <>
            <Field label="Deliver to (one or more addresses, separated by commas)">
              <input required value={goto} onChange={(e) => setGoto(e.target.value)} className={`${INPUT} w-full`} />
            </Field>
            {!alias?.required && (
              <label className="flex items-center gap-2 text-[14px] text-[#D6DEF0]">
                <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> On (accepts mail)
              </label>
            )}
          </>
        )}
        {error && <p role="alert" className="text-[14px] text-[#FDA4AF]">{error}</p>}
        <div className="flex gap-2 pt-1">
          <button type="button" onClick={close} className={`${BTN_GHOST} flex-1`}>Cancel</button>
          <button type="submit" disabled={busy} className={`${BTN_VIOLET} flex-1`}>{busy ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1 text-[13.5px] text-[#C9D3EA]">
      <span>{label}</span>
      {children}
    </label>
  );
}
