import { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  FileUp,
  Loader2,
  Mic,
  Music,
  Trash2,
  Upload,
} from 'lucide-react';
import { api } from '../../../services/api.ts';
import { StudioSelect } from '../StudioSelect.tsx';

interface QuranDataSettingsTabProps {
  accessToken: string;
  quranData: Record<string, unknown>;
  onUpdateQuranData: (patch: Record<string, unknown>) => void;
  onNotify: (msg: string | null, err?: string | null) => void;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result ?? '');
      const comma = res.indexOf(',');
      resolve(comma >= 0 ? res.slice(comma + 1) : res);
    };
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

export function QuranDataSettingsTab({
  accessToken,
  quranData,
  onUpdateQuranData,
  onNotify,
}: QuranDataSettingsTabProps) {
  const [editions, setEditions] = useState<
    Array<{
      id: string;
      code: string;
      name: string;
      reading: string;
      script_type: string;
      version: string;
      is_approved: number | boolean;
      is_active: number | boolean;
    }>
  >([]);
  const [translations, setTranslations] = useState<Array<{ id: string; name: string; languageCode: string }>>([]);
  const [surahs, setSurahs] = useState<Array<{ surahNumber: number; nameTransliteration: string; ayahCount: number }>>([]);
  const [recitations, setRecitations] = useState<
    Array<{
      id: string;
      reciterName: string;
      reciterNameArabic: string | null;
      reading: string;
      style: string | null;
      surahNumber: number;
      ayahStart: number;
      ayahEnd: number;
      durationMs: number;
      licenseType: string;
      hasAudio: boolean;
    }>
  >([]);

  // Edition Import state
  const [edCode, setEdCode] = useState('');
  const [edName, setEdName] = useState('');
  const [edReading, setEdReading] = useState('hafs_an_asim');
  const [edScript, setEdScript] = useState('uthmani');
  const [edFormat, setEdFormat] = useState<'json' | 'txt' | 'pdf'>('json');
  const [edFile, setEdFile] = useState<File | null>(null);
  const [importingEd, setImportingEd] = useState(false);

  // Qari & Audio Upload state
  const [qariName, setQariName] = useState('');
  const [qariNameAr, setQariNameAr] = useState('');
  const [qariReading, setQariReading] = useState('hafs_an_asim');
  const [qariStyle, setQariStyle] = useState('Murattal');
  const [qariSurah, setQariSurah] = useState(1);
  const [qariAyahStart, setQariAyahStart] = useState(1);
  const [qariAyahEnd, setQariAyahEnd] = useState(7);
  const [qariFullSurah, setQariFullSurah] = useState(true);
  const [qariFile, setQariFile] = useState<File | null>(null);
  const [uploadingQari, setUploadingQari] = useState(false);

  const loadAll = async () => {
    try {
      const [edRes, trRes, surahRes, recRes] = await Promise.all([
        api.getAdminEditions(accessToken),
        api.getTranslations(),
        api.getSurahs(),
        api.getAdminRecitations(accessToken),
      ]);
      setEditions(edRes.editions);
      setTranslations(trRes.translations);
      setSurahs(surahRes.surahs);
      setRecitations(recRes.recitations);
    } catch {
      // handled by parent
    }
  };

  useEffect(() => {
    void loadAll();
  }, [accessToken]);

  const handleImportEdition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!edCode.trim() || !edName.trim() || !edFile) {
      onNotify(null, 'Edition code, name, and file (PDF, TXT, or JSON) are required.');
      return;
    }
    setImportingEd(true);
    onNotify(null, null);
    try {
      const contentBase64 = await fileToBase64(edFile);
      const res = await api.importAdminEdition(accessToken, {
        code: edCode.trim(),
        name: edName.trim(),
        reading: edReading,
        scriptType: edScript,
        sourceName: 'Admin Upload',
        licenseName: 'Verified Canonical',
        version: '1.0',
        format: edFormat,
        contentBase64,
      });
      await loadAll();
      setEdCode('');
      setEdName('');
      setEdFile(null);
      onNotify(`Imported edition "${res.code}" (${res.importedAyahs} ayahs, ${res.importedWords} canonical words).`);
    } catch (err) {
      onNotify(null, err instanceof Error ? err.message : 'Edition import failed.');
    } finally {
      setImportingEd(false);
    }
  };

  const handleUploadQariAudio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!qariName.trim() || !qariFile) {
      onNotify(null, 'Qari name and MP3/WAV/M4A audio file are required.');
      return;
    }
    setUploadingQari(true);
    onNotify(null, null);
    try {
      const fileBase64 = await fileToBase64(qariFile);
      const res = await api.uploadAdminRecitation(accessToken, {
        qariName: qariName.trim(),
        qariNameArabic: qariNameAr.trim() || undefined,
        reading: qariReading,
        style: qariStyle,
        surahNumber: qariSurah,
        ayahStart: qariFullSurah ? 1 : qariAyahStart,
        ayahEnd: qariFullSurah ? 0 : qariAyahEnd,
        fullSurah: qariFullSurah,
        fileName: qariFile.name,
        mimeType: qariFile.type || 'audio/mpeg',
        fileBase64,
      });
      await loadAll();
      setQariName('');
      setQariNameAr('');
      setQariFile(null);
      onNotify(`Uploaded Qari audio (${res.reciterId}) to Studio Official Library.`);
    } catch (err) {
      onNotify(null, err instanceof Error ? err.message : 'Qari audio upload failed.');
    } finally {
      setUploadingQari(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Default Selections */}
      <div className="rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5">
        <div className="mb-3 flex items-center gap-2 border-b border-white/10 pb-2.5">
          <BookOpen className="h-4 w-4 text-[#D4AF6A]" />
          <div>
            <h3 className="text-sm font-semibold text-[#F5F1E8]">Canonical Quran & Data Defaults</h3>
            <p className="text-[11px] text-[#AAB5C3]">
              Default edition, Qira’at reading, and translation selected for new Studio projects.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div>
            <label className="mb-1 block text-[11px] text-[#AAB5C3]">Default Canonical Edition</label>
            <StudioSelect
              value={String(quranData.defaultEditionId ?? 'tanzil-uthmani-v1')}
              onChange={(v) => onUpdateQuranData({ defaultEditionId: v })}
              options={
                editions.length > 0
                  ? editions.map((ed) => ({ value: ed.id, label: `${ed.name} (${ed.script_type})` }))
                  : [{ value: 'tanzil-uthmani-v1', label: 'Tanzil Uthmani v1' }]
              }
              ariaLabel="Default Canonical Edition"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-[#AAB5C3]">Default Qira’at (Reading)</label>
            <StudioSelect
              value={String(quranData.defaultReading ?? 'hafs_an_asim')}
              onChange={(v) => onUpdateQuranData({ defaultReading: v })}
              options={[
                { value: 'hafs_an_asim', label: "Hafs 'an Asim" },
                { value: 'warsh_an_nafi', label: "Warsh 'an Nafi'" },
                { value: 'qalun_an_nafi', label: "Qalun 'an Nafi'" },
                { value: 'al_duri_an_abi_amr', label: "Al-Duri 'an Abi 'Amr" },
              ]}
              ariaLabel="Default Qira'at"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-[#AAB5C3]">Default Translation</label>
            <StudioSelect
              value={String(quranData.defaultTranslationId ?? 'en-sahih-international')}
              onChange={(v) => onUpdateQuranData({ defaultTranslationId: v })}
              options={
                translations.length > 0
                  ? translations.map((t) => ({ value: t.id, label: `${t.name} (${t.languageCode.toUpperCase()})` }))
                  : [{ value: 'en-sahih-international', label: 'Sahih International (EN)' }]
              }
              ariaLabel="Default Translation"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Import Edition (PDF / TXT / JSON) */}
        <form onSubmit={(e) => void handleImportEdition(e)} className="rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5">
          <div className="mb-3 flex items-center gap-2 border-b border-white/10 pb-2.5">
            <FileUp className="h-4 w-4 text-[#D4AF6A]" />
            <div>
              <h3 className="text-sm font-semibold text-[#F5F1E8]">Import Quran Edition (PDF / TXT / JSON)</h3>
              <p className="text-[11px] text-[#AAB5C3]">
                Parse & store canonical ayahs and words into MySQL with SHA-256 verification.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="Edition Code (e.g. uthmani-madinah-v2)"
                value={edCode}
                onChange={(e) => setEdCode(e.target.value)}
                className="rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8]"
              />
              <input
                type="text"
                placeholder="Display Name (e.g. Madinah Mushaf)"
                value={edName}
                onChange={(e) => setEdName(e.target.value)}
                className="rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <StudioSelect
                value={edFormat}
                onChange={(v) => setEdFormat(v as 'json' | 'txt' | 'pdf')}
                options={[
                  { value: 'json', label: 'JSON (.json)' },
                  { value: 'txt', label: 'Text (.txt)' },
                  { value: 'pdf', label: 'PDF (.pdf)' },
                ]}
                ariaLabel="Edition Format"
              />
              <StudioSelect
                value={edReading}
                onChange={setEdReading}
                options={[
                  { value: 'hafs_an_asim', label: "Hafs 'an Asim" },
                  { value: 'warsh_an_nafi', label: "Warsh 'an Nafi'" },
                ]}
                ariaLabel="Edition Reading"
              />
              <StudioSelect
                value={edScript}
                onChange={setEdScript}
                options={[
                  { value: 'uthmani', label: 'Uthmani' },
                  { value: 'indopak', label: 'IndoPak' },
                  { value: 'imlaei', label: 'Imlaei' },
                ]}
                ariaLabel="Script Type"
              />
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-[#D4AF6A]/40 bg-[#07111F] px-3 py-2.5 text-xs text-[#AAB5C3] hover:border-[#D4AF6A]">
              <span className="flex items-center gap-2">
                <Upload className="h-4 w-4 text-[#D4AF6A]" />
                {edFile ? edFile.name : `Choose .${edFormat} file...`}
              </span>
              <input
                type="file"
                accept=".json,.txt,.pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setEdFile(f);
                  if (f?.name.toLowerCase().endsWith('.pdf')) setEdFormat('pdf');
                  else if (f?.name.toLowerCase().endsWith('.txt')) setEdFormat('txt');
                  else if (f?.name.toLowerCase().endsWith('.json')) setEdFormat('json');
                }}
              />
            </label>

            <button
              type="submit"
              disabled={importingEd}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D806A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f967c] disabled:opacity-50"
            >
              {importingEd ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              {importingEd ? 'Importing Edition...' : 'Import & Activate Edition'}
            </button>
          </div>
        </form>

        {/* Upload Default Qari & Quran Audio */}
        <form onSubmit={(e) => void handleUploadQariAudio(e)} className="rounded-xl border border-[#D4AF6A]/25 bg-[#0A1626] p-5">
          <div className="mb-3 flex items-center gap-2 border-b border-white/10 pb-2.5">
            <Mic className="h-4 w-4 text-[#D4AF6A]" />
            <div>
              <h3 className="text-sm font-semibold text-[#F5F1E8]">Upload Default Qari & Quran Audio</h3>
              <p className="text-[11px] text-[#AAB5C3]">
                Stored in Studio Official Library so all creators can select & play it in the Audio step.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="Qari Name (e.g. Sheikh Mishary Alafasy)"
                value={qariName}
                onChange={(e) => setQariName(e.target.value)}
                className="rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8]"
              />
              <input
                type="text"
                dir="rtl"
                placeholder="الاسم بالعربية (اختياري)"
                value={qariNameAr}
                onChange={(e) => setQariNameAr(e.target.value)}
                className="rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <StudioSelect
                value={qariReading}
                onChange={setQariReading}
                options={[
                  { value: 'hafs_an_asim', label: "Hafs 'an Asim" },
                  { value: 'warsh_an_nafi', label: "Warsh 'an Nafi'" },
                ]}
                ariaLabel="Qari Reading"
              />
              <StudioSelect
                value={qariStyle}
                onChange={setQariStyle}
                options={[
                  { value: 'Murattal', label: 'Murattal' },
                  { value: 'Mujawwad', label: 'Mujawwad' },
                  { value: 'Hadr', label: 'Hadr' },
                ]}
                ariaLabel="Recitation Style"
              />
              <StudioSelect
                value={String(qariSurah)}
                onChange={(v) => setQariSurah(Number(v))}
                options={
                  surahs.length > 0
                    ? surahs.map((s) => ({ value: String(s.surahNumber), label: `${s.surahNumber}. ${s.nameTransliteration}` }))
                    : [{ value: '1', label: '1. Al-Fatihah' }]
                }
                ariaLabel="Qari Surah"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#D5DCE6]">
              <input
                type="checkbox"
                checked={qariFullSurah}
                onChange={(e) => setQariFullSurah(e.target.checked)}
                className="accent-[#0D806A]"
              />
              Full Surah recording (covers every Ayah of the Surah)
            </label>
            <div className={`grid grid-cols-2 gap-2.5 ${qariFullSurah ? 'pointer-events-none opacity-40' : ''}`} aria-disabled={qariFullSurah}>
              <div>
                <label className="mb-0.5 block text-[10px] text-[#AAB5C3]">Ayah Start</label>
                <input
                  type="number"
                  min={1}
                  value={qariAyahStart}
                  onChange={(e) => setQariAyahStart(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-1.5 text-xs text-[#F5F1E8]"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] text-[#AAB5C3]">Ayah End</label>
                <input
                  type="number"
                  min={1}
                  value={qariAyahEnd}
                  onChange={(e) => setQariAyahEnd(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-1.5 text-xs text-[#F5F1E8]"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-[#D4AF6A]/40 bg-[#07111F] px-3 py-2.5 text-xs text-[#AAB5C3] hover:border-[#D4AF6A]">
              <span className="flex items-center gap-2">
                <Music className="h-4 w-4 text-[#D4AF6A]" />
                {qariFile ? qariFile.name : 'Choose MP3, WAV, or M4A audio...'}
              </span>
              <input
                type="file"
                accept=".mp3,.wav,.m4a,audio/*"
                className="hidden"
                onChange={(e) => setQariFile(e.target.files?.[0] ?? null)}
              />
            </label>

            <button
              type="submit"
              disabled={uploadingQari}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF6A] px-4 py-2 text-xs font-semibold text-[#07111F] hover:bg-[#e1be7c] disabled:opacity-50"
            >
              {uploadingQari ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              {uploadingQari ? 'Uploading Audio...' : 'Upload & Store Default Qari'}
            </button>
          </div>
        </form>
      </div>

      {/* Stored Qari Recitations Library */}
      <div className="rounded-xl border border-white/10 bg-[#0A1626] p-5">
        <h3 className="mb-3 text-sm font-semibold text-[#F5F1E8]">
          Stored Qari & Quran Audio Library ({recitations.length})
        </h3>
        <div className="max-h-56 space-y-2 overflow-y-auto">
          {recitations.map((r) => (
            <div
              key={r.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#07111F] px-3.5 py-2 text-xs"
            >
              <div>
                <p className="font-medium text-[#F5F1E8]">
                  {r.reciterName}{' '}
                  {r.reciterNameArabic && <span className="text-[#D4AF6A]">({r.reciterNameArabic})</span>}
                </p>
                <p className="text-[11px] text-[#AAB5C3]">
                  Surah {r.surahNumber} ({r.ayahStart}-{r.ayahEnd}) • {r.reading} • {r.licenseType}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-[10px] ${r.hasAudio ? 'bg-[#0D806A]/20 text-emerald-300' : 'bg-white/5 text-[#AAB5C3]'}`}>
                  {r.hasAudio ? 'Audio Stored' : 'Metadata Only'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void api.deleteAdminRecitation(accessToken, r.id).then(loadAll);
                  }}
                  className="rounded border border-red-400/20 p-1 text-red-300 hover:bg-red-500/10"
                  title="Delete recitation"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
