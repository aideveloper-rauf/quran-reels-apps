/** User Management (design "Quran Studio User Management Dashboard"). */
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Ban, BadgeCheck, CheckCircle2, ChevronLeft, ChevronRight, Clapperboard, Copy, Film, Mail, MessagesSquare, MoreHorizontal, RotateCcw, Search, ShieldCheck, UserCheck, UserPlus, Users, X } from 'lucide-react';
import { useSession } from '../site/session.ts';
import { ROLE_LOOK, adminSend, ago, date, num, roleLabel, useAdmin, type AdminUser, type Role } from './data.ts';
import { BTN_GHOST, BTN_VIOLET, Banner, Empty, INPUT, Initials, Loading, PANEL, Panel, Pill, Stat } from './ui.tsx';

const DAY = 864e5;
type Filter = 'all' | 'active' | 'new' | 'verified' | 'unverified' | 'suspended' | 'admins';
const FILTERS: [Filter, string, (u: AdminUser) => boolean][] = [
  ['all', 'All Users', () => true],
  ['active', 'Active', (u) => Boolean(u.lastActiveAt) && Date.now() - Date.parse(u.lastActiveAt!) < 30 * DAY],
  ['new', 'New', (u) => Date.now() - Date.parse(u.createdAt) < 30 * DAY],
  ['verified', 'Verified', (u) => u.emailVerified],
  ['unverified', 'Unverified', (u) => !u.emailVerified],
  ['suspended', 'Suspended', (u) => !u.isActive],
  ['admins', 'Admins', (u) => u.roles.includes('admin')],
];
const PAGE = 10;

export function RoleChip({ role }: { role: string }) {
  return <span className={`inline-flex h-6 items-center rounded-full border bg-gradient-to-b px-2.5 text-[12.5px] font-semibold text-white ${ROLE_LOOK[role]?.color ?? 'from-[#475569] to-[#1E293B] border-white/20'}`}>{roleLabel(role)}</span>;
}

