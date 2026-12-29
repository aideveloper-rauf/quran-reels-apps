/** The look of the Quran text: typeface and size, with the text itself as the preview. */
import { useState, type ReactNode } from 'react';
import { Check, Minus, Plus, Type } from 'lucide-react';
import { useLang } from '../../site/lang.ts';
import type { ListenPrefs } from '../listen/listenData.ts';
import { PickerModal } from './PickerModal.tsx';
import { QAyah } from './QuranWords.tsx';
import { fontStack, MAX_SCALE, MIN_SCALE, QURAN_FONT, QURAN_FONTS, quranFontOf, stepScale } from './quranFont.ts';

type Set = (p: Partial<ListenPrefs>) => void;
const SAMPLE = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ';

export function SizeStepper({ prefs, setPrefs, className = '' }: { prefs: ListenPrefs; setPrefs: Set; className?: string }) {
  const ar = useLang().lang === 'ar';
  const b = 'flex h-9 w-9 items-center justify-center rounded-full border border-white/20 text-white transition hover:border-[#D4AF6A]/70 hover:bg-white/5 disabled:opacity-35';
  return (
    <span dir="ltr" data-no-translate role="group" aria-label={ar ? 'حجم النص' : 'Text size'} className={`inline-flex items-center gap-1.5 ${className}`}>
      <button type="button" aria-label={ar ? 'تصغير النص' : 'Smaller text'} disabled={prefs.fontScale <= MIN_SCALE} onClick={() => setPrefs({ fontScale: stepScale(prefs.fontScale, -0.1) })} className={b}>
        <Minus className="h-4 w-4" aria-hidden="true" />
      </button>
      <span aria-live="polite" className="w-12 text-center text-[13px] font-semibold tabular-nums text-[#E5ECEA]">
        {Math.round(prefs.fontScale * 100)}%
      </span>
      <button type="button" aria-label={ar ? 'تكبير النص' : 'Larger text'} disabled={prefs.fontScale >= MAX_SCALE} onClick={() => setPrefs({ fontScale: stepScale(prefs.fontScale, 0.1) })} className={b}>
        <Plus className="h-4 w-4" aria-hidden="true" />
      </button>
    </span>
  );
}

export function QuranTextButton({ prefs, setPrefs, className, children }: { prefs: ListenPrefs; setPrefs: Set; className?: string; children?: ReactNode }) {
  const ar = useLang().lang === 'ar';
  const [open, setOpen] = useState(false);
  const title = ar ? 'خط القرآن وحجمه' : 'Quran font and size';
  return (
    <>
      <button type="button" aria-haspopup="dialog" aria-label={title} title={title} onClick={() => setOpen(true)} className={className}>
        {children ?? <Type className="h-4 w-4" aria-hidden="true" />}
      </button>
      {open && (
        <PickerModal title={title} sub={ar ? 'كل خط يعرض جميع علامات الرسم العثماني' : 'All show the full Uthmani marks'} icon={Type} close={ar ? 'إغلاق' : 'Close'} onClose={() => setOpen(false)}>
          <div className="shrink-0 border-y border-white/10 bg-black/25 px-4 py-3 sm:px-5">
            <p lang="ar" dir="rtl" className="flex h-[112px] items-center justify-center overflow-hidden whitespace-nowrap text-white" style={{ fontFamily: QURAN_FONT, fontSize: Math.min(26 * prefs.fontScale, 46), lineHeight: 2.4 }}>
              <QAyah surah={1} ayah={1} text={SAMPLE} />
            </p>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[14.5px] text-[#D5E2DE]">{ar ? 'حجم النص والترجمة' : 'Size of text and translation'}</span>
              <SizeStepper prefs={prefs} setPrefs={setPrefs} />
            </div>
          </div>
          <div role="radiogroup" aria-label={ar ? 'الخط' : 'Font'} className="grid min-h-0 flex-1 gap-2.5 overflow-y-auto overscroll-contain p-4 pb-[max(20px,env(safe-area-inset-bottom))] sm:grid-cols-2 sm:p-5">
            {QURAN_FONTS.map((f) => {
              const on = f.id === quranFontOf(prefs.arabicFont).id;
              return (
                <button key={f.id} type="button" role="radio" aria-checked={on} onClick={() => setPrefs({ arabicFont: f.id })} className={`rounded-2xl border px-4 pb-3 pt-1 text-start transition ${on ? 'border-[#D4AF6A]/80 bg-[#D4AF6A]/12' : 'border-white/10 bg-white/[0.03] hover:border-[#34D399]/50'}`}>
                  <span lang="ar" dir="rtl" className="block overflow-hidden whitespace-nowrap text-center text-[23px] leading-[2.5] text-white" style={{ fontFamily: fontStack(f) }}>
                    {f.id === 'madinah' ? <QAyah surah={1} ayah={1} text={SAMPLE} always /> : SAMPLE}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14.5px] font-semibold text-white">{f.label}</span>
                      <span className="block text-[12.5px] text-[#A9BDB6]">{f.note[ar ? 1 : 0]}</span>
                    </span>
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${on ? 'border-[#D4AF6A] bg-[#D4AF6A] text-[#10201B]' : 'border-white/25'}`}>{on && <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </PickerModal>
      )}
    </>
  );
}
