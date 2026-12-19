/** Settings: only the settings the site really uses (general and sign-up & accounts); others link to their own screen. */
import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Construction, ExternalLink, Globe, KeyRound, Lock, Mail, Save, Settings, ShieldCheck, UserPlus, type LucideIcon } from 'lucide-react';
import { SITE, adminSend, ago, roleLabel, useAdmin, type Role } from './data.ts';
import { BTN_GHOST, BTN_VIOLET, Banner, INPUT, Loading, Panel } from './ui.tsx';

interface General { appName: string; maintenanceMode: boolean; defaultLocale?: string }
interface Access { allowSelfRegistration: boolean; defaultRole: string; requireEmailVerification: boolean; maxProjectsPerUser: number; sessionTimeoutHours: number }
interface SettingsData { settings: { general: General; users_access: Access }; lastUpdatedAt: string | null }

export function SettingsPage() {
  const { data, error, reload } = useAdmin<SettingsData>('/settings');
  const roles = useAdmin<{ roles: Role[] }>('/roles');
  return (
    <>
      <Banner icon={Settings} title="Settings" sub="The switches that change how Quran Studio works. Each change takes effect within 15 seconds and is written in the log." />
      {data ? (
        <>
          <div className="grid gap-4 xl:grid-cols-2">
            <GeneralCard initial={data.settings.general} reload={reload} />
            <AccessCard initial={data.settings.users_access} roles={roles.data?.roles ?? []} reload={reload} />
          </div>
          <Panel icon={KeyRound} title="Other Settings" note="each has its own screen">
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <Where icon={Mail} title="Mail" what="Mail server, sender name, test email" to="/notifications" />
              <Where icon={ShieldCheck} title="Roles & Permissions" what="Who may do what" to="/roles" />
              <Where icon={Globe} title="Quran Editions" what="Which text editions are approved and in use" to="/content?tab=editions" />
              <Where icon={Bot} title="AI Providers" what="Only for the Studio's AI design helper" href={`${SITE}/app/studio?section=admin`} />
            </ul>
            {data.lastUpdatedAt && <p className="mt-3 text-[13px] text-[#9AA8C7]">Last change to any setting: {ago(data.lastUpdatedAt)}.</p>}
          </Panel>
        </>
      ) : (
        <Loading error={error} onRetry={reload} />
      )}
    </>
  );
}

function Where({ icon: Icon, title, what, to, href }: { icon: LucideIcon; title: string; what: string; to?: string; href?: string }) {
  const body = (
    <>
      <Icon className="h-5 w-5 shrink-0 text-[#A5B4FC]" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 font-semibold text-white">
          {title} {href && <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />}
        </span>
        <span className="text-[13px] text-[#9AA8C7]">{what}</span>
      </span>
    </>
  );
  const cls = 'flex items-start gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3 hover:border-white/30';
  return <li>{to ? <Link to={to} className={cls}>{body}</Link> : <a href={href} target="_blank" rel="noreferrer" className={cls}>{body}</a>}</li>;
}

function Row({ label, hint, children }: { label: string; hint: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-white/6 py-3 last:border-0">
      <div className="min-w-[200px] flex-1">
        <p className="font-semibold text-white">{label}</p>
        <p className="text-[13px] leading-relaxed text-[#9AA8C7]">{hint}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`relative h-7 w-12 rounded-full border transition ${on ? 'border-[#4ADE80] bg-[#16A34A]' : 'border-white/25 bg-white/10'}`}>
      <span className={`absolute top-[3px] h-5 w-5 rounded-full bg-white transition-all ${on ? 'start-[24px]' : 'start-[3px]'}`} />
    </button>
  );
}

function useSaver(module: string, reload: () => void) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function save(value: object) {
    setBusy(true);
    setMsg(null);
    try {
      await adminSend(`/settings/${module}`, 'PUT', { value });
      setMsg({ ok: true, text: 'Saved.' });
      reload();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Could not save.' });
    } finally {
      setBusy(false);
    }
  }
  const note = msg && (
    <p role="status" className={`text-[13.5px] ${msg.ok ? 'text-[#86EFAC]' : 'text-[#FDA4AF]'}`}>
      {msg.text}
    </p>
  );
  return { busy, save, note };
}