export function UsersPage() {
  const users = useAdmin<{ users: AdminUser[] }>('/users/details');
  const roles = useAdmin<{ roles: Role[] }>('/roles');
  const [params, setParams] = useSearchParams();
  const filter = (params.get('status') as Filter | null) ?? 'all';
  const q = params.get('q') ?? '';
  const [role, setRole] = useState('');
  const [page, setPage] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v && v !== 'all') next.set(k, v);
    else next.delete(k);
    setParams(next, { replace: true });
  };
  useEffect(() => setPage(0), [filter, q, role]);

  const list = users.data?.users ?? [];
  const shown = useMemo(() => {
    const test = FILTERS.find((f) => f[0] === filter)?.[2] ?? (() => true);
    const needle = q.trim().toLowerCase();
    return list.filter((u) => test(u) && (!role || u.roles.includes(role)) && (!needle || `${u.displayName} ${u.email} ${u.id}`.toLowerCase().includes(needle)));
  }, [list, filter, q, role]);
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const open = list.find((u) => u.id === openId) ?? null;
  const count = (f: Filter) => list.filter(FILTERS.find((x) => x[0] === f)![2]).length;

  const banner = <Banner icon={Users} title="User Management" sub="Registered users, their roles, email confirmation and account status." />;
  if (!users.data)
    return (
      <>
        {banner}
        <Loading error={users.error} onRetry={users.reload} />
      </>
    );

  return (
    <>
      {banner}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <Stat icon={Users} tone="blue" label="Total Users" value={num(list.length)} sub="All accounts" />
        <Stat icon={UserCheck} tone="green" label="Active Users" value={num(count('active'))} sub="Signed in, last 30 days" />
        <Stat icon={UserPlus} tone="violet" label="New Users (30 Days)" value={num(count('new'))} sub="Accounts created" />
        <Stat icon={BadgeCheck} tone="amber" label="Verified Users" value={num(count('verified'))} sub={list.length ? `${Math.round((count('verified') / list.length) * 100)}% of all` : undefined} />
        <Stat icon={Ban} tone="rose" label="Suspended Users" value={num(count('suspended'))} sub="Cannot sign in" />
        <Stat icon={ShieldCheck} tone="teal" label="Administrators" value={num(count('admins'))} sub="Full access" />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map(([f, label]) => (
          <Pill key={f} on={filter === f} onClick={() => set('status', f)}>
            {label} ({num(count(f))})
          </Pill>
        ))}
      </div>

      <div className={`grid gap-4 ${open ? '2xl:grid-cols-[1fr_400px]' : ''}`}>
        <Panel>
          <div className="mb-3 flex flex-wrap gap-2">
            <label className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA8C7]" aria-hidden="true" />
              <input value={q} onChange={(e) => set('q', e.target.value)} placeholder="Search by name, email or ID…" aria-label="Search users" className={`${INPUT} w-full ps-9`} />
            </label>
            <select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role" className={INPUT}>
              <option value="">All roles</option>
              {(roles.data?.roles ?? []).map((r) => (
                <option key={r.id} value={r.name}>
                  {roleLabel(r.name)}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setParams({}, { replace: true });
                setRole('');
              }}
              className={BTN_GHOST}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" /> Reset
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-start text-[14.5px]">
              <thead>
                <tr className="border-b border-white/10 text-[13.5px] text-[#C9D3EA]">
                  {['#', 'User', 'Email', 'Role', 'Status', 'Joined', 'Last Active', 'Videos', ''].map((h) => (
                    <th key={h} scope="col" className="px-2 py-2.5 text-start font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.slice(page * PAGE, page * PAGE + PAGE).map((u, i) => (
                  <tr key={u.id} className={`border-b border-white/6 ${openId === u.id ? 'bg-[#16A34A]/10' : 'hover:bg-white/[0.03]'}`}>
                    <td className="px-2 py-2.5 text-[#9AA8C7]">{page * PAGE + i + 1}</td>
                    <td className="px-2 py-2.5">
                      <button type="button" onClick={() => setOpenId(u.id)} className="flex items-center gap-2.5 text-start text-white hover:text-[#F5D27A]">
                        <Initials name={u.displayName} />
                        <bdi className="max-w-[180px] truncate font-medium">{u.displayName}</bdi>
                      </button>
                    </td>
                    <td className="max-w-[240px] truncate px-2 py-2.5 text-[#DCE3F2]">{u.email}</td>
                    <td className="px-2 py-2.5">
                      <span className="flex flex-wrap gap-1">{u.roles.length ? u.roles.map((r) => <RoleChip key={r} role={r} />) : <span className="text-[#9AA8C7]">—</span>}</span>
                    </td>
                    <td className="px-2 py-2.5">
                      <Status u={u} />
                    </td>
                    <td className="whitespace-nowrap px-2 py-2.5 text-[#DCE3F2]">{date(u.createdAt)}</td>
                    <td className="whitespace-nowrap px-2 py-2.5 text-[#DCE3F2]">{ago(u.lastActiveAt)}</td>
                    <td className="px-2 py-2.5 tabular-nums text-[#DCE3F2]">{num(u.exports)}</td>
                    <td className="px-2 py-2.5">
                      <button type="button" onClick={() => setOpenId(u.id)} aria-label={`Details of ${u.displayName}`} className="flex h-8 w-10 items-center justify-center rounded-lg border border-white/15 text-white hover:border-white/40">
                        <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!shown.length && <Empty>No user matches these filters.</Empty>}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[14px] text-[#C9D3EA]">
            <span>
              Showing {shown.length ? page * PAGE + 1 : 0}–{Math.min(shown.length, page * PAGE + PAGE)} of {num(shown.length)} users
            </span>
            <span className="flex items-center gap-1.5">
              <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)} aria-label="Previous page" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 disabled:opacity-40">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[70px] text-center">
                Page {page + 1} of {pages}
              </span>
              <button type="button" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)} aria-label="Next page" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 disabled:opacity-40">
                <ChevronRight className="h-4 w-4" />
              </button>
            </span>
          </div>
        </Panel>
        {open && (
          <>
            <button type="button" aria-label="Close the details" onClick={() => setOpenId(null)} className="fixed inset-0 z-40 bg-black/55 2xl:hidden" />
            <Details u={open} roles={roles.data?.roles ?? []} onClose={() => setOpenId(null)} onChanged={users.reload} />
          </>
        )}
      </div>
    </>
  );
}

function Status({ u }: { u: AdminUser }) {
  if (!u.isActive) return <span className="inline-flex h-6 items-center rounded-md bg-[#BE123C] px-2.5 text-[12.5px] font-semibold text-white">Suspended</span>;
  if (u.emailVerified)
    return (
      <span className="inline-flex h-6 items-center gap-1 rounded-md bg-[#1D4ED8] px-2.5 text-[12.5px] font-semibold text-white">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Verified
      </span>
    );
  return <span className="inline-flex h-6 items-center rounded-md bg-[#15803D] px-2.5 text-[12.5px] font-semibold text-white">Active</span>;
}

