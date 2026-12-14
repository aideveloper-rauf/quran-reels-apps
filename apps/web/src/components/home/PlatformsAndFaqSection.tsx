import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, ChevronDown, Mail, MessageCircleQuestion, Plus, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandTile, type Brand } from '../brandIcons.tsx';
import { FAQ_ITEMS, FAQ_TOPICS, type FaqItem, type FaqTopic } from './homeData.ts';

const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL ?? '';

const PLATFORMS: Array<{ name: string; brand: Brand; note: string }> = [
  { name: 'Instagram Reels', brand: 'instagram', note: 'Reels & Stories' },
  { name: 'TikTok', brand: 'tiktok', note: 'For You feed' },
  { name: 'Facebook Reels', brand: 'facebook', note: 'Reels & Pages' },
  { name: 'YouTube Shorts', brand: 'youtubeshorts', note: 'Shorts feed' },
  { name: 'Snapchat Spotlight', brand: 'snapchat', note: 'Spotlight & Stories' },
];

const SPECS = ['9:16 vertical · 1080×1920', 'MP4 · H.264 + AAC', '30 seconds – 3 minutes', 'Verified Quran text in every frame'];

/** "Create for your favourite platforms": text on one side, the platforms on the other. */
export function PlatformsSection() {
  return (
    <section aria-labelledby="platforms-title" className="relative overflow-hidden bg-[#07111F] py-16 md:py-20">
      <div className="pointer-events-none absolute -left-40 top-10 h-96 w-96 rounded-full bg-[#10B981]/10 blur-[120px]" />
      <div className="pointer-events-none absolute -right-40 bottom-0 h-96 w-96 rounded-full bg-[#D4AF6A]/10 blur-[120px]" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16 lg:px-8">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#34D399]">One video · every platform</p>
          <h2 id="platforms-title" className="mt-2 font-display text-3xl font-bold leading-tight text-[#F5F1E8] sm:text-4xl">
            Create for Your <span className="text-[#E9C46A]">Favorite Platforms</span>
          </h2>
          <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-[#AAB5C3]">
            Share the words of Allah where your people are. Export crisp vertical Quran videos, ready to post the moment they are made.
          </p>
          <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
            {SPECS.map((s) => (
              <li key={s} className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5 text-sm text-[#E2E8F0]">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#34D399]" aria-hidden="true" /> {s}
              </li>
            ))}
          </ul>
          <Link
            to="/app/studio/new?method=quran"
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-[#F5D27A] to-[#D4AF6A] px-5 py-3 text-sm font-bold text-[#07111F] shadow-[0_0_20px_rgba(212,175,106,0.3)] transition hover:brightness-110"
          >
            Create a Quran Video Free <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {PLATFORMS.map((p) => (
            <div
              key={p.name}
              className="group flex flex-col items-center rounded-2xl bg-gradient-to-b from-[#12233A] to-[#0C1A2B] p-5 text-center ring-1 ring-white/5 transition duration-300 hover:-translate-y-1 hover:ring-[#D4AF6A]/40 hover:shadow-[0_16px_36px_rgba(0,0,0,0.35)]"
            >
              <span className="transition duration-300 group-hover:scale-110">
                <BrandTile brand={p.brand} size={56} />
              </span>
              <span className="mt-3 text-sm font-semibold text-[#F5F1E8]">{p.name}</span>
              <span className="text-[11px] text-[#8FA0B5]">{p.note}</span>
            </div>
          ))}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D4AF6A]/40 p-5 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#D4AF6A]/10 text-[#E9C46A]">
              <Plus className="h-6 w-6" aria-hidden="true" />
            </span>
            <span className="mt-3 text-sm font-semibold text-[#F5F1E8]">and More</span>
            <span className="text-[11px] text-[#8FA0B5]">WhatsApp, Telegram…</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function FaqCard({ item, n, open, onToggle }: { item: FaqItem; n: number; open: boolean; onToggle: () => void }) {
  const panelId = `${item.id}-panel`;
  const buttonId = `${item.id}-btn`;
  return (
    <div
      className={`overflow-hidden rounded-2xl transition duration-300 ${
        open ? 'bg-gradient-to-b from-[#0E2A2E] to-[#0C1A2B] shadow-[0_16px_40px_rgba(0,0,0,0.3)] ring-1 ring-[#10B981]/45' : 'bg-[#0E1D30] ring-1 ring-white/[0.06] hover:ring-[#D4AF6A]/35'
      }`}
    >
      <h3>
        <button
          id={buttonId}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="flex w-full items-start gap-3.5 px-4 py-4 text-start focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#D4AF6A] sm:px-5"
        >
          <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${open ? 'bg-[#10B981] text-white' : 'bg-[#D4AF6A]/12 text-[#E9C46A]'}`}>
            {String(n).padStart(2, '0')}
          </span>
          <span className="flex-1 pt-0.5 text-[15px] font-semibold leading-snug text-[#F5F1E8]">{item.question}</span>
          <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition duration-300 ${open ? 'rotate-180 bg-[#10B981] text-white' : 'bg-white/5 text-[#D4AF6A]'}`}>
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          </span>
        </button>
      </h3>
      {/* Height animates open/closed; the answer stays in the page for search engines. */}
      <div id={panelId} role="region" aria-labelledby={buttonId} className={`grid transition-all duration-300 ease-out ${open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
        <div className="overflow-hidden">
          <p className="px-4 pb-5 ps-[58px] text-sm leading-relaxed text-[#CBD5E1] sm:px-5 sm:ps-[62px]">{item.answer}</p>
        </div>
      </div>
    </div>
  );
}

/** Frequently asked questions: topics, two balanced columns, and where to go next. */
export function FaqSection() {
  const [topic, setTopic] = useState<FaqTopic | 'all'>('all');
  const [openId, setOpenId] = useState<string | null>(FAQ_ITEMS[0].id);
  const items = useMemo(() => (topic === 'all' ? FAQ_ITEMS : FAQ_ITEMS.filter((f) => f.topic === topic)), [topic]);
  // Two independent columns, so opening one answer never stretches the other column.
  const columns = [items.filter((_, i) => i % 2 === 0), items.filter((_, i) => i % 2 === 1)];
  const count = (k: FaqTopic | 'all') => (k === 'all' ? FAQ_ITEMS.length : FAQ_ITEMS.filter((f) => f.topic === k).length);

  return (
    <section id="faq" aria-labelledby="faq-title" className="relative scroll-mt-24 overflow-hidden bg-[#0A1626] py-16 md:py-20">
      <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-[40rem] -translate-x-1/2 rounded-full bg-[#D4AF6A]/[0.07] blur-[100px]" />
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#D4AF6A]/40 bg-[#D4AF6A]/10 text-[#E9C46A]">
            <MessageCircleQuestion className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-[#34D399]">Questions, answered</p>
          <h2 id="faq-title" className="mt-2 font-display text-3xl font-bold leading-tight text-[#F5F1E8] sm:text-4xl">Frequently Asked Questions</h2>
          <p className="mt-3 text-[15px] text-[#AAB5C3]">Everything you need to know about reading, listening and creating with Quran Studio.</p>
        </div>

        <div role="tablist" aria-label="Question topics" className="mt-8 flex flex-wrap justify-center gap-2">
          {FAQ_TOPICS.map((tp) => {
            const on = tp.key === topic;
            return (
              <button
                key={tp.key}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setTopic(tp.key)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition ${
                  on ? 'bg-gradient-to-b from-[#10B981] to-[#0D806A] text-white shadow-[0_0_18px_rgba(16,185,129,0.3)]' : 'bg-white/[0.04] text-[#CBD5E1] ring-1 ring-white/10 hover:ring-[#D4AF6A]/40'
                }`}
              >
                {tp.label}
                <span className={`rounded-full px-1.5 text-[11px] ${on ? 'bg-white/20' : 'bg-white/5 text-[#8FA0B5]'}`}>{count(tp.key)}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-8 grid items-start gap-3 md:grid-cols-2 md:gap-4">
          {columns.map((col, c) => (
            <div key={c} className="grid gap-3 md:gap-4">
              {col.map((item) => (
                <FaqCard
                  key={item.id}
                  item={item}
                  n={FAQ_ITEMS.indexOf(item) + 1}
                  open={openId === item.id}
                  onToggle={() => setOpenId(openId === item.id ? null : item.id)}
                />
              ))}
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-center gap-4 rounded-2xl border border-[#D4AF6A]/25 bg-gradient-to-r from-[#0D806A]/15 via-[#0E1D30] to-[#D4AF6A]/10 p-6 text-center sm:flex-row sm:text-start rtl:bg-gradient-to-l">
          <div className="flex-1">
            <p className="text-base font-semibold text-[#F5F1E8]">Still have a question?</p>
            <p className="mt-1 text-sm text-[#AAB5C3]">Start reading straight away, or see exactly where our content comes from.</p>
          </div>
          <div className="flex flex-wrap justify-center gap-2.5">
            <Link to="/quran" className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-[#10B981] to-[#0D806A] px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-110">
              <BookOpen className="h-4 w-4" aria-hidden="true" /> Read the Quran
            </Link>
            <Link to="/content-sources" className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF6A]/50 px-4 py-2.5 text-sm font-bold text-[#F5D27A] transition hover:bg-[#D4AF6A]/10">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Our sources
            </Link>
            {CONTACT_EMAIL && (
              <a href={`mailto:${CONTACT_EMAIL}`} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm font-bold text-[#E2E8F0] transition hover:bg-white/5">
                <Mail className="h-4 w-4" aria-hidden="true" /> Contact us
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function PlatformsAndFaqSection() {
  return (
    <>
      <PlatformsSection />
      <FaqSection />
    </>
  );
}
