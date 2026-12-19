/** Media & Storage (design "Media Management Dashboard"): our recitation audio copy, rendered videos, uploads and disk space. */
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AudioLines, Check, ChevronLeft, ChevronRight, Clapperboard, Cloud, Database, FileAudio, FolderOpen, HardDrive, Image as ImageIcon, Loader2, Music, Search, Upload, type LucideIcon,
} from 'lucide-react';
import { ago, bytes, date, num, useAdmin } from './data.ts';
import { Bar, Banner, Empty, INPUT, Loading, PANEL, Panel, Pill, Ring, Stat } from './ui.tsx';

interface Copy { id: string; name: string; arabic: string; narrator: string; style: string | null; files: number; bytes: number; ready: boolean; lastAt: string | null }
interface Media {
  audio: { recitations: Copy[]; duas: { files: number; bytes: number }; copying: boolean; lastFileAt: string | null };
  uploads: { type: string; status: string; files: number; bytes: number }[];
  uploadList: { id: string; type: string; name: string | null; mime: string; bytes: number; durationMs: number | null; width: number | null; height: number | null; status: string; rights: boolean; by: string | null; at: string }[];
  videos: { id: string; title: string; by: string | null; template: string | null; bytes: number; durationMs: number; at: string; expiresAt: string }[];
  renders: Record<string, number>;
  disk: { totalBytes: number; freeBytes: number } | null;
  surahs: number;
}

