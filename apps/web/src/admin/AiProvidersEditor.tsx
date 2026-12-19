/** Edit the AI providers used by the Studio's AI design helper (moved here from the old in-Studio admin panel). */
import { useEffect, useState } from 'react';
import { KeyRound, Save } from 'lucide-react';
import { adminSend, useAdmin } from './data.ts';
import { BTN_GHOST, BTN_VIOLET, INPUT } from './ui.tsx';

interface Provider {
  id: string;
  name?: string;
  type?: string;
  active?: boolean;
  model?: string;
  endpointUrl?: string;
  routingPriority?: number;
  hasApiKey?: boolean;
  maskedKey?: string;
  [k: string]: unknown;
}
interface SettingsData { settings: { ai_llm?: { providers?: Provider[]; [k: string]: unknown } } }

export function AiProvidersEditor({ onSaved }: { onSaved?: () => void }) {
  const { data, error, reload } = useAdmin<SettingsData>('/settings');
  const initial = data?.settings.ai_llm?.providers ?? [];
  const [rows, setRows] = useState<Provider[]>([]);
  const [keys, setKeys] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => setRows(initial), [data]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <p className="text-[14px] text-[#FDA4AF]">The provider settings could not be loaded.</p>;
  if (!data) return <p className="text-[14px] text-[#9AA8C7]">Loading providers…</p>;

  const changed = JSON.stringify(rows) !== JSON.stringify(initial) || Object.values(keys).some((k) => k.trim());
  const set = (id: string, patch: Partial<Provider>) => setRows((r) => r.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const secrets = Object.fromEntries(Object.entries(keys).filter(([, v]) => v.trim()).map(([k, v]) => [k, v.trim()]));
      const providers = rows.map(({ hasApiKey: _h, maskedKey: _m, ...p }) => p);
      await adminSend('/settings/ai_llm', 'PUT', { value: { ...data!.settings.ai_llm, providers }, secrets });
      setKeys({});
      setMsg({ ok: true, text: 'Saved. Keys are stored encrypted on the server.' });
      reload();
      onSaved?.();
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'Could not save.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {rows.map((p) => (
        <div key={p.id} className="rounded-xl border border-white/10 bg-white/[0.02] p-3">
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold text-white">{p.name ?? p.id}</p>
            <label className="flex items-center gap-2 text-[13.5px] text-[#C9D3EA]">
              <input type="checkbox" checked={Boolean(p.active)} onChange={(e) => set(p.id, { active: e.target.checked })} className="h-4 w-4 accent-[#16A34A]" />
              On
            </label>
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <input value={p.model ?? ''} onChange={(e) => set(p.id, { model: e.target.value })} placeholder="Model" aria-label={`${p.name ?? p.id} model`} className={INPUT} />
            <input value={p.endpointUrl ?? ''} onChange={(e) => set(p.id, { endpointUrl: e.target.value })} placeholder="Address (endpoint)" aria-label={`${p.name ?? p.id} address`} className={INPUT} />
            <div className="relative sm:col-span-2">
              <KeyRound className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA8C7]" aria-hidden="true" />
              <input
                type="password"
                autoComplete="new-password"
                value={keys[p.id] ?? ''}
                onChange={(e) => setKeys((k) => ({ ...k, [p.id]: e.target.value }))}
                placeholder={p.hasApiKey ? `Key saved (${p.maskedKey ?? '••••'}); type a new one to replace it` : 'API key'}
                aria-label={`${p.name ?? p.id} API key`}
                className={`${INPUT} w-full ps-9`}
              />
            </div>
          </div>
          {p.active && !p.hasApiKey && !keys[p.id]?.trim() && p.type !== 'ollama' && <p className="mt-1.5 text-[12.5px] text-[#FDE68A]">Needs a key before it can be used.</p>}
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={!changed || busy} onClick={() => void save()} className={BTN_VIOLET}>
          <Save className="h-4 w-4" aria-hidden="true" /> {busy ? 'Saving…' : 'Save providers'}
        </button>
        {changed && (
          <button type="button" onClick={() => { setRows(initial); setKeys({}); }} className={BTN_GHOST}>
            Undo
          </button>
        )}
        {msg && <p role="status" className={`text-[13.5px] ${msg.ok ? 'text-[#86EFAC]' : 'text-[#FDA4AF]'}`}>{msg.text}</p>}
      </div>
    </div>
  );
}
