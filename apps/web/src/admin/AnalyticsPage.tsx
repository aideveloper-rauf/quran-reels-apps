/** Analytics & Reports (designs "Analytics Dashboard" and "Visitor Analytics"): Quran Studio's own visit counts, no outside service. */
import { useState } from 'react';
import {
  Activity, ChartNoAxesColumn, Clock, Eye, FileText, Globe, Layers, Link2, LogIn, Monitor, MousePointerClick, Radio, Repeat, Smartphone, Tablet, TrendingUp, UserPlus, Users,
  type LucideIcon,
} from 'lucide-react';
import { ago, change, num, useAdmin, type Overview } from './data.ts';
import { Bar, Banner, Empty, Lines, Loading, Panel, Pill, Ring, Stat } from './ui.tsx';

interface Part { key: string | null; visitors: number; views: number }
interface Period { views: number; visits: number; sessions: number; newSessions: number; bounceRate: number | null; pagesPerSession: number | null; avgSessionSec: number | null }
interface Analytics {
  days: number;
  since: string | null;
  current: Period;
  previous: Period;
  series: { date: string; views: number; visitors: number }[];
  countries: Part[];
  devices: Part[];
  browsers: Part[];
  systems: Part[];
  sections: Part[];
  pages: Part[];
  landing: { key: string; sessions: number }[];
  sources: { key: string; sessions: number }[];
  referrers: { host: string; sessions: number }[];
  live: { sessions: number; recent: { country: string | null; path: string; at: string }[] };
}

const SECTION: Record<string, string> = {
  home: 'Home', quran: 'Quran Reading', listen: 'Quran Listening', hadith: 'Hadith', duas: 'Duas', 'daily-adhkar': 'Daily Adhkar', adhkar: 'Adhkar', manzil: 'Manzil', qiraat: "Qira'at",
  kids: 'Kids Learning', news: 'News', talks: 'Islamic Talks', nasheeds: 'Nasheeds', learn: 'Learn', ummah: 'Ummah', competitions: 'Competitions', quiz: 'Quiz', search: 'Search',
  app: 'Studio', studio: 'Studio', profile: 'Profile', my: 'My Progress', login: 'Sign in', register: 'Sign up', legal: 'Legal pages', about: 'About',
};
const sectionName = (k: string | null) => (k ? (SECTION[k] ?? k.replace(/[-_]/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase())) : 'Other');
const regions = typeof Intl !== 'undefined' && 'DisplayNames' in Intl ? new Intl.DisplayNames(['en'], { type: 'region' }) : null;
const countryName = (c: string | null) => (c ? (regions?.of(c) ?? c) : 'Unknown');
const pct = (v: number, total: number) => (total ? `${((v / total) * 100).toFixed(1)}%` : '—');
const secs = (s: number | null) => (s == null ? '—' : s < 60 ? `${Math.round(s)}s` : `${Math.floor(s / 60)}m ${String(Math.round(s % 60)).padStart(2, '0')}s`);
const short = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en', { month: 'short', day: 'numeric', timeZone: 'UTC' });

const C = ['#22D3EE', '#A855F7', '#FBBF24', '#22C55E', '#F472B6', '#60A5FA', '#94A3B8'];
const BARS = ['bg-[#22D3EE]', 'bg-[#A855F7]', 'bg-[#FBBF24]', 'bg-[#22C55E]', 'bg-[#F472B6]', 'bg-[#60A5FA]', 'bg-[#94A3B8]'];
const SOURCE_COLOR: Record<string, string> = { Direct: '#38BDF8', Search: '#22C55E', 'Social media': '#C084FC', 'Other websites': '#FBBF24' };
const DEVICE_ICON: Record<string, LucideIcon> = { Mobile: Smartphone, Desktop: Monitor, Tablet };

/** Every day of the period, with 0 for days without visits, so the chart's time axis is true. */
function fill(series: Analytics['series'], days: number) {
  const map = new Map(series.map((s) => [s.date, s]));
  const out: Analytics['series'] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
    out.push(map.get(d) ?? { date: d, views: 0, visitors: 0 });
  }
  return out;
}

