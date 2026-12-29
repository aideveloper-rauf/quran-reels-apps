/**
 * Choosing a translation or tafsir: first the language, then who translated it, with one search
 * over both. Used wherever the Quran is read or heard, in place of one long list of 100+ lines.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { BookOpenText, Check, Languages, Search } from 'lucide-react';
import type { DiscoverEdition } from '@quran-reels/shared-types';
import { LANGUAGES, useLang } from '../../site/lang.ts';
import { PickerModal } from './PickerModal.tsx';

/** ISO 639 names that browsers do not carry. */
const RARE: Record<string, [en: string, ar: string]> = {
  aa: ['Afar', 'العفارية'],
  ace: ['Acehnese', 'الآتشيهية'],
  dag: ['Dagbani', 'الداغبانية'],
  ff: ['Fula', 'الفولانية'],
  ilp: ['Iranun', 'الإيرانونية'],
  knx: ['Kendayan', 'الكندايانية'],
  luy: ['Luhya', 'اللوهيا'],
  mrw: ['Maranao', 'الماراناوية'],
  rn: ['Kirundi', 'الكيروندية'],
  yao: ['Yao', 'الياو'],
  zgh: ['Moroccan Amazigh', 'الأمازيغية المغربية'],
};
const nameIn = (code: string, inLang: string) => {
  try {
    const n = new Intl.DisplayNames([inLang], { type: 'language', fallback: 'none' }).of(code);
    return n ? n[0].toLocaleUpperCase(inLang) + n.slice(1) : null;
  } catch {
    return null;
  }
};

interface Props {
  kind?: 'translation' | 'tafsir';
  value: string;
  editions: DiscoverEdition[];
  onPick: (identifier: string) => void;
  className?: string;
  children?: ReactNode;
}

