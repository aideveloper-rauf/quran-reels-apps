/**
 * The Studio's own keyboard. The phone's keyboard follows the phone and cannot be turned by a page,
 * so while the Studio lies sideways in an upright phone, these keys lie sideways under the text.
 */
import { useEffect, useRef, useState } from 'react';
import { ArrowBigUp, CornerDownLeft, Delete } from 'lucide-react';

export type KeyPage = 'en' | 'ar' | 'num' | 'emoji' | 'harakat';

const chars = (s: string) => s.split(' ');
const PAGES: Record<KeyPage, string[][]> = {
  en: [chars('1 2 3 4 5 6 7 8 9 0'), chars('q w e r t y u i o p'), chars('a s d f g h j k l'), chars('z x c v b n m')],
  ar: [chars('١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩ ٠'), chars('ض ص ث ق ف غ ع ه خ ح ج د'), chars('ش س ي ب ل ا ت ن م ك ط ذ'), chars('ئ ء ؤ ر ى ة و ز ظ أ إ آ')],
  num: [chars('1 2 3 4 5 6 7 8 9 0'), chars('@ # & _ - + = ( ) /'), chars(`* " ' : ; ! ? % •`), chars('، ؛ ؟ … « » [ ]')],
  harakat: [chars('َ ِ ُ ْ ّ ٰ'), chars('ً ٍ ٌ ٓ ٔ ٕ'), chars('ٱ ﷲ ﷺ ﷻ ۝ ۞'), chars('ـ ، ؛ ؟')],
  emoji: [chars('🤲 🕌 🕋 📖 📿 🌙 ⭐ ✨ 🌟 💫'), chars('❤️ 🤍 💚 💛 💙 🌹 🌸 🌿 🍃 🌴'), chars('😊 🥹 😢 😭 🥰 😇 🙂 😍 🙏 ☝️'), chars('🌅 🌄 🌌 🌧️ 🌊 ☀️ 🔥 🎉')],
};
const NAMES: Record<string, string> = { back: 'Delete', shift: 'Capital letters', enter: 'New line', ' ': 'Space' };