export function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const { data, error, reload } = useAdmin<Analytics>(`/analytics?days=${days}`);
  const ov = useAdmin<Overview>('/overview');

  const periods: [number, string][] = [
    [7, '7 days'],
    [30, '30 days'],
    [90, '90 days'],
    [365, '1 year'],
  ];
  const picker = (
    <div className="flex flex-wrap gap-1.5 rounded-2xl border border-white/12 bg-[#0B1330]/80 p-1.5" role="group" aria-label="Period">
      {periods.map(([d, l]) => (
        <Pill key={d} on={days === d} onClick={() => setDays(d)}>
          {l}
        </Pill>
      ))}
    </div>
  );

  return (
    <>
      <Banner icon={ChartNoAxesColumn} title="Analytics &" gold="Reports" sub="Visitors, pages, devices and where people come from: counted by Quran Studio itself, without cookies or outside trackers." right={picker} />
      {!data ? (
        <Loading error={error} onRetry={reload} />
      ) : (
        <Body a={data} ov={ov.data} />
      )}
    </>
  );
}

function Body({ a, ov }: { a: Analytics; ov: Overview | null }) {
  const c = a.current;
  const p = a.previous;
  const hasPrev = p.views > 0;
  const tr = (now: number, before: number, lowerIsBetter = false) => {
    if (!hasPrev) return null;
    const x = change(now, before);
    return x && lowerIsBetter ? { ...x, good: !x.up } : x;
  };
  const series = fill(a.series, Math.min(a.days, 90));
  const totalVisitors = (list: Part[]) => list.reduce((s, x) => s + x.visitors, 0);
  const devTotal = totalVisitors(a.devices);
  const srcTotal = a.sources.reduce((s, x) => s + x.sessions, 0);
  const ctyTotal = totalVisitors(a.countries);
  const secMax = Math.max(1, ...a.sections.map((s) => s.views));

  return (
    <>
      {a.since && (
        <p className="rounded-xl border border-[#38BDF8]/30 bg-[#0C4A6E]/20 px-4 py-2.5 text-[13.5px] leading-relaxed text-[#BAE6FD]">
          Counting started on {new Date(`${a.since}T00:00:00Z`).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}. Search engines, link previews and other robots
          are not counted, and neither are browsers that ask not to be tracked, so these numbers are a little lower than the true total.
        </p>
      )}
      {!a.since && (
        <p className="rounded-xl border border-[#FBBF24]/35 bg-[#78350F]/20 px-4 py-2.5 text-[14px] text-[#FDE68A]">
          Counting has just been switched on. The first visits will show here within minutes.
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Eye} label="Page Views" value={num(c.views)} trend={tr(c.views, p.views)} sub={hasPrev ? `vs. previous ${a.days} days` : `last ${a.days} days`} tone="violet" />
        <Stat icon={Users} label="Visitors" value={num(c.visits)} trend={tr(c.visits, p.visits)} sub="one per person per day" tone="blue" />
        <Stat icon={Activity} label="Visits" value={num(c.sessions)} trend={tr(c.sessions, p.sessions)} sub="browser tabs opened" tone="teal" />
        <Stat icon={UserPlus} label="New Visitors" value={num(c.newSessions)} trend={tr(c.newSessions, p.newSessions)} sub={`${pct(c.newSessions, c.sessions)} of visits`} tone="green" />
        <Stat icon={FileText} label="Pages per Visit" value={c.pagesPerSession == null ? '—' : c.pagesPerSession.toFixed(2)} trend={tr(c.pagesPerSession ?? 0, p.pagesPerSession ?? 0)} tone="rose" />
        <Stat icon={Clock} label="Avg. Visit Length" value={secs(c.avgSessionSec)} trend={tr(c.avgSessionSec ?? 0, p.avgSessionSec ?? 0)} sub="first to last page" tone="amber" />
        <Stat icon={MousePointerClick} label="Bounce Rate" value={c.bounceRate == null ? '—' : `${(c.bounceRate * 100).toFixed(1)}%`} trend={tr(c.bounceRate ?? 0, p.bounceRate ?? 0, true)} sub="left after one page" tone="sky" />
        <Stat icon={Radio} label="Online Now" value={num(a.live.sessions)} sub="visits in the last 5 minutes" tone="green" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
        <Panel icon={TrendingUp} title="Visitors Trend" note={a.days > 90 ? 'last 90 days' : undefined}>
          {series.some((s) => s.views) ? (
            <>
              <Lines
                height={280}
                labels={series.map((s) => short(s.date))}
                series={[
                  { name: 'Page views', color: '#22D3EE', values: series.map((s) => s.views) },
                  { name: 'Visitors', color: '#C084FC', values: series.map((s) => s.visitors) },
                ]}
              />
              <p className="mt-2 flex flex-wrap gap-5 text-[13.5px] text-[#C9D3EA]">
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#22D3EE]" /> Page views ({num(c.views)})
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#C084FC]" /> Visitors ({num(c.visits)})
                </span>
              </p>
            </>
          ) : (
            <Empty>No visits in this period yet.</Empty>
          )}
        </Panel>
        <Panel icon={Smartphone} title="Visitors by Device">
          {devTotal ? (
            <div className="flex flex-col items-center gap-4 sm:flex-row xl:flex-col 2xl:flex-row">
              <Ring parts={a.devices.map((d, i) => ({ value: d.visitors, color: C[i] }))} center={num(devTotal)} sub="Visitors" />
              <ul className="w-full space-y-3">
                {a.devices.map((d, i) => {
                  const Icon = DEVICE_ICON[d.key ?? ''] ?? Monitor;
                  return (
                    <li key={d.key}>
                      <div className="mb-1 flex items-center gap-2 text-[14.5px] text-white">
                        <Icon className="h-4.5 w-4.5" style={{ color: C[i] }} aria-hidden="true" />
                        <span className="flex-1">{d.key}</span>
                        <span className="tabular-nums">{pct(d.visitors, devTotal)}</span>
                      </div>
                      <Bar value={d.visitors} max={devTotal} color={BARS[i]} />
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <Empty>No visits yet.</Empty>
          )}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-[1.2fr_1fr_1fr]">
        <Panel icon={Globe} title="Visitors by Country" note="top 12">
          {a.countries.length ? (
            <table className="w-full text-[14.5px]">
              <thead>
                <tr className="border-b border-white/10 text-[13px] text-[#C9D3EA]">
                  <th scope="col" className="py-2 text-start font-semibold">Country</th>
                  <th scope="col" className="py-2 text-end font-semibold">Visitors</th>
                  <th scope="col" className="py-2 text-end font-semibold">Share</th>
                </tr>
              </thead>
              <tbody>
                {a.countries.map((r) => (
                  <tr key={r.key ?? 'x'} className="border-b border-white/6">
                    <td className="py-1.5 text-white">
                      <span className="me-2 inline-block w-7 rounded bg-white/10 text-center font-mono text-[11.5px] text-[#C9D3EA]">{r.key ?? '··'}</span>
                      {countryName(r.key)}
                    </td>
                    <td className="py-1.5 text-end tabular-nums text-white">{num(r.visitors)}</td>
                    <td className="py-1.5 text-end tabular-nums text-[#C9D3EA]">{pct(r.visitors, ctyTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <Empty>No visits yet.</Empty>
          )}
        </Panel>
        <Panel icon={Link2} title="Traffic Sources">
          {srcTotal ? (
            <>
              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <Ring parts={a.sources.map((s) => ({ value: s.sessions, color: SOURCE_COLOR[s.key] ?? '#94A3B8' }))} center={num(srcTotal)} sub="Visits" />
                <ul className="w-full space-y-2.5 text-[14.5px]">
                  {a.sources.map((s) => (
                    <li key={s.key} className="flex items-center gap-2 text-white">
                      <span className="h-3 w-3 rounded-full" style={{ background: SOURCE_COLOR[s.key] ?? '#94A3B8' }} />
                      <span className="flex-1">{s.key}</span>
                      <span className="tabular-nums">{pct(s.sessions, srcTotal)}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {a.referrers.length > 0 && (
                <>
                  <h3 className="mb-1.5 mt-4 text-[13.5px] font-semibold text-[#C9D3EA]">Websites that sent visitors</h3>
                  <ul className="space-y-1 text-[14px]">
                    {a.referrers.slice(0, 6).map((r) => (
                      <li key={r.host} className="flex justify-between gap-3">
                        <span className="truncate text-white">{r.host}</span>
                        <span className="tabular-nums text-[#C9D3EA]">{num(r.sessions)}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          ) : (
            <Empty>No visits yet.</Empty>
          )}
        </Panel>
        <div className="grid gap-4 lg:col-span-2 lg:grid-cols-2 2xl:col-span-1 2xl:grid-cols-1">
          <Breakdown icon={Globe} title="Browsers" list={a.browsers} />
          <Breakdown icon={Monitor} title="Operating Systems" list={a.systems} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Panel icon={Layers} title="Content Performance" note="page views by section">
          {a.sections.length ? (
            <ul className="space-y-2.5">
              {a.sections.map((s, i) => (
                <li key={s.key} className="grid grid-cols-[minmax(110px,150px)_1fr_auto] items-center gap-3 text-[14.5px]">
                  <span className="truncate text-white">{sectionName(s.key)}</span>
                  <Bar value={s.views} max={secMax} color={BARS[i % BARS.length]} />
                  <span className="min-w-[48px] text-end tabular-nums text-[#C9D3EA]">{num(s.views)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No visits yet.</Empty>
          )}
        </Panel>
        <Ranked icon={Eye} title="Top Pages" note="most viewed" rows={a.pages.map((r) => ({ key: r.key ?? '/', value: r.views }))} unit="views" />
        <Ranked icon={LogIn} title="Top Landing Pages" note="first page of a visit" rows={a.landing.map((r) => ({ key: r.key, value: r.sessions }))} unit="visits" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel icon={Radio} title="Live Visitors" note={`${num(a.live.sessions)} online now`}>
          {a.live.recent.length ? (
            <ul className="divide-y divide-white/6">
              {a.live.recent.map((r, i) => (
                <li key={i} className="flex items-center gap-3 py-2 text-[14.5px]">
                  <span className="w-7 rounded bg-white/10 text-center font-mono text-[11.5px] text-[#C9D3EA]">{r.country ?? '··'}</span>
                  <span className="w-32 truncate text-[#C9D3EA]">{countryName(r.country)}</span>
                  <span className="min-w-0 flex-1 truncate text-white">{r.path}</span>
                  <span className="shrink-0 text-[13px] text-[#9AA8C7]">{ago(r.at)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>No one in the last 30 minutes.</Empty>
          )}
        </Panel>
        <Panel icon={Repeat} title="Accounts Growth" more={{ to: '/users', label: 'View users' }}>
          {ov ? (
            <>
              <div className="mb-3 flex flex-wrap items-end gap-6">
                <p>
                  <span className="block text-[28px] font-bold text-white">{num(ov.users.total)}</span>
                  <span className="text-[13.5px] text-[#C9D3EA]">accounts</span>
                </p>
                <p>
                  <span className="block text-[22px] font-bold text-[#4ADE80]">+{num(ov.users.new30)}</span>
                  <span className="text-[13.5px] text-[#C9D3EA]">new in 30 days</span>
                </p>
                <p>
                  <span className="block text-[22px] font-bold text-[#22D3EE]">{num(ov.users.active30)}</span>
                  <span className="text-[13.5px] text-[#C9D3EA]">signed in, 30 days</span>
                </p>
              </div>
              <Lines
                height={220}
                labels={ov.days.map((d) => short(d.date))}
                series={[
                  { name: 'New accounts', color: '#4ADE80', values: ov.days.map((d) => d.signups) },
                  { name: 'Signed in', color: '#22D3EE', values: ov.days.map((d) => d.signedIn) },
                ]}
              />
            </>
          ) : (
            <Loading />
          )}
        </Panel>
      </div>
    </>
  );
}

function Breakdown({ icon, title, list }: { icon: LucideIcon; title: string; list: Part[] }) {
  const total = list.reduce((s, x) => s + x.visitors, 0);
  return (
    <Panel icon={icon} title={title}>
      {total ? (
        <ul className="space-y-2">
          {list.slice(0, 6).map((b, i) => (
            <li key={b.key} className="grid grid-cols-[90px_1fr_56px] items-center gap-3 text-[14.5px]">
              <span className="truncate text-white">{b.key}</span>
              <Bar value={b.visitors} max={total} color={BARS[i % BARS.length]} />
              <span className="text-end tabular-nums text-[#C9D3EA]">{pct(b.visitors, total)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <Empty>No visits yet.</Empty>
      )}
    </Panel>
  );
}

function Ranked({ icon, title, note, rows, unit }: { icon: LucideIcon; title: string; note: string; rows: { key: string; value: number }[]; unit: string }) {
  const total = rows.reduce((s, r) => s + r.value, 0);
  return (
    <Panel icon={icon} title={title} note={note}>
      {rows.length ? (
        <ol className="space-y-1.5">
          {rows.map((r, i) => (
            <li key={r.key} className="flex items-center gap-3 text-[14.5px]">
              <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[12.5px] font-bold ${i < 3 ? 'bg-[#F5C842] text-[#3B2A00]' : 'bg-white/10 text-white'}`}>{i + 1}</span>
              <a href={`https://quranstudio.org${r.key}`} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-white hover:text-[#F5D27A]" title={r.key}>
                {r.key}
              </a>
              <span className="tabular-nums text-white" title={`${num(r.value)} ${unit}`}>
                {num(r.value)}
              </span>
              <span className="w-14 text-end tabular-nums text-[#9AA8C7]">{pct(r.value, total)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <Empty>No visits yet.</Empty>
      )}
    </Panel>
  );
}
