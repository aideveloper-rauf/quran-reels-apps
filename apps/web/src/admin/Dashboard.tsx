/** Admin Dashboard (design "Quran Studio Admin Dashboard"): real figures from /admin/overview. */
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, BookOpen, CalendarDays, Clapperboard, Database, Film, HardDrive, Headphones, LayoutTemplate, LockKeyhole, MessagesSquare, Mic2, Plus, Server, ShieldCheck,
  Sparkles, UserPlus, Users, UserCheck, Zap, FileText, Globe, type LucideIcon,
} from 'lucide-react';
import { SITE, ago, bytes, change, num, useAdmin, type Overview } from './data.ts';
import { Banner, Bar, BTN, Empty, Lines, Loading, Panel, Pill, Ring, Stat } from './ui.tsx';

const CAT: Record<string, [string, string]> = {
  cinematic_nature: ['Nature', '#22C55E'],
  sea_sky: ['Sea & Sky', '#38BDF8'],
  dark_luxury: ['Night & Moon', '#A78BFA'],
  gardens: ['Gardens', '#F472B6'],
  minimal_arabic: ['Minimal', '#FBBF24'],
  mosque_architecture: ['Masjid', '#F97316'],
  reflection_inspiration: ['Reflection', '#94A3B8'],
};
const STATUS: Record<string, [string, string]> = {
  draft: ['Draft', 'bg-[#94A3B8]'],
  aligning: ['Syncing words', 'bg-[#38BDF8]'],
  verification_pending: ['Checking', 'bg-[#FBBF24]'],
  ready_to_render: ['Ready to render', 'bg-[#A78BFA]'],
  rendering: ['Rendering', 'bg-[#60A5FA]'],
  completed: ['Completed', 'bg-[#22C55E]'],
  failed: ['Failed', 'bg-[#FB7185]'],
};
const EVENT: Record<string, [LucideIcon, string, (who: string, what: string) => string]> = {
  signup: [UserPlus, 'text-[#4ADE80]', (w) => `${w} created an account`],
  project: [Clapperboard, 'text-[#A78BFA]', (w, t) => `${w} started a video: ${t}`],
  export: [Film, 'text-[#38BDF8]', (w, t) => `${w} exported a video: ${t}`],
  post: [MessagesSquare, 'text-[#F472B6]', (w, t) => `${w} posted in Ummah: ${t}`],
  log: [FileText, 'text-[#FBBF24]', (w, t) => `${w}: ${t.replace(/[._]/g, ' ')}`],
};

