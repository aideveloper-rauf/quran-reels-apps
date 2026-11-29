import { useEffect, useState } from 'react';
import type {
  QuranAyah,
  QuranEdition,
  Recitation,
  TemplateItem,
  TranslationItem,
} from '@quran-reels/shared-types';
import { api, ApiError } from '../services/api.ts';

interface ReelWizardProps {
  accessToken: string | null;
  onNavigateTab: (tab: 'alignment' | 'render' | 'workspace') => void;
}

const STEPS = [
  '1. Surah & Ayah',
  '2. Recitation',
  '3. Background Media',
  '4. Translation',
  '5. Template',
  '6. 9:16 Preview',
  '7. Create & Align',
  '8. Verify',
  '9. Export',
];

export function ReelWizard({ accessToken, onNavigateTab }: ReelWizardProps) {
  const [step, setStep] = useState(0);
  const [editions, setEditions] = useState<QuranEdition[]>([]);
  const [surahNumber, setSurahNumber] = useState(112);
  const [ayahs, setAyahs] = useState<QuranAyah[]>([]);
  const [recitations, setRecitations] = useState<Recitation[]>([]);
  const [translations, setTranslations] = useState<TranslationItem[]>([]);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);

  const [title, setTitle] = useState('Surah Al-Ikhlas Reel');
  const [selectedRecitationId, setSelectedRecitationId] = useState('');
  const [selectedTranslationId, setSelectedTranslationId] = useState<string>('');
  const [selectedTemplateId, setSelectedTemplateId] = useState('dark-luxury-v1');
  const [targetDurationSec, setTargetDurationSec] = useState(30);
  const [backgroundMediaId, setBackgroundMediaId] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [createdProjectId, setCreatedProjectId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void api.getEditions().then((r) => setEditions(r.editions)).catch(() => undefined);
    void api.getTranslations().then((r) => {
      setTranslations(r.translations);
      if (r.translations[0]) setSelectedTranslationId(r.translations[0].id);
    }).catch(() => undefined);
    void api.getTemplates().then((r) => {
      setTemplates(r.templates);
      if (r.templates[0]) setSelectedTemplateId(r.templates[0].id);
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!editions[0]) return;
    void api.getSurahAyahs(surahNumber, editions[0].id).then((r) => setAyahs(r.ayahs)).catch(() => undefined);
    void api.getRecitations({ surahNumber }).then((r) => {
      setRecitations(r.recitations);
      if (r.recitations[0]) setSelectedRecitationId(r.recitations[0].id);
    }).catch(() => undefined);
  }, [surahNumber, editions]);

  const activeTemplate = templates.find((t) => t.id === selectedTemplateId);
  const activeSpec = (activeTemplate?.spec ?? {}) as {
    backgroundColor?: string;
    arabicColor?: string;
    highlightColor?: string;
    translationColor?: string;
  };

  async function handleBackgroundFileUpload(file: File | undefined) {
    if (!file || !accessToken) return;
    setError(null);
    setUploadProgress(0);
    try {
      const assetType = file.type.startsWith('image/') ? 'image' : 'video';
      const intent = await api.requestMediaUploadIntent(accessToken, {
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        assetType,
      });
      await api.uploadFileDirectToR2(intent.presignedPutUrl, file, (pct) => setUploadProgress(pct));
      await api.completeMediaUpload(accessToken, intent.mediaId);
      setBackgroundMediaId(intent.mediaId);
      setUploadedFileName(file.name);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Direct-to-R2 upload failed.');
      setUploadProgress(null);
    }
  }

  async function handleCreateProjectFromWizard() {
    if (!accessToken || !editions[0] || ayahs.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const created = await api.createProject(accessToken, {
        title: title.trim() || `Surah ${surahNumber} Reel`,
        editionId: editions[0].id,
        translationId: selectedTranslationId || null,
        recitationId: selectedRecitationId || null,
        backgroundMediaId,
        targetDurationSec,
        verses: ayahs.map((a) => ({ surahNumber: a.surahNumber, ayahNumber: a.ayahNumber })),
      });
      setCreatedProjectId(created.id);
      setStep(7);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create project.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-1.5">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => setStep(idx)}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              step === idx
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
        {step === 0 && (
          <div className="space-y-4">
            <h3 className="text-base font-semibold text-white">Step 1: Select Canonical Surah &amp; Ayahs</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Project Title"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
              <select
                value={surahNumber}
                onChange={(e) => setSurahNumber(Number(e.target.value))}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              >
                <option value={1}>Surah 1 — Al-Fatihah (7 Ayahs)</option>
                <option value={112}>Surah 112 — Al-Ikhlas (4 Ayahs)</option>
              </select>
            </div>
            <div dir="rtl" className="rounded-lg border border-slate-800 bg-slate-950 p-4 space-y-2">
              {ayahs.map((a) => (
                <p key={a.id} className="text-xl font-serif text-white">
                  {a.textCanonical} <span className="text-xs text-emerald-400">({a.ayahNumber})</span>
                </p>
              ))}
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-white">Step 2: Select Recitation</h3>
            <select
              value={selectedRecitationId}
              onChange={(e) => setSelectedRecitationId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            >
              {recitations.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.reciterName ?? 'Recitation'} · {r.reading} · {(r.durationMs / 1000).toFixed(1)}s
                </option>
              ))}
            </select>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <h3 className="text-base font-semibold text-white">Step 3: Background Media &amp; Duration</h3>
            <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 p-3 text-xs text-amber-200">
              Temporary Storage Notice: Uploaded media and generated videos are temporary by default and
              automatically deleted after 24 hours.
            </div>
            <div className="space-y-2">
              <label className="block text-xs font-medium text-slate-300">
                Upload Background Video/Image Direct to Private R2 Storage (Optional)
              </label>
              <input
                type="file"
                accept="video/mp4,video/quicktime,image/jpeg,image/png"
                disabled={!accessToken}
                onChange={(e) => void handleBackgroundFileUpload(e.target.files?.[0])}
                className="block w-full text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-600 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-emerald-500"
              />
              {!accessToken && (
                <p className="text-xs text-amber-300">Sign in first to upload media to R2.</p>
              )}
              {uploadProgress !== null && (
                <p className="text-xs text-emerald-300">
                  {backgroundMediaId
                    ? `Uploaded "${uploadedFileName}" (${uploadProgress}%) — ready`
                    : `Uploading directly to R2: ${uploadProgress}%`}
                </p>
              )}
            </div>
            <label className="block text-xs text-slate-400">
              Target Reel Duration (30–180 seconds): <strong>{targetDurationSec}s</strong>
            </label>
            <input
              type="range"
              min={30}
              max={180}
              step={5}
              value={targetDurationSec}
              onChange={(e) => setTargetDurationSec(Number(e.target.value))}
              className="w-full accent-emerald-500"
            />
          </div>
        )}

        {step === 3 && (
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-white">Step 4: Select Attributed Translation</h3>
            <select
              value={selectedTranslationId}
              onChange={(e) => setSelectedTranslationId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
            >
              <option value="">Arabic Only (No Translation)</option>
              {translations.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} — {t.translatorName} ({t.languageCode})
                </option>
              ))}
            </select>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-white">Step 5: Choose 9:16 Template</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {templates.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTemplateId(t.id)}
                  className={`rounded-xl border p-4 text-left transition ${
                    selectedTemplateId === t.id
                      ? 'border-emerald-500 bg-emerald-500/10'
                      : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                  }`}
                >
                  <p className="text-sm font-semibold text-white">{t.name}</p>
                  <p className="text-xs text-slate-400">
                    {t.category} · {t.aspectRatio} · v{t.version}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-white">Step 6: Vertical 9:16 Preview</h3>
            <div
              className="mx-auto flex aspect-[9/16] max-w-[280px] flex-col items-center justify-center rounded-2xl border border-slate-700 p-6 text-center shadow-xl"
              style={{ backgroundColor: activeSpec.backgroundColor ?? '#090D16' }}
            >
              <p
                dir="rtl"
                className="text-2xl font-serif leading-loose"
                style={{ color: activeSpec.arabicColor ?? '#F8FAFC' }}
              >
                {ayahs[0]?.words.map((w, i) => (
                  <span
                    key={w.id}
                    style={{
                      color: i === 0 ? activeSpec.highlightColor ?? '#FBBF24' : undefined,
                    }}
                  >
                    {w.tokenCanonical}{' '}
                  </span>
                ))}
              </p>
              {selectedTranslationId && ayahs[0]?.translationText && (
                <p
                  className="mt-4 text-xs leading-relaxed"
                  style={{ color: activeSpec.translationColor ?? '#CBD5E1' }}
                >
                  {ayahs[0].translationText}
                </p>
              )}
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-white">Step 7: Save Project &amp; Align</h3>
            {!accessToken ? (
              <p className="text-sm text-amber-300">Please sign in first to save your project.</p>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCreateProjectFromWizard()}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500"
              >
                {busy ? 'Creating...' : 'Save Project & Continue'}
              </button>
            )}
          </div>
        )}

        {step >= 7 && (
          <div className="space-y-3">
            <h3 className="text-base font-semibold text-white">
              Steps 8 &amp; 9: Alignment Review, Verification Gate &amp; Export
            </h3>
            <p className="text-sm text-slate-300">
              {createdProjectId
                ? `Project ${createdProjectId} is saved.`
                : 'Open Alignment Studio or Verify & Render to complete alignment, verification, and download.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('alignment')}
                className="rounded-lg border border-emerald-500/50 bg-emerald-500/15 px-4 py-2 text-sm font-medium text-emerald-300"
              >
                Open Alignment Studio
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('render')}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white"
              >
                Open Verify &amp; Render
              </button>
            </div>
          </div>
        )}

        <div className="flex justify-between border-t border-slate-800 pt-4">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 disabled:opacity-40"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={step === STEPS.length - 1}
            onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
          >
            Next Step
          </button>
        </div>
      </div>
    </div>
  );
}
