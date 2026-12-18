/** Roles & Permissions (design "Neon Permissions Dashboard"): who can do what, editable. */
import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Clock, KeyRound, LayoutGrid, LockKeyhole, Plus, ShieldCheck, Users } from 'lucide-react';
import { PERMISSIONS, ROLE_LOOK, adminSend, dateTime, num, roleLabel, useAdmin, type AdminUser, type LogRow, type Role } from './data.ts';
import { BTN_GHOST, BTN_VIOLET, Banner, Empty, INPUT, Loading, Panel, Stat } from './ui.tsx';

const ALL = PERMISSIONS.flatMap((g) => g.items.map((i) => i[0]));

export function RolesPage() {
  const roles = useAdmin<{ roles: Role[] }>('/roles');
  const users = useAdmin<{ users: AdminUser[] }>('/users/details');
  const logs = useAdmin<{ logs: LogRow[] }>('/audit-logs/details');
  const [sel, setSel] = useState<string>('editor');
  const [draft, setDraft] = useState<Record<string, string[]>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [form, setForm] = useState<{ name: string; description: string } | null>(null);

  const list = roles.data?.roles ?? [];
  useEffect(() => setDraft(Object.fromEntries(list.map((r) => [r.name, r.permissions]))), [roles.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const members = useMemo(() => {
    const m: Record<string, number> = {};
    for (const u of users.data?.users ?? []) for (const r of u.roles) m[r] = (m[r] ?? 0) + 1;
    return m;
  }, [users.data]);
  const role = list.find((r) => r.name === sel) ?? list[0];
  const dirty = list.filter((r) => r.name !== 'admin' && [...(draft[r.name] ?? [])].sort().join() !== [...r.permissions].sort().join());
  const roleLogs = (logs.data?.logs ?? []).filter((l) => /role/.test(l.action)).slice(0, 6);

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      for (const r of dirty) await adminSend(`/roles/${r.id}/permissions`, 'PUT', { permissions: draft[r.name] ?? [] });
      setMsg({ ok: true, text: `Saved ${dirty.length} ${dirty.length === 1 ? 'role' : 'roles'}.` });
      roles.reload();
      logs.reload();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Could not save.' });
    } finally {
      setBusy(false);
    }
  }
  async function create() {
    if (!form?.name.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const made = await adminSend<Role>('/roles', 'POST', { name: form.name, description: form.description, permissions: [] });
      setForm(null);
      setSel(made.name);
      setMsg({ ok: true, text: `Role "${roleLabel(made.name)}" created. Tick its permissions below and save.` });
      roles.reload();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Could not create the role.' });
    } finally {
      setBusy(false);
    }
  }

  const banner = <Banner icon={LockKeyhole} title="Roles &" gold="Permissions" sub="User roles and what each role is allowed to do on the platform." />;
  if (!roles.data)
    return (
      <>
        {banner}
        <Loading error={roles.error} onRetry={roles.reload} />
      </>
    );
  const assigned = Object.values(members).reduce((a, b) => a + b, 0);

  return (
    <>
      {banner}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={LayoutGrid} tone="blue" label="Total Roles" value={num(list.length)} sub={`${num(list.filter((r) => !ROLE_LOOK[r.name]).length)} custom`} />
        <Stat icon={KeyRound} tone="green" label="Permissions" value={num(ALL.length)} sub={`in ${PERMISSIONS.length} areas`} />
        <Stat icon={Users} tone="violet" label="Role Assignments" value={num(assigned)} sub={`${num(users.data?.users.length ?? 0)} users`} />
        <Stat icon={ShieldCheck} tone="amber" label="Administrators" value={num(members.admin ?? 0)} sub="Every permission" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[300px_1fr] 2xl:grid-cols-[300px_1fr_340px]">
        <Panel icon={LockKeyhole} title={`Roles (${list.length})`} right={<button type="button" onClick={() => setForm({ name: '', description: '' })} className={`${BTN_VIOLET} h-9 px-3 text-[13.5px]`}><Plus className="h-4 w-4" aria-hidden="true" /> Create Role</button>}>
          {form && (
            <div className="mb-3 space-y-2 rounded-xl border border-[#A78BFA]/40 bg-[#4C1D95]/15 p-3">
              <input autoFocus value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Role name, e.g. reviewer" aria-label="Role name" className={`${INPUT} w-full`} />
              <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What this role is for" aria-label="Description" className={`${INPUT} w-full`} />
              <div className="flex gap-2">
                <button type="button" disabled={busy || !form.name.trim()} onClick={() => void create()} className={`${BTN_VIOLET} flex-1`}>
                  Create
                </button>
                <button type="button" onClick={() => setForm(null)} className={BTN_GHOST}>
                  Cancel
                </button>
              </div>
            </div>
          )}
          <ul className="space-y-1.5">
            {list.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  aria-pressed={role?.name === r.name}
                  onClick={() => setSel(r.name)}
                  className={`flex h-12 w-full items-center gap-3 rounded-xl border px-3 text-start text-[15px] ${role?.name === r.name ? 'border-[#4ADE80]/70 bg-gradient-to-b from-[#16A34A] to-[#14532D] font-semibold text-white' : 'border-transparent text-[#DCE3F2] hover:bg-white/5'}`}
                >
                  <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className="flex-1 truncate">{roleLabel(r.name)}</span>
                  <span className="text-[13px] opacity-85">
                    {num(members[r.name] ?? 0)} {members[r.name] === 1 ? 'user' : 'users'}
                  </span>
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel
          icon={LayoutGrid}
          title="Permission Matrix"
          right={
            <button type="button" disabled={!dirty.length || busy} onClick={() => void save()} className={`${BTN_VIOLET} h-9 px-4 text-[13.5px]`}>
              {busy ? 'Saving…' : dirty.length ? `Save changes (${dirty.length})` : 'Saved'}
            </button>
          }
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-[14px]">
              <thead>
                <tr className="border-b border-white/10 text-[#C9D3EA]">
                  <th scope="col" className="px-2 py-2 text-start font-semibold">
                    Area / Permission
                  </th>
                  {list.map((r) => (
                    <th key={r.id} scope="col" className="px-1 py-2 text-center text-[13px] font-semibold">
                      {roleLabel(r.name)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {PERMISSIONS.map((g) => [
                  <tr key={g.group} className="bg-white/[0.03]">
                    <th colSpan={list.length + 1} scope="colgroup" className="px-2 py-2 text-start text-[14.5px] font-semibold text-white">
                      {g.group}
                    </th>
                  </tr>,
                  ...g.items.map(([p, label]) => (
                    <tr key={p} className="border-b border-white/6">
                      <td className="px-2 py-2 ps-5 text-[#DCE3F2]">{label}</td>
                      {list.map((r) => {
                        const admin = r.name === 'admin';
                        const on = admin || (draft[r.name] ?? []).includes(p);
                        return (
                          <td key={r.id} className="px-1 py-2 text-center">
                            <input
                              type="checkbox"
                              checked={on}
                              disabled={admin || busy}
                              title={admin ? 'Administrators always have every permission.' : undefined}
                              aria-label={`${roleLabel(r.name)}: ${label}`}
                              onChange={(e) => setDraft((d) => ({ ...d, [r.name]: e.target.checked ? [...(d[r.name] ?? []), p] : (d[r.name] ?? []).filter((x) => x !== p) }))}
                              className="h-[18px] w-[18px] accent-[#22C55E]"
                            />
                          </td>
                        );
                      })}
                    </tr>
                  )),
                ])}
              </tbody>
            </table>
          </div>
          {msg && (
            <p role="status" className={`mt-3 text-[14px] ${msg.ok ? 'text-[#86EFAC]' : 'text-[#FDA4AF]'}`}>
              {msg.text}
            </p>
          )}
        </Panel>

        {role && (
          <Panel icon={ShieldCheck} title="Role Details" className="xl:col-span-2 2xl:col-span-1">
            <p className="text-[21px] font-bold text-white">{roleLabel(role.name)}</p>
            <p className="mb-3 text-[14px] text-[#C9D3EA]">{role.description || 'No description.'}</p>
            <dl className="mb-3 space-y-1.5 text-[14.5px]">
              {(
                [
                  ['Role ID', role.name],
                  ['Users', num(members[role.name] ?? 0)],
                  ['Permissions', role.name === 'admin' ? `All ${ALL.length}` : `${(draft[role.name] ?? []).length} of ${ALL.length}`],
                ] as [string, string][]
              ).map(([k, v]) => (
                <div key={k} className="flex justify-between border-b border-white/6 pb-1.5">
                  <dt className="text-[#9AA8C7]">{k}</dt>
                  <dd className="text-white">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mb-1.5 text-[14.5px] font-semibold text-white">Can do</p>
            <ul className="space-y-1 text-[14px] text-[#DCE3F2]">
              {PERMISSIONS.flatMap((g) => g.items)
                .filter(([p]) => role.name === 'admin' || (draft[role.name] ?? []).includes(p))
                .map(([p, label]) => (
                  <li key={p} className="flex gap-2">
                    <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#4ADE80]" aria-hidden="true" /> {label}
                  </li>
                ))}
            </ul>
          </Panel>
        )}
      </div>

      <Panel icon={Clock} title="Recent Role Changes" note="audit log">
        {roleLogs.length ? (
          <ul className="divide-y divide-white/6">
            {roleLogs.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2 text-[14.5px]">
                <span className="w-[230px] shrink-0 text-white">{l.action.replace(/^admin\./, '').replace(/[._]/g, ' ')}</span>
                <span className="text-[#C9D3EA]">by {l.by ?? 'system'}</span>
                <span className="ms-auto text-[13px] text-[#9AA8C7]">{dateTime(l.at)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>No role has been changed yet.</Empty>
        )}
      </Panel>
    </>
  );
}