function GeneralCard({ initial, reload }: { initial: General; reload: () => void }) {
  const [f, setF] = useState(initial);
  useEffect(() => setF(initial), [initial]);
  const { busy, save, note } = useSaver('general', reload);
  const changed = JSON.stringify(f) !== JSON.stringify(initial);
  function setMaintenance(v: boolean) {
    if (v && !window.confirm('Turn on maintenance mode? Signed-in visitors will not be able to use the Studio, post in Ummah or create accounts until you turn it off. Reading and listening stay open.')) return;
    setF({ ...f, maintenanceMode: v });
  }
  return (
    <Panel icon={Globe} title="General">
      <Row label="Site name" hint="Used in the subject and text of every email.">
        <input value={f.appName} maxLength={120} onChange={(e) => setF({ ...f, appName: e.target.value })} aria-label="Site name" className={`${INPUT} w-64`} />
      </Row>
      <Row label="Maintenance mode" hint="Pauses the Studio, Ummah posting and new accounts for everyone except admins. Reading and listening stay open.">
        <Switch on={f.maintenanceMode} label="Maintenance mode" onChange={setMaintenance} />
      </Row>
      {f.maintenanceMode && (
        <p className="mb-2 flex items-center gap-2 rounded-xl border border-[#FBBF24]/40 bg-[#78350F]/25 px-3 py-2 text-[13.5px] text-[#FDE68A]">
          <Construction className="h-4 w-4 shrink-0" aria-hidden="true" /> Maintenance mode is {initial.maintenanceMode ? 'on now' : 'chosen; press Save to turn it on'}.
        </p>
      )}
      <div className="mt-3 flex items-center gap-3">
        <button type="button" disabled={!changed || busy || !f.appName.trim()} onClick={() => void save({ ...initial, appName: f.appName.trim(), maintenanceMode: f.maintenanceMode })} className={BTN_VIOLET}>
          <Save className="h-4 w-4" aria-hidden="true" /> {busy ? 'Saving…' : 'Save'}
        </button>
        {changed && (
          <button type="button" onClick={() => setF(initial)} className={BTN_GHOST}>
            Undo
          </button>
        )}
        {note}
      </div>
    </Panel>
  );
}

function AccessCard({ initial, roles, reload }: { initial: Access; roles: Role[]; reload: () => void }) {
  const [f, setF] = useState(initial);
  useEffect(() => setF(initial), [initial]);
  const { busy, save, note } = useSaver('users_access', reload);
  const changed = JSON.stringify(f) !== JSON.stringify(initial);
  const choices = roles.length ? roles.filter((r) => r.name !== 'admin').map((r) => r.name) : [initial.defaultRole];
  const valid = f.maxProjectsPerUser >= 1 && f.maxProjectsPerUser <= 10000 && f.sessionTimeoutHours >= 1 && f.sessionTimeoutHours <= 8760;
  return (
    <Panel icon={UserPlus} title="Sign-up & Accounts">
      <Row label="Anyone can sign up" hint="When off, no new accounts can be made; existing accounts keep working.">
        <Switch on={f.allowSelfRegistration} label="Anyone can sign up" onChange={(v) => setF({ ...f, allowSelfRegistration: v })} />
      </Row>
      <Row label="Email must be confirmed first" hint="People cannot sign in until they click the link in the verification email.">
        <Switch on={f.requireEmailVerification} label="Email must be confirmed first" onChange={(v) => setF({ ...f, requireEmailVerification: v })} />
      </Row>
      <Row label="Role of new accounts" hint="What a new account may do. Admin can never be given this way.">
        <select value={f.defaultRole} onChange={(e) => setF({ ...f, defaultRole: e.target.value })} aria-label="Role of new accounts" className={`${INPUT} w-48`}>
          {choices.map((r) => (
            <option key={r} value={r}>
              {roleLabel(r)}
            </option>
          ))}
        </select>
      </Row>
      <Row label="Studio projects per person" hint="Admins have no limit.">
        <input type="number" min={1} max={10000} value={f.maxProjectsPerUser} onChange={(e) => setF({ ...f, maxProjectsPerUser: Number(e.target.value) })} aria-label="Studio projects per person" className={`${INPUT} w-28`} />
      </Row>
      <Row label="Stay signed in (hours without use)" hint="Each visit starts the time again, so active people stay signed in.">
        <input type="number" min={1} max={8760} value={f.sessionTimeoutHours} onChange={(e) => setF({ ...f, sessionTimeoutHours: Number(e.target.value) })} aria-label="Hours to stay signed in" className={`${INPUT} w-28`} />
      </Row>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" disabled={!changed || busy || !valid} onClick={() => void save(f)} className={BTN_VIOLET}>
          <Save className="h-4 w-4" aria-hidden="true" /> {busy ? 'Saving…' : 'Save'}
        </button>
        {changed && (
          <button type="button" onClick={() => setF(initial)} className={BTN_GHOST}>
            Undo
          </button>
        )}
        {!valid && <span className="text-[13.5px] text-[#FDA4AF]">Projects: 1 to 10,000. Hours: 1 to 8,760.</span>}
        {note}
      </div>
      <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-[#9AA8C7]">
        <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Changes apply to new sign-ins and new projects; nobody is signed out.
      </p>
    </Panel>
  );
}
