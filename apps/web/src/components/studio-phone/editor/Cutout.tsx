/** Cuts a person or thing out of a picture: draw around it, take away a plain background, rub out the rest. */
import { useEffect, useRef, useState } from 'react';
import { Check, Eraser, Lasso, Loader2, Paintbrush, Undo2, Wand2, X } from 'lucide-react';
import { Slider } from './controls.tsx';
import { loadImage, uploadMedia, type Uploaded } from './media.ts';
import { BTN, MAIN_BTN, ON_BTN } from './Pickers.tsx';
import { useLocal } from './stage.tsx';

type Mode = 'lasso' | 'erase' | 'back';
const WORK = 900;
const canvasOf = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });

export function CutoutSheet({ token, src, name, onClose, onDone }: { token: string; src: string; name: string; onClose: () => void; onDone: (u: Uploaded) => void }) {
  const local = useLocal();
  const view = useRef<HTMLCanvasElement | null>(null);
  const room = useRef<HTMLDivElement | null>(null);
  const image = useRef<HTMLImageElement | null>(null);
  const mask = useRef<HTMLCanvasElement | null>(null);
  const past = useRef<ImageData[]>([]);
  const path = useRef<Array<[number, number]>>([]);
  const [mode, setMode] = useState<Mode>('lasso');
  const [brush, setBrush] = useState(40);
  const [near, setNear] = useState(28);
  const [steps, setSteps] = useState(0);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [fit, setFit] = useState<{ w: number; h: number } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    loadImage(src)
      .then((im) => {
        if (!alive) return;
        const k = Math.min(1, WORK / Math.max(im.naturalWidth, im.naturalHeight));
        const w = Math.max(1, Math.round(im.naturalWidth * k));
        const h = Math.max(1, Math.round(im.naturalHeight * k));
        image.current = im;
        mask.current = canvasOf(w, h);
        const c = mask.current.getContext('2d', { willReadFrequently: true })!;
        c.fillStyle = '#fff';
        c.fillRect(0, 0, w, h);
        setSize({ w, h });
      })
      .catch((err: Error) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, [src]);
  useEffect(() => {
    if (!size) return;
    const el = room.current!;
    const set = () => {
      const k = Math.min(el.offsetWidth / size.w, el.offsetHeight / size.h);
      setFit({ w: Math.floor(size.w * k), h: Math.floor(size.h * k) });
    };
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, [size]);

  const draw = () => {
    const c = view.current?.getContext('2d');
    if (!c || !size || !image.current || !mask.current) return;
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, size.w, size.h);
    c.drawImage(mask.current, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.drawImage(image.current, 0, 0, size.w, size.h);
    c.globalCompositeOperation = 'destination-over';
    // What is taken away stays faintly visible, so it can be brought back.
    c.globalAlpha = 0.16;
    c.drawImage(image.current, 0, 0, size.w, size.h);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    if (mode === 'lasso' && path.current.length > 1) {
      c.beginPath();
      path.current.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.strokeStyle = '#F2C94C';
      c.lineWidth = Math.max(2, size.w / 180);
      c.setLineDash([size.w / 60, size.w / 90]);
      c.stroke();
      c.setLineDash([]);
    }
  };
  useEffect(draw);

  const keep = () => {
    const m = mask.current!;
    past.current = [...past.current.slice(-9), m.getContext('2d')!.getImageData(0, 0, m.width, m.height)];
    setSteps(past.current.length);
  };
  const at = (e: { clientX: number; clientY: number }): [number, number] => {
    const b = local.box(view.current!);
    const p = local.point(e);
    return [((p.x - b.left) / b.width) * size!.w, ((p.y - b.top) / b.height) * size!.h];
  };
  const rub = () => {
    const c = mask.current!.getContext('2d')!;
    const pts = path.current;
    c.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over';
    c.strokeStyle = c.fillStyle = '#fff';
    c.lineCap = c.lineJoin = 'round';
    c.lineWidth = (brush / 400) * Math.max(size!.w, size!.h);
    const from = pts[pts.length - 2] ?? pts[pts.length - 1];
    const to = pts[pts.length - 1];
    c.beginPath();
    c.moveTo(...from);
    c.lineTo(to[0] + 0.01, to[1]);
    c.stroke();
    c.globalCompositeOperation = 'source-over';
  };
  const closeLasso = () => {
    const pts = path.current;
    path.current = [];
    if (pts.length < 8) return draw();
    const xs = pts.map((p) => p[0]);
    const ys = pts.map((p) => p[1]);
    if ((Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) < size!.w * size!.h * 0.002) return draw();
    keep();
    const c = mask.current!.getContext('2d')!;
    c.globalCompositeOperation = 'destination-in';
    c.fillStyle = '#fff';
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fill();
    c.globalCompositeOperation = 'source-over';
    draw();
  };

  /** Takes away what has nearly the colour of the picture's edge and touches it. */
  const plainBackground = () => {
    if (!size) return;
    keep();
    const { w, h } = size;
    const t = canvasOf(w, h);
    const tc = t.getContext('2d', { willReadFrequently: true })!;
    tc.drawImage(image.current!, 0, 0, w, h);
    const px = tc.getImageData(0, 0, w, h).data;
    const mc = mask.current!.getContext('2d')!;
    const m = mc.getImageData(0, 0, w, h);
    const seen = new Uint8Array(w * h);
    const queue: number[] = [];
    for (let x = 0; x < w; x += 1) queue.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y += 1) queue.push(y * w, y * w + w - 1);
    const limit = (near / 100) * 260;
    const step = 6 + near * 0.35;
    const seed = new Int32Array(w * h).fill(-1);
    for (const q of queue) {
      seen[q] = 1;
      seed[q] = q;
    }
    const far = (a: number, b: number) => Math.hypot(px[a * 4] - px[b * 4], px[a * 4 + 1] - px[b * 4 + 1], px[a * 4 + 2] - px[b * 4 + 2]);
    for (let i = 0; i < queue.length; i += 1) {
      const q = queue[i];
      m.data[q * 4 + 3] = 0;
      const x = q % w;
      for (const n of [x > 0 ? q - 1 : -1, x < w - 1 ? q + 1 : -1, q - w, q + w]) {
        if (n < 0 || n >= w * h || seen[n]) continue;
        if (far(n, q) > step || far(n, seed[q]) > limit) continue;
        seen[n] = 1;
        seed[n] = seed[q];
        queue.push(n);
      }
    }
    mc.putImageData(m, 0, 0);
    draw();
  };

  async function done() {
    const im = image.current!;
    const m = mask.current!;
    const { w, h } = size!;
    const a = m.getContext('2d')!.getImageData(0, 0, w, h).data;
    let [x0, y0, x1, y1] = [w, h, -1, -1];
    for (let y = 0; y < h; y += 1)
      for (let x = 0; x < w; x += 1)
        if (a[(y * w + x) * 4 + 3] > 20) {
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
        }
    if (x1 < x0 || y1 < y0) return setError('Nothing is left of the picture. Undo the last step.');
    setBusy('1%');
    setError(null);
    try {
      const k = Math.min(1.6, im.naturalWidth / w);
      const out = canvasOf(Math.round((x1 - x0 + 1) * k), Math.round((y1 - y0 + 1) * k));
      const c = out.getContext('2d')!;
      c.imageSmoothingQuality = 'high';
      c.drawImage(m, -x0 * k, -y0 * k, w * k, h * k);
      c.globalCompositeOperation = 'source-in';
      c.drawImage(im, -x0 * k, -y0 * k, w * k, h * k);
      const blob = await new Promise<Blob | null>((r) => out.toBlob(r, 'image/png'));
      if (!blob) throw new Error('The picture could not be made.');
      onDone(await uploadMedia(token, new File([blob], `${name}-cutout.png`, { type: 'image/png' }), (p) => setBusy(`${p}%`)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The picture could not be saved.');
      setBusy(null);
    }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Cut out" className="absolute inset-0 z-40 flex bg-[#06100D]">
      <div className="flex w-[270px] shrink-0 flex-col border-e border-white/10 px-3 pb-2">
        <div className="flex h-11 items-center">
          <button type="button" aria-label="Close" onClick={onClose} className="-ms-2 flex h-11 w-11 items-center justify-center rounded-full active:bg-white/10">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          <h2 className="flex-1 text-[15px] font-bold">Cut out</h2>
          <button type="button" aria-label="Undo" disabled={!steps} onClick={() => {
            const d = past.current.pop();
            if (d) mask.current!.getContext('2d')!.putImageData(d, 0, 0);
            setSteps(past.current.length);
          }} className="flex h-11 w-11 items-center justify-center rounded-full active:bg-white/10 disabled:opacity-30">
            <Undo2 className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="grid grid-cols-3 gap-1.5">
            {([['lasso', 'Draw around', Lasso], ['erase', 'Rub out', Eraser], ['back', 'Bring back', Paintbrush]] as const).map(([k, label, Icon]) => (
              <button key={k} type="button" aria-pressed={mode === k} onClick={() => setMode(k)} className={`${mode === k ? ON_BTN : BTN} h-14 flex-col text-[11.5px]`}>
                <Icon className="h-5 w-5" aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
          {mode === 'lasso' ? <p className="py-2 text-[12.5px] leading-snug text-white/75">Draw a line around what you want to keep.</p> : <Slider label="Brush" value={brush} min={8} max={120} onChange={setBrush} />}
          <div className="mt-1 border-t border-white/10 pt-1">
            <Slider label="Likeness" value={near} min={5} max={80} onChange={setNear} />
            <button type="button" disabled={!size} onClick={plainBackground} className={`${BTN} h-10 w-full text-[13px]`}>
              <Wand2 className="h-4 w-4 text-[#F2C94C]" aria-hidden="true" /> Remove plain background
            </button>
          </div>
          {error && <p role="alert" className="mt-2 rounded-lg bg-amber-500/15 px-2.5 py-1.5 text-[13px] text-amber-100">{error}</p>}
        </div>
        <button type="button" disabled={!size || busy !== null} onClick={() => void done()} className={`${MAIN_BTN} mt-1.5 h-11 shrink-0 text-[14.5px]`}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />} {busy ? `Saving ${busy}` : 'Put on the video'}
        </button>
      </div>
      <div className="min-w-0 flex-1 p-2">
        <div ref={room} className="flex h-full w-full items-center justify-center">
          {size ? (
            <canvas
              ref={view}
              width={size.w}
              height={size.h}
              aria-label="Picture to cut out"
              onPointerDown={(e) => {
                if (busy || !e.isPrimary) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                path.current = [at(e)];
                if (mode !== 'lasso') {
                  keep();
                  rub();
                  draw();
                }
              }}
              onPointerMove={(e) => {
                if (!path.current.length || !e.isPrimary) return;
                path.current.push(at(e));
                if (mode !== 'lasso') rub();
                draw();
              }}
              onPointerUp={() => (mode === 'lasso' ? closeLasso() : (path.current = []))}
              onPointerCancel={() => {
                path.current = [];
                draw();
              }}
              style={{ width: fit?.w, height: fit?.h, touchAction: 'none', background: 'repeating-conic-gradient(#26332f 0 25%, #1a2521 0 50%) 0 0 / 18px 18px' }}
            />
          ) : (
            !error && <Loader2 className="h-7 w-7 animate-spin text-white/70" aria-hidden="true" />
          )}
        </div>
      </div>
    </div>
  );
}