export function Dashboard() {
  const { data, error, reload } = useAdmin<Overview>('/overview');
  const [range, setRange] = useState<7 | 30>(30);
  const today = new Date().toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });
  const banner = (
    <Banner
      icon={BookOpen}
      title="Quran"
      gold="Studio"
      sub="Platform administration: users, content, Studio and the servers, in one place."
      right={
        <span className="hidden items-center gap-3 rounded-xl border border-white/15 bg-[#0A1026]/80 px-4 py-2.5 md:flex">
          <CalendarDays className="h-7 w-7 text-white" aria-hidden="true" />
          <span className="leading-tight">
            <span className="block text-[13px] text-[#C9D3EA]">Today</span>
            <span className="block text-[17px] font-bold text-white">{today}</span>
          </span>
        </span>
      }
    />
  );
  const days = useMemo(() => (data ? data.days.slice(-range) : []), [data, range]);
  if (!data)
    return (
      <>
        {banner}
        <Loading error={error} onRetry={reload} />
      </>
    );
  const { users, studio, content, server } = data;
  const labels = days.map((d) => new Date(`${d.date}T00:00:00`).toLocaleDateString('en', { month: 'short', day: 'numeric' }));
  const cats = Object.entries(content.templatesByCategory).sort((a, b) => b[1] - a[1]);
  const statuses = Object.entries(studio.projectStatus).sort((a, b) => b[1] - a[1]);
  const maxStatus = Math.max(1, ...statuses.map((s) => s[1]));
  const memUsed = server.memTotal ? Math.round(((server.memTotal - server.memFree) / server.memTotal) * 100) : 0;
  const diskUsed = server.disk ? Math.round(((server.disk.totalBytes - server.disk.freeBytes) / server.disk.totalBytes) * 100) : null;
  const load = server.cpus ? Math.round((server.load[0] / server.cpus) * 100) : 0;
  const failed = studio.renders.failed ?? 0;

  return (
    <>
      {banner}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <Stat icon={Users} tone="blue" label="Total Users" value={num(users.total)} sub={`${num(users.verified)} with a confirmed email`} />
        <Stat icon={UserCheck} tone="violet" label="Active Users (30 days)" value={num(users.active30)} trend={change(users.active30, users.activePrev30)} sub="Signed in during the last 30 days" />
        <Stat icon={UserPlus} tone="teal" label="New Users (30 days)" value={num(users.new30)} trend={change(users.new30, users.newPrev30)} sub="Accounts created" />
        <Stat icon={Film} tone="rose" label="Videos Exported" value={num(studio.exports)} sub={`${bytes(studio.exportBytes)} of video files`} />
        <Stat icon={Clapperboard} tone="sky" label="Studio Projects" value={num(studio.projects)} sub={`${num(studio.projectStatus.completed ?? 0)} completed`} />
        <Stat icon={LayoutTemplate} tone="amber" label="Video Templates" value={num(content.templates)} sub={`${cats.length} kinds`} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.7fr_1fr]">
        <Panel
          icon={Activity}
          title="Users & Studio Activity"
          right={
            <span className="flex gap-1.5">
              <Pill on={range === 7} onClick={() => setRange(7)}>
                Last 7 Days
              </Pill>
              <Pill on={range === 30} onClick={() => setRange(30)}>
                Last 30 Days
              </Pill>
            </span>
          }
        >
          <div className="mb-1 flex flex-wrap gap-4 text-[13.5px] text-[#C9D3EA]">
            {(
              [
                ['Signed-in users', '#22D3EE'],
                ['New accounts', '#C084FC'],
                ['Videos exported', '#FACC15'],
              ] as const
            ).map(([l, c]) => (
              <span key={l} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: c }} /> {l}
              </span>
            ))}
          </div>
          <Lines
            height={300}
            labels={labels}
            series={[
              { name: 'Signed-in users', color: '#22D3EE', values: days.map((d) => d.signedIn) },
              { name: 'New accounts', color: '#C084FC', values: days.map((d) => d.signups) },
              { name: 'Videos exported', color: '#FACC15', values: days.map((d) => d.exports) },
            ]}
          />
        </Panel>

        <Panel icon={Globe} title="Content Library" more={{ to: '/soon/content', label: 'Manage' }}>
          <ul className="grid grid-cols-2 gap-2.5">
            {(
              [
                [BookOpen, 'Quran editions', content.editions, 'text-[#4ADE80]'],
                [Mic2, 'Reciters (Studio)', content.reciters, 'text-[#C084FC]'],
                [Headphones, 'Recitations', content.recitations, 'text-[#38BDF8]'],
                [Sparkles, 'Word timings', content.wordTimings, 'text-[#FACC15]'],
                [LayoutTemplate, 'Templates', content.templates, 'text-[#FB923C]'],
                [MessagesSquare, 'Ummah posts', content.posts, 'text-[#F472B6]'],
              ] as [LucideIcon, string, number, string][]
            ).map(([Icon, l, v, c]) => (
              <li key={l} className="flex items-center gap-3 rounded-xl border border-white/8 bg-white/[0.02] px-3 py-2.5">
                <Icon className={`h-6 w-6 shrink-0 ${c}`} aria-hidden="true" />
                <span className="min-w-0 leading-tight">
                  <span className="block text-[19px] font-bold tabular-nums text-white">{num(v)}</span>
                  <span className="block truncate text-[13px] text-[#C9D3EA]">{l}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 rounded-xl border border-[#38BDF8]/30 bg-[#0C4A6E]/25 px-3 py-2 text-[13px] leading-relaxed text-[#BAE6FD]">
            Visitor numbers and countries come from Cloudflare. They appear here once a read-only Cloudflare analytics key is added on the server.
          </p>
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        <Panel icon={Clapperboard} title="Studio Pipeline" note="all projects">
          {statuses.length ? (
            <ul className="space-y-3">
              {statuses.map(([s, v]) => (
                <li key={s} className="grid grid-cols-[130px_1fr_44px] items-center gap-3 text-[14.5px]">
                  <span className="truncate text-[#DCE3F2]">{STATUS[s]?.[0] ?? s}</span>
                  <Bar value={v} max={maxStatus} color={STATUS[s]?.[1] ?? 'bg-[#94A3B8]'} />
                  <span className="text-end tabular-nums text-white">{num(v)}</span>
                </li>
              ))}
              <li className="flex flex-wrap gap-x-4 gap-y-1 border-t border-white/8 pt-3 text-[13.5px] text-[#C9D3EA]">
                <span>Render jobs: {num(Object.values(studio.renders).reduce((a, b) => a + b, 0))}</span>
                <span>Waiting: {num((studio.renders.queued ?? 0) + (studio.renders.processing ?? 0))}</span>
                <span className={failed ? 'text-[#FDA4AF]' : ''}>Failed: {num(failed)}</span>
              </li>
            </ul>
          ) : (
            <Empty>No Studio projects yet.</Empty>
          )}
        </Panel>

        <Panel icon={LayoutTemplate} title="Templates by Kind">
          <div className="flex flex-wrap items-center gap-5">
            <Ring parts={cats.map(([c, v]) => ({ value: v, color: CAT[c]?.[1] ?? '#64748B' }))} center={num(content.templates)} sub="Templates" />
            <ul className="min-w-[150px] flex-1 space-y-1.5 text-[14px]">
              {cats.map(([c, v]) => (
                <li key={c} className="flex items-center gap-2">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: CAT[c]?.[1] ?? '#64748B' }} />
                  <span className="flex-1 text-[#DCE3F2]">{CAT[c]?.[0] ?? c}</span>
                  <span className="tabular-nums text-white">{Math.round((v / Math.max(1, content.templates)) * 100)}%</span>
                </li>
              ))}
            </ul>
          </div>
        </Panel>

        <Panel icon={Zap} title="Recent Activity" more={{ to: '/logs', label: 'View All' }} className="lg:col-span-2 2xl:col-span-1">
          {data.activity.length ? (
            <ul className="space-y-1">
              {data.activity.slice(0, 7).map((e, i) => {
                const [Icon, color, say] = EVENT[e.kind] ?? EVENT.log;
                return (
                  <li key={i} className="flex items-center gap-3 rounded-lg px-1 py-1.5">
                    <Icon className={`h-5 w-5 shrink-0 ${color}`} aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-[14.5px] text-[#E6EBF7]" dir="auto">
                      {say(e.who ?? 'Someone', e.what ?? '')}
                    </span>
                    <span className="shrink-0 text-[13px] text-[#9AA8C7]">{ago(e.at)}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty>Nothing has happened yet.</Empty>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-4">
        <Panel icon={LayoutTemplate} title="Most Used Templates">
          {studio.topTemplates.length ? (
            <ul className="space-y-2">
              {studio.topTemplates.map((t) => (
                <li key={t.id} className="flex items-center gap-3">
                  {t.preview ? <img src={`${SITE}${t.preview}`} alt="" loading="lazy" className="h-12 w-9 shrink-0 rounded-md object-cover" /> : <span className="h-12 w-9 rounded-md bg-white/10" />}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] text-white">{t.name}</span>
                    <span className="block text-[13px] text-[#9AA8C7]">{CAT[t.category]?.[0] ?? t.category}</span>
                  </span>
                  <span className="text-[14px] tabular-nums text-[#DCE3F2]">
                    {num(t.projects)} {t.projects === 1 ? 'video' : 'videos'}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No template has been used yet.</Empty>
          )}
        </Panel>

        <Panel icon={MessagesSquare} title="Ummah Community" more={{ to: '/soon/content', label: 'Moderate' }}>
          <div className="grid grid-cols-3 gap-2 text-center">
            {(
              [
                ['Questions', content.posts, 'text-[#C084FC]'],
                ['Answers', content.answers, 'text-[#38BDF8]'],
                ['Open reports', content.openReports, content.openReports ? 'text-[#FB7185]' : 'text-[#4ADE80]'],
              ] as const
            ).map(([l, v, c]) => (
              <div key={l} className="rounded-xl border border-white/8 bg-white/[0.02] px-2 py-3">
                <p className={`text-[24px] font-bold tabular-nums ${c}`}>{num(v)}</p>
                <p className="text-[13px] text-[#C9D3EA]">{l}</p>
              </div>
            ))}
          </div>
          <a href={`${SITE}/ummah`} className="mt-3 block text-center text-[13.5px] text-[#A5B4FC] hover:text-white">
            Open Ummah on the website
          </a>
        </Panel>

        <Panel icon={ShieldCheck} title="System Health" more={{ to: '/system', label: 'View Details' }}>
          <div className="grid grid-cols-2 gap-2.5">
            {(
              [
                [Server, 'API Server', 'Healthy', `up ${Math.floor(server.apiUptimeSec / 3600)} h`, true],
                [Database, 'Database', server.dbMs < 200 ? 'Healthy' : 'Slow', `${server.dbMs} ms`, server.dbMs < 200],
                [HardDrive, 'Disk', diskUsed == null ? '—' : `${diskUsed}% used`, server.disk ? `${bytes(server.disk.freeBytes)} free` : '', diskUsed == null || diskUsed < 85],
                [Activity, 'CPU & Memory', `${load}% / ${memUsed}%`, `${server.cpus} cores`, load < 90 && memUsed < 90],
              ] as [LucideIcon, string, string, string, boolean][]
            ).map(([Icon, l, v, s, ok]) => (
              <div key={l} className={`rounded-xl border px-3 py-2.5 ${ok ? 'border-[#22C55E]/40 bg-[#14532D]/20' : 'border-[#FB7185]/50 bg-[#4C0519]/30'}`}>
                <Icon className={`h-5 w-5 ${ok ? 'text-[#4ADE80]' : 'text-[#FB7185]'}`} aria-hidden="true" />
                <p className="mt-1 text-[13.5px] text-[#DCE3F2]">{l}</p>
                <p className={`text-[15px] font-bold ${ok ? 'text-[#86EFAC]' : 'text-[#FDA4AF]'}`}>{v}</p>
                <p className="text-[12.5px] text-[#9AA8C7]">{s}</p>
              </div>
            ))}
          </div>
        </Panel>

        <Panel icon={Zap} title="Quick Actions">
          <div className="grid grid-cols-2 gap-2.5">
            <Link to="/users" className={`${BTN} h-12 border-[#60A5FA]/60 bg-gradient-to-b from-[#2563EB] to-[#1E3A8A]`}>
              <Users className="h-5 w-5" aria-hidden="true" /> Manage Users
            </Link>
            <Link to="/roles" className={`${BTN} h-12 border-[#C084FC]/60 bg-gradient-to-b from-[#7C3AED] to-[#4C1D95]`}>
              <LockKeyhole className="h-5 w-5" aria-hidden="true" /> Roles
            </Link>
            <Link to="/logs" className={`${BTN} h-12 border-[#4ADE80]/60 bg-gradient-to-b from-[#16A34A] to-[#14532D]`}>
              <FileText className="h-5 w-5" aria-hidden="true" /> Audit Log
            </Link>
            <a href={`${SITE}/app/studio`} className={`${BTN} h-12 border-[#FBBF24]/60 bg-gradient-to-b from-[#D97706] to-[#78350F]`}>
              <Plus className="h-5 w-5" aria-hidden="true" /> Open Studio
            </a>
          </div>
        </Panel>
      </div>
      <p className="text-end text-[12.5px] text-[#7F8CAD]">Figures as of {new Date(data.generatedAt).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })}</p>
    </>
  );
}
