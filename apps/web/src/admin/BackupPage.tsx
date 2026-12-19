/** Backup & Maintenance: the encrypted backups in R2, whether the scheduled jobs run, and server upkeep. */
import { AlertTriangle, Archive, CalendarClock, Check, CircleX, Cpu, Database, HardDrive, Lock, RotateCcw, Server, ShieldCheck, X } from 'lucide-react';
import { ago, bytes, duration, num, useAdmin } from './data.ts';
import { Banner, Empty, Loading, PANEL, Panel, Stat } from './ui.tsx';

interface Backup {
  backups: { date: string; files: { name: string; bytes: number; at: string | null }[] }[];
  r2Reachable: boolean;
  scheduler: { installed: boolean; running: boolean };
  jobs: { what: string; schedule: string; user: string }[];
  keepDays: number;
  included: string[];
  notIncluded: string[];
  server: {
    disk: { totalBytes: number; freeBytes: number } | null;
    databases: { name: string; bytes: number }[] | null;
    rebootNeeded: boolean;
    uptimeSec: number;
    apiUptimeSec: number;
    node: string;
    load: number[];
    cpus: number;
  };
}

const kind = (n: string) => (n.startsWith('db-') ? 'Databases' : n.startsWith('vmail-') ? 'Mailboxes' : n);
const longDate = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function BackupPage() {
  const { data, error, reload } = useAdmin<Backup>('/backup');
  return (
    <>
      <Banner icon={Archive} title="Backup &" gold="Maintenance" sub="Encrypted copies of the databases and mailboxes, the jobs that make them, and the health of the server." />
      {data ? <Body d={data} /> : <Loading error={error} onRetry={reload} />}
    </>
  );
}

