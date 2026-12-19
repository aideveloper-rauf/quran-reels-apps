/** AI & Automation (design "AI Training Dashboard"): word sync coverage, recitations being measured, automatic jobs and AI providers. */
import { useMemo, useState } from 'react';
import { AudioWaveform, Bot, Check, ChevronLeft, ChevronRight, CircleAlert, Clock, Cpu, ExternalLink, Gauge, ListChecks, Search, ShieldCheck, Timer, Workflow } from 'lucide-react';
import { SITE, ago, num, useAdmin } from './data.ts';
import { Bar, Banner, BTN_GHOST, Empty, INPUT, Loading, Panel, Ring, Stat } from './ui.tsx';

interface Reciter {
  id: string;
  name: string;
  arabic: string;
  narrator: string;
  style: string | null;
  surahsWithWords: number;
  source: string | null;
  finishedAt: string | null;
  held: number;
  measuring: { fromSurah: number; done: number } | null;
}
interface Job { unit: string; name: string; what: string; every: string; installed: boolean; on: boolean; lastRun: string | null; lastResult: string | null }
interface Ai {
  reciters: Reciter[];
  jobs: Job[];
  ai: { providers: { id: string; name: string; model: string | null; enabled: boolean }[] };
  surahs: number;
}

const NARRATOR: Record<string, string> = { hafs: 'Hafs', warsh: 'Warsh', qalon: 'Qalun', qaloon: 'Qalun', doori: 'Ad-Duri', soosi: 'As-Susi', bazzi: 'Al-Bazzi', qunbol: 'Qunbul', shuba: "Shu'ba" };
const narrator = (n: string) => NARRATOR[n] ?? n.charAt(0).toUpperCase() + n.slice(1);

export function AiPage() {
  const { data, error, reload } = useAdmin<Ai>('/ai');
  return (
    <>
      <Banner icon={Bot} title="AI &" gold="Automation" sub="Word sync for the recitations, the work still being measured, and the jobs that run by themselves on our server." />
      {data ? <Body d={data} /> : <Loading error={error} onRetry={reload} />}
    </>
  );
}