export function EditionPicker({ kind = 'translation', value, editions, onPick, className, children }: Props) {
  const { lang } = useLang();
  const [open, setOpen] = useState(false);
  const title = kind === 'tafsir' ? (lang === 'ar' ? 'اختر التفسير' : 'Choose a tafsir') : lang === 'ar' ? 'اختر الترجمة' : 'Choose a translation';
  const now = editions.find((e) => e.identifier === value);
  return (
    <>
      <button type="button" aria-haspopup="dialog" aria-label={now ? `${title}: ${now.englishName}` : title} onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      {open && (
        <Dialog
          {...{ kind, value, editions, title }}
          onPick={(id) => {
            onPick(id);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function Dialog({ kind, value, editions, title, onPick, onClose }: Required<Pick<Props, 'kind' | 'value' | 'editions' | 'onPick'>> & { title: string; onClose: () => void }) {
  const { lang } = useLang();
  const ar = lang === 'ar';
  const ui = ar ? 'ar' : 'en';
  const now = editions.find((e) => e.identifier === value);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState(now?.language ?? value.split('.')[0]);

  // The language in use, the site's language and the site's other languages come first, then the alphabet.
  const languages = useMemo(() => {
    const count = new Map<string, number>();
    for (const e of editions) count.set(e.language, (count.get(e.language) ?? 0) + 1);
    const first = [now?.language, lang, 'en', ...LANGUAGES.map((l) => l.code)];
    const rank = (c: string) => (first.includes(c) ? first.indexOf(c) : 99);
    return [...count]
      .map(([code, n]) => ({ code, n, name: nameIn(code, ui) ?? RARE[code]?.[ar ? 1 : 0] ?? code.toUpperCase(), own: nameIn(code, code) }))
      .sort((a, b) => rank(a.code) - rank(b.code) || a.name.localeCompare(b.name, ui));
  }, [ar, editions, lang, now?.language, ui]);

  const q = query.trim().toLowerCase();
  const shown = useMemo(() => {
    const names = new Map(languages.map((l) => [l.code, `${l.name} ${l.own ?? ''}`]));
    return editions
      .filter((e) => (q ? `${e.englishName} ${e.name} ${e.language} ${names.get(e.language)}`.toLowerCase().includes(q) : e.language === picked))
      .sort((a, b) => Number(b.identifier === value) - Number(a.identifier === value) || a.language.localeCompare(b.language) || a.englishName.localeCompare(b.englishName));
  }, [editions, languages, picked, q, value]);

  return (
    <PickerModal wide title={title} sub={ar ? `${languages.length} لغة · ${editions.length} إصدارًا` : `${languages.length} languages · ${editions.length} editions`} icon={kind === 'tafsir' ? BookOpenText : Languages} close={ar ? 'إغلاق' : 'Close'} onClose={onClose}>
      <label className="mx-4 mb-3 flex shrink-0 items-center gap-2.5 rounded-xl border border-white/15 bg-black/30 px-3 focus-within:border-[#34D399]/70 sm:mx-5">
        <Search className="h-4 w-4 shrink-0 text-[#A9BDB6]" aria-hidden="true" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} type="search" placeholder={ar ? 'ابحث عن لغة أو مترجم…' : 'Search a language or a name…'} aria-label={ar ? 'بحث' : 'Search'} className="h-11 min-w-0 flex-1 bg-transparent text-[16px] text-white placeholder:text-[#8FA59D] focus:outline-none sm:text-[15px] [&::-webkit-search-cancel-button]:hidden" />
      </label>
      <div className="flex min-h-0 flex-1 flex-col border-t border-white/10 sm:h-[460px] sm:flex-none sm:flex-row sm:[flex-shrink:1]">
        {!q && (
          <div role="group" aria-label={ar ? 'اللغة' : 'Language'} className="flex shrink-0 gap-2 overflow-x-auto border-b border-white/10 px-4 py-3 [scrollbar-width:none] sm:w-[250px] sm:flex-col sm:gap-1 sm:overflow-y-auto sm:overflow-x-hidden sm:border-b-0 sm:border-e sm:p-3">
            {languages.map((l) => {
              const on = l.code === picked;
              return (
                <button key={l.code} type="button" aria-pressed={on} onClick={() => setPicked(l.code)} className={`flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-start transition sm:w-full sm:rounded-xl sm:px-3 ${on ? 'border-[#34D399]/70 bg-[#10B981]/20 text-white' : 'border-white/12 text-[#D5E2DE] hover:bg-white/5 sm:border-transparent'}`}>
                  <span className="min-w-0 flex-1">
                    <span className="block whitespace-nowrap text-[14.5px] font-semibold sm:truncate">{l.name}</span>
                    {l.own && l.own !== l.name && <span className="hidden truncate text-[12.5px] text-[#A9BDB6] sm:block"><bdi>{l.own}</bdi></span>}
                  </span>
                  <span className="rounded-full bg-white/10 px-1.5 text-[11.5px] tabular-nums text-[#C8D8D2]">{l.n}</span>
                </button>
              );
            })}
          </div>
        )}
        <div role="radiogroup" aria-label={title} className="min-h-[220px] flex-1 space-y-2 overflow-y-auto overscroll-contain p-4 pb-[max(20px,env(safe-area-inset-bottom))] sm:p-4">
          {shown.length === 0 && <p className="py-12 text-center text-[15px] text-[#A9BDB6]">{ar ? 'لا توجد نتائج' : 'Nothing found'}</p>}
          {shown.map((e) => {
            const on = e.identifier === value;
            const name = ar && /[ء-ي]/.test(e.name) ? e.name : e.englishName;
            const own = [e.name, e.englishName].find((n) => n && n !== name) ?? null;
            return (
              <button key={e.identifier} type="button" role="radio" aria-checked={on} onClick={() => onPick(e.identifier)} className={`flex w-full items-center gap-3 rounded-2xl border px-4 py-3 text-start transition ${on ? 'border-[#D4AF6A]/80 bg-[#D4AF6A]/12' : 'border-white/10 bg-white/[0.03] hover:border-[#34D399]/50 hover:bg-white/[0.06]'}`}>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15.5px] font-semibold leading-snug text-white">{name}</span>
                  {(own || q) && (
                    <span className="mt-0.5 block text-[13.5px] leading-snug text-[#A9BDB6]">
                      {q && languages.find((l) => l.code === e.language)?.name}
                      {q && own && ' · '}
                      {own && <bdi>{own}</bdi>}
                    </span>
                  )}
                </span>
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${on ? 'border-[#D4AF6A] bg-[#D4AF6A] text-[#10201B]' : 'border-white/25'}`}>{on && <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" />}</span>
              </button>
            );
          })}
        </div>
      </div>
    </PickerModal>
  );
}
