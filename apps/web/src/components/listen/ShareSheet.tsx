/**
 * Share an ayah or surah to the apps people use, with each app's own icon. Apps that offer a
 * web share link open it directly; Instagram, TikTok and YouTube have none, so the link is
 * handed to the device's share sheet where there is one, or copied for pasting in the app.
 */
import { useEffect, useState } from 'react';
import { Check, Link2, Mail, MoreHorizontal, X as Close } from 'lucide-react';
import { BrandTile, type Brand } from '../brandIcons.tsx';

interface ShareSheetProps {
  open: boolean;
  onClose: () => void;
  url: string;
  title: string;
  /** Short line shown and sent with the link, e.g. "Surah Al-Baqarah 2:255". */
  text: string;
}

const enc = encodeURIComponent;

type Target = { name: string; brand: Brand; href?: string; pasteIn?: string };

export function ShareSheet({ open, onClose, url, title, text }: ShareSheetProps) {
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    setCopied(false);
    setNote(null);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;

  const message = `${text} — ${title}`;
  const canNativeShare = typeof navigator !== 'undefined' && 'share' in navigator;
  const targets: Target[] = [
    { name: 'WhatsApp', brand: 'whatsapp', href: `https://wa.me/?text=${enc(`${message}\n${url}`)}` },
    { name: 'Facebook', brand: 'facebook', href: `https://www.facebook.com/sharer/sharer.php?u=${enc(url)}` },
    { name: 'Instagram', brand: 'instagram', pasteIn: 'https://www.instagram.com/' },
    { name: 'TikTok', brand: 'tiktok', pasteIn: 'https://www.tiktok.com/' },
    { name: 'X', brand: 'x', href: `https://x.com/intent/post?text=${enc(message)}&url=${enc(url)}` },
    { name: 'YouTube', brand: 'youtube', pasteIn: 'https://www.youtube.com/' },
    { name: 'LinkedIn', brand: 'linkedin', href: `https://www.linkedin.com/sharing/share-offsite/?url=${enc(url)}` },
    { name: 'Snapchat', brand: 'snapchat', href: `https://www.snapchat.com/share?link=${enc(url)}` },
    { name: 'Telegram', brand: 'telegram', href: `https://t.me/share/url?url=${enc(url)}&text=${enc(message)}` },
    { name: 'Threads', brand: 'threads', href: `https://www.threads.net/intent/post?text=${enc(`${message} ${url}`)}` },
    { name: 'Pinterest', brand: 'pinterest', href: `https://pinterest.com/pin/create/button/?url=${enc(url)}&description=${enc(message)}` },
    { name: 'Reddit', brand: 'reddit', href: `https://www.reddit.com/submit?url=${enc(url)}&title=${enc(message)}` },
  ];

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      return true;
    } catch {
      window.prompt('Copy this link:', url);
      return false;
    }
  };
  const native = async () => {
    try {
      await navigator.share({ title, text: message, url });
      onClose();
      return true;
    } catch {
      return false; // dismissed
    }
  };
  // Instagram, TikTok, YouTube: no web share link exists.
  const pasteShare = async (t: Target) => {
    const touch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
    if (canNativeShare && touch && (await native())) return;
    await copy();
    setNote(`Link copied — paste it in a ${t.name} post, story, bio or message.`);
    window.open(t.pasteIn, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/65 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-label="Share" onClick={onClose}>
      <div className="w-full max-w-md rounded-t-3xl border border-[#10B981]/30 bg-gradient-to-b from-[#0C2226] to-[#07141A] p-5 shadow-2xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-lg font-bold text-[#F5F1E8]">Share</p>
            <p className="truncate text-sm text-[#AAB5C3]">{text}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-[#CBD5E1] hover:bg-white/10 hover:text-white">
            <Close className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-4 gap-x-2 gap-y-4">
          {targets.map((t) =>
            t.href ? (
              <a key={t.name} href={t.href} target="_blank" rel="noopener noreferrer" onClick={onClose} className="group flex flex-col items-center gap-1.5 text-xs text-[#CBD5E1] hover:text-white">
                <span className="transition group-hover:-translate-y-0.5 group-hover:scale-105">
                  <BrandTile brand={t.brand} size={52} />
                </span>
                {t.name}
              </a>
            ) : (
              <button key={t.name} type="button" onClick={() => void pasteShare(t)} className="group flex flex-col items-center gap-1.5 text-xs text-[#CBD5E1] hover:text-white">
                <span className="transition group-hover:-translate-y-0.5 group-hover:scale-105">
                  <BrandTile brand={t.brand} size={52} />
                </span>
                {t.name}
              </button>
            ),
          )}
        </div>

        {note && <p className="mt-4 rounded-xl border border-[#10B981]/40 bg-[#0D806A]/15 px-3 py-2 text-xs text-[#A7F3D0]">{note}</p>}

        <div className="mt-5 flex items-center gap-2 rounded-2xl border border-slate-700 bg-[#06141A] p-1.5 ps-3">
          <Link2 className="h-4 w-4 shrink-0 text-[#8FA0B5]" />
          <span className="min-w-0 flex-1 truncate text-xs text-[#CBD5E1]">{url}</span>
          <button type="button" onClick={() => void copy()} className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#0D806A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0f967d]">
            {copied ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />} {copied ? 'Copied' : 'Copy link'}
          </button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <a href={`mailto:?subject=${enc(message)}&body=${enc(`${message}\n\n${url}`)}`} className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-700 py-2.5 text-sm text-[#CBD5E1] hover:border-[#D4AF6A]/60 hover:text-white">
            <Mail className="h-4 w-4" /> Email
          </a>
          <button
            type="button"
            disabled={!canNativeShare}
            onClick={() => void native()}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-700 py-2.5 text-sm text-[#CBD5E1] hover:border-[#D4AF6A]/60 hover:text-white disabled:opacity-40"
            title={canNativeShare ? 'Share with other apps on this device' : 'Not available in this browser'}
          >
            <MoreHorizontal className="h-4 w-4" /> More apps
          </button>
        </div>
      </div>
    </div>
  );
}