function Body({ d }: { d: Backup }) {
  const last = d.backups[0];
  const lastAt = last ? Date.parse(`${last.date}T23:59:59Z`) : 0;
  const stale = !last || Date.now() - lastAt > 2 * 864e5;
  const ok = d.scheduler.installed && d.scheduler.running && !stale;
  const size = (b: Backup['backups'][number]) => b.files.reduce((s, f) => s + f.bytes, 0);
  const s = d.server;
  const dbTotal = (s.databases ?? []).reduce((t, x) => t + x.bytes, 0);
  return (
    <>
      {!ok && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-[#FB7185]/50 bg-[#4C0519]/40 p-4 text-[14.5px] text-[#FECDD3]">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#FB7185]" aria-hidden="true" />
          <div>
            <p className="font-semibold text-white">Backups are not up to date.</p>
            <p className="mt-1 leading-relaxed">
              {!d.scheduler.installed
                ? 'The program that runs scheduled jobs (cron) is not installed on the server, so the nightly backup and the other scheduled jobs below do not run.'
                : !d.scheduler.running
                  ? 'The program that runs scheduled jobs (cron) is stopped, so the nightly backup does not run.'
                  : 'The nightly backup has not made a new copy in the last two days.'}{' '}
              {last ? `The newest backup is from ${longDate(last.date)}.` : 'There is no backup in R2.'}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <Stat icon={Archive} label="Newest Backup" value={last ? longDate(last.date) : 'None'} sub={last ? (stale ? 'too old' : 'up to date') : 'in R2'} tone={stale ? 'rose' : 'green'} />
        <Stat icon={CalendarClock} label="Nightly Backup" value={ok ? 'Running' : 'Not running'} sub="02:10 UTC, kept 7 days" tone={ok ? 'teal' : 'amber'} />
        <Stat icon={Lock} label="Copies Kept" value={num(d.backups.length)} sub="encrypted, in Cloudflare R2" tone="violet" />
        <Stat icon={Database} label="Databases" value={bytes(dbTotal)} sub={`${(s.databases ?? []).length} databases`} tone="blue" />
        <Stat icon={HardDrive} label="Disk Free" value={s.disk ? bytes(s.disk.freeBytes) : '—'} sub={s.disk ? `of ${bytes(s.disk.totalBytes)}` : undefined} tone="sky" />
        <Stat icon={RotateCcw} label="Server Restart" value={s.rebootNeeded ? 'Needed' : 'Not needed'} sub={`running ${duration(s.uptimeSec)}`} tone={s.rebootNeeded ? 'amber' : 'slate'} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_400px]">
        <Panel icon={Archive} title="Backups in R2" note={d.r2Reachable ? `kept ${d.keepDays} days` : 'R2 could not be reached'}>
          {d.backups.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-[14.5px]">
                <thead>
                  <tr className="border-b border-white/10 text-[13.5px] text-[#C9D3EA]">
                    {['Date', 'Contains', 'Size', 'Uploaded'].map((h) => (
                      <th key={h} scope="col" className="px-2 py-2.5 text-start font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {d.backups.map((b) => (
                    <tr key={b.date} className="border-b border-white/6">
                      <td className="whitespace-nowrap px-2 py-2.5 text-white">{longDate(b.date)}</td>
                      <td className="px-2 py-2.5 text-[#C9D3EA]">{b.files.map((f) => kind(f.name)).join(', ')}</td>
                      <td className="px-2 py-2.5 tabular-nums text-[#C9D3EA]">{bytes(size(b))}</td>
                      <td className="whitespace-nowrap px-2 py-2.5 text-[#C9D3EA]">{b.files[0]?.at ? ago(b.files[0].at) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>{d.r2Reachable ? 'No backup in R2 yet.' : 'R2 storage could not be reached.'}</Empty>
          )}
          <p className="mt-3 text-[13px] leading-relaxed text-[#9AA8C7]">
            Each copy is encrypted on the server before upload (AES-256). The key stays on the server, so a copy cannot be read without it. Restoring is done on the server, not from this screen.
          </p>
        </Panel>
        <div className="space-y-4">
          <Panel icon={ShieldCheck} title="What Is Backed Up">
            <ul className="space-y-2 text-[14px]">
              {d.included.map((x) => (
                <li key={x} className="flex gap-2 text-white">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#4ADE80]" aria-hidden="true" /> {x}
                </li>
              ))}
              {d.notIncluded.map((x) => (
                <li key={x} className="flex gap-2 text-[#C9D3EA]">
                  <X className="mt-0.5 h-4 w-4 shrink-0 text-[#9AA8C7]" aria-hidden="true" /> {x}
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Panel icon={CalendarClock} title="Scheduled Jobs" note={d.scheduler.installed ? (d.scheduler.running ? 'scheduler running' : 'scheduler stopped') : 'scheduler not installed'}>
          {d.jobs.length ? (
            <ul className="divide-y divide-white/6">
              {d.jobs.map((j) => (
                <li key={j.what} className="flex items-center gap-3 py-2.5 text-[14.5px]">
                  {d.scheduler.installed && d.scheduler.running ? (
                    <Check className="h-5 w-5 shrink-0 text-[#4ADE80]" aria-label="Runs" />
                  ) : (
                    <CircleX className="h-5 w-5 shrink-0 text-[#FB7185]" aria-label="Does not run" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block text-white">{j.what}</span>
                    <span className="text-[13px] text-[#9AA8C7]">{j.schedule}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No scheduled jobs found.</Empty>
          )}
          <p className="mt-2 text-[13px] text-[#9AA8C7]">Word sync, publishing and the news collection use their own timers and are on the AI & Automation screen.</p>
        </Panel>
        <Panel icon={Server} title="Server Upkeep">
          <dl className="grid gap-x-6 sm:grid-cols-2">
            {(
              [
                ['Server running', duration(s.uptimeSec)],
                ['API running', duration(s.apiUptimeSec)],
                ['Load (1 min)', `${s.load[0]?.toFixed(2) ?? '—'} on ${s.cpus} cores`],
                ['Node.js', s.node],
                ['Restart needed', s.rebootNeeded ? 'Yes, after updates' : 'No'],
                ['Disk used', s.disk ? `${Math.round(((s.disk.totalBytes - s.disk.freeBytes) / s.disk.totalBytes) * 100)}%` : '—'],
              ] as [string, string][]
            ).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-white/6 py-2 text-[14px]">
                <dt className="text-[#9AA8C7]">{k}</dt>
                <dd className="text-end text-white">{v}</dd>
              </div>
            ))}
          </dl>
          {s.databases && (
            <div className={`${PANEL} mt-3 !p-3`}>
              <p className="mb-1.5 flex items-center gap-1.5 text-[13.5px] font-semibold text-[#C9D3EA]">
                <Cpu className="h-4 w-4" aria-hidden="true" /> Database sizes
              </p>
              <ul className="space-y-1 text-[14px]">
                {s.databases.map((x) => (
                  <li key={x.name} className="flex justify-between gap-3">
                    <span className="font-mono text-[13px] text-white">{x.name}</span>
                    <span className="tabular-nums text-[#C9D3EA]">{bytes(x.bytes)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}