export function Keyboard({ page, setPage, capital, enter, onKey }: { page: KeyPage; setPage: (p: KeyPage) => void; /** The next letter starts a sentence. */ capital: boolean; enter: 'line' | 'done'; onKey: (key: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [shift, setShift] = useState<'auto' | 'on' | 'off' | 'lock'>('auto');
  const letters = useRef<'en' | 'ar'>(page === 'ar' ? 'ar' : 'en');
  if (page === 'en' || page === 'ar') letters.current = page;
  const upper = page === 'en' && (shift === 'on' || shift === 'lock' || (shift === 'auto' && capital));

  const press = useRef((_k: string) => {});
  const shiftAt = useRef(0);
  press.current = (k) => {
    if (k.startsWith('page:')) return setPage(k.slice(5) as KeyPage);
    if (k === 'shift') {
      const twice = Date.now() - shiftAt.current < 350;
      shiftAt.current = Date.now();
      return setShift(twice ? 'lock' : upper ? 'off' : 'on');
    }
    onKey(k.length === 1 && upper ? k.toUpperCase() : k);
    if (shift !== 'lock') setShift('auto');
  };

  // Keys work on touch, not on release, and never take the cursor out of the text.
  useEffect(() => {
    const el = box.current!;
    const held = new Map<number, { el: HTMLElement; stop: () => void }>();
    const hold = (e: Event) => e.preventDefault();
    const down = (e: PointerEvent) => {
      const key = (e.target as Element).closest<HTMLElement>('[data-key]');
      if (!key) return;
      const k = key.dataset.key!;
      key.dataset.down = '1';
      let timer = 0;
      if (k === 'back') {
        const again = () => {
          press.current('back');
          timer = window.setTimeout(again, 70);
        };
        timer = window.setTimeout(again, 420);
      }
      held.set(e.pointerId, { el: key, stop: () => window.clearTimeout(timer) });
      press.current(k);
    };
    const up = (e: PointerEvent) => {
      const h = held.get(e.pointerId);
      if (!h) return;
      h.stop();
      delete h.el.dataset.down;
      held.delete(e.pointerId);
    };
    // A screen reader or a real keyboard "clicks" without touching.
    const click = (e: MouseEvent) => {
      const key = (e.target as Element).closest<HTMLElement>('[data-key]');
      if (key && e.detail === 0) press.current(key.dataset.key!);
    };
    el.addEventListener('touchstart', hold, { passive: false });
    el.addEventListener('mousedown', hold);
    el.addEventListener('pointerdown', down);
    el.addEventListener('click', click);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      held.forEach((h) => h.stop());
      el.removeEventListener('touchstart', hold);
      el.removeEventListener('mousedown', hold);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('click', click);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, []);

  const key = (k: string, label: React.ReactNode, grow = 1, look = 'bg-white/[0.14]', name?: string) => (
    <button key={k} type="button" tabIndex={-1} data-key={k} aria-label={name ?? NAMES[k]} className={`flex h-full min-w-0 items-center justify-center rounded-lg text-[19px] data-[down]:bg-[#F2C94C] data-[down]:text-[#1A1405] ${look}`} style={{ flex: `${grow} 1 0` }}>
      {label}
    </button>
  );
  const side = 'bg-white/[0.06] text-[15px] font-semibold';
  const rows = PAGES[page];
  const combining = /^\p{M}$/u;
  return (
    <div ref={box} dir="ltr" role="group" aria-label="Keyboard" className="flex h-full touch-none select-none flex-col gap-1.5">
      {rows.map((row, i) => (
        <div key={`${page}${i}`} className={`flex min-h-0 flex-1 gap-1.5 ${page === 'en' && i === 2 ? 'px-[4%]' : ''}`}>
          {i === 3 && page === 'en' && key('shift', <ArrowBigUp className="h-5 w-5" fill={upper ? 'currentColor' : 'none'} aria-hidden="true" />, 1.4, shift === 'lock' ? 'bg-white text-[#1A1405]' : side)}
          {row.map((c) => key(c, combining.test(c) ? `ـ${c}` : upper ? c.toUpperCase() : c))}
          {i === 3 && key('back', <Delete className="h-5 w-5" aria-hidden="true" />, 1.4, side)}
        </div>
      ))}
      <div className="flex min-h-0 flex-1 gap-1.5">
        {page === 'en' || page === 'ar' ? key('page:num', '?123', 1.3, side, 'Numbers and signs') : key(`page:${letters.current}`, letters.current === 'ar' ? 'أبج' : 'ABC', 1.3, side, 'Letters')}
        {key(`page:${letters.current === 'ar' ? 'en' : 'ar'}`, letters.current === 'ar' ? 'English' : 'عربي', 1.3, side)}
        {letters.current === 'ar' && page !== 'harakat' && key('page:harakat', 'ـَـ', 1, side, 'Harakat')}
        {page !== 'emoji' && key('page:emoji', '🤲', 1, side, 'Emoji')}
        {key(letters.current === 'ar' ? '،' : ',', letters.current === 'ar' ? '،' : ',', 0.8)}
        {key(' ', letters.current === 'ar' ? 'مسافة' : 'space', 4.4, 'bg-white/[0.14] text-[14px] text-white/70')}
        {key('.', '.', 0.8)}
        {key('enter', enter === 'done' ? 'Done' : <CornerDownLeft className="h-5 w-5" aria-hidden="true" />, 1.5, side, enter === 'done' ? 'Done' : undefined)}
      </div>
    </div>
  );
}

/** What is taken away by one press of Delete: a whole emoji, otherwise one sign (so a haraka goes before its letter). */
export function beforeCursor(text: string): number {
  const Segmenter = (Intl as unknown as { Segmenter?: new (l?: string, o?: object) => { segment: (s: string) => Iterable<{ segment: string }> } }).Segmenter;
  const tail = text.slice(-24);
  if (Segmenter) {
    const last = [...new Segmenter(undefined, { granularity: 'grapheme' }).segment(tail)].pop()?.segment ?? '';
    if (/\p{Extended_Pictographic}/u.test(last)) return last.length;
  }
  return [...tail].pop()?.length ?? 0;
}
