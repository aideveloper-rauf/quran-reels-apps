/**
 * The phone editor: tools on the left, the chosen tool and the timeline in the middle, the video on
 * the right at full height. Everything is on this one screen.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, AudioLines, BookOpen, Captions, ChevronDown, ClipboardPaste, Crop, Frame, Highlighter, Image as ImageIcon, Layers, LayoutTemplate, Link2, Loader2, Maximize2, Mic, MicVocal, Minimize2, Music, Palette, Pause, Pencil, Play, Redo2, Scissors, SlidersHorizontal, Smile, Sparkles, Type, TypeOutline, Undo2, Upload, Volume2 } from 'lucide-react';
import { api } from '../../../services/api.ts';
import { videoPoster } from '../../studio-design/backgroundVideos.ts';
import { templateImage } from '../../studio-design/templateDefaults.ts';
import { clock, errText } from '../kit.tsx';
import { addText, BackgroundPanel, ElementsPanel, FormatPanel, FramePanel, HighlightPanel, LayerPanel, QuranPanel, SyncPanel, TemplatePanel, TextPanel, type TextTab } from './Panels.tsx';
import { cueKey, translationCues } from './captions.ts';
import { clipThumb, setClipLength, setTrack, startClips, tracksOf } from './clips.ts';
import { CutoutSheet } from './Cutout.tsx';
import { DoodleCanvas, doodleElement, type Pen, type Stroke } from './Doodle.tsx';
import { uploadMedia } from './media.ts';
import type { MixTrack } from './mixer.ts';
import { lastKey } from './styles.ts';
import { addMedia, AdjustPanel, CaptionsPanel, ClipPanel, CutoutPanel, DoodlePanel, EffectsPanel, FiltersPanel, LinkPanel, OverlayPanel, SoundsPanel, TrackPanel, type CutJob } from './ToolPanels.tsx';
import { clipSpans } from '@quran-reels/scene';
import { clipSrc } from '../../scene/StageMedia.tsx';
import { ReciterPicker, type Range, type ReciterPick } from './Pickers.tsx';
import { ExportSheet } from './ExportSheet.tsx';
import { usePlayer, useTime, type Player } from './player.ts';
import { TypeSheet } from './stage.tsx';
import { VideoStage } from './VideoStage.tsx';
import { Timeline, type Bar, type ClipBar } from './Timeline.tsx';
import { catalogId, rangeOf, setReciter, useEditor, versesOf, type Editor } from './useEditor.ts';

export type Tool = 'quran' | 'reciter' | 'template' | 'background' | 'text' | 'highlight' | 'elements' | 'effects' | 'sync' | 'format' | 'captions' | 'audio' | 'voice' | 'sfx' | 'overlay' | 'cutout' | 'doodle' | 'links' | 'filters' | 'adjust' | 'frame';
const TOOLS: Array<[Tool | 'addtext' | 'paste', string, typeof Type]> = [
  ['template', 'Styles', LayoutTemplate],
  ['background', 'Clips', ImageIcon],
  ['addtext', 'Text', TypeOutline],
  ['captions', 'Captions', Captions],
  ['audio', 'Audio', Music],
  ['voice', 'Voice', MicVocal],
  ['sfx', 'Sound FX', Volume2],
  ['elements', 'Stickers', Smile],
  ['overlay', 'Overlay', Layers],
  ['cutout', 'Cutout', Scissors],
  ['doodle', 'Doodle', Pencil],
  ['links', 'Links', Link2],
  ['filters', 'Filters', Palette],
  ['adjust', 'Adjust', SlidersHorizontal],
  ['effects', 'Effects', Sparkles],
  ['paste', 'Paste', ClipboardPaste],
  ['quran', 'Ayahs', BookOpen],
  ['reciter', 'Reciter', Mic],
  ['text', 'Quran text', Type],
  ['highlight', 'Highlight', Highlighter],
  ['sync', 'Sync', AudioLines],
  ['frame', 'Border', Frame],
  ['format', 'Format', Crop],
];

export function PhoneEditor({ accessToken, projectId, openTool, openExport }: { accessToken: string; projectId: string; openTool: Tool | null; openExport: boolean }) {
  const navigate = useNavigate();
  const ed = useEditor(accessToken, projectId);
  const design = ed.snap?.design;
  const tracks = useMemo<MixTrack[]>(() => (design?.audio?.tracks ?? []).map((t) => ({ ...t, src: clipSrc(t, ed.mediaUrls) })), [design?.audio?.tracks, ed.mediaUrls]);
  const player = usePlayer(ed.streamUrl, ed.durationMs, tracks, design?.audio?.recitationVolume ?? 1);
  const [pane, setPane] = useState(0);
  const [replace, setReplace] = useState<string | null>(null);
  const [pen, setPen] = useState<Pen>({ c: '#F7E3A3', w: 1.4, k: 'pen' });
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [cut, setCut] = useState<CutJob | null>(null);
  const [tool, setTool] = useState<Tool>(openTool ?? 'template');
  const [textTab, setTextTab] = useState<TextTab>('arabic');
  const [selected, setSelected] = useState<string | null>(null);
  const [word, setWord] = useState<number | null>(null);
  const [exporting, setExporting] = useState(openExport);
  const [full, setFull] = useState(false);
  const [typing, setTyping] = useState<'text' | 'title' | 'paste' | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reciterId, setReciterId] = useState<string | null>(null);

  const range = useMemo(() => rangeOf(ed.project?.verses ?? []), [ed.project?.verses]);
  const recitationId = ed.project?.recitationId ?? null;

  // Who recites now: needed to mark the reciter and to keep them when the ayahs change.
  useEffect(() => {
    if (!recitationId) return;
    api
      .getRecitations({ mine: true }, accessToken)
      .then((r) => setReciterId(catalogId(r.recitations.find((x) => x.id === recitationId)?.reciterId) ?? recitationId))
      .catch(() => undefined);
  }, [accessToken, recitationId]);

  const resync = useCallback(async () => {
    if (!range || !recitationId) return;
    setBusy('sync');
    setError(null);
    try {
      await ed.save();
      await setReciter(accessToken, projectId, range, { recitationId });
      await ed.reload();
      setWord(null);
    } catch (err) {
      setError(errText(err, err instanceof Error ? err.message : 'The words could not be matched.'));
    } finally {
      setBusy(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, projectId, range, recitationId, ed.save, ed.reload]);

  // An unfinished video opens at the step it still needs.
  const opened = useRef(false);
  useEffect(() => {
    if (!ed.project || !ed.snap || opened.current) return;
    opened.current = true;
    if (!range) setTool('quran');
    else if (!recitationId) setTool('reciter');
    else if (!ed.synced) void resync();
  }, [ed.project, ed.snap, ed.synced, range, recitationId, resync]);

  async function pickReciter(p: ReciterPick, forRange = range) {
    if (!forRange) return;
    player.pause();
    setBusy('id' in p ? p.id : p.recitationId);
    setError(null);
    try {
      await ed.save();
      await setReciter(accessToken, projectId, forRange, p);
      player.seek(0);
      await ed.reload();
      setReciterId('id' in p ? p.id : p.recitationId);
      setWord(null);
    } catch (err) {
      setError(errText(err, err instanceof Error ? err.message : `${p.name} could not be prepared.`));
      await ed.reload();
    } finally {
      setBusy(null);
    }
  }
  async function pickAyahs(r: Range) {
    player.pause();
    setBusy('quran');
    setError(null);
    try {
      await ed.save();
      await api.updateProject(accessToken, projectId, { verses: versesOf(r) });
      // The same reciter goes on with the new ayahs, when they have them.
      if (reciterId && reciterId !== recitationId) await setReciter(accessToken, projectId, r, { id: reciterId });
      else {
        await api.updateProject(accessToken, projectId, { recitationId: null });
        setTool('reciter');
      }
      player.seek(0);
      setWord(null);
      await ed.reload();
    } catch (err) {
      setError(`${errText(err, 'This reciter does not have these ayahs.')}`);
      await api.updateProject(accessToken, projectId, { recitationId: null }).catch(() => undefined);
      setTool('reciter');
      await ed.reload();
    } finally {
      setBusy(null);
    }
  }

  const select = useCallback((id: string | null) => {
    setSelected(id);
    if (id === 'arabic' || id === 'translation' || id === 'ayahBadge') {
      setTool('text');
      setTextTab(id);
    }
    if (id === 'captions' || id?.startsWith('cue:')) setTool('captions');
  }, []);

  // Captions made from the translation follow a new reciter, other ayahs or another language.
  const key = ed.scene && design?.captions?.source === 'translation' ? cueKey(ed.scene) : null;
  useEffect(() => {
    if (!key || !ed.scene || !ed.words.length) return;
    const was = lastKey.current;
    lastKey.current = key;
    if (was === null || was === key) return;
    const size = Math.max(1, ...(ed.snap?.design.captions?.cues ?? []).map((c) => c.text.split(/\s+/).length));
    const cues = translationCues(ed.scene, Math.min(12, size));
    if (cues.length) ed.design((d) => (d.captions ? { captions: { ...d.captions, cues } } : {}));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => () => void (lastKey.current = null), []);

  async function paste() {
    player.pause();
    setError(null);
    try {
      const items = navigator.clipboard?.read ? await navigator.clipboard.read() : null;
      if (!items) return setTyping('paste');
      for (const it of items) {
        const pic = it.types.find((t) => t.startsWith('image/'));
        if (pic) {
          setBusy('paste');
          const blob = await it.getType(pic);
          const u = await uploadMedia(accessToken, new File([blob], 'Pasted picture', { type: pic }), () => undefined);
          setSelected(addMedia(ed, u));
          return;
        }
      }
      for (const it of items)
        if (it.types.includes('text/plain')) {
          const text = (await (await it.getType('text/plain')).text()).trim().slice(0, 300);
          if (text) return putText(text);
        }
      setError('There is no text or picture to paste. Copy something first.');
    } catch (err) {
      // Not allowed or not possible here: the phone's own Paste works in a text field.
      if (err instanceof DOMException) setTyping('paste');
      else setError(errText(err, err instanceof Error ? err.message : 'This could not be pasted.'));
    } finally {
      setBusy(null);
    }
  }
  function putText(text: string) {
    const id = addText(ed, text, player);
    if (!id) return;
    setSelected(id);
    // Past its fade-in, so the new text is seen at once.
    player.seek(player.time() + 700);
  }

  const bars = useMemo<Bar[]>(() => {
    const out: Bar[] = ed.textClips.map((c) => ({ id: `clip:${c.id}`, label: String(c.properties.customText), kind: 'text', startMs: c.startMs, endMs: Math.min(c.endMs, ed.durationMs) }));
    for (const e of ed.snap?.design.elements ?? []) if (e.enabled !== false) out.push({ id: `el:${e.id}`, label: e.label, kind: 'element', startMs: e.startMs ?? 0, endMs: Math.min(e.endMs ?? ed.durationMs, ed.durationMs) });
    if (design?.captions && design.captions.enabled !== false) for (const q of design.captions.cues) out.push({ id: `cue:${q.id}`, label: q.text, kind: 'caption', startMs: q.startMs, endMs: Math.min(q.endMs, ed.durationMs) });
    for (const a of design?.audio?.tracks ?? []) out.push({ id: `snd:${a.id}`, label: a.label, kind: 'sound', startMs: a.startMs, endMs: Math.min(a.endMs, ed.durationMs) });
    return out.filter((x) => x.startMs < ed.durationMs);
  }, [ed.textClips, ed.snap?.design.elements, design?.captions, design?.audio?.tracks, ed.durationMs]);
  const stage = ed.scene?.stage ?? null;
  const clipBars = useMemo<ClipBar[]>(() => {
    if (!stage) {
      const url = design?.presetBackgroundUrl;
      const t = ed.templates.find((x) => x.id === ed.snap?.templateId) ?? null;
      return [{ id: 'bg', label: 'Background', thumb: ed.snap?.backgroundMediaId ? null : (videoPoster(url) ?? (url?.startsWith('/') ? url : templateImage(t))), startMs: 0, endMs: ed.durationMs, last: true }];
    }
    const spans = clipSpans(stage, pane, ed.durationMs);
    return spans.map((x, i) => ({ id: `bg:${x.clip.id}`, label: x.clip.label ?? 'Clip', thumb: clipThumb(x.clip as Parameters<typeof clipThumb>[0], ed.mediaUrls), startMs: x.startMs, endMs: x.endMs, last: i === spans.length - 1 }));
  }, [stage, pane, design?.presetBackgroundUrl, ed.templates, ed.snap?.templateId, ed.snap?.backgroundMediaId, ed.durationMs, ed.mediaUrls]);
  const setBar = (id: string, a: number, b: number) => {
    const startMs = Math.round(a);
    const endMs = Math.round(b);
    if (id.startsWith('snd:')) {
      const t = tracksOf(ed).find((x) => `snd:${x.id}` === id);
      if (!t) return;
      // Moving its beginning leaves out the first part of the sound; it cannot be longer than its file.
      const trimMs = t.loop ? (t.trimMs ?? 0) : endMs === t.endMs ? Math.max(0, (t.trimMs ?? 0) + startMs - t.startMs) : (t.trimMs ?? 0);
      const most = t.loop || !t.fileMs ? Infinity : startMs + t.fileMs - trimMs;
      setTrack(ed, t.id, { startMs, endMs: Math.round(Math.min(endMs, most)), trimMs: Math.round(trimMs) }, `bar${id}`);
    } else if (id.startsWith('cue:')) ed.design((d) => (d.captions ? { captions: { ...d.captions, source: 'typed', cues: d.captions.cues.map((q) => (`cue:${q.id}` === id ? { ...q, startMs, endMs } : q)) } } : {}), `bar${id}`);
    else if (id.startsWith('clip:')) ed.change((s) => ({ clips: s.clips.map((c) => (`clip:${c.id}` === id ? { ...c, startMs, endMs, sourceStartMs: 0, sourceEndMs: endMs - startMs } : c)) }), `bar${id}`);
    else ed.design((d) => ({ elements: (d.elements ?? []).map((e) => (`el:${e.id}` === id ? { ...e, startMs, endMs } : e)) }), `bar${id}`);
  };

  if (!ed.snap || !ed.project || !ed.scene)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 px-8 text-center">
        {ed.error ? (
          <>
            <p role="alert" className="text-[15px]">
              {ed.error}
            </p>
            <button type="button" onClick={() => navigate('/app/studio')} className="h-11 rounded-full bg-[#F2C94C] px-6 text-[15px] font-bold text-[#1A1405]">
              Back to my videos
            </button>
          </>
        ) : (
          <p className="flex items-center gap-2 text-[15px] text-white/85">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> Opening your video…
          </p>
        )}
      </div>
    );

  const ratio = ed.project.settings.aspectRatio;
  const layerOpen = selected !== null && /^(el|clip|snd|bg):/.test(selected);
  const openTools = (t: Tool) => {
    setSelected(null);
    setReplace(null);
    setTool(t);
  };
  const label = busy ? (busy === 'sync' ? 'Matching the words to the voice…' : busy === 'paste' ? 'Pasting the picture…' : 'Preparing the recitation…') : null;
  const drawing = tool === 'doodle' && !layerOpen;
  const ico = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full active:bg-white/10 disabled:opacity-30';

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      {!full && (
        <header className="flex h-11 shrink-0 items-center gap-1 px-1">
          <button type="button" aria-label="Back to my videos" onClick={() => void ed.save().then(() => navigate('/app/studio'))} className={ico}>
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" onClick={() => setTyping('title')} aria-label={`Name: ${ed.project.title}. Tap to change`} className="flex min-w-0 items-center gap-1 rounded-lg px-1.5 py-2 text-[14px] font-semibold active:bg-white/10">
            <span className="truncate">{ed.project.title}</span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-white/60" aria-hidden="true" />
          </button>
          <span role="status" className={`shrink-0 text-[12px] ${ed.saving === 'error' ? 'text-[#FCA5A5]' : 'text-white/60'}`}>
            {ed.saving === 'saving' ? 'Saving…' : ed.saving === 'saved' ? 'Saved' : ed.saving === 'error' ? 'Not saved' : ''}
          </span>
          <span className="flex-1" />
          <button type="button" aria-label="Undo" disabled={!ed.undo} onClick={() => ed.undo?.()} className={ico}>
            <Undo2 className="h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" aria-label="Redo" disabled={!ed.redo} onClick={() => ed.redo?.()} className={ico}>
            <Redo2 className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={Boolean(busy) || !ed.synced}
            onClick={() => {
              player.pause();
              setExporting(true);
            }}
            className="ms-1 flex h-9 items-center gap-1.5 rounded-full bg-[#F2C94C] px-4 text-[14px] font-bold text-[#1A1405] disabled:opacity-40"
          >
            <Upload className="h-4 w-4" aria-hidden="true" /> Export
          </button>
        </header>
      )}
      <div className="flex min-h-0 flex-1">
        {!full && (
          <>
            <nav aria-label="Tools" className="grid w-[122px] shrink-0 auto-rows-[50px] grid-cols-2 overflow-y-auto overscroll-contain border-e border-white/10 pb-2 [scrollbar-width:none]">
              {TOOLS.map(([k, name, Icon]) => {
                const on = k === tool && !layerOpen;
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      if (k === 'addtext') {
                        player.pause();
                        setTyping('text');
                        return;
                      }
                      if (k === 'paste') {
                        void paste();
                        return;
                      }
                      openTools(k);
                      if (k === 'doodle') player.pause();
                      // Sync starts with the word at the white line.
                      if (k === 'sync') {
                        const i = ed.words.findIndex((w) => w.endMs > player.time() && w.endMs - w.startMs > 20);
                        setWord(i < 0 ? null : i);
                      }
                    }}
                    className={`flex h-[50px] w-full flex-col items-center justify-center gap-0.5 text-[10px] ${on ? 'bg-[#F2C94C]/15 text-[#F2C94C]' : 'text-white/85 active:bg-white/10'}`}
                  >
                    <Icon className="h-5 w-5" strokeWidth={1.8} aria-hidden="true" />
                    {name}
                  </button>
                );
              })}
            </nav>
            <main className="flex min-w-0 flex-1 flex-col">
              <section aria-label={layerOpen ? 'Selected layer' : TOOLS.find(([k]) => k === tool)?.[1]} className="relative min-h-0 flex-1 px-2.5 py-1.5">
                {error && (
                  <button type="button" onClick={() => setError(null)} role="alert" className="absolute inset-x-2.5 top-1 z-20 rounded-lg bg-[#7A4B0B] px-3 py-2 text-start text-[13px] leading-snug">
                    {error}
                  </button>
                )}
                {layerOpen ? (
                  selected!.startsWith('snd:') ? (
                    <TrackPanel key={selected} ed={ed} id={selected!} onSelect={select} />
                  ) : selected!.startsWith('bg:') ? (
                    <ClipPanel
                      key={selected}
                      ed={ed}
                      id={selected!}
                      onSelect={select}
                      onReplace={() => {
                        const id = selected!.slice(3);
                        openTools('background');
                        setReplace(id);
                      }}
                    />
                  ) : (
                    <LayerPanel
                      key={selected}
                      ed={ed}
                      id={selected!}
                      onSelect={select}
                      onCut={(element) => {
                        const e = ed.snap!.design.elements?.find((x) => x.id === element);
                        const url = e?.mediaId && ed.mediaUrls[e.mediaId];
                        if (url) setCut({ url, name: e.label, element });
                      }}
                    />
                  )
                ) : tool === 'quran' ? (
                  <QuranPanel key={`${range?.surah}-${range?.from}-${range?.to}`} range={range} busy={busy === 'quran'} onApply={(r) => void pickAyahs(r)} />
                ) : tool === 'reciter' ? (
                  range ? (
                    <ReciterPicker token={accessToken} range={range} current={reciterId} busy={busy} onPick={(p) => void pickReciter(p)} />
                  ) : (
                    <p className="pt-8 text-center text-[14px] text-white/80">Choose the ayahs first.</p>
                  )
                ) : tool === 'template' ? (
                  <TemplatePanel ed={ed} />
                ) : tool === 'background' ? (
                  <BackgroundPanel ed={ed} pane={pane} setPane={setPane} replace={replace} onReplaced={() => (setSelected(`bg:${replace}`), setReplace(null))} />
                ) : tool === 'text' ? (
                  <TextPanel ed={ed} tab={textTab} setTab={setTextTab} />
                ) : tool === 'highlight' ? (
                  <HighlightPanel ed={ed} />
                ) : tool === 'elements' ? (
                  <ElementsPanel ed={ed} onSelect={select} />
                ) : tool === 'captions' ? (
                  <CaptionsPanel ed={ed} player={player} selected={selected} onSelect={select} />
                ) : tool === 'audio' || tool === 'voice' || tool === 'sfx' ? (
                  <SoundsPanel ed={ed} player={player} start={tool} onSelect={select} />
                ) : tool === 'overlay' ? (
                  <OverlayPanel ed={ed} onSelect={select} />
                ) : tool === 'cutout' ? (
                  <CutoutPanel ed={ed} onCut={setCut} />
                ) : tool === 'doodle' ? (
                  <DoodlePanel
                    pen={pen}
                    setPen={setPen}
                    strokes={strokes}
                    setStrokes={setStrokes}
                    onDone={() => {
                      const [a, b] = ratio.split(':').map(Number);
                      const el = doodleElement(strokes, a / b);
                      setStrokes([]);
                      if (!el) return;
                      ed.design((d) => ({ elements: [...(d.elements ?? []), el] }));
                      setTool('elements');
                      setSelected(`el:${el.id}`);
                    }}
                  />
                ) : tool === 'links' ? (
                  <LinkPanel ed={ed} onSelect={select} />
                ) : tool === 'filters' ? (
                  <FiltersPanel ed={ed} />
                ) : tool === 'adjust' ? (
                  <AdjustPanel ed={ed} />
                ) : tool === 'frame' ? (
                  <FramePanel ed={ed} />
                ) : tool === 'effects' ? (
                  <EffectsPanel ed={ed} />
                ) : tool === 'sync' ? (
                  <SyncPanel ed={ed} player={player} word={word} onWord={setWord} onResync={() => void resync()} busy={busy === 'sync'} />
                ) : (
                  <FormatPanel ed={ed} />
                )}
              </section>
              <div className="flex h-9 shrink-0 items-center gap-1 border-t border-white/10 bg-[#0A1613] px-1">
                <PlayButton player={player} />
                <TimeText player={player} total={ed.durationMs} />
                {label && (
                  <span role="status" className="flex min-w-0 items-center gap-1.5 truncate px-2 text-[12.5px] text-[#F2C94C]">
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" /> <span className="truncate">{label}</span>
                  </span>
                )}
              </div>
              <div className="h-[136px] shrink-0">
                <Timeline ed={ed} player={player} bars={bars} clips={clipBars} onClipLength={(id, ms) => id.startsWith('bg:') && setClipLength(ed, id.slice(3), ms, `bar${id}`)} onAddClip={() => {
                    openTools('background');
                    if (!ed.snap!.design.clips) void startClips(ed);
                  }} selected={selected} onSelect={(id) => (id === 'bg' ? openTools('background') : select(id))} onBar={setBar} wordMode={tool === 'sync' && !layerOpen} word={word} onWord={setWord} />
              </div>
            </main>
          </>
        )}
        <aside aria-label="Video" className={`relative shrink-0 ${full ? 'flex-1' : 'border-s border-white/10'} bg-black`} style={full ? undefined : { width: ratio === '9:16' ? '27%' : ratio === '1:1' ? '36%' : '42%' }}>
          {/* The export window has its own preview: two at once would be too many videos for a phone. */}
          {!exporting && <VideoStage ed={ed} player={player} selected={selected} onSelect={select} plain={full} over={drawing ? (z) => <DoodleCanvas {...z} pen={pen} strokes={strokes} onStroke={(x) => setStrokes((l) => [...l, x].slice(0, 120))} /> : undefined} />}
          <button type="button" aria-label={full ? 'Back to editing' : 'Full screen'} onClick={() => (drawing || setSelected(null), setFull((f) => !f))} className="absolute bottom-1 right-1 flex h-11 w-11 items-center justify-center rounded-full bg-black/55">
            {full ? <Minimize2 className="h-5 w-5" aria-hidden="true" /> : <Maximize2 className="h-4 w-4" aria-hidden="true" />}
          </button>
          {full && (
            <span className="absolute bottom-1 left-2 rounded-full bg-black/55">
              <PlayButton player={player} big />
            </span>
          )}
        </aside>
      </div>
      {exporting && (
        <ExportSheet
          ed={ed}
          player={player}
          onClose={() => setExporting(false)}
          onFix={(t) => {
            setExporting(false);
            setSelected(null);
            setTool(t);
          }}
        />
      )}
      {cut && (
        <CutoutSheet
          token={accessToken}
          src={cut.url}
          name={cut.name}
          onClose={() => setCut(null)}
          onDone={(u) => {
            setCut(null);
            if (cut.element) ed.design((d) => ({ elements: (d.elements ?? []).map((e) => (e.id === cut.element ? { ...e, mediaId: u.mediaId, aspect: u.aspect, shape: 'none', outline: null } : e)) }));
            else setSelected(addMedia(ed, u));
          }}
        />
      )}
      {typing === 'paste' && (
        <TypeSheet
          title="Paste your text here"
          value=""
          multiline
          maxLength={300}
          placeholder="Hold your finger here and choose Paste"
          onClose={() => setTyping(null)}
          onDone={(v) => {
            setTyping(null);
            if (v.trim()) putText(v.trim());
          }}
        />
      )}
      {typing === 'text' && (
        <TypeSheet
          title="Your text"
          value=""
          multiline
          maxLength={300}
          placeholder="Write a title, a du'a or a note"
          onClose={() => setTyping(null)}
          onDone={(v) => {
            setTyping(null);
            if (v.trim()) putText(v.trim());
          }}
        />
      )}
      {typing === 'title' && (
        <TypeSheet
          title="Name of the video"
          value={ed.project.title}
          maxLength={120}
          onClose={() => setTyping(null)}
          onDone={(v) => {
            setTyping(null);
            const t = v.trim();
            if (!t) return;
            ed.setProject((p) => p && { ...p, title: t });
            api.updateProject(accessToken, projectId, { title: t }).catch((err) => setError(errText(err, 'The name could not be saved.')));
          }}
        />
      )}
    </div>
  );
}

function PlayButton({ player, big }: { player: Player; big?: boolean }) {
  return (
    <button type="button" aria-label={player.playing ? 'Pause' : 'Play'} disabled={!player.ready} onClick={() => (player.playing ? player.pause() : player.play())} className={`flex ${big ? 'h-12 w-12' : 'h-9 w-11'} items-center justify-center rounded-full active:bg-white/10 disabled:opacity-40`}>
      {player.playing ? <Pause className="h-5 w-5 fill-current" aria-hidden="true" /> : <Play className="h-5 w-5 fill-current" aria-hidden="true" />}
    </button>
  );
}
function TimeText({ player, total }: { player: Player; total: number }) {
  const t = useTime(player);
  return (
    <span className="shrink-0 text-[12.5px] tabular-nums text-white/85">
      {clock(Math.floor(t / 1000) * 1000)} / {clock(total)}
    </span>
  );
}