const AUDIO = 'https://audio.quranstudio.org';
const TEMPLATE_IMAGES = 166;
const NARRATOR: Record<string, string> = { hafs: 'Hafs', warsh: 'Warsh', qalon: 'Qalun', qaloon: 'Qalun', doori: 'Ad-Duri', soosi: 'As-Susi', bazzi: 'Al-Bazzi', qunbol: 'Qunbul', shuba: "Shu'ba" };
const narrator = (n: string) => NARRATOR[n] ?? n.charAt(0).toUpperCase() + n.slice(1);
const mmss = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.round((ms % 60000) / 1000)).padStart(2, '0')}`;
type Tab = 'audio' | 'videos' | 'uploads';

export function MediaPage() {
  const { data, error, reload } = useAdmin<Media>('/media');
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab | null) ?? 'audio';
  if (!data) {
    return (
      <>
        <Banner icon={FolderOpen} title="Media &" gold="Storage" sub="Recitation audio, rendered videos, uploaded files and the space they use." />
        <Loading error={error} onRetry={reload} />
      </>
    );
  }
  const r = data.audio.recitations;
  const audioBytes = r.reduce((s, x) => s + x.bytes, 0) + data.audio.duas.bytes;
  const audioFiles = r.reduce((s, x) => s + x.files, 0) + data.audio.duas.files;
  const ready = r.filter((x) => x.ready).length;
  const videoBytes = data.videos.reduce((s, v) => s + v.bytes, 0);
  const live = data.uploads.filter((u) => u.status !== 'deleted' && u.status !== 'expired');
  const uploadFiles = live.reduce((s, u) => s + u.files, 0);
  const uploadBytes = live.reduce((s, u) => s + u.bytes, 0);
  const d = data.disk;
  const used = d ? d.totalBytes - d.freeBytes : 0;

  const tabs: [Tab, string, LucideIcon][] = [
    ['audio', `Quran Audio (${r.length})`, AudioLines],
    ['videos', `Rendered Videos (${data.videos.length})`, Clapperboard],
    ['uploads', `Uploads (${uploadFiles})`, Upload],
  ];

  return (
    <>
      <Banner icon={FolderOpen} title="Media &" gold="Storage" sub="Recitation audio on our own server, videos made in the Studio, files people uploaded, and the space they use." />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <Stat icon={FileAudio} label="Audio Files" value={num(audioFiles)} sub={`${bytes(audioBytes)} on our server`} tone="green" />
        <Stat icon={AudioLines} label="Recitations Copied" value={`${ready} / ${r.length}`} sub={data.audio.copying ? 'copying now' : 'copy paused or finished'} tone="teal" />
        <Stat icon={Clapperboard} label="Rendered Videos" value={num(data.videos.length)} sub={bytes(videoBytes)} tone="blue" />
        <Stat icon={Upload} label="Uploaded Files" value={num(uploadFiles)} sub={bytes(uploadBytes)} tone="violet" />
        <Stat icon={ImageIcon} label="Template Images" value={num(TEMPLATE_IMAGES)} sub="with small previews" tone="amber" />
        <Stat icon={HardDrive} label="Server Disk Free" value={d ? bytes(d.freeBytes) : '—'} sub={d ? `of ${bytes(d.totalBytes)}` : undefined} tone="rose" />
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map(([t, label, Icon]) => (
          <Pill key={t} on={tab === t} onClick={() => setParams({ tab: t }, { replace: true })}>
            <span className="flex items-center gap-1.5">
              <Icon className="h-4 w-4" aria-hidden="true" /> {label}
            </span>
          </Pill>
        ))}
      </div>

      {tab === 'audio' && <AudioTab data={data} />}
      {tab === 'videos' && <VideosTab data={data} />}
      {tab === 'uploads' && <UploadsTab data={data} />}

      <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        <Panel icon={Database} title="Storage Usage" note="this server">
          {d ? (
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <Ring
                parts={[
                  { value: audioBytes, color: '#A855F7' },
                  { value: Math.max(0, used - audioBytes), color: '#22D3EE' },
                  { value: d.freeBytes, color: 'rgba(255,255,255,0.12)' },
                ]}
                center={`${Math.round((used / d.totalBytes) * 100)}%`}
                sub="used"
              />
              <ul className="w-full space-y-2.5 text-[14.5px]">
                {(
                  [
                    ['Recitation audio', audioBytes, '#A855F7'],
                    ['System, database, apps', Math.max(0, used - audioBytes), '#22D3EE'],
                    ['Free', d.freeBytes, 'rgba(255,255,255,0.3)'],
                  ] as [string, number, string][]
                ).map(([l, v, c]) => (
                  <li key={l} className="flex items-center gap-2 text-white">
                    <span className="h-3 w-3 rounded-full" style={{ background: c }} />
                    <span className="flex-1">{l}</span>
                    <span className="tabular-nums">{bytes(v)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <Empty>Disk size not available.</Empty>
          )}
          <p className="mt-3 text-[13px] leading-relaxed text-[#9AA8C7]">Rendered videos and uploads are kept in Cloudflare R2 storage, not on this disk.</p>
        </Panel>
        <Panel icon={Loader2} title="File Processing">
          <ul className="space-y-3 text-[14.5px]">
            <li>
              <div className="mb-1 flex justify-between text-white">
                <span>Copying recitations to our server</span>
                <span className="tabular-nums">{Math.round((ready / Math.max(1, r.length)) * 100)}%</span>
              </div>
              <Bar value={ready} max={r.length} color="bg-[#22C55E]" />
              <p className="mt-1 text-[13px] text-[#9AA8C7]">
                {ready} of {r.length} complete · last file {data.audio.lastFileAt ? ago(data.audio.lastFileAt) : 'never'}
              </p>
            </li>
            {(
              [
                ['Videos rendered', data.renders.completed ?? 0, 'text-[#4ADE80]'],
                ['Videos waiting or rendering', (data.renders.queued ?? 0) + (data.renders.processing ?? 0) + (data.renders.running ?? 0), 'text-[#FBBF24]'],
                ['Videos that failed', data.renders.failed ?? 0, 'text-[#FB7185]'],
              ] as [string, number, string][]
            ).map(([l, v, c]) => (
              <li key={l} className="flex items-center justify-between border-t border-white/6 pt-2.5 text-white">
                <span>{l}</span>
                <span className={`font-semibold tabular-nums ${c}`}>{num(v)}</span>
              </li>
            ))}
          </ul>
          <Link to="/logs?tab=renders" className="mt-3 inline-block text-[13.5px] text-[#A5B4FC] hover:text-white">
            See every render in Logs →
          </Link>
        </Panel>
        <Panel icon={Cloud} title="Where Files Are Kept" className="lg:col-span-2 2xl:col-span-1">
          <ul className="space-y-2.5 text-[14.5px]">
            {(
              [
                [AudioLines, 'Recitation audio', 'audio.quranstudio.org (our server), mp3quran.net as fallback'],
                [Music, 'Duas audio', `${num(data.audio.duas.files)} files, ${bytes(data.audio.duas.bytes)}`],
                [Clapperboard, 'Rendered videos', 'Cloudflare R2, removed when they expire'],
                [Upload, 'Uploads', 'Cloudflare R2, checked before use'],
                [ImageIcon, 'Templates and site pictures', 'With the website on Cloudflare'],
              ] as [LucideIcon, string, string][]
            ).map(([Icon, l, v]) => (
              <li key={l} className="flex items-start gap-3">
                <Icon className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#A5B4FC]" aria-hidden="true" />
                <span>
                  <span className="block text-white">{l}</span>
                  <span className="text-[13px] text-[#9AA8C7]">{v}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[13px] text-[#9AA8C7]">Backups have their own screen (Backup & Maintenance), coming next.</p>
        </Panel>
      </div>
    </>
  );
}

function AudioTab({ data }: { data: Media }) {
  const list = data.audio.recitations;
  const [q, setQ] = useState('');
  const [state, setState] = useState<'' | 'ready' | 'part' | 'none'>('');
  const [nar, setNar] = useState('');
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(() => list.find((x) => x.ready)?.id ?? list[0]?.id ?? '');
  const [surah, setSurah] = useState(1);
  const narrators = [...new Set(list.map((x) => x.narrator))];
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return list.filter(
      (x) =>
        (!nar || x.narrator === nar) &&
        (!state || (state === 'ready' ? x.ready : state === 'part' ? !x.ready && x.files > 0 : x.files === 0)) &&
        (!n || `${x.name} ${x.arabic} ${x.id}`.toLowerCase().includes(n)),
    );
  }, [list, q, state, nar]);
  const PAGE = 12;
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const sel = list.find((x) => x.id === open);
  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
      <Panel icon={AudioLines} title="Quran Audio" note="our own copy, one file per surah">
        <div className="mb-3 flex flex-wrap gap-2">
          <label className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA8C7]" aria-hidden="true" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(0);
              }}
              placeholder="Search reciter…"
              aria-label="Search reciters"
              className={`${INPUT} w-full ps-9`}
            />
          </label>
          <select value={nar} onChange={(e) => (setNar(e.target.value), setPage(0))} aria-label="Narration" className={INPUT}>
            <option value="">All narrations</option>
            {narrators.map((n) => (
              <option key={n} value={n}>
                {narrator(n)}
              </option>
            ))}
          </select>
          <select value={state} onChange={(e) => (setState(e.target.value as typeof state), setPage(0))} aria-label="Copy state" className={INPUT}>
            <option value="">Every state</option>
            <option value="ready">Complete</option>
            <option value="part">Copying</option>
            <option value="none">Not started</option>
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-[14.5px]">
            <thead>
              <tr className="border-b border-white/10 text-[13.5px] text-[#C9D3EA]">
                {['Reciter', 'Narration', 'Surahs', 'Size', 'Last file', 'State'].map((h) => (
                  <th key={h} scope="col" className="px-2 py-2.5 text-start font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.slice(page * PAGE, page * PAGE + PAGE).map((x) => (
                <tr key={x.id} onClick={() => setOpen(x.id)} className={`cursor-pointer border-b border-white/6 ${open === x.id ? 'bg-[#16A34A]/12' : 'hover:bg-white/[0.03]'}`}>
                  <td className="px-2 py-2">
                    <button type="button" onClick={() => setOpen(x.id)} className="text-start text-white hover:text-[#F5D27A]">
                      {x.name}
                    </button>
                    <span className="block text-[13px] text-[#9AA8C7]" dir="rtl" lang="ar">
                      {x.arabic}
                    </span>
                  </td>
                  <td className="px-2 py-2 text-[#C9D3EA]">{narrator(x.narrator)}</td>
                  <td className="w-36 px-2 py-2">
                    <span className="mb-1 block text-[13px] tabular-nums text-white">
                      {x.files} / {data.surahs}
                    </span>
                    <Bar value={x.files} max={data.surahs} color={x.ready ? 'bg-[#22C55E]' : 'bg-[#FBBF24]'} />
                  </td>
                  <td className="px-2 py-2 tabular-nums text-[#C9D3EA]">{x.bytes ? bytes(x.bytes) : '—'}</td>
                  <td className="whitespace-nowrap px-2 py-2 text-[#C9D3EA]">{x.lastAt ? ago(x.lastAt) : '—'}</td>
                  <td className="px-2 py-2">
                    {x.ready ? (
                      <span className="inline-flex h-6 items-center gap-1 rounded-md bg-[#15803D] px-2.5 text-[12.5px] font-semibold text-white">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" /> Complete
                      </span>
                    ) : x.files ? (
                      <span className="inline-flex h-6 items-center rounded-md bg-[#B45309] px-2.5 text-[12.5px] font-semibold text-white">Copying</span>
                    ) : (
                      <span className="inline-flex h-6 items-center rounded-md bg-white/10 px-2.5 text-[12.5px] font-semibold text-[#C9D3EA]">Waiting</span>
                    )}
                  </td>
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
      </Panel>
      <aside className={`${PANEL} h-fit space-y-3`} aria-label="Recitation details">
        {sel ? (
          <>
            <h2 className="text-[17px] font-bold text-white">Recitation Details</h2>
            <div className="rounded-xl border border-[#F5C842]/40 bg-gradient-to-b from-[#1E3A5F] to-[#0B1B33] p-4 text-center">
              <p className="text-[22px] text-[#F5D27A]" dir="rtl" lang="ar">
                {sel.arabic}
              </p>
              <p className="text-[16px] font-semibold text-white">{sel.name}</p>
              <p className="text-[13px] text-[#C9D3EA]">
                {narrator(sel.narrator)}
                {sel.style ? ` · ${sel.style}` : ''}
              </p>
            </div>
            {sel.files > 0 ? (
              <>
                <label className="flex items-center gap-2 text-[14px] text-[#C9D3EA]">
                  Surah
                  <select value={surah} onChange={(e) => setSurah(Number(e.target.value))} className={`${INPUT} flex-1`}>
                    {Array.from({ length: data.surahs }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {i + 1}
                      </option>
                    ))}
                  </select>
                </label>
                <audio key={`${sel.id}-${surah}`} controls preload="none" className="w-full" src={`${AUDIO}/${sel.id}/${String(surah).padStart(3, '0')}.webm`}>
                  <track kind="captions" />
                </audio>
                {!sel.ready && <p className="text-[13px] text-[#FDE68A]">Not every surah is copied yet; a missing one will not play.</p>}
              </>
            ) : (
              <p className="text-[14px] text-[#C9D3EA]">Not copied yet. Until then the site plays it from mp3quran.net.</p>
            )}
            <dl className="space-y-1.5 text-[14px]">
              {(
                [
                  ['Surahs copied', `${sel.files} of ${data.surahs}`],
                  ['Size', sel.bytes ? bytes(sel.bytes) : '—'],
                  ['Format', 'Opus in WebM, 30 kbit/s mono'],
                  ['Last file', sel.lastAt ? ago(sel.lastAt) : '—'],
                  ['Folder', sel.id],
                ] as [string, string][]
              ).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3 border-b border-white/6 pb-1.5">
                  <dt className="text-[#9AA8C7]">{k}</dt>
                  <dd className="break-all text-end text-white">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="text-[12.5px] text-[#9AA8C7]">Recordings from mp3quran.net, with credit to the reciters.</p>
          </>
        ) : (
          <Empty>Choose a recitation.</Empty>
        )}
      </aside>
    </div>
  );
}

function VideosTab({ data }: { data: Media }) {
  return (
    <Panel icon={Clapperboard} title="Rendered Videos" note="made in the Studio">
      {data.videos.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-[14.5px]">
            <thead>
              <tr className="border-b border-white/10 text-[13.5px] text-[#C9D3EA]">
                {['Video', 'Made by', 'Template', 'Length', 'Size', 'Made', 'Kept until'].map((h) => (
                  <th key={h} scope="col" className="px-2 py-2.5 text-start font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.videos.map((v) => (
                <tr key={v.id} className="border-b border-white/6">
                  <td className="px-2 py-2.5 text-white">{v.title}</td>
                  <td className="px-2 py-2.5 text-[#C9D3EA]">{v.by ?? '—'}</td>
                  <td className="px-2 py-2.5 text-[#C9D3EA]">{v.template ?? '—'}</td>
                  <td className="px-2 py-2.5 tabular-nums text-[#C9D3EA]">{mmss(v.durationMs)}</td>
                  <td className="px-2 py-2.5 tabular-nums text-[#C9D3EA]">{bytes(v.bytes)}</td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-[#C9D3EA]">{date(v.at)}</td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-[#C9D3EA]">{date(v.expiresAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No videos rendered yet.</Empty>
      )}
      <p className="mt-3 text-[13px] text-[#9AA8C7]">Videos belong to the people who made them, so they are listed here without a download link.</p>
    </Panel>
  );
}

function UploadsTab({ data }: { data: Media }) {
  const list = data.uploadList;
  return (
    <Panel icon={Upload} title="Uploaded Files" note="audio, pictures and video people added in the Studio">
      {list.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-[14.5px]">
            <thead>
              <tr className="border-b border-white/10 text-[13.5px] text-[#C9D3EA]">
                {['File', 'Kind', 'Size', 'Details', 'Uploaded by', 'When', 'Rights', 'State'].map((h) => (
                  <th key={h} scope="col" className="px-2 py-2.5 text-start font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((m) => (
                <tr key={m.id} className="border-b border-white/6">
                  <td className="max-w-[220px] truncate px-2 py-2.5 text-white" title={m.name ?? ''}>
                    {m.name ?? 'Unnamed'}
                  </td>
                  <td className="px-2 py-2.5 capitalize text-[#C9D3EA]">{m.type}</td>
                  <td className="px-2 py-2.5 tabular-nums text-[#C9D3EA]">{bytes(m.bytes)}</td>
                  <td className="px-2 py-2.5 text-[#C9D3EA]">{m.width && m.height ? `${m.width}×${m.height}` : m.durationMs ? mmss(m.durationMs) : m.mime}</td>
                  <td className="px-2 py-2.5 text-[#C9D3EA]">{m.by ?? '—'}</td>
                  <td className="whitespace-nowrap px-2 py-2.5 text-[#C9D3EA]">{ago(m.at)}</td>
                  <td className="px-2 py-2.5 text-[#C9D3EA]">{m.rights ? 'Declared' : '—'}</td>
                  <td className="px-2 py-2.5 capitalize text-[#C9D3EA]">{m.status.replace(/_/g, ' ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>No one has uploaded a file yet.</Empty>
      )}
    </Panel>
  );
}