function Body({ d }: { d: Ai }) {
  const hafs = d.reciters.filter((r) => r.narrator === 'hafs');
  const full = d.reciters.filter((r) => r.surahsWithWords >= d.surahs).length;
  const some = d.reciters.filter((r) => r.surahsWithWords > 0).length;
  const surahs = d.reciters.reduce((s, r) => s + r.surahsWithWords, 0);
  const held = d.reciters.reduce((s, r) => s + r.held, 0);
  const measuring = d.reciters.filter((r) => r.measuring);
  const jobsOn = d.jobs.filter((j) => j.on).length;
  const hafsSurahs = hafs.length * d.surahs;
  const hafsDone = hafs.reduce((s, r) => s + r.surahsWithWords, 0);
  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <Stat icon={AudioWaveform} label="Reciters with Word Sync" value={`${some} / ${d.reciters.length}`} sub={`${full} with every surah`} tone="green" />
        <Stat icon={ListChecks} label="Surahs with Words" value={num(surahs)} sub="highlighted while playing" tone="teal" />
        <Stat icon={Gauge} label="Being Measured" value={num(measuring.length)} sub="recitations without published timings" tone="blue" />
        <Stat icon={ShieldCheck} label="Held Back" value={num(held)} sub="surahs that failed the accuracy check" tone="amber" />
        <Stat icon={Workflow} label="Automatic Jobs" value={`${jobsOn} / ${d.jobs.length}`} sub="switched on" tone="violet" />
        <Stat icon={Bot} label="AI Providers" value={num(d.ai.providers.length)} sub={d.ai.providers.length ? 'set up' : 'none set up yet'} tone="rose" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <ReciterTable d={d} />
        <div className="space-y-4">
          <Panel icon={Gauge} title="Word Sync Coverage" note="Hafs recitations">
            <div className="flex flex-col items-center gap-4 sm:flex-row xl:flex-col 2xl:flex-row">
              <Ring
                parts={[
                  { value: hafsDone, color: '#22C55E' },
                  { value: Math.max(0, hafsSurahs - hafsDone), color: 'rgba(255,255,255,0.1)' },
                ]}
                center={`${hafsSurahs ? ((hafsDone / hafsSurahs) * 100).toFixed(1) : 0}%`}
                sub="of surahs"
              />
              <dl className="w-full space-y-2 text-[14px]">
                {(
                  [
                    ['Surahs with words', num(hafsDone)],
                    ['All Hafs surahs', num(hafsSurahs)],
                    ['Reciters complete', num(full)],
                    ['Other narrations', 'need their own text first'],
                  ] as [string, string][]
                ).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3 border-b border-white/6 pb-1.5">
                    <dt className="text-[#9AA8C7]">{k}</dt>
                    <dd className="text-end text-white">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </Panel>
          <Panel icon={Cpu} title="Being Measured Now" note="short surahs first">
            {measuring.length ? (
              <ul className="space-y-3">
                {measuring.map((r) => (
                  <li key={r.id}>
                    <div className="mb-1 flex justify-between gap-3 text-[14px]">
                      <span className="truncate text-white">{r.name}</span>
                      <span className="shrink-0 tabular-nums text-[#C9D3EA]">
                        {r.measuring!.done} / {d.surahs}
                      </span>
                    </div>
                    <Bar value={r.measuring!.done} max={d.surahs} color="bg-[#38BDF8]" />
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>Nothing is being measured.</Empty>
            )}
            <p className="mt-3 text-[13px] leading-relaxed text-[#9AA8C7]">Our own word sync servers measure these, one surah at a time, at low priority. Each finished surah is checked and published within the hour.</p>
          </Panel>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_420px]">
        <Panel icon={Timer} title="Automatic Jobs" note="on our server">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-[14.5px]">
              <thead>
                <tr className="border-b border-white/10 text-[13.5px] text-[#C9D3EA]">
                  {['Job', 'Runs', 'Last run', 'Result', 'State'].map((h) => (
                    <th key={h} scope="col" className="px-2 py-2.5 text-start font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {d.jobs.map((j) => (
                  <tr key={j.unit} className="border-b border-white/6 align-top">
                    <td className="px-2 py-2.5">
                      <span className="block text-white">{j.name}</span>
                      <span className="text-[13px] text-[#9AA8C7]">{j.what}</span>
                    </td>
                    <td className="whitespace-nowrap px-2 py-2.5 text-[#C9D3EA]">{j.every}</td>
                    <td className="whitespace-nowrap px-2 py-2.5 text-[#C9D3EA]">{j.lastRun ? ago(j.lastRun) : '—'}</td>
                    <td className="px-2 py-2.5">
                      {j.lastResult === 'success' ? (
                        <span className="inline-flex items-center gap-1 text-[#4ADE80]">
                          <Check className="h-4 w-4" aria-hidden="true" /> Fine
                        </span>
                      ) : j.lastResult ? (
                        <span className="inline-flex items-center gap-1 text-[#FB7185]">
                          <CircleAlert className="h-4 w-4" aria-hidden="true" /> Failed
                        </span>
                      ) : (
                        <span className="text-[#9AA8C7]">—</span>
                      )}
                    </td>
                    <td className="px-2 py-2.5">
                      {!j.installed ? (
                        <span className="inline-flex h-6 items-center rounded-md bg-white/10 px-2.5 text-[12.5px] font-semibold text-[#C9D3EA]">Not here</span>
                      ) : j.on ? (
                        <span className="inline-flex h-6 items-center rounded-md bg-[#15803D] px-2.5 text-[12.5px] font-semibold text-white">On</span>
                      ) : (
                        <span className="inline-flex h-6 items-center rounded-md bg-[#B45309] px-2.5 text-[12.5px] font-semibold text-white">Off</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
        <Panel icon={Bot} title="AI Providers">
          {d.ai.providers.length ? (
            <ul className="divide-y divide-white/6">
              {d.ai.providers.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-[14.5px]">
                  <span>
                    <span className="block text-white">{p.name}</span>
                    <span className="text-[13px] text-[#9AA8C7]">{p.model ?? 'no model chosen'}</span>
                  </span>
                  <span className={`inline-flex h-6 items-center rounded-md px-2.5 text-[12.5px] font-semibold text-white ${p.enabled ? 'bg-[#15803D]' : 'bg-white/15'}`}>{p.enabled ? 'Active' : 'Off'}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[14.5px] leading-relaxed text-[#DCE3F2]">
              No AI provider is set up. The site does not need one: word sync, search and the Quran text work without it. A provider is only used by the Studio's AI design helper.
            </p>
          )}
          <ul className="mt-3 space-y-1.5 text-[13.5px] text-[#C9D3EA]">
            <li className="flex gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#4ADE80]" aria-hidden="true" /> The Quran text is never written or changed by AI.
            </li>
            <li className="flex gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#4ADE80]" aria-hidden="true" /> Provider keys stay on the server and are never shown here.
            </li>
          </ul>
          <a href={`${SITE}/app/studio?section=admin`} target="_blank" rel="noreferrer" className={`${BTN_GHOST} mt-4 w-full`}>
            Set up providers in the Studio settings <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        </Panel>
      </div>
    </>
  );
}

function ReciterTable({ d }: { d: Ai }) {
  const [q, setQ] = useState('');
  const [state, setState] = useState<'' | 'full' | 'part' | 'none' | 'held'>('');
  const [page, setPage] = useState(0);
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return d.reciters
      .filter(
        (r) =>
          (!n || `${r.name} ${r.arabic} ${r.id}`.toLowerCase().includes(n)) &&
          (!state ||
            (state === 'full' ? r.surahsWithWords >= d.surahs : state === 'part' ? r.surahsWithWords > 0 && r.surahsWithWords < d.surahs : state === 'held' ? r.held > 0 : r.surahsWithWords === 0)),
      )
      .sort((a, b) => b.surahsWithWords - a.surahsWithWords || a.name.localeCompare(b.name));
  }, [d, q, state]);
  const PAGE = 12;
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  return (
    <Panel icon={AudioWaveform} title="Word Sync by Reciter" note="words light up while the recitation plays">
      <div className="mb-3 flex flex-wrap gap-2">
        <label className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA8C7]" aria-hidden="true" />
          <input value={q} onChange={(e) => (setQ(e.target.value), setPage(0))} placeholder="Search reciter…" aria-label="Search reciters" className={`${INPUT} w-full ps-9`} />
        </label>
        <select value={state} onChange={(e) => (setState(e.target.value as typeof state), setPage(0))} aria-label="Word sync state" className={INPUT}>
          <option value="">Every state</option>
          <option value="full">Every surah</option>
          <option value="part">Some surahs</option>
          <option value="held">Some held back</option>
          <option value="none">None yet</option>
        </select>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-[14.5px]">
          <thead>
            <tr className="border-b border-white/10 text-[13.5px] text-[#C9D3EA]">
              {['Reciter', 'Narration', 'Surahs with words', 'Timings from', 'Held back'].map((h) => (
                <th key={h} scope="col" className="px-2 py-2.5 text-start font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.slice(page * PAGE, page * PAGE + PAGE).map((r) => (
              <tr key={r.id} className="border-b border-white/6">
                <td className="px-2 py-2">
                  <span className="block text-white">{r.name}</span>
                  <span className="text-[13px] text-[#9AA8C7]" dir="rtl" lang="ar">
                    {r.arabic}
                  </span>
                </td>
                <td className="px-2 py-2 text-[#C9D3EA]">
                  {narrator(r.narrator)}
                  {r.style === 'mujawwad' ? ' · mujawwad' : ''}
                </td>
                <td className="w-44 px-2 py-2">
                  <span className="mb-1 block text-[13px] tabular-nums text-white">
                    {r.surahsWithWords} / {d.surahs}
                  </span>
                  <Bar value={r.surahsWithWords} max={d.surahs} color={r.surahsWithWords >= d.surahs ? 'bg-[#22C55E]' : 'bg-[#FBBF24]'} />
                </td>
                <td className="px-2 py-2 text-[#C9D3EA]">{r.source ?? (r.narrator === 'hafs' ? 'waiting' : 'needs its own text')}</td>
                <td className="px-2 py-2 tabular-nums">{r.held ? <span className="text-[#FBBF24]">{r.held}</span> : <span className="text-[#9AA8C7]">0</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && <Empty>No reciter matches.</Empty>}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[14px] text-[#C9D3EA]">
        <span>
          Showing {shown.length ? page * PAGE + 1 : 0}–{Math.min(shown.length, page * PAGE + PAGE)} of {shown.length}
        </span>
        <span className="flex items-center gap-1.5">
          <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Previous page" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 disabled:opacity-40">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[80px] text-center">
            Page {page + 1} of {pages}
          </span>
          <button type="button" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} aria-label="Next page" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 disabled:opacity-40">
            <ChevronRight className="h-4 w-4" />
          </button>
        </span>
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-[#9AA8C7]">
        <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Timings from mp3quran.net are used with their permission; the others are measured on our own servers.
      </p>
    </Panel>
  );
}
