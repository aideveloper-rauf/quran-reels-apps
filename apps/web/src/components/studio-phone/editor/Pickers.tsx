/** Choosing the ayahs and the reciter; the same lists in "New video" and in the editor. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Loader2, Mic, Minus, Pause, Play, Plus, Search, Upload, X } from 'lucide-react';
import type { DiscoverReciter, QuranSurah, Recitation, StudioReciterOption } from '@quran-reels/shared-types';
import { api } from '../../../services/api.ts';
import { clock, errText } from '../kit.tsx';
import { TypeSheet } from './stage.tsx';

export interface Range {
  surah: number;
  from: number;
  to: number;
}
export const MAX_AYAHS = 50;
export const BTN = 'flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.07] text-white active:bg-white/15 disabled:opacity-40';
export const ON_BTN = 'flex items-center justify-center gap-1.5 rounded-xl border border-[#F2C94C] bg-[#F2C94C]/20 text-white';
export const MAIN_BTN = 'flex items-center justify-center gap-2 rounded-full bg-[#F2C94C] font-bold text-[#1A1405] active:brightness-95 disabled:opacity-40';

export function useSurahList() {
  const [surahs, setSurahs] = useState<QuranSurah[]>([]);
  useEffect(() => {
    api
      .getSurahs()
      .then((r) => setSurahs(r.surahs))
      .catch(() => undefined);
  }, []);
  return surahs;
}

export function SearchButton({ value, label, onChange }: { value: string; label: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex h-9 min-w-0 flex-1 items-center rounded-full border border-white/12 bg-white/[0.07]">
      <button type="button" onClick={() => setOpen(true)} className={`flex h-9 min-w-0 flex-1 items-center gap-2 px-3 text-[13px] ${value ? 'text-white' : 'text-white/60'}`}>
        <Search className="h-4 w-4 shrink-0" aria-hidden="true" /> <span className="truncate">{value || label}</span>
      </button>
      {value && (
        <button type="button" aria-label="Clear search" onClick={() => onChange('')} className="flex h-9 w-9 items-center justify-center text-white/70">
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
      {open && (
        <TypeSheet
          title={label}
          value={value}
          done="Search"
          onClose={() => setOpen(false)}
          onDone={(v) => {
            onChange(v.trim());
            setOpen(false);
          }}
        />
      )}
    </div>
  );
}

const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9\u0621-\u064a]/g, '');

export function AyahPicker({ value, onChange }: { value: Range | null; onChange: (r: Range) => void }) {
  const surahs = useSurahList();
  const [q, setQ] = useState('');
  const chosen = surahs.find((s) => s.surahNumber === value?.surah) ?? null;
  const listRef = useRef<HTMLDivElement | null>(null);
  const shown = useMemo(() => {
    const n = plain(q);
    return surahs.filter((s) => !n || String(s.surahNumber) === n || plain(s.nameTransliteration).includes(n) || plain(s.nameEnglish).includes(n) || plain(s.nameArabic.replace(/[\u064b-\u0670]/g, '')).includes(n));
  }, [surahs, q]);
  useEffect(() => {
    if (!surahs.length || !value) return;
    const list = listRef.current;
    const el = list?.querySelector<HTMLElement>(`[data-surah="${value.surah}"]`);
    if (list && el) list.scrollTop = el.offsetTop - 60;
    // Only when the list appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surahs.length]);
  const set = (from: number, to: number) => {
    if (!value || !chosen) return;
    const f = Math.max(1, Math.min(chosen.ayahCount, from));
    const t = Math.max(f, Math.min(chosen.ayahCount, to, f + MAX_AYAHS - 1));
    onChange({ surah: value.surah, from: f, to: t });
  };
  return (
    <div className="flex h-full min-h-0 gap-3">
      <div className="flex min-h-0 w-[52%] flex-col gap-1.5">
        <div className="flex">
          <SearchButton value={q} label="Search surah" onChange={setQ} />
        </div>
        <div ref={listRef} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-xl">
          {shown.map((s) => {
            const on = s.surahNumber === value?.surah;
            return (
              <button key={s.surahNumber} data-surah={s.surahNumber} type="button" aria-pressed={on} onClick={() => onChange({ surah: s.surahNumber, from: 1, to: Math.min(s.ayahCount, s.ayahCount <= 11 ? s.ayahCount : 5) })} className={`mb-1 flex h-11 w-full items-center gap-2.5 rounded-xl px-2.5 text-start ${on ? 'bg-[#F2C94C]/20 ring-1 ring-[#F2C94C]' : 'bg-white/[0.05]'}`}>
                <span className="w-7 shrink-0 text-center text-[13px] tabular-nums text-white/70">{s.surahNumber}</span>
                <span className="min-w-0 flex-1 truncate text-[14.5px] font-semibold">{s.nameTransliteration}</span>
                <span dir="rtl" lang="ar" className="shrink-0 text-[15px] text-[#F5E2A8]">
                  {s.nameArabic}
                </span>
                <span className="w-7 shrink-0 text-end text-[12px] tabular-nums text-white/60">{s.ayahCount}</span>
              </button>
            );
          })}
          {surahs.length > 0 && shown.length === 0 && <p className="py-6 text-center text-[14px] text-white/70">No surah matches.</p>}
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col justify-center gap-2 overflow-y-auto">
        {chosen && value ? (
          <>
            <p className="truncate text-[15px] font-semibold">{chosen.nameTransliteration}</p>
            <Stepper label="From ayah" value={value.from} min={1} max={chosen.ayahCount} onChange={(v) => set(v, Math.max(v, value.to))} />
            <Stepper label="To ayah" value={value.to} min={1} max={chosen.ayahCount} onChange={(v) => set(Math.min(v, value.from), v)} />
            <p className="text-[12.5px] text-white/70">
              {value.to - value.from + 1} of {chosen.ayahCount} ayahs{value.to - value.from + 1 >= MAX_AYAHS ? ` (at most ${MAX_AYAHS})` : ''}
            </p>
          </>
        ) : (
          <p className="text-[14px] text-white/70">Choose a surah from the list.</p>
        )}
      </div>
    </div>
  );
}

/** − 12 +, and a tap on the number to type it. */
export function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  const [typing, setTyping] = useState(false);
  const hold = useRef<number | null>(null);
  const live = useRef(value);
  live.current = value;
  const stop = () => {
    if (hold.current) window.clearInterval(hold.current);
    hold.current = null;
  };
  useEffect(() => stop, []);
  const go = (d: number) => onChange(Math.max(min, Math.min(max, live.current + d)));
  const press = (d: number) => {
    stop();
    let n = 0;
    hold.current = window.setInterval(() => {
      n += 1;
      if (n > 3) go(n > 20 ? d * 5 : d);
    }, 110);
  };
  return (
    <div className="flex items-center gap-2">
      <span className="w-[74px] shrink-0 text-[13px] text-white/80">{label}</span>
      <button type="button" aria-label={`${label}: less`} disabled={value <= min} onClick={() => go(-1)} onPointerDown={() => press(-1)} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} className={`${BTN} h-11 w-11 shrink-0`}>
        <Minus className="h-4 w-4" aria-hidden="true" />
      </button>
      <button type="button" aria-label={`${label}: ${value}. Tap to type`} onClick={() => setTyping(true)} className="h-11 min-w-[46px] rounded-xl bg-black/30 px-2 text-[18px] font-bold tabular-nums">
        {value}
      </button>
      <button type="button" aria-label={`${label}: more`} disabled={value >= max} onClick={() => go(1)} onPointerDown={() => press(1)} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} className={`${BTN} h-11 w-11 shrink-0`}>
        <Plus className="h-4 w-4" aria-hidden="true" />
      </button>
      {typing && (
        <TypeSheet number
          title={`${label} (${min} to ${max})`}
          value={String(value)}
          maxLength={3}
          onClose={() => setTyping(false)}
          onDone={(v) => {
            const n = Math.round(Number(v));
            if (Number.isFinite(n) && n > 0) onChange(Math.max(min, Math.min(max, n)));
            setTyping(false);
          }}
        />
      )}
    </div>
  );
}