function Details({ u, roles, onClose, onChanged }: { u: AdminUser; roles: Role[]; onClose: () => void; onChanged: () => void }) {
  const { user: me } = useSession();
  const self = me?.id === u.id;
  const [picked, setPicked] = useState<string[]>(u.roles);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    setPicked(u.roles);
    setMsg(null);
  }, [u.id, u.roles]);
  const changed = [...picked].sort().join() !== [...u.roles].sort().join();

  async function run(work: () => Promise<unknown>, done: string) {
    setBusy(true);
    setMsg(null);
    try {
      await work();
      setMsg({ ok: true, text: done });
      onChanged();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'That did not work.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside
      className={`${PANEL} fixed inset-y-0 end-0 z-50 w-[min(420px,100vw)] space-y-4 overflow-y-auto !rounded-none 2xl:static 2xl:z-auto 2xl:h-fit 2xl:w-auto 2xl:overflow-visible 2xl:!rounded-2xl`}
      aria-label="User details"
    >
      <header className="flex items-center justify-between">
        <h2 className="text-[18px] font-bold text-white">User Details</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-lg text-white hover:bg-white/5">
          <X className="h-5 w-5" />
        </button>
      </header>
      <div className="flex items-center gap-4">
        <Initials name={u.displayName} className="h-20 w-20 text-[26px]" />
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[20px] font-bold text-white">
            <bdi className="truncate">{u.displayName}</bdi>
            {u.emailVerified && <CheckCircle2 className="h-5 w-5 shrink-0 fill-[#22C55E] text-[#0A1026]" aria-label="Email confirmed" />}
          </p>
          <span className="mt-1 flex flex-wrap gap-1">{u.roles.map((r) => <RoleChip key={r} role={r} />)}</span>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(u.id);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="mt-1 flex items-center gap-1 text-[12.5px] text-[#9AA8C7] hover:text-white"
          >
            ID {u.id.slice(0, 8)}… <Copy className="h-3.5 w-3.5" aria-hidden="true" /> {copied && 'copied'}
          </button>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <a href={`mailto:${u.email}`} className={BTN_GHOST}>
          <Mail className="h-4 w-4" aria-hidden="true" /> Email
        </a>
        <button
          type="button"
          disabled={busy || self}
          title={self ? 'You cannot suspend your own account.' : undefined}
          onClick={() => {
            if (!u.isActive || window.confirm(`Suspend ${u.displayName}? They will be signed out everywhere and cannot sign in.`))
              void run(() => adminSend(`/users/${u.id}/status`, 'PATCH', { isActive: !u.isActive }), u.isActive ? 'Account suspended.' : 'Account reactivated.');
          }}
          className={`${BTN_GHOST} ${u.isActive ? 'text-[#FDA4AF]' : 'text-[#86EFAC]'}`}
        >
          {u.isActive ? <Ban className="h-4 w-4" aria-hidden="true" /> : <RotateCcw className="h-4 w-4" aria-hidden="true" />} {u.isActive ? 'Suspend' : 'Reactivate'}
        </button>
      </div>

      <dl className="space-y-2 text-[14.5px]">
        {(
          [
            ['Email', u.email],
            ['Joined', `${date(u.createdAt)} (${ago(u.createdAt)})`],
            ['Last active', ago(u.lastActiveAt)],
            ['Email confirmed', u.emailVerified ? 'Yes' : 'Not yet'],
            ['Status', u.isActive ? 'Active' : 'Suspended'],
          ] as [string, string][]
        ).map(([k, v]) => (
          <div key={k} className="flex gap-3 border-b border-white/6 pb-1.5">
            <dt className="w-[120px] shrink-0 text-[#9AA8C7]">{k}</dt>
            <dd className="min-w-0 break-words text-white">{v}</dd>
          </div>
        ))}
      </dl>

      <div>
        <p className="mb-2 text-[15px] font-semibold text-white">Studio & Community</p>
        <div className="grid grid-cols-3 gap-2 text-center">
          {(
            [
              [Clapperboard, 'Projects', u.projects, 'from-[#15803D] to-[#14532D]'],
              [Film, 'Videos', u.exports, 'from-[#1D4ED8] to-[#1E3A8A]'],
              [MessagesSquare, 'Posts', u.posts, 'from-[#7C3AED] to-[#4C1D95]'],
            ] as const
          ).map(([Icon, l, v, c]) => (
            <div key={l} className={`rounded-xl border border-white/15 bg-gradient-to-b px-2 py-2.5 text-white ${c}`}>
              <Icon className="mx-auto h-5 w-5" aria-hidden="true" />
              <p className="text-[18px] font-bold tabular-nums">{num(v)}</p>
              <p className="text-[12.5px] text-white/85">{l}</p>
            </div>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2 text-[15px] font-semibold text-white">Roles</p>
        <div className="space-y-1.5">
          {roles.map((r) => {
            const lock = self && r.name === 'admin';
            return (
              <label key={r.id} className="flex items-center gap-2.5 text-[14.5px] text-[#DCE3F2]">
                <input
                  type="checkbox"
                  disabled={lock || busy}
                  checked={picked.includes(r.name)}
                  onChange={(e) => setPicked((p) => (e.target.checked ? [...p, r.name] : p.filter((x) => x !== r.name)))}
                  className="h-4 w-4 accent-[#7C3AED]"
                />
                {roleLabel(r.name)} {lock && <span className="text-[12.5px] text-[#9AA8C7]">(your own)</span>}
              </label>
            );
          })}
        </div>
        <button type="button" disabled={!changed || busy} onClick={() => void run(() => adminSend(`/users/${u.id}/roles`, 'PUT', { roles: picked }), 'Roles saved.')} className={`${BTN_VIOLET} mt-3 w-full`}>
          Save roles
        </button>
      </div>
      {msg && (
        <p role="status" className={`text-[14px] ${msg.ok ? 'text-[#86EFAC]' : 'text-[#FDA4AF]'}`}>
          {msg.text}
        </p>
      )}
    </aside>
  );
}
