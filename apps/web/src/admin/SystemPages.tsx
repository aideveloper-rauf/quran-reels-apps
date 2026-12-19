/** Logs & Monitoring and System Health. */
import { useMemo, useState } from 'react';
import { Activity, Clapperboard, Cpu, Database, FileText, HardDrive, MemoryStick, Search, Server, ShieldCheck, Timer } from 'lucide-react';
import { bytes, dateTime, duration, num, useAdmin, type LogRow, type Overview, type RenderJob } from './data.ts';
import { Banner, Bar, BTN_GHOST, Empty, INPUT, Loading, Panel, Pill, Stat } from './ui.tsx';

const JOB_COLOR: Record<string, string> = { completed: 'text-[#86EFAC]', failed: 'text-[#FDA4AF]', queued: 'text-[#FDE68A]', processing: 'text-[#7DD3FC]' };

export function LogsPage() {
  const logs = useAdmin<{ logs: LogRow[] }>('/audit-logs/details');
  const jobs = useAdmin<{ jobs: RenderJob[] }>('/jobs');
  const [tab, setTab] = useState<'audit' | 'renders'>(() => (new URLSearchParams(window.location.search).get('tab') === 'renders' ? 'renders' : 'audit'));
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (logs.data?.logs ?? []).filter((l) => !n || `${l.action} ${l.by ?? ''} ${l.targetType ?? ''} ${l.details ?? ''}`.toLowerCase().includes(n));
  }, [logs.data, q]);
  const banner = <Banner icon={FileText} title="Logs &" gold="Monitoring" sub="What was changed, by whom, and how the video renders went." />;
  return (
    <>
      {banner}
      <div className="flex gap-2">
        <Pill on={tab === 'audit'} onClick={() => setTab('audit')}>
          Audit Log
        </Pill>
        <Pill on={tab === 'renders'} onClick={() => setTab('renders')}>
          Video Renders
        </Pill>
      </div>
      {tab === 'audit' ? (
        <Panel icon={FileText} title="Audit Log" note="newest 200" right={<button type="button" onClick={logs.reload} className={`${BTN_GHOST} h-9`}>Refresh</button>}>
          <label className="relative mb-3 block max-w-[420px]">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA8C7]" aria-hidden="true" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by action or person…" aria-label="Filter the log" className={`${INPUT} w-full ps-9`} />
          </label>
          {!logs.data ? (
            <Loading error={logs.error} onRetry={logs.reload} />
          ) : list.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-[14px]">
                <thead>
                  <tr className="border-b border-white/10 text-[#C9D3EA]">
                    {['Date & Time', 'Action', 'By', 'On', 'Details'].map((h) => (
                      <th key={h} scope="col" className="px-2 py-2 text-start font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {list.map((l) => (
                    <tr key={l.id} className="border-b border-white/6 align-top">
                      <td className="whitespace-nowrap px-2 py-2 text-[#C9D3EA]">{dateTime(l.at)}</td>
                      <td className="px-2 py-2 font-medium text-white">{l.action.replace(/[._]/g, ' ')}</td>
                      <td className="px-2 py-2 text-[#DCE3F2]">{l.by ?? 'System'}</td>
                      <td className="px-2 py-2 text-[#DCE3F2]">{l.targetType ?? '—'}</td>
                      <td className="max-w-[420px] truncate px-2 py-2 font-mono text-[12.5px] text-[#9AA8C7]" title={l.details ?? undefined}>
                        {l.details ?? ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>No log entries match.</Empty>
          )}
        </Panel>
      ) : (
        <Panel icon={Clapperboard} title="Video Renders" note="newest 50" right={<button type="button" onClick={jobs.reload} className={`${BTN_GHOST} h-9`}>Refresh</button>}>
          {!jobs.data ? (
            <Loading error={jobs.error} onRetry={jobs.reload} />
          ) : jobs.data.jobs.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-[14px]">
                <thead>
                  <tr className="border-b border-white/10 text-[#C9D3EA]">
                    {['Started', 'Status', 'Progress', 'Tries', 'Took', 'Problem'].map((h) => (
                      <th key={h} scope="col" className="px-2 py-2 text-start font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {jobs.data.jobs.map((j) => (
                    <tr key={j.id} className="border-b border-white/6">
                      <td className="whitespace-nowrap px-2 py-2 text-[#C9D3EA]">{dateTime(j.created_at)}</td>
                      <td className={`px-2 py-2 font-semibold capitalize ${JOB_COLOR[j.status] ?? 'text-white'}`}>{j.status}</td>
                      <td className="w-[180px] px-2 py-2">
                        <Bar value={j.progress_pct} max={100} color={j.status === 'failed' ? 'bg-[#FB7185]' : 'bg-[#22C55E]'} />
                      </td>
                      <td className="px-2 py-2 tabular-nums text-[#DCE3F2]">{j.attempts}</td>
                      <td className="px-2 py-2 tabular-nums text-[#DCE3F2]">{Math.max(0, Math.round((Date.parse(j.updated_at) - Date.parse(j.created_at)) / 1000))} s</td>
                      <td className="max-w-[360px] truncate px-2 py-2 text-[#FDA4AF]" title={j.error_message ?? undefined}>
                        {j.error_message ?? ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>No video has been rendered yet.</Empty>
          )}
        </Panel>
      )}
    </>
  );
}

export function SystemPage() {
  const { data, error, reload } = useAdmin<Overview>('/overview');
  const banner = <Banner icon={Server} title="System" gold="Health" sub="The Studio server: database, disk, memory and video rendering." />;
  if (!data)
    return (
      <>
        {banner}
        <Loading error={error} onRetry={reload} />
      </>
    );
  const s = data.server;
  const memUsed = s.memTotal - s.memFree;
  const disk = s.disk;
  const renders = data.studio.renders;
  return (
    <>
      {banner}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Database} tone={s.dbMs < 200 ? 'green' : 'rose'} label="Database" value={`${s.dbMs} ms`} sub={s.dbMs < 200 ? 'Answering quickly' : 'Answering slowly'} />
        <Stat icon={Cpu} tone="violet" label="CPU Load (1 min)" value={`${Math.round((s.load[0] / s.cpus) * 100)}%`} sub={`${s.cpus} cores · ${s.load.map((l) => l.toFixed(2)).join(' / ')}`} />
        <Stat icon={MemoryStick} tone="sky" label="Memory Used" value={`${Math.round((memUsed / s.memTotal) * 100)}%`} sub={`${bytes(memUsed)} of ${bytes(s.memTotal)}`} />
        <Stat icon={HardDrive} tone="amber" label="Disk Used" value={disk ? `${Math.round(((disk.totalBytes - disk.freeBytes) / disk.totalBytes) * 100)}%` : '—'} sub={disk ? `${bytes(disk.freeBytes)} free of ${bytes(disk.totalBytes)}` : 'Not available'} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel icon={Timer} title="Running Time">
          <dl className="space-y-2 text-[15px]">
            {(
              [
                ['API service', duration(s.apiUptimeSec)],
                ['Server', duration(s.uptimeSec)],
                ['Node.js', s.node],
                ['Checked', dateTime(data.generatedAt)],
              ] as [string, string][]
            ).map(([k, v]) => (
              <div key={k} className="flex justify-between border-b border-white/6 pb-1.5">
                <dt className="text-[#9AA8C7]">{k}</dt>
                <dd className="text-white">{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
        <Panel icon={Activity} title="Video Rendering" more={{ to: '/logs', label: 'Render log' }}>
          <dl className="space-y-2 text-[15px]">
            {(
              [
                ['Completed', renders.completed ?? 0],
                ['Waiting or rendering', (renders.queued ?? 0) + (renders.processing ?? 0)],
                ['Failed', renders.failed ?? 0],
                ['Video files stored', data.studio.exports],
              ] as [string, number][]
            ).map(([k, v]) => (
              <div key={k} className="flex justify-between border-b border-white/6 pb-1.5">
                <dt className="text-[#9AA8C7]">{k}</dt>
                <dd className="tabular-nums text-white">{num(v)}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>
      <Panel icon={ShieldCheck} title="Protection">
        <ul className="grid gap-2 text-[14.5px] text-[#DCE3F2] md:grid-cols-2">
          {[
            'Every admin call checks the admin role on the server',
            'The admin address is hidden from search engines',
            'Sign-in attempts are limited per visitor to stop password guessing',
            'Suspending a user signs them out on every device at once',
          ].map((t) => (
            <li key={t} className="flex gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#4ADE80]" aria-hidden="true" /> {t}
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
