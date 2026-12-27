/** "Questions and answers" at the foot of a section: the same words search and answer engines get (seo-faq.ts). */
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { useLang } from '../../site/lang.ts';
import type { Qa } from '../../seo-faq.ts';

type Faq = Record<string, { en: Qa[]; ar: Qa[] }>;
let loaded: Faq | null = null;

export function SectionFaq() {
  const { pathname } = useLocation();
  const { lang } = useLang();
  const [all, setAll] = useState<Faq | null>(loaded);
  useEffect(() => {
    if (!loaded)
      void import('../../seo-faq.ts').then(
        (m) => setAll((loaded = m.SECTION_FAQ)),
        () => undefined,
      );
  }, []);
  const ar = lang === 'ar';
  const items = all?.[pathname.replace(/(.)\/$/, '$1')]?.[ar ? 'ar' : 'en'];
  if (!items) return null;
  return (
    <section data-no-translate lang={ar ? 'ar' : 'en'} dir={ar ? 'rtl' : 'ltr'} className="mx-auto w-full max-w-4xl px-4 py-8 text-[#F5F1E8]">
      <h2 className="text-xl font-bold">{ar ? 'أسئلة وأجوبة' : 'Questions and answers'}</h2>
      <div className="mt-3 divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/[0.03]">
        {items.map(([q, a]) => (
          <details key={q} className="group px-4 py-3">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[15.5px] font-semibold [&::-webkit-details-marker]:hidden">
              <h3>{q}</h3>
              <ChevronDown className="h-4 w-4 shrink-0 text-[#E9C46A] transition group-open:rotate-180" aria-hidden="true" />
            </summary>
            <p className="mt-2 text-[15px] leading-relaxed text-[#CBD5E1]">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
