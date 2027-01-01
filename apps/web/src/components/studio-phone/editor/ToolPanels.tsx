/** The tools for sounds, captions, overlays, drawings, links, filters and effects. */
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Clapperboard, Copy, Film, Languages, Loader2, Mic, Pause, Pencil, Play, Plus, Scissors, Square, Trash2, Undo2, Upload } from 'lucide-react';
import { ANIMATION_PRESETS, CLIP_MOVES, CLIP_TRANSITIONS, filterCss, FILTER_PRESETS, FONT_CATALOG, FX_PRESETS, SOUND_PRESETS, STAGE_LAYOUTS, TRANSITION_PRESETS } from '@quran-reels/scene';
import type { CaptionCue, DesignElementItem, MediaAssetItem, ProjectDesignConfig } from '@quran-reels/shared-types';
import { api } from '../../../services/api.ts';
import { mediaUrl } from '../../scene/StageMedia.tsx';
import { BACKGROUND_VIDEOS, videoPoster } from '../../studio-design/backgroundVideos.ts';
import { VideoCredit } from '../../studio-design/BackgroundVideoPicker.tsx';
import { templateImage } from '../../studio-design/templateDefaults.ts';
import { clock, errText } from '../kit.tsx';
import { cueKey, splitLines, timeLines, translationCues } from './captions.ts';
import { addTrack, clipThumb, moveClip, setClip, setClipLength, setStage, setTrack, setTracks, tracksOf } from './clips.ts';
import { Chips, Colours, Slider, Switch, Tabs } from './controls.tsx';
import { layoutOf, setLayout } from './design.ts';
import type { Pen, PenKind, Stroke } from './Doodle.tsx';
import { loadImage, measure, newId, uploadMedia, type Uploaded } from './media.ts';
import { tryOut } from './mixer.ts';
import { BTN, MAIN_BTN, ON_BTN } from './Pickers.tsx';
import type { Player } from './player.ts';
import { TypeSheet } from './stage.tsx';
import { lastKey } from './styles.ts';
import type { Editor } from './useEditor.ts';

const Body = ({ children }: { children: React.ReactNode }) => <div className="h-full overflow-y-auto overscroll-contain pe-1">{children}</div>;
const Note = ({ children }: { children: React.ReactNode }) => <p className="px-1 py-1 text-[12.5px] leading-snug text-white/70">{children}</p>;
const Problem = ({ children }: { children: React.ReactNode }) => <p role="alert" className="mb-1.5 rounded-lg bg-amber-500/15 px-3 py-1.5 text-[13px] leading-snug text-amber-100">{children}</p>;
const say = (err: unknown, or: string) => errText(err, err instanceof Error && err.message ? err.message : or);
const TILE = 'relative h-[78px] overflow-hidden rounded-xl border-2';
const NAME = 'absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/90 to-transparent px-1.5 pb-1 pt-4 text-start text-[11px] font-semibold';

/* ── Own pictures, videos and sounds ── */