export type ReciterPick = { id: string; name: string } | { recitationId: string; name: string };

/** Reciters who have exactly these ayahs, with the length of the video; and the user's own recordings. */
export function ReciterPicker({ token, range, current, busy, onPick }: { token: string; range: Range; current: string | null; busy: string | null; onPick: (p: ReciterPick) => void }) {
  const [list, setList] = useState<StudioReciterOption[] | null>(null);
  const [photos, setPhotos] = useState<Map<string, string>>(new Map());
  const [mine, setMine] = useState<Recitation[]>([]);
  const [tab, setTab] = useState<'all' | 'murattal' | 'mujawwad' | 'mine'>('all');
  const [q, setQ] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState<number | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const file = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let alive = true;
    setList(null);
    setError(null);
    api.discover
      .studioReciters(range.surah, range.from, range.to)
      .then((r) => alive && setList([...r.reciters].sort((a, b) => Number(a.tooLong) - Number(b.tooLong) || Number(b.words) - Number(a.words) || a.name.localeCompare(b.name))))
      .catch((err) => {
        if (!alive) return;
        setList([]);
        setError(errText(err, 'The reciters could not be loaded. Please try again.'));
      });
    return () => {
      alive = false;
    };
  }, [range.surah, range.from, range.to]);
  useEffect(() => {
    api.discover
      .reciters()
      .then((r) => setPhotos(new Map(r.reciters.filter((x: DiscoverReciter) => x.imageUrl).map((x: DiscoverReciter) => [x.identifier, x.imageUrl!]))))
      .catch(() => undefined);
    return () => audio.current?.pause();
  }, []);
  const loadMine = () =>
    api
      .getRecitations({ mine: true }, token)
      .then((r) => setMine(r.recitations.filter((x) => x.reciterId === null || !/^(rec|qurani):/.test(x.reciterId))))
      .catch(() => undefined);
  useEffect(() => {
    if (tab === 'mine') void loadMine();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  function listen(id: string) {
    const a = (audio.current ??= new Audio());
    if (playing === id) {
      a.pause();
      setPlaying(null);
      return;
    }
    a.src = `https://audio.quranstudio.org/${id}/${String(range.surah).padStart(3, '0')}.webm`;
    a.onended = () => setPlaying(null);
    a.onerror = () => setPlaying(null);
    setPlaying(id);
    void a.play().catch(() => setPlaying(null));
  }

  async function upload(f: File) {
    setError(null);
    if (!/\.(mp3|wav|m4a)$/i.test(f.name) || f.size > 50 * 1024 * 1024) {
      setError('Please choose an MP3, WAV or M4A file of up to 50 MB.');
      return;
    }
    setUploading(1);
    try {
      const ext = f.name.split('.').pop()!.toLowerCase();
      const intent = await api.requestRecitationUploadIntent(token, { fileName: f.name, mimeType: f.type || { mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4' }[ext] || 'audio/mpeg', sizeBytes: f.size, surahNumber: range.surah, ayahStart: range.from, ayahEnd: range.to, reading: 'hafs_an_asim' });
      await api.uploadFileDirectToR2(intent.presignedPutUrl, f, (pct) => setUploading(Math.min(95, pct)));
      await api.completeRecitationUpload(token, intent.recitationId);
      await loadMine();
      onPick({ recitationId: intent.recitationId, name: 'My recording' });
    } catch (err) {
      setError(errText(err, 'The recording could not be uploaded.'));
    } finally {
      setUploading(null);
    }
  }

  const needle = plain(q);
  const shown = (list ?? []).filter((r) => (tab === 'all' || (r.style ?? '').toLowerCase().includes(tab)) && (!needle || plain(r.name).includes(needle) || plain(r.nameArabic).includes(needle)));
  const fits = mine.filter((r) => r.surahNumber === range.surah && r.ayahStart <= range.from && r.ayahEnd >= range.to);

  return (
    <div className="flex h-full min-h-0 flex-col gap-1.5">
      <div className="flex shrink-0 items-center gap-1.5">
        {(
          [
            ['all', 'All'],
            ['murattal', 'Murattal'],
            ['mujawwad', 'Mujawwad'],
            ['mine', 'My voice'],
          ] as const
        ).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)} className={`${tab === k ? ON_BTN : BTN} h-9 shrink-0 px-3 text-[13px] font-semibold`}>
            {label}
          </button>
        ))}
        {tab !== 'mine' && <SearchButton value={q} label="Search reciter" onChange={setQ} />}
      </div>
      {error && <p role="alert" className="shrink-0 rounded-lg bg-amber-500/15 px-3 py-1.5 text-[13px] text-amber-100">{error}</p>}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {tab === 'mine' ? (
          <>
            <input ref={file} type="file" accept=".mp3,.wav,.m4a,audio/*" className="hidden" onChange={(e) => e.target.files?.[0] && void upload(e.target.files[0])} />
            <button type="button" disabled={uploading !== null || Boolean(busy)} onClick={() => file.current?.click()} className={`${BTN} mb-1.5 h-11 w-full text-[14px] font-semibold`}>
              {uploading !== null ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />} {uploading !== null ? `Uploading ${uploading}%` : 'Upload my recording of these ayahs'}
            </button>
            {fits.map((r) => (
              <button key={r.id} type="button" disabled={Boolean(busy)} onClick={() => onPick({ recitationId: r.id, name: r.reciterName ?? 'My recording' })} className={`mb-1 flex h-12 w-full items-center gap-2.5 rounded-xl px-3 text-start ${current === r.id ? 'bg-[#F2C94C]/20 ring-1 ring-[#F2C94C]' : 'bg-white/[0.05]'}`}>
                <Mic className="h-5 w-5 text-[#F2C94C]" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-[14px]">{r.reciterName ?? `My recording, ayah ${r.ayahStart}–${r.ayahEnd}`}</span>
                {busy === r.id ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <span className="text-[12.5px] tabular-nums text-white/70">{clock(r.durationMs)}</span>}
              </button>
            ))}
            <p className="px-1 py-1 text-[12.5px] leading-snug text-white/65">Record only these ayahs, in order. The words are then matched to your voice.</p>
          </>
        ) : list === null ? (
          <p className="flex items-center justify-center gap-2 py-8 text-[14px] text-white/80">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Finding reciters for these ayahs…
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-1.5">
            {shown.map((r) => {
              const on = current === r.identifier;
              return (
                <div key={r.identifier} className={`flex h-[54px] items-center rounded-xl ${on ? 'bg-[#F2C94C]/20 ring-1 ring-[#F2C94C]' : 'bg-white/[0.05]'} ${r.tooLong ? 'opacity-45' : ''}`}>
                  <button type="button" disabled={r.tooLong} onClick={() => listen(r.identifier)} aria-label={playing === r.identifier ? `Stop ${r.name}` : `Listen to ${r.name}`} className="relative ms-1.5 h-11 w-11 shrink-0 overflow-hidden rounded-full bg-black/40">
                    {photos.has(r.identifier) && <img src={photos.get(r.identifier)} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-80" />}
                    <span className="absolute inset-0 flex items-center justify-center bg-black/25">{playing === r.identifier ? <Pause className="h-4 w-4 fill-current" aria-hidden="true" /> : <Play className="ms-0.5 h-4 w-4 fill-current" aria-hidden="true" />}</span>
                  </button>
                  <button type="button" disabled={r.tooLong || Boolean(busy)} aria-pressed={on} onClick={() => onPick({ id: r.identifier, name: r.name })} className="flex h-full min-w-0 flex-1 items-center gap-1.5 px-2 text-start">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-semibold">{r.name}</span>
                      <span className="block truncate text-[11.5px] text-white/65">
                        {r.tooLong ? 'Longer than 5 minutes' : [r.style ? r.style[0].toUpperCase() + r.style.slice(1) : null, r.durationMs ? clock(r.durationMs) : null, r.words ? 'word by word' : 'ayah by ayah'].filter(Boolean).join(' · ')}
                      </span>
                    </span>
                    {busy === r.identifier ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#F2C94C]" aria-label="Preparing" /> : on ? <Check className="h-4 w-4 shrink-0 text-[#F2C94C]" strokeWidth={3} aria-hidden="true" /> : null}
                  </button>
                </div>
              );
            })}
            {shown.length === 0 && !error && <p className="col-span-2 py-6 text-center text-[14px] text-white/70">No reciter matches.</p>}
          </div>
        )}
      </div>
    </div>
  );
}
