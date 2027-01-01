/**
 * The phone editor: tools on the left, the chosen tool and the timeline in the middle, the video on
 * the right at full height. Everything is on this one screen.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, AudioLines, BookOpen, ChevronDown, Crop, Highlighter, Image as ImageIcon, LayoutTemplate, Loader2, Maximize2, Mic, Minimize2, Pause, Play, Redo2, Shapes, Sparkles, Type, TypeOutline, Undo2, Upload } from 'lucide-react';
import { filterCss, unitPx } from '@quran-reels/scene';
import { api } from '../../../services/api.ts';
import { BackgroundMedia } from '../../scene/BackgroundMedia.tsx';
import { applyDesignTransform, gestureStartFor, type GestureStart } from '../../scene/designLayers.ts';
import { SceneCanvas, type GesturePhase, type LayerTransformPatch } from '../../scene/SceneCanvas.tsx';
import { videoPoster } from '../../studio-design/backgroundVideos.ts';
import { templateBackground, templateImage } from '../../studio-design/templateDefaults.ts';
import { clock, errText } from '../kit.tsx';
import { addText, BackgroundPanel, EffectsPanel, ElementsPanel, FormatPanel, HighlightPanel, layoutOf, LayerPanel, QuranPanel, SyncPanel, TemplatePanel, TextPanel, typoOf, type TextTab } from './Panels.tsx';
import { ReciterPicker, type Range, type ReciterPick } from './Pickers.tsx';
import { ExportSheet } from './ExportSheet.tsx';
import { usePlayer, useTime, type Player } from './player.ts';
import { TypeSheet, useRotated } from './stage.tsx';
import { Timeline, type Bar } from './Timeline.tsx';
import { catalogId, rangeOf, setReciter, useEditor, versesOf, type Editor } from './useEditor.ts';

export type Tool = 'quran' | 'reciter' | 'template' | 'background' | 'text' | 'highlight' | 'elements' | 'effects' | 'sync' | 'format';
const TOOLS: Array<[Tool | 'addtext', string, typeof Type]> = [
  ['template', 'Template', LayoutTemplate],
  ['background', 'Background', ImageIcon],
  ['text', 'Text', Type],
  ['highlight', 'Highlight', Highlighter],
  ['elements', 'Elements', Shapes],
  ['addtext', 'Add text', TypeOutline],
  ['effects', 'Effects', Sparkles],
  ['quran', 'Quran', BookOpen],
  ['reciter', 'Reciter', Mic],
  ['sync', 'Sync', AudioLines],
  ['format', 'Format', Crop],
];

export function PhoneEditor({ accessToken, projectId, openTool, openExport }: { accessToken: string; projectId: string; openTool: Tool | null; openExport: boolean }) {
  const navigate = useNavigate();
  const ed = useEditor(accessToken, projectId);
  const player = usePlayer(ed.streamUrl, ed.durationMs);
  const [tool, setTool] = useState<Tool>(openTool ?? 'template');
  const [textTab, setTextTab] = useState<TextTab>('arabic');
  const [selected, setSelected] = useState<string | null>(null);
  const [word, setWord] = useState<number | null>(null);
  const [exporting, setExporting] = useState(openExport);
  const [full, setFull] = useState(false);
  const [typing, setTyping] = useState<'text' | 'title' | null>(null);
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
  }, []);

  const bars = useMemo<Bar[]>(() => {
    const out: Bar[] = ed.textClips.map((c) => ({ id: `clip:${c.id}`, label: String(c.properties.customText), kind: 'text', startMs: c.startMs, endMs: Math.min(c.endMs, ed.durationMs) }));
    for (const e of ed.snap?.design.elements ?? []) if (e.enabled !== false) out.push({ id: `el:${e.id}`, label: e.label, kind: 'element', startMs: e.startMs ?? 0, endMs: Math.min(e.endMs ?? ed.durationMs, ed.durationMs) });
    return out;
  }, [ed.textClips, ed.snap?.design.elements, ed.durationMs]);
  const setBar = (id: string, a: number, b: number) => {
    const startMs = Math.round(a);
    const endMs = Math.round(b);
    if (id.startsWith('clip:')) ed.change((s) => ({ clips: s.clips.map((c) => (`clip:${c.id}` === id ? { ...c, startMs, endMs, sourceStartMs: 0, sourceEndMs: endMs - startMs } : c)) }), `bar${id}`);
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
  const layerOpen = selected !== null && (selected.startsWith('el:') || selected.startsWith('clip:'));
  const label = busy ? (busy === 'sync' ? 'Matching the words to the voice…' : 'Preparing the recitation…') : null;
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
            <nav aria-label="Tools" className="w-[66px] shrink-0 overflow-y-auto overscroll-contain border-e border-white/10 pb-2 [scrollbar-width:none]">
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
                      setSelected(null);
                      setTool(k);
                      // Sync starts with the word at the white line.
                      if (k === 'sync') {
                        const i = ed.words.findIndex((w) => w.endMs > player.time() && w.endMs - w.startMs > 20);
                        setWord(i < 0 ? null : i);
                      }
                    }}
                    className={`flex h-[50px] w-full flex-col items-center justify-center gap-0.5 text-[10.5px] ${on ? 'bg-[#F2C94C]/15 text-[#F2C94C]' : 'text-white/85 active:bg-white/10'}`}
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
                  <LayerPanel key={selected} ed={ed} id={selected!} onSelect={select} />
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
                  <BackgroundPanel ed={ed} />
                ) : tool === 'text' ? (
                  <TextPanel ed={ed} tab={textTab} setTab={setTextTab} />
                ) : tool === 'highlight' ? (
                  <HighlightPanel ed={ed} />
                ) : tool === 'elements' ? (
                  <ElementsPanel ed={ed} onSelect={select} />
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
              <div className="h-[106px] shrink-0">
                <Timeline ed={ed} player={player} bars={bars} selected={selected} onSelect={select} onBar={setBar} wordMode={tool === 'sync' && !layerOpen} word={word} onWord={setWord} />
              </div>
            </main>
          </>
        )}
        <aside aria-label="Video" className={`relative shrink-0 ${full ? 'flex-1' : 'border-s border-white/10'} bg-black`} style={full ? undefined : { width: ratio === '9:16' ? '27%' : ratio === '1:1' ? '36%' : '42%' }}>
          <Stage ed={ed} player={player} selected={selected} onSelect={select} plain={full} />
          <button type="button" aria-label={full ? 'Back to editing' : 'Full screen'} onClick={() => (setSelected(null), setFull((f) => !f))} className="absolute bottom-1 right-1 flex h-11 w-11 items-center justify-center rounded-full bg-black/55">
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
          onClose={() => setExporting(false)}
          onFix={(t) => {
            setExporting(false);
            setSelected(null);
            setTool(t);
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
            const id = v.trim() ? addText(ed, v.trim(), player) : null;
            if (!id) return;
            setSelected(id);
            // Past its fade-in, so the new text is seen at once.
            player.seek(player.time() + 700);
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

/** The video itself: touch a text to choose it, move it with one finger, resize and turn with two. */
function Stage({ ed, player, selected, onSelect, plain }: { ed: Editor; player: Player; selected: string | null; onSelect: (id: string | null) => void; plain: boolean }) {
  const t = useTime(player);
  const rotated = useRotated();
  const root = useRef<HTMLDivElement | null>(null);
  const [room, setRoom] = useState({ w: 0, h: 0 });
  const [bg, setBg] = useState<{ url: string; video: boolean } | null>(null);
  const start = useRef<GestureStart>({});
  const gesture = useRef(0);
  const scene = ed.scene!;
  const snap = ed.snap!;
  useEffect(() => {
    const el = root.current!;
    const set = () => setRoom({ w: el.offsetWidth, h: el.offsetHeight });
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const mediaId = snap.backgroundMediaId;
  useEffect(() => {
    setBg(null);
    if (!mediaId) return;
    let alive = true;
    Promise.all([api.getMediaStreamUrl(ed.token, mediaId), api.listMedia(ed.token)])
      .then(([u, list]) => alive && setBg({ url: u.streamUrl, video: list.media.find((m) => m.id === mediaId)?.assetType === 'video' }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [mediaId, ed.token]);

  const [a, b] = ed.project!.settings.aspectRatio.split(':').map(Number);
  const pad = plain ? 0 : 8;
  const scale = Math.max(0, Math.min((room.w - pad) / a, (room.h - pad) / b));
  const w = Math.floor(a * scale);
  const h = Math.floor(b * scale);

  const transform = (id: string, patch: LayerTransformPatch, phase: GesturePhase) => {
    if (phase === 'start') {
      player.pause();
      start.current = gestureStartFor(scene, id);
      gesture.current += 1;
      return;
    }
    if (phase === 'end') return;
    const key = `g${gesture.current}`;
    if (id.startsWith('clip:')) {
      const cid = id.slice(5);
      ed.change(
        (s) => ({
          clips: s.clips.map((c) =>
            c.id !== cid
              ? c
              : {
                  ...c,
                  properties: {
                    ...c.properties,
                    ...(patch.x !== undefined ? { xPct: patch.x } : {}),
                    ...(patch.y !== undefined ? { yPct: patch.y } : {}),
                    ...(patch.scaleFactor !== undefined ? { fontSize: Math.max(6, Math.min(120, Math.round((start.current.fontSize ?? 16) * patch.scaleFactor * 2) / 2)) } : {}),
                    ...(patch.rotation !== undefined ? { rotation: patch.rotation } : {}),
                    ...(patch.widthPct !== undefined ? { widthPct: patch.widthPct } : {}),
                  },
                },
          ),
        }),
        key,
      );
    } else ed.design((d) => applyDesignTransform({ ...d, layout: layoutOf(d), typography: typoOf(d) }, id, patch, start.current), key);
  };

  const template = ed.templates.find((x) => x.id === snap.templateId) ?? null;
  const preset = snap.design.presetBackgroundUrl;
  const filter = filterCss(scene.filter, scene.backgroundBlur * unitPx(w, h));
  const background = useMemo(() => {
    const cls = 'absolute inset-0 h-full w-full object-cover';
    if (mediaId) return bg ? bg.video ? <video src={bg.url} autoPlay loop muted playsInline className={cls} style={{ filter }} /> : <img src={bg.url} alt="" className={cls} style={{ filter }} /> : null;
    if (preset?.includes('gradient(')) return <div className={cls} style={{ background: preset, filter }} />;
    return <BackgroundMedia src={preset || templateBackground(template)} poster={videoPoster(preset) ?? templateImage(template)} fallback={templateImage(template)} className={cls} style={{ filter }} />;
  }, [mediaId, bg, preset, template, filter]);

  return (
    <div ref={root} className="absolute inset-0 flex items-center justify-center">
      {w > 0 && (
        <SceneCanvas
          scene={scene}
          timeMs={t}
          width={w}
          height={h}
          background={background}
          interactive={!plain}
          selectedId={plain ? null : selected}
          onSelect={onSelect}
          onTransform={transform}
          showSafeZone={!plain && layoutOf(snap.design).safeZoneGuides}
          rotated={rotated}
          touch
        />
      )}
    </div>
  );
}