const ACCEPT = { visual: 'image/*,video/mp4,video/webm,video/quicktime', image: 'image/*', audio: 'audio/*,.mp3,.m4a,.aac,.wav,.ogg' };
export function MediaGrid({ ed, show, current, onPick }: { ed: Editor; show: 'visual' | 'image' | 'audio'; current?: string | null; onPick: (u: Uploaded) => void }) {
  const [list, setList] = useState<MediaAssetItem[] | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const file = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    let alive = true;
    api
      .listMedia(ed.token)
      .then((r) => {
        if (!alive) return;
        const l = r.media.filter((m) => m.status === 'ready' && (show === 'visual' ? m.assetType !== 'audio' : m.assetType === show));
        setList(l);
        for (const m of l.filter((x) => x.assetType !== 'audio').slice(0, 24))
          mediaUrl(ed.token, m.id)
            .then((u) => alive && setThumbs((t) => ({ ...t, [m.id]: u })))
            .catch(() => undefined);
      })
      .catch(() => alive && setList([]));
    return () => {
      alive = false;
    };
  }, [ed.token, show]);
  async function upload(files: FileList) {
    setError(null);
    try {
      for (const [i, f] of [...files].slice(0, 12).entries()) onPick(await uploadMedia(ed.token, f, (p) => setBusy(files.length > 1 ? `${i + 1}/${files.length} · ${p}%` : `${p}%`)));
    } catch (err) {
      setError(say(err, 'The file could not be uploaded.'));
    } finally {
      setBusy(null);
    }
  }
  async function choose(m: MediaAssetItem) {
    setError(null);
    setBusy(m.id);
    try {
      const url = await mediaUrl(ed.token, m.id);
      const kind = m.assetType as Uploaded['kind'];
      const size = kind === 'image' ? await loadImage(url).then((im) => ({ aspect: im.naturalHeight / im.naturalWidth, durationMs: 0 })) : await measure(url, kind);
      onPick({ mediaId: m.id, kind, name: m.fileName ?? 'File', ...size });
    } catch (err) {
      setError(say(err, 'This file could not be opened. Please upload it again.'));
    } finally {
      setBusy(null);
    }
  }
  const working = busy !== null && busy.endsWith('%');
  return (
    <>
      {error && <Problem>{error}</Problem>}
      <input ref={file} type="file" multiple={show !== 'audio'} accept={ACCEPT[show]} className="hidden" onChange={(e) => {
        if (e.target.files?.length) void upload(e.target.files);
        e.target.value = '';
      }} />
      <div className={show === 'audio' ? 'grid grid-cols-2 gap-1.5' : 'grid grid-cols-4 gap-1.5'}>
        <button type="button" disabled={busy !== null} onClick={() => file.current?.click()} className={`${BTN} ${show === 'audio' ? 'h-11' : 'h-[78px] flex-col'} border-dashed !border-[#F2C94C]/60 text-[12px] font-semibold`}>
          {working ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Upload className="h-5 w-5 text-[#F2C94C]" aria-hidden="true" />} {working ? busy : 'From phone'}
        </button>
        {(list ?? []).map((m) =>
          show === 'audio' ? (
            <button key={m.id} type="button" disabled={busy !== null} onClick={() => void choose(m)} className={`${BTN} h-11 min-w-0 px-2 text-[12.5px]`}>
              {busy === m.id ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4 shrink-0 text-[#F2C94C]" aria-hidden="true" />} <span className="truncate">{m.fileName ?? 'Sound'}</span>
            </button>
          ) : (
            <button key={m.id} type="button" disabled={busy !== null} aria-pressed={current === m.id} aria-label={m.fileName ?? m.assetType} onClick={() => void choose(m)} className={`${TILE} ${current === m.id ? 'border-[#F2C94C]' : 'border-white/10'} bg-black/40`}>
              {thumbs[m.id] && (m.assetType === 'image' ? <img src={thumbs[m.id]} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" /> : <video src={`${thumbs[m.id]}#t=0.1`} muted playsInline preload="metadata" className="absolute inset-0 h-full w-full object-cover" />)}
              {m.assetType === 'video' && <Film className="absolute left-1 top-1 h-4 w-4 drop-shadow" aria-hidden="true" />}
              {busy === m.id && <Loader2 className="absolute inset-0 m-auto h-5 w-5 animate-spin" aria-hidden="true" />}
              <span className={NAME}>{m.fileName ?? m.assetType}</span>
            </button>
          ),
        )}
      </div>
      {list?.length === 0 && <Note>{show === 'audio' ? 'Sounds you upload appear here.' : 'Pictures and videos from your phone appear here, up to 75 MB each.'}</Note>}
    </>
  );
}

/* ── Audio, voice, sound effects ── */

export function SoundsPanel({ ed, player, start, onSelect }: { ed: Editor; player: Player; start: 'audio' | 'voice' | 'sfx'; onSelect: (id: string) => void }) {
  const [tab, setTab] = useState<'audio' | 'voice' | 'sfx' | 'mix'>(start);
  useEffect(() => setTab(start), [start]);
  const tracks = tracksOf(ed);
  const loud = ed.snap!.design.audio?.recitationVolume ?? 1;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <Tabs value={tab} onChange={setTab} items={[['audio', 'My audio'], ['voice', 'Record voice'], ['sfx', 'Sound effects'], ['mix', 'Volumes']]} />
      <Body>
        {tab === 'audio' && (
          <>
            <MediaGrid ed={ed} show="audio" onPick={(u) => onSelect(`snd:${addTrack(ed, player, { kind: 'audio', label: u.name, mediaId: u.mediaId, ms: u.durationMs })}`)} />
            <Note>A sound is added at the white line, softly under the recitation. Please use only sounds you may use.</Note>
          </>
        )}
        {tab === 'voice' && <VoiceRecorder ed={ed} player={player} onSelect={onSelect} />}
        {tab === 'sfx' && <SoundEffects ed={ed} player={player} onSelect={onSelect} />}
        {tab === 'mix' && (
          <>
            <Slider label="Recitation" value={Math.round(loud * 100)} min={0} max={200} step={5} unit="%" onChange={(v) => ed.design((d) => ({ audio: { tracks: [], ...d.audio, recitationVolume: v / 100 } }), 'rv')} />
            {tracks.map((t) => (
              <Slider key={t.id} label={t.label} value={Math.round(t.volume * 100)} min={0} max={200} step={5} unit="%" onChange={(v) => setTrack(ed, t.id, { volume: v / 100 }, `v${t.id}`)} />
            ))}
            <Note>{tracks.length ? 'The finished video has exactly these volumes.' : 'Voice, sounds and effects you add appear here with their own volume.'}</Note>
          </>
        )}
      </Body>
    </div>
  );
}

function SoundEffects({ ed, player, onSelect }: { ed: Editor; player: Player; onSelect: (id: string) => void }) {
  const [on, setOn] = useState<string | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);
  const listen = (id: string, url: string) => {
    stop.current?.();
    if (on === id) return setOn(null);
    player.pause();
    setOn(id);
    stop.current = tryOut(url, () => setOn((x) => (x === id ? null : x)));
  };
  return (
    <>
      {(['Nature', 'Moves', 'Signals'] as const).map((g) => (
        <div key={g} className="mb-1.5">
          <p className="mb-1 text-[12.5px] text-white/70">{g === 'Nature' ? 'Nature, all through the video' : g === 'Moves' ? 'Moves and changes' : 'Signals'}</p>
          <div className="grid grid-cols-3 gap-1.5">
            {SOUND_PRESETS.filter((s) => s.group === g).map((s) => (
              <div key={s.id} className={`flex h-11 items-center rounded-xl border ${on === s.id ? 'border-[#F2C94C] bg-[#F2C94C]/15' : 'border-white/12 bg-white/[0.07]'}`}>
                <button type="button" aria-label={on === s.id ? `Stop ${s.label}` : `Listen to ${s.label}`} onClick={() => listen(s.id, s.url)} className="flex h-11 min-w-0 flex-1 items-center gap-1.5 ps-2 text-[12.5px]">
                  {on === s.id ? <Pause className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" /> : <Play className="h-4 w-4 shrink-0 fill-current" aria-hidden="true" />} <span className="truncate">{s.label}</span>
                </button>
                <button type="button" aria-label={`Add ${s.label}`} onClick={() => {
                  stop.current?.();
                  onSelect(`snd:${addTrack(ed, player, { kind: 'sfx', label: s.label, url: s.url, ms: s.ms, loop: s.loop })}`);
                }} className="flex h-11 w-10 shrink-0 items-center justify-center text-[#F2C94C]">
                  <Plus className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

const session = (type: string) => {
  const s = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
  if (s) s.type = type;
};
function VoiceRecorder({ ed, player, onSelect }: { ed: Editor; player: Player; onSelect: (id: string) => void }) {
  const [state, setState] = useState<'idle' | 'on' | 'done' | 'saving'>('idle');
  const [ms, setMs] = useState(0);
  const [pct, setPct] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [take, setTake] = useState<{ blob: Blob; url: string; ms: number } | null>(null);
  const rec = useRef<{ r: MediaRecorder; stream: MediaStream } | null>(null);
  const t0 = useRef(0);
  const end = () => {
    const x = rec.current;
    rec.current = null;
    if (x && x.r.state !== 'inactive') x.r.stop();
    x?.stream.getTracks().forEach((t) => t.stop());
    session('playback');
  };
  useEffect(() => end, []);
  useEffect(() => {
    if (state !== 'on') return;
    const timer = window.setInterval(() => {
      const d = performance.now() - t0.current;
      setMs(d);
      if (d > 5 * 60_000) end();
    }, 100);
    return () => window.clearInterval(timer);
  }, [state]);
  async function begin() {
    setError(null);
    player.pause();
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return setError('This browser cannot record. Record with another app and add the file under “My audio”.');
    try {
      session('play-and-record');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported(t));
      const r = new MediaRecorder(stream, type ? { mimeType: type, audioBitsPerSecond: 128_000 } : undefined);
      const parts: Blob[] = [];
      r.ondataavailable = (e) => e.data.size && parts.push(e.data);
      r.onstop = () => {
        const blob = new Blob(parts, { type: (r.mimeType || type || 'audio/mp4').split(';')[0] });
        setTake({ blob, url: URL.createObjectURL(blob), ms: Math.round(performance.now() - t0.current) });
        setState('done');
      };
      rec.current = { r, stream };
      r.start(1000);
      t0.current = performance.now();
      setMs(0);
      setState('on');
    } catch (err) {
      session('playback');
      setError(err instanceof DOMException && err.name === 'NotAllowedError' ? 'The microphone is not allowed for this site. Allow it in the settings of your browser and try again.' : 'The microphone could not be opened.');
    }
  }
  async function add() {
    if (!take) return;
    setState('saving');
    try {
      const n = tracksOf(ed).filter((t) => t.kind === 'voice').length + 1;
      const u = await uploadMedia(ed.token, new File([take.blob], `Voice ${n}`, { type: take.blob.type }), setPct, take.ms);
      onSelect(`snd:${addTrack(ed, player, { kind: 'voice', label: `Voice ${n}`, mediaId: u.mediaId, ms: take.ms })}`);
    } catch (err) {
      setError(say(err, 'The recording could not be saved.'));
      setState('done');
    }
  }
  return (
    <div className="flex flex-col items-center gap-2 pt-1 text-center">
      {error && <Problem>{error}</Problem>}
      {state === 'idle' || state === 'on' ? (
        <>
          <button type="button" aria-label={state === 'on' ? 'Stop recording' : 'Record'} onClick={() => (state === 'on' ? end() : void begin())} className={`flex h-16 w-16 items-center justify-center rounded-full border-4 ${state === 'on' ? 'border-white bg-[#DC2626]' : 'border-white/70 bg-[#DC2626]'}`}>
            {state === 'on' ? <Square className="h-6 w-6 fill-white" aria-hidden="true" /> : <Mic className="h-7 w-7" aria-hidden="true" />}
          </button>
          <p role="status" className="text-[15px] font-semibold tabular-nums">{state === 'on' ? clock(ms) : 'Tap to record'}</p>
          <p className="text-[12.5px] text-white/70">Your voice starts at the white line: an introduction, a meaning or a du'a.</p>
        </>
      ) : (
        take && (
          <>
            <audio controls src={take.url} className="h-10 w-full max-w-sm" />
            <div className="flex gap-2">
              <button type="button" disabled={state === 'saving'} onClick={() => (setTake(null), setState('idle'))} className={`${BTN} h-11 px-4 text-[14px]`}>
                <Undo2 className="h-4 w-4" aria-hidden="true" /> Again
              </button>
              <button type="button" disabled={state === 'saving'} onClick={() => void add()} className={`${MAIN_BTN} h-11 px-5 text-[14px]`}>
                {state === 'saving' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />} {state === 'saving' ? `${pct}%` : 'Add to the video'}
              </button>
            </div>
          </>
        )
      )}
    </div>
  );
}

const TopButton = ({ onClick, label, icon: Icon, red, disabled }: { onClick: () => void; label: string; icon: typeof Copy; red?: boolean; disabled?: boolean }) => (
  <button type="button" disabled={disabled} onClick={onClick} className={`${BTN} h-9 shrink-0 px-3 text-[13px] font-semibold ${red ? '!text-[#FCA5A5]' : ''}`}>
    <Icon className="h-4 w-4" aria-hidden="true" /> {label}
  </button>
);
const TopRow = ({ children }: { children: React.ReactNode }) => <div className="mb-1.5 flex shrink-0 gap-1.5 overflow-x-auto [scrollbar-width:none]">{children}</div>;

export function TrackPanel({ ed, id, onSelect }: { ed: Editor; id: string; onSelect: (id: string | null) => void }) {
  const t = tracksOf(ed).find((x) => `snd:${x.id}` === id);
  if (!t) return null;
  const set = (patch: Parameters<typeof setTrack>[2], key = '') => setTrack(ed, t.id, patch, key && `${key}${t.id}`);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <TopRow>
        <TopButton icon={Copy} label="Copy" onClick={() => {
          const c = { ...t, id: newId('snd') };
          setTracks(ed, (l) => [...l, c]);
          onSelect(`snd:${c.id}`);
        }} />
        <TopButton icon={Trash2} label="Delete" red onClick={() => (onSelect(null), setTracks(ed, (l) => l.filter((x) => x.id !== t.id)))} />
      </TopRow>
      <Body>
        <p className="truncate px-1 text-[13px] font-semibold">{t.label}</p>
        <Slider label="Volume" value={Math.round(t.volume * 100)} min={0} max={200} step={5} unit="%" onChange={(v) => set({ volume: v / 100 }, 'v')} />
        <Slider label="Starts softly" value={(t.fadeInMs ?? 0) / 1000} min={0} max={5} step={0.1} unit="s" onChange={(v) => set({ fadeInMs: v * 1000 }, 'fi')} />
        <Slider label="Ends softly" value={(t.fadeOutMs ?? 0) / 1000} min={0} max={5} step={0.1} unit="s" onChange={(v) => set({ fadeOutMs: v * 1000 }, 'fo')} />
        <Switch label="Repeat until its end in the timeline" on={t.loop === true} onChange={(v) => set({ loop: v, ...(v ? { endMs: ed.durationMs } : { endMs: Math.min(ed.durationMs, t.startMs + Math.max(300, (t.fileMs ?? 5000) - (t.trimMs ?? 0))) }) })} />
        <Note>Drag it in the timeline to move it, and its yellow ends to make it shorter.</Note>
      </Body>
    </div>
  );
}

/* ── Captions ── */

type Captions = NonNullable<ProjectDesignConfig['captions']>;
const CAPTION_LOOKS: Array<{ id: string; label: string; upper: boolean; active: string | null; style: Record<string, unknown> }> = [
  { id: 'bold', label: 'Bold', upper: true, active: '#FFD60A', style: { fontFamily: 'Poppins', fontSize: 20, fontWeight: 700, color: '#FFFFFF', strokeWidth: 1.2, strokeColor: '#000000', shadow: true, widthPct: 88, lineHeight: 1.15 } },
  { id: 'yellow', label: 'Yellow', upper: true, active: null, style: { fontFamily: 'Montserrat', fontSize: 24, fontWeight: 700, color: '#FFD60A', strokeWidth: 1.6, strokeColor: '#000000', shadow: true, widthPct: 90, lineHeight: 1.1 } },
  { id: 'box', label: 'In a box', upper: false, active: null, style: { fontFamily: 'Inter', fontSize: 15, fontWeight: 700, color: '#FFFFFF', shadow: false, widthPct: 84, panel: { color: '#000000', opacity: 0.66, radius: 6, padding: 5 } } },
  { id: 'light', label: 'White box', upper: false, active: '#B45309', style: { fontFamily: 'Poppins', fontSize: 15, fontWeight: 700, color: '#07111F', shadow: false, widthPct: 84, panel: { color: '#FFFFFF', opacity: 0.94, radius: 8, padding: 5 } } },
  { id: 'quiet', label: 'Quiet', upper: false, active: null, style: { fontFamily: 'Cormorant Garamond', fontSize: 16, fontWeight: 400, italic: true, color: '#F4EFE6', shadow: true, widthPct: 78 } },
  { id: 'glow', label: 'Glow', upper: false, active: '#FDE68A', style: { fontFamily: 'Playfair Display', fontSize: 18, fontWeight: 700, color: '#FFFFFF', shadow: true, glow: 14, glowColor: '#D4AF6A', widthPct: 84 } },
  { id: 'mint', label: 'Mint', upper: false, active: '#34D399', style: { fontFamily: 'Montserrat', fontSize: 18, fontWeight: 700, color: '#FFFFFF', strokeWidth: 0.8, strokeColor: '#053B2E', shadow: true, widthPct: 86 } },
];
export function CaptionsPanel({ ed, player, selected, onSelect }: { ed: Editor; player: Player; selected: string | null; onSelect: (id: string | null) => void }) {
  const cap = ed.snap!.design.captions;
  const cues = cap?.cues ?? [];
  const st = (cap?.style ?? {}) as Record<string, unknown>;
  const [tab, setTab] = useState<'make' | 'look' | 'lines'>(cues.length ? 'look' : 'make');
  const [max, setMax] = useState(4);
  const [typing, setTyping] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const cue = cues.find((c) => `cue:${c.id}` === selected);
  useEffect(() => {
    if (cue) setTab('lines');
  }, [cue]);
  const put = (patch: Partial<Captions> | ((c: Captions) => Partial<Captions>), key = '') =>
    ed.design((d) => {
      const cur: Captions = d.captions ?? { enabled: true, cues: [], style: CAPTION_LOOKS[0].style, activeColor: CAPTION_LOOKS[0].active, upper: true, anim: 'fade' };
      return { captions: { ...cur, ...(typeof patch === 'function' ? patch(cur) : patch) } };
    }, key);
  const fill = (list: CaptionCue[], source: 'translation' | 'typed') => {
    put({ cues: list.slice(0, 600), enabled: true, source });
    setTab('look');
    if (ed.scene && ed.scene.captions === null && layoutOf(ed.snap!.design).captionsY === undefined) setLayout(ed, { captionsY: 74 });
  };
  const fromTranslation = (words: number) => {
    const list = translationCues(ed.scene!, words);
    if (!list.length) return setNote('No translation is chosen for this video. Choose one under Quran text, Translation.');
    setNote(null);
    lastKey.current = cueKey(ed.scene!);
    fill(list, 'translation');
    // The translation is now in the captions: the same words twice would be too much.
    ed.change(() => ({ showTranslation: false }));
  };
  const fontSize = typeof st.fontSize === 'number' ? st.fontSize : 17;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <Tabs value={tab} onChange={setTab} items={[['make', 'Make'], ['look', 'Look'], ['lines', `Lines${cues.length ? ` (${cues.length})` : ''}`]]} />
      <Body>
        {note && <Problem>{note}</Problem>}
        {tab === 'make' && (
          <>
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" onClick={() => fromTranslation(max)} className={`${BTN} h-[62px] flex-col text-[13px] font-semibold`}>
                <Languages className="h-5 w-5 text-[#F2C94C]" aria-hidden="true" /> From the translation
              </button>
              <button type="button" onClick={() => setTyping('')} className={`${BTN} h-[62px] flex-col text-[13px] font-semibold`}>
                <Pencil className="h-5 w-5 text-[#F2C94C]" aria-hidden="true" /> Write my own
              </button>
            </div>
            <Slider label="Words at a time" value={max} min={1} max={12} onChange={(v) => {
              setMax(v);
              if (cap?.source === 'translation' && ed.scene) put({ cues: translationCues(ed.scene, v) }, 'cw');
            }} />
            {cues.length > 0 && <Switch label="Show the captions" on={cap?.enabled !== false} onChange={(v) => put({ enabled: v })} />}
            <Note>The captions follow the recitation by themselves. Your own text is shared out over the whole video.</Note>
          </>
        )}
        {tab === 'look' && (
          <>
            <div className="mb-1.5 grid grid-cols-4 gap-1.5">
              {CAPTION_LOOKS.map((l) => (
                <button key={l.id} type="button" onClick={() => put({ style: l.style, activeColor: l.active, upper: l.upper })} className={`${BTN} h-12 overflow-hidden`}>
                  <span className="rounded px-1 text-[14px] font-bold" style={{ fontFamily: `'${String(l.style.fontFamily)}'`, color: String(l.style.color), background: l.style.panel ? (l.id === 'light' ? '#fff' : '#000') : undefined, textTransform: l.upper ? 'uppercase' : undefined }}>
                    {l.label}
                  </span>
                </button>
              ))}
            </div>
            <Slider label="Size" value={fontSize} min={8} max={60} onChange={(v) => put((c) => ({ style: { ...c.style, fontSize: v } }), 'cs')} />
            <Chips label="Font" value={String(st.fontFamily ?? 'Montserrat')} items={FONT_CATALOG.map((f) => [f.family, f.label] as const)} onChange={(f) => put((c) => ({ style: { ...c.style, fontFamily: f } }))} />
            <Colours label="Colour" value={String(st.color ?? '#FFFFFF')} onChange={(c) => put((x) => ({ style: { ...x.style, color: c, gradient: null } }), 'cc')} />
            <Switch label="Light up the word being said" on={Boolean(cap?.activeColor)} onChange={(v) => put({ activeColor: v ? '#FFD60A' : null })} />
            {cap?.activeColor && <Colours label="Word colour" value={cap.activeColor} onChange={(c) => put({ activeColor: c }, 'ca')} />}
            <Slider label="Outline" value={typeof st.strokeWidth === 'number' ? st.strokeWidth : 0} min={0} max={4} step={0.2} onChange={(v) => put((c) => ({ style: { ...c.style, strokeWidth: v, strokeColor: c.style.strokeColor ?? '#000000' } }), 'co')} />
            <Switch label="CAPITAL LETTERS" on={cap?.upper === true} onChange={(v) => put({ upper: v })} />
            <Chips label="Comes in with" value={cap?.anim ?? 'fade'} items={ANIMATION_PRESETS.map((a) => [a.id as string, a.label] as const)} onChange={(a) => put({ anim: a })} />
          </>
        )}
        {tab === 'lines' &&
          (cues.length ? (
            <div className="space-y-1">
              {cues.map((c) => (
                <div key={c.id} className={`flex h-11 items-center rounded-xl border ${cue?.id === c.id ? 'border-[#F2C94C] bg-[#F2C94C]/15' : 'border-white/10 bg-white/[0.05]'}`}>
                  <button type="button" onClick={() => (onSelect(`cue:${c.id}`), player.seek(c.startMs + 200))} className="flex h-11 min-w-0 flex-1 items-center gap-2 ps-2.5 text-start text-[13px]">
                    <span className="shrink-0 tabular-nums text-white/60">{clock(c.startMs)}</span> <span dir="auto" className="truncate">{c.text}</span>
                  </button>
                  <button type="button" aria-label="Change this line" onClick={() => setTyping(c.id)} className="flex h-11 w-10 items-center justify-center">
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button type="button" aria-label="Delete this line" onClick={() => put((x) => ({ source: 'typed', cues: x.cues.filter((y) => y.id !== c.id) }))} className="flex h-11 w-10 items-center justify-center text-[#FCA5A5]">
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <Note>No captions yet.</Note>
          ))}
      </Body>
      {typing !== null && (
        <TypeSheet
          title={typing === '' ? 'Your captions' : 'Change this line'}
          multiline
          maxLength={typing === '' ? 4000 : 300}
          placeholder="Write or paste the whole text. A new line starts a new caption."
          value={cues.find((c) => c.id === typing)?.text ?? ''}
          onClose={() => setTyping(null)}
          onDone={(v) => {
            setTyping(null);
            if (typing) return put((x) => ({ source: 'typed', cues: v.trim() ? x.cues.map((c) => (c.id === typing ? { ...c, text: v.trim() } : c)) : x.cues.filter((c) => c.id !== typing) }));
            const lines = v.split(/\n+/).flatMap((l) => splitLines(l, max)).map((l) => l.slice(0, 300));
            if (lines.length) fill(timeLines(lines, ed.scene?.intro?.end ?? 0, ed.durationMs), 'typed');
          }}
        />
      )}
    </div>
  );
}

/* ── Overlay and cut-out ── */

export function addMedia(ed: Editor, u: Uploaded): string {
  const id = newId('el');
  // A high picture is made narrower, so that it never covers the whole video.
  const baseWidth = Math.round(Math.min(150, 190 / Math.max(0.1, u.aspect)));
  const el: DesignElementItem = { id, type: 'media', label: u.name.slice(0, 80) || 'Picture', enabled: true, xPct: 50, yPct: 30, scale: 1, opacity: 1, color: '#FFFFFF', mediaId: u.mediaId, mediaKind: u.kind === 'video' ? 'video' : 'image', aspect: Math.max(0.02, Math.min(50, u.aspect)), baseWidth, shape: 'none' };
  ed.design((d) => ({ elements: [...(d.elements ?? []), el] }));
  return `el:${id}`;
}
export function OverlayPanel({ ed, onSelect }: { ed: Editor; onSelect: (id: string) => void }) {
  return (
    <Body>
      <MediaGrid ed={ed} show="visual" onPick={(u) => onSelect(addMedia(ed, u))} />
      <Note>A picture or video on top of yours. Move it with one finger; two fingers resize and turn it.</Note>
    </Body>
  );
}
export interface CutJob {
  url: string;
  name: string;
  /** The element whose picture is replaced; none = a new one. */
  element?: string;
}
export function CutoutPanel({ ed, onCut }: { ed: Editor; onCut: (job: CutJob) => void }) {
  return (
    <Body>
      <div className="mb-1 flex items-center gap-2 text-[13px] text-white/85">
        <Scissors className="h-4 w-4 shrink-0 text-[#F2C94C]" aria-hidden="true" /> Choose a picture, then draw around what should stay.
      </div>
      <MediaGrid ed={ed} show="image" onPick={(u) => void mediaUrl(ed.token, u.mediaId).then((url) => onCut({ url, name: u.name }))} />
    </Body>
  );
}

/* ── Drawing ── */

export function DoodlePanel({ pen, setPen, strokes, setStrokes, onDone }: { pen: Pen; setPen: (p: Pen) => void; strokes: Stroke[]; setStrokes: (s: Stroke[]) => void; onDone: () => void }) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <TopRow>
        <button type="button" disabled={!strokes.length} onClick={onDone} className={`${MAIN_BTN} h-9 shrink-0 px-4 text-[13px]`}>
          <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" /> Done
        </button>
        <TopButton icon={Undo2} label="Last line" disabled={!strokes.length} onClick={() => setStrokes(strokes.slice(0, -1))} />
        <TopButton icon={Trash2} label="Clear" red disabled={!strokes.length} onClick={() => setStrokes([])} />
      </TopRow>
      <Body>
        <Chips label="Pen" value={pen.k} items={[['pen', 'Pen'], ['marker', 'Thick marker'], ['highlighter', 'Highlighter'], ['neon', 'Neon']] as Array<readonly [PenKind, string]>} onChange={(k) => setPen({ ...pen, k, w: k === 'pen' ? 1.4 : k === 'marker' ? 4 : k === 'highlighter' ? 8 : 1.6 })} />
        <Colours label="Colour" value={pen.c} onChange={(c) => setPen({ ...pen, c })} />
        <Slider label="Thickness" value={pen.w} min={0.4} max={14} step={0.2} onChange={(w) => setPen({ ...pen, w })} />
        <Note>Draw with your finger on the video at the side. It works best in full screen as well.</Note>
      </Body>
    </div>
  );
}

/* ── Links ── */

export async function qrFields(text: string): Promise<Pick<DesignElementItem, 'qrPath' | 'qrSize'>> {
  const { default: QR } = await import('qrcode');
  const url = /^[a-z]+:/i.test(text) ? text : text.startsWith('@') ? `https://www.instagram.com/${text.slice(1)}` : /^[+\d][\d\s()-]{5,}$/.test(text) ? `tel:${text.replace(/[^\d+]/g, '')}` : /^[\w-]+(\.[\w-]+)+/.test(text) ? `https://${text}` : text;
  const { modules } = QR.create(url, { errorCorrectionLevel: 'M' });
  let d = '';
  for (let y = 0; y < modules.size; y += 1)
    for (let x = 0; x < modules.size; x += 1) {
      if (!modules.get(y, x)) continue;
      let n = 1;
      while (x + n < modules.size && modules.get(y, x + n)) n += 1;
      d += `M${x} ${y}h${n}v1h-${n}z`;
      x += n;
    }
  return { qrPath: d, qrSize: modules.size };
}
export const LINK_LOOKS: Array<readonly [string, string]> = [['pill', 'Button'], ['glass', 'Glass'], ['plain', 'Text only'], ['qr', 'QR code']];
export function LinkPanel({ ed, onSelect }: { ed: Editor; onSelect: (id: string) => void }) {
  const [look, setLook] = useState('pill');
  const [typing, setTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function add(text: string) {
    try {
      const id = newId('el');
      const el: DesignElementItem = { id, type: 'link', label: text.slice(0, 80), text: text.slice(0, 200), variant: look, enabled: true, xPct: 50, yPct: look === 'qr' ? 78 : 88, scale: 1, opacity: 1, color: '#F2C94C', ...(await qrFields(text.slice(0, 200))) };
      ed.design((d) => ({ elements: [...(d.elements ?? []), el] }));
      onSelect(`el:${id}`);
    } catch {
      setError('This link is too long for a QR code.');
    }
  }
  return (
    <Body>
      {error && <Problem>{error}</Problem>}
      <Chips label="Look" value={look} items={LINK_LOOKS} onChange={setLook} />
      <button type="button" onClick={() => setTyping(true)} className={`${MAIN_BTN} h-11 w-full text-[14px]`}>
        <Plus className="h-4 w-4" aria-hidden="true" /> Write the link, @name or number
      </button>
      <Note>Inside a video a link cannot be tapped: viewers read it or scan the QR code. Put the same link in the text of your post as well.</Note>
      {typing && <TypeSheet link title="Link, @name or phone number" value="" maxLength={200} placeholder="quranstudio.org or @yourname" onClose={() => setTyping(false)} onDone={(v) => {
        setTyping(false);
        if (v.trim()) void add(v.trim());
      }} />}
    </Body>
  );
}

/* ── Filters, adjust, effects ── */

export function FiltersPanel({ ed }: { ed: Editor }) {
  const d = ed.snap!.design;
  const c = d.clips?.items[0];
  const cover = (c && clipThumb(c, ed.mediaUrls)) || (d.presetBackgroundUrl && (videoPoster(d.presetBackgroundUrl) ?? (/^\//.test(d.presetBackgroundUrl) ? d.presetBackgroundUrl : null))) || templateImage(ed.templates.find((t) => t.id === ed.snap!.templateId) ?? null);
  return (
    <Body>
      <div role="radiogroup" aria-label="Filter" className="grid grid-cols-5 gap-1.5">
        {FILTER_PRESETS.map((f) => {
          const on = (d.filter ?? 'none') === f.id;
          return (
            <button key={f.id} type="button" role="radio" aria-checked={on} onClick={() => ed.design({ filter: f.id })} className={`${TILE} ${on ? 'border-[#F2C94C]' : 'border-white/10'}`}>
              <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ filter: filterCss(f) }} />
              <span className={NAME}>{f.label}</span>
            </button>
          );
        })}
      </div>
    </Body>
  );
}
export function AdjustPanel({ ed }: { ed: Editor }) {
  const a = ed.snap!.design.adjust ?? {};
  const layout = layoutOf(ed.snap!.design);
  const set = (k: keyof typeof a, v: number) => ed.design((d) => ({ adjust: { ...d.adjust, [k]: v } }), `adj${k}`);
  return (
    <Body>
      <Slider label="Brightness" value={a.brightness ?? 0} min={-100} max={100} onChange={(v) => set('brightness', v)} />
      <Slider label="Contrast" value={a.contrast ?? 0} min={-100} max={100} onChange={(v) => set('contrast', v)} />
      <Slider label="Saturation" value={a.saturation ?? 0} min={-100} max={100} onChange={(v) => set('saturation', v)} />
      <Slider label="Warmth" value={a.warmth ?? 0} min={0} max={100} onChange={(v) => set('warmth', v)} />
      <Slider label="Colour shift" value={a.hue ?? 0} min={-180} max={180} unit="°" onChange={(v) => set('hue', v)} />
      <Slider label="Blur" value={layout.backgroundBlur} min={0} max={20} onChange={(v) => setLayout(ed, { backgroundBlur: v }, 'blur')} />
      <Slider label="Darken" value={Math.round((layout.overlayOpacity ?? 0) * 100)} min={0} max={90} unit="%" onChange={(v) => setLayout(ed, { overlayColor: layout.overlayColor ?? '#000000', overlayOpacity: v / 100 }, 'dark')} />
      <Slider label="Dark edges" value={layout.vignetteIntensity} min={0} max={100} unit="%" onChange={(v) => setLayout(ed, { vignetteIntensity: v }, 'vig')} />
      <Colours label="Tint" value={layout.overlayColor ?? '#000000'} onChange={(c) => setLayout(ed, { overlayColor: c, overlayOpacity: layout.overlayOpacity || 0.35 }, 'tint')} />
      <button type="button" onClick={() => ed.design((d) => ({ adjust: undefined, layout: { ...layoutOf(d), backgroundBlur: 0, overlayOpacity: 0, vignetteIntensity: 30 } }))} className={`${BTN} mt-1 h-10 w-full text-[13px]`}>
        <Undo2 className="h-4 w-4" aria-hidden="true" /> Back to normal
      </button>
    </Body>
  );
}
export function EffectsPanel({ ed }: { ed: Editor }) {
  const d = ed.snap!.design;
  const [tab, setTab] = useState<'fx' | 'moves'>('fx');
  const fx = d.fx ?? null;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <Tabs value={tab} onChange={setTab} items={[['fx', 'Over the video'], ['moves', 'Text comes and goes']]} />
      <Body>
        {tab === 'fx' ? (
          <>
            {fx && <Slider label="Strength" value={Math.round(fx.strength * 100)} min={10} max={100} unit="%" onChange={(v) => ed.design({ fx: { ...fx, strength: v / 100 } }, 'fxs')} />}
            <div role="radiogroup" aria-label="Effect" className="grid grid-cols-5 gap-1.5">
              <button type="button" role="radio" aria-checked={!fx} onClick={() => ed.design({ fx: null })} className={`${fx ? BTN : ON_BTN} h-[78px] text-[13px]`}>
                None
              </button>
              {FX_PRESETS.map((f) => (
                <button key={f.id} type="button" role="radio" aria-checked={fx?.id === f.id} onClick={() => ed.design({ fx: { id: f.id, strength: fx?.strength ?? 0.7 } })} className={`${TILE} ${fx?.id === f.id ? 'border-[#F2C94C]' : 'border-white/10'}`}>
                  <img src={f.url.replace('.mp4', '.webp')} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                  <span className={NAME}>{f.label}</span>
                </button>
              ))}
            </div>
            <Switch label="Floating light points" on={d.particlesEnabled === true} onChange={(v) => ed.design({ particlesEnabled: v })} />
          </>
        ) : (
          <>
            <Chips label="From text to text" value={d.transition ?? 'crossfade'} items={TRANSITION_PRESETS.map((t) => [t.id as string, t.label] as const)} onChange={(t) => ed.design({ transition: t, textAnimIn: undefined, textAnimOut: undefined })} />
            <Slider label="Duration" value={d.transitionMs ?? 450} min={0} max={1500} step={50} unit="ms" onChange={(v) => ed.design({ transitionMs: v }, 'tm')} />
            <Chips label="Text comes in with" value={d.textAnimIn ?? ''} items={ANIMATION_PRESETS.map((a) => [a.id as string, a.label] as const)} onChange={(a) => ed.design({ textAnimIn: a })} />
            <Chips label="Text goes out with" value={d.textAnimOut ?? ''} items={ANIMATION_PRESETS.map((a) => [a.id as string, a.label] as const)} onChange={(a) => ed.design({ textAnimOut: a })} />
          </>
        )}
      </Body>
    </div>
  );
}

/* ── Background clips ── */

export function StagePanel({ ed, pane, setPane }: { ed: Editor; pane: number; setPane: (n: number) => void }) {
  const st = ed.snap!.design.clips!;
  const panes = STAGE_LAYOUTS.find((l) => l.id === st.layout)?.panes ?? 1;
  return (
    <>
      <p className="mb-1 text-[12.5px] text-white/70">Windows</p>
      <div className="mb-1.5 grid grid-cols-4 gap-1.5">
        {STAGE_LAYOUTS.map((l) => (
          <button key={l.id} type="button" aria-label={l.label} aria-pressed={st.layout === l.id} onClick={() => {
            // Clips of a window that is no longer there move to the first ones.
            setStage(ed, (s) => ({ layout: l.id, items: s.items.map((c, i) => ({ ...c, pane: s.layout === 'full' && l.panes > 1 ? i % l.panes : c.pane % l.panes })) }));
            setPane(0);
          }} className={`${st.layout === l.id ? ON_BTN : BTN} h-14`}>
            <span className={`grid h-10 w-7 gap-[2px] ${l.id === 'two-top' ? 'grid-cols-2' : ''}`}>
              {Array.from({ length: l.panes }, (_, i) => (
                <span key={i} className={`rounded-[2px] bg-[#F2C94C]/80 ${l.id === 'two-top' && i === 2 ? 'col-span-2' : ''}`} />
              ))}
            </span>
          </button>
        ))}
      </div>
      {panes > 1 && <Chips label="New clips go into window" value={pane} items={Array.from({ length: panes }, (_, i) => [i, String(i + 1)] as const)} onChange={setPane} />}
      <Chips label="From clip to clip" value={st.transition} items={CLIP_TRANSITIONS.map((t) => [t.id, t.label] as const)} onChange={(t) => setStage(ed, () => ({ transition: t }))} />
      {st.transition !== 'cut' && <Slider label="Duration" value={st.transitionMs} min={200} max={2500} step={100} unit="ms" onChange={(v) => setStage(ed, () => ({ transitionMs: v }), 'ctm')} />}
      <Switch label="All clips equally long" on={st.even !== false} onChange={(v) => setStage(ed, (s) => ({ even: v, items: s.items.map((c) => ({ ...c, durationMs: ed.scene?.stage?.items.find((x) => x.id === c.id)?.durationMs ?? c.durationMs })) }))} />
    </>
  );
}

export function ClipPanel({ ed, id, onSelect, onReplace }: { ed: Editor; id: string; onSelect: (id: string | null) => void; onReplace: () => void }) {
  const st = ed.snap!.design.clips;
  const c = st?.items.find((x) => `bg:${x.id}` === id);
  if (!st || !c) return null;
  const same = st.items.filter((x) => x.pane === c.pane);
  const at = same.indexOf(c);
  const last = at === same.length - 1;
  const panes = STAGE_LAYOUTS.find((l) => l.id === st.layout)?.panes ?? 1;
  const ms = ed.scene?.stage?.items.find((x) => x.id === c.id)?.durationMs ?? c.durationMs;
  const video = BACKGROUND_VIDEOS.find((v) => v.videoUrl === c.url);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <TopRow>
        <TopButton icon={Clapperboard} label="Replace" onClick={onReplace} />
        <TopButton icon={ArrowLeft} label="Earlier" disabled={at === 0} onClick={() => moveClip(ed, c.id, -1)} />
        <TopButton icon={ArrowRight} label="Later" disabled={last} onClick={() => moveClip(ed, c.id, 1)} />
        <TopButton icon={Copy} label="Copy" onClick={() => {
          const n = { ...c, id: newId('bg') };
          setStage(ed, (s) => ({ items: s.items.flatMap((x) => (x.id === c.id ? [x, n] : [x])) }));
          onSelect(`bg:${n.id}`);
        }} />
        <TopButton icon={Trash2} label="Delete" red onClick={() => (onSelect(null), setStage(ed, (s) => ({ items: s.items.filter((x) => x.id !== c.id) })))} />
      </TopRow>
      <Body>
        {last ? <Note>{same.length > 1 ? 'The last clip stays until the video ends.' : 'This clip stays for the whole video. Add another with + in the timeline.'}</Note> : <Slider label="Length" value={Math.round(ms / 100) / 10} min={0.5} max={Math.max(5, Math.ceil(ed.durationMs / 1000))} step={0.1} unit="s" onChange={(v) => setClipLength(ed, c.id, v * 1000, `cl${c.id}`)} />}
        <Chips label="Movement" value={c.move ?? 'none'} items={CLIP_MOVES.map((m) => [m.id, m.label] as const)} onChange={(m) => setClip(ed, c.id, { move: m })} />
        {c.kind === 'video' && (
          <>
            <Slider label="Starts at" value={(c.trimMs ?? 0) / 1000} min={0} max={30} step={0.5} unit="s" onChange={(v) => setClip(ed, c.id, { trimMs: v * 1000 }, `ct${c.id}`)} />
            <Slider label="Speed" value={c.speed ?? 1} min={0.25} max={3} step={0.05} unit="×" onChange={(v) => setClip(ed, c.id, { speed: v }, `cp${c.id}`)} />
          </>
        )}
        {panes > 1 && <Chips label="Window" value={c.pane} items={Array.from({ length: panes }, (_, i) => [i, String(i + 1)] as const)} onChange={(p) => setClip(ed, c.id, { pane: p })} />}
        {video && <VideoCredit url={video.videoUrl} credit={video.credit} />}
      </Body>
    </div>
  );
}
