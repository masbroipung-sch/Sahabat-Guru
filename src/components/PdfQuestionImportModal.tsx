import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  FileUp,
  Loader2,
  Plus,
  Scale,
  Trash2,
  Wand2,
  X,
} from './icons/SolarIconFamily';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ClassRoom, SubjectMaster } from '../types';
import { QuestionDifficulty } from '../types/exam';
import {
  loadTpCatalog,
  parseTpLines,
  saveTpCatalog,
} from '../utils/tpCatalogStorage';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export interface ImportedQuestionItem {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  tpLabel: string;
  difficulty: QuestionDifficulty;
  points: number;
}

interface PdfQuestionImportModalProps {
  open: boolean;
  onClose: () => void;
  classes: ClassRoom[];
  subjects: SubjectMaster[];
  defaultClass: string;
  defaultSubject: string;
  primaryActionLabel: string;
  secondaryActionLabel?: string;
  onConfirmPrimary: (
    items: ImportedQuestionItem[],
    meta: { className: string; subject: string; tpCatalog?: string[] }
  ) => Promise<void> | void;
  onConfirmSecondary?: (
    items: ImportedQuestionItem[],
    meta: { className: string; subject: string; tpCatalog?: string[] }
  ) => Promise<void> | void;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const idx = res.indexOf('base64,');
      resolve(idx >= 0 ? res.slice(idx + 7) : res);
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas PDF.'));
    reader.readAsDataURL(file);
  });
}

export function balancePointsTo100(count: number): number[] {
  if (count <= 0) return [];
  const base = Math.floor(100 / count);
  const rem = 100 - base * count;
  return Array.from({ length: count }, (_, idx) => (idx < rem ? base + 1 : base));
}

function normalizeGradeToken(raw: string): string {
  const s = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
  return s
    .replace(/kelas/g, '')
    .replace(/^(vi|6)$/, '6')
    .replace(/^(v|5)$/, '5')
    .replace(/^(iv|4)$/, '4')
    .replace(/^(iii|3)$/, '3')
    .replace(/^(ii|2)$/, '2')
    .replace(/^(i|1)$/, '1');
}

function findMatchingClass(detected: string, classes: ClassRoom[]): string | null {
  const clean = detected.trim();
  if (!clean) return null;
  const lower = clean.toLowerCase();
  const exact = classes.find((c) => c.name.toLowerCase() === lower);
  if (exact) return exact.name;
  const token = normalizeGradeToken(clean);
  if (token) {
    const byGrade = classes.find(
      (c) => normalizeGradeToken(c.name) === token || String(c.grade) === token
    );
    if (byGrade) return byGrade.name;
  }
  const partial = classes.find(
    (c) => lower.includes(c.name.toLowerCase()) || c.name.toLowerCase().includes(lower)
  );
  return partial ? partial.name : null;
}

function findMatchingSubject(detected: string, subjects: SubjectMaster[]): string | null {
  const clean = detected.trim().toLowerCase();
  if (!clean) return null;
  const exact = subjects.find((s) => s.name.toLowerCase() === clean);
  if (exact) return exact.name;
  const aliases: Record<string, string[]> = {
    'plh': ['pendidikan lingkungan hidup'],
    'kka': ['koding', 'kecerdasan artifisial'],
    'b. inggris': ['bahasa inggris'],
    'bing': ['bahasa inggris'],
    'b. indo': ['bahasa indonesia'],
    'bindo': ['bahasa indonesia'],
    'mtk': ['matematika'],
    'pkn': ['pendidikan pancasila', 'ppkn'],
    'pai': ['pendidikan agama'],
  };
  const matchedAlias = Object.entries(aliases).find(
    ([abbr, targets]) =>
      clean.includes(abbr) || targets.some((t) => clean.includes(t))
  );
  if (matchedAlias) {
    const [abbr, targets] = matchedAlias;
    const hit = subjects.find((s) => {
      const sn = s.name.toLowerCase();
      return sn.includes(abbr) || targets.some((t) => sn.includes(t));
    });
    if (hit) return hit.name;
  }
  const partial = subjects.find(
    (s) => s.name.toLowerCase().includes(clean) || clean.includes(s.name.toLowerCase())
  );
  return partial ? partial.name : null;
}

export function PdfQuestionImportModal({
  open,
  onClose,
  classes,
  subjects,
  defaultClass,
  defaultSubject,
  primaryActionLabel,
  secondaryActionLabel,
  onConfirmPrimary,
  onConfirmSecondary,
}: PdfQuestionImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const tpFileInputRef = useRef<HTMLInputElement | null>(null);
  const [targetSubject, setTargetSubject] = useState(defaultSubject);
  const [targetClass, setTargetClass] = useState(defaultClass);
  const [defaultPoints, setDefaultPoints] = useState(10);
  const [selectedFileName, setSelectedFileName] = useState('');
  const [tpFileName, setTpFileName] = useState('');
  const [tpPdfBase64, setTpPdfBase64] = useState('');
  const [tpText, setTpText] = useState(() =>
    loadTpCatalog(defaultClass, defaultSubject).join('\n')
  );
  const [showTpSection, setShowTpSection] = useState(false);
  const [formatMode, setFormatMode] = useState<'auto' | 'kartu-soal'>('auto');
  const [detectedMetaLabel, setDetectedMetaLabel] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [detectedNote, setDetectedNote] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<ImportedQuestionItem[]>([]);

  useEffect(() => {
    if (!open) return;
    setTargetClass(defaultClass);
    setTargetSubject(defaultSubject);
  }, [open, defaultClass, defaultSubject]);

  useEffect(() => {
    const saved = loadTpCatalog(targetClass, targetSubject);
    if (saved.length > 0) {
      setTpText(saved.join('\n'));
    } else {
      setTpText('');
    }
  }, [targetClass, targetSubject]);

  const tpCatalog = useMemo(() => parseTpLines(tpText), [tpText]);

  const totalPoints = useMemo(
    () => drafts.reduce((sum, q) => sum + (Number(q.points) || 0), 0),
    [drafts]
  );

  if (!open) return null;

  const handleTpFilePicked = async (file: File | undefined) => {
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg('Lampiran Daftar TP harus berformat PDF (.pdf).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Ukuran PDF Daftar TP maksimal 5 MB.');
      return;
    }
    setErrorMsg(null);
    try {
      const b64 = await fileToBase64(file);
      setTpPdfBase64(b64);
      setTpFileName(file.name);
      setShowTpSection(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca PDF Daftar TP.');
    }
  };

  const handleTpTextChange = (nextRaw: string) => {
    setTpText(nextRaw);
    saveTpCatalog(targetClass, targetSubject, parseTpLines(nextRaw));
  };

  const handleFilePicked = async (file: File | undefined) => {
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setErrorMsg('Pilih berkas dengan format PDF (.pdf).');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg('Ukuran PDF naskah soal maksimal 10 MB.');
      return;
    }

    setSelectedFileName(file.name);
    setExtracting(true);
    setErrorMsg(null);
    setDetectedNote(null);
    setDetectedMetaLabel(null);

    try {
      const pdfBase64 = await fileToBase64(file);
      const response = await fetch('/api/gemini/import-questions-pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pdfBase64,
          fileName: file.name,
          tpPdfBase64: tpPdfBase64 || undefined,
          tpFileName: tpFileName || undefined,
          tpListText: tpText.trim() || undefined,
          subject: targetSubject,
          className: targetClass,
          defaultPoints,
          formatMode,
        }),
      });
      const json = (await response.json()) as {
        error?: string;
        detectedFormat?: 'kartu-soal' | 'naskah';
        detectedSubject?: string;
        detectedClass?: string;
        detectedNote?: string;
        tpCatalog?: string[];
        questions?: Array<{
          prompt: string;
          options: [string, string, string, string];
          correctIndex: number;
          tpLabel: string;
          difficulty: QuestionDifficulty;
          points: number;
        }>;
      };
      if (!response.ok) {
        throw new Error(json.error || 'Gagal membaca soal dari PDF.');
      }

      const matchedClass = json.detectedClass
        ? findMatchingClass(json.detectedClass, classes)
        : null;
      const matchedSubject = json.detectedSubject
        ? findMatchingSubject(json.detectedSubject, subjects)
        : null;
      const resolvedClass = matchedClass || targetClass;
      const resolvedSubject = matchedSubject || targetSubject;
      if (matchedClass) setTargetClass(matchedClass);
      if (matchedSubject) setTargetSubject(matchedSubject);

      const metaParts = [
        json.detectedFormat === 'kartu-soal' ? 'Kartu Soal' : 'Naskah Soal',
        json.detectedSubject || matchedSubject || '',
        json.detectedClass || matchedClass || '',
      ].filter(Boolean);
      setDetectedMetaLabel(metaParts.join(' · '));

      const returnedTps = Array.isArray(json.tpCatalog)
        ? json.tpCatalog.map((t) => t.trim()).filter(Boolean)
        : [];
      const mergedTps = Array.from(
        new Set([
          ...parseTpLines(tpText),
          ...returnedTps,
          ...(json.questions || []).map((q) => (q.tpLabel || '').trim()).filter(Boolean),
        ])
      ).slice(0, 40);

      if (mergedTps.length > 0) {
        setTpText(mergedTps.join('\n'));
        saveTpCatalog(resolvedClass, resolvedSubject, mergedTps);
      }

      const items: ImportedQuestionItem[] = (json.questions || []).map((q, idx) => ({
        id: `pdf-${Date.now()}-${idx}`,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        tpLabel: q.tpLabel || mergedTps[0] || `TP ${idx + 1}`,
        difficulty: q.difficulty || 'Sedang',
        points: q.points || defaultPoints,
      }));
      setDrafts(items);
      setDetectedNote(json.detectedNote || `${items.length} soal berhasil dibaca.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengekstrak soal PDF.');
    } finally {
      setExtracting(false);
    }
  };

  const handleBalance100 = () => {
    const balanced = balancePointsTo100(drafts.length);
    setDrafts((prev) =>
      prev.map((item, idx) => ({ ...item, points: balanced[idx] ?? item.points }))
    );
  };

  const handleAddBlank = () => {
    if (drafts.length >= 40) return;
    setDrafts((prev) => [
      ...prev,
      {
        id: `pdf-man-${Date.now()}`,
        prompt: '',
        options: ['', '', '', ''],
        correctIndex: 0,
        tpLabel: tpCatalog[0] || 'TP 1',
        difficulty: 'Sedang',
        points: defaultPoints,
      },
    ]);
  };

  const handleApplyPrimaryTpToEmpty = () => {
    if (tpCatalog.length === 0 || drafts.length === 0) return;
    const primaryTp = tpCatalog[0];
    setDrafts((prev) =>
      prev.map((item, idx) => ({
        ...item,
        tpLabel:
          !item.tpLabel.trim() || /^TP\s*\d+$/i.test(item.tpLabel.trim())
            ? tpCatalog[idx % tpCatalog.length] || primaryTp
            : item.tpLabel,
      }))
    );
  };

  const validateDrafts = (): boolean => {
    if (drafts.length === 0) {
      setErrorMsg('Belum ada butir soal. Unggah PDF atau tambahkan soal terlebih dahulu.');
      return false;
    }
    const invalid = drafts.some(
      (q) => !q.prompt.trim() || q.options.some((o) => !o.trim())
    );
    if (invalid) {
      setErrorMsg('Pastikan semua pertanyaan dan 4 pilihan A–D sudah terisi lengkap.');
      return false;
    }
    return true;
  };

  const runAction = async (useSecondary: boolean) => {
    if (!validateDrafts()) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const mergedTps = Array.from(
        new Set([
          ...tpCatalog,
          ...drafts.map((d) => d.tpLabel.trim()).filter(Boolean),
        ])
      ).slice(0, 40);
      saveTpCatalog(targetClass, targetSubject, mergedTps);

      const meta = {
        className: targetClass,
        subject: targetSubject,
        tpCatalog: mergedTps,
      };
      if (useSecondary && onConfirmSecondary) {
        await onConfirmSecondary(drafts, meta);
      } else {
        await onConfirmPrimary(drafts, meta);
      }
      setDrafts([]);
      setSelectedFileName('');
      setTpFileName('');
      setTpPdfBase64('');
      setDetectedNote(null);
      setDetectedMetaLabel(null);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan hasil impor.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-5">
      <div
        className="sg-modal-backdrop absolute inset-0"
        onClick={() => !extracting && !saving && onClose()}
      />
      <div className="sg-glass-modal relative z-10 flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-[22px]">
        <div className="flex items-center justify-between border-b border-[var(--acc)]/12 px-5 py-4 dark:border-white/10">
          <div>
            <h3 className="text-[16px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
              Impor PDF Naskah &amp; Kartu Soal
            </h3>
            <p className="text-[12px] text-[#587078] dark:text-[#98AEB6]">
              Otomatis mengenali identitas mapel/kelas, Indikator/TP, level kognitif L1–L3 (C1–C6), kunci jawaban, dan bobot poin.
            </p>
          </div>
          <button
            type="button"
            disabled={extracting || saving}
            onClick={onClose}
            aria-label="Tutup editor impor PDF"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-[#587078] dark:border-white/12 dark:bg-white/10 dark:text-[#EAF2F4]"
          >
            <X className="h-4 w-4" strokeWidth={1.85} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Format Mode Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11.5px] font-semibold text-[#587078] dark:text-[#98AEB6]">
              Jenis Dokumen PDF
            </span>
            <div className="inline-flex rounded-full bg-slate-200/70 p-0.5 dark:bg-white/[0.08]">
              <button
                type="button"
                onClick={() => setFormatMode('auto')}
                className={`rounded-full px-3 py-1 text-[11.5px] font-semibold transition-all ${
                  formatMode === 'auto'
                    ? 'bg-white text-[#1B2B31] shadow-xs dark:bg-[#1E2E35] dark:text-[#EAF2F4]'
                    : 'text-[#587078] hover:text-[#1B2B31] dark:text-[#98AEB6]'
                }`}
              >
                Deteksi Otomatis
              </button>
              <button
                type="button"
                onClick={() => setFormatMode('kartu-soal')}
                className={`rounded-full px-3 py-1 text-[11.5px] font-semibold transition-all ${
                  formatMode === 'kartu-soal'
                    ? 'bg-white text-[var(--acc)] shadow-xs dark:bg-[#1E2E35] dark:text-[var(--acc-ink-dark)]'
                    : 'text-[#587078] hover:text-[#1B2B31] dark:text-[#98AEB6]'
                }`}
              >
                Kartu Soal SD
              </button>
            </div>
          </div>

          {/* Upload & Target Config */}
          <div className="grid gap-3 rounded-[16px] border border-[var(--acc)]/18 bg-white/80 p-4 dark:border-white/12 dark:bg-[#162730] sm:grid-cols-4">
            <div className="space-y-1">
              <label className="text-[11.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                Mata Pelajaran
              </label>
              <select
                value={targetSubject}
                onChange={(e) => setTargetSubject(e.target.value)}
                className="sg-input h-9 w-full rounded-[9px] px-2.5 text-[12.5px]"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                Kelas
              </label>
              <select
                value={targetClass}
                onChange={(e) => setTargetClass(e.target.value)}
                className="sg-input h-9 w-full rounded-[9px] px-2.5 text-[12.5px]"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                Poin Default / Soal
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={defaultPoints}
                onChange={(e) =>
                  setDefaultPoints(Math.max(1, Math.min(100, Number(e.target.value) || 10)))
                }
                className="sg-input h-9 w-full rounded-[9px] px-2.5 font-mono text-[12.5px] font-semibold"
              />
            </div>
            <div className="flex flex-col justify-end">
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  void handleFilePicked(file);
                }}
              />
              <button
                type="button"
                disabled={extracting}
                onClick={() => fileInputRef.current?.click()}
                className="sg-btn-import inline-flex h-9 w-full items-center justify-center gap-1.5 px-3.5 text-[12px] font-semibold whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                {extracting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2} />
                    <span>Membaca PDF...</span>
                  </>
                ) : (
                  <>
                    <FileUp className="h-3.5 w-3.5" strokeWidth={1.9} />
                    <span>{selectedFileName ? 'Ganti PDF Soal' : 'Pilih PDF Soal'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Collapsible Optional Manual TP Reference */}
          <div className="rounded-[14px] border border-[var(--acc)]/16 bg-white/70 px-3.5 py-2.5 dark:border-white/10 dark:bg-white/[0.03]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowTpSection((v) => !v)}
                className="inline-flex items-center gap-2 text-left text-[12px] font-semibold text-[#0B5962] dark:text-[#8DE2EB]"
              >
                <FileText className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
                <span>
                  Daftar TP Tersimpan / Tulis Manual (Opsional · {tpCatalog.length} TP · {targetSubject})
                </span>
                {showTpSection ? (
                  <ChevronUp className="h-3.5 w-3.5" strokeWidth={2} />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" strokeWidth={2} />
                )}
              </button>

              {drafts.length > 0 && tpCatalog.length > 0 && (
                <button
                  type="button"
                  onClick={handleApplyPrimaryTpToEmpty}
                  className="sg-btn-secondary inline-flex h-7 items-center gap-1 px-2.5 text-[11px] font-semibold whitespace-nowrap shrink-0"
                >
                  <span>Cocokkan TP ke Soal Kosong</span>
                </button>
              )}
            </div>

            {showTpSection && (
              <div className="mt-2.5 space-y-2 border-t border-[var(--acc)]/10 pt-2.5 dark:border-white/10">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={tpFileInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      void handleTpFilePicked(file);
                    }}
                  />
                  <button
                    type="button"
                    disabled={extracting}
                    onClick={() => tpFileInputRef.current?.click()}
                    className="sg-btn-soft inline-flex h-7 items-center gap-1.5 px-2.5 text-[11px] font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    <FileUp className="h-3 w-3" strokeWidth={1.85} />
                    <span>{tpFileName ? 'Ganti PDF Daftar TP' : 'Unggah PDF Daftar TP (Opsional)'}</span>
                  </button>
                  {tpFileName && (
                    <button
                      type="button"
                      onClick={() => {
                        setTpFileName('');
                        setTpPdfBase64('');
                      }}
                      className="sg-btn-secondary inline-flex h-7 items-center gap-1 px-2.5 text-[11px] font-semibold whitespace-nowrap shrink-0"
                    >
                      <X className="h-3 w-3" strokeWidth={2} />
                      <span>Hapus {tpFileName}</span>
                    </button>
                  )}
                </div>
                <textarea
                  rows={3}
                  value={tpText}
                  onChange={(e) => handleTpTextChange(e.target.value)}
                  placeholder={'Opsional: tulis/tempel daftar TP manual (1 baris = 1 TP). Jika dikosongkan, sistem membaca TP langsung dari kartu soal pada PDF.'}
                  className="sg-input w-full rounded-[10px] px-3 py-2 text-[12px] leading-relaxed"
                />
              </div>
            )}
          </div>

          {selectedFileName && !extracting && (
            <p className="text-[12px] text-[#587078] dark:text-[#98AEB6]">
              Berkas aktif:{' '}
              <strong className="text-[#1B2B31] dark:text-[#EAF2F4]">{selectedFileName}</strong>
              {detectedMetaLabel && (
                <>
                  {' '}
                  <span aria-hidden="true">·</span> Terdeteksi:{' '}
                  <span className="font-semibold text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">
                    {detectedMetaLabel}
                  </span>
                </>
              )}
            </p>
          )}

          {detectedNote && (
            <div className="flex items-start gap-2 rounded-[12px] border border-sky-500/25 bg-sky-50 px-3.5 py-2.5 text-[12px] font-medium text-sky-900 dark:border-sky-400/30 dark:bg-sky-500/16 dark:text-sky-100">
              <Wand2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-700 dark:text-sky-300" />
              <span>{detectedNote}</span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-[12px] border border-rose-500/25 bg-rose-50 px-3.5 py-2.5 text-[12px] font-semibold text-rose-700 dark:border-rose-400/30 dark:bg-rose-500/16 dark:text-rose-200">
              {errorMsg}
            </div>
          )}

          {/* Extracted Editor Header */}
          {drafts.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] bg-[var(--acc)]/10 px-3.5 py-2.5 dark:bg-[var(--acc-dark)]/16">
              <div className="flex flex-wrap items-center gap-3 text-[12px] font-semibold text-[#0B5962] dark:text-[#8DE2EB] tabular-nums">
                <span>{drafts.length} butir soal siap diedit</span>
                <span aria-hidden="true">·</span>
                <span>Total Poin Maksimal: {totalPoints} poin</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleBalance100}
                  className="sg-btn-soft inline-flex h-8 items-center gap-1 px-3 text-[11.5px] font-semibold whitespace-nowrap shrink-0"
                >
                  <Scale className="h-3 w-3" strokeWidth={1.9} />
                  <span>Seimbangkan Total 100 Poin</span>
                </button>
                <button
                  type="button"
                  onClick={handleAddBlank}
                  className="sg-btn-soft inline-flex h-8 items-center gap-1 px-3 text-[11.5px] font-semibold whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3 w-3" strokeWidth={2} />
                  <span>Tambah Manual</span>
                </button>
              </div>
            </div>
          )}

          {/* Editable Question List */}
          {drafts.length === 0 && !extracting ? (
            <div className="rounded-[16px] border border-dashed border-[var(--acc)]/30 bg-white/55 px-6 py-10 text-center dark:border-white/15 dark:bg-white/[0.03]">
              <FileUp className="mx-auto h-9 w-9 text-[var(--acc)] dark:text-[var(--acc-ink-dark)]" strokeWidth={1.6} />
              <p className="mt-2.5 text-[14px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                Siap Mengimpor Naskah atau Kartu Soal PDF
              </p>
              <p className="mx-auto mt-1 max-w-md text-[12.5px] text-[#587078] dark:text-[#98AEB6]">
                Klik &ldquo;Pilih PDF Soal&rdquo; — sistem otomatis membaca tabel Kartu Soal (mapel, kelas, indikator/TP, level kognitif L1–L3, kunci jawaban, dan skor) agar siap diedit sebelum masuk Bank Soal.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {drafts.map((q, idx) => (
                <div
                  key={q.id}
                  className="space-y-2.5 rounded-[14px] border border-slate-200 bg-white p-3.5 shadow-sm dark:border-white/10 dark:bg-[#162730]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-6 items-center rounded-md bg-[var(--acc)]/12 px-2 font-mono text-[11.5px] font-bold text-[#0B5962] dark:bg-[var(--acc-dark)]/20 dark:text-[#7CE0EA]">
                        Soal {idx + 1}
                      </span>
                      <select
                        value={q.difficulty}
                        onChange={(e) =>
                          setDrafts((prev) =>
                            prev.map((item) =>
                              item.id === q.id
                                ? { ...item, difficulty: e.target.value as QuestionDifficulty }
                                : item
                            )
                          )
                        }
                        className="sg-input h-7 rounded-md px-2 text-[11.5px]"
                      >
                        <option value="Mudah">Mudah</option>
                        <option value="Sedang">Sedang</option>
                        <option value="Sukar">Sukar</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1.5 text-[11.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                        <span>Poin:</span>
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={q.points}
                          onChange={(e) =>
                            setDrafts((prev) =>
                              prev.map((item) =>
                                item.id === q.id
                                  ? {
                                      ...item,
                                      points: Math.max(
                                        1,
                                        Math.min(100, Number(e.target.value) || 1)
                                      ),
                                    }
                                  : item
                              )
                            )
                          }
                          className="sg-input h-7 w-16 rounded-md px-2 text-center font-mono text-[12px] font-bold"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setDrafts((prev) => prev.filter((item) => item.id !== q.id))
                        }
                        aria-label={`Hapus soal ${idx + 1}`}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-rose-600 hover:bg-rose-500/12 dark:text-rose-300"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.85} />
                      </button>
                    </div>
                  </div>

                  {/* Pemetaan TP */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-[#587078] dark:text-[#98AEB6]">
                      TP Soal:
                    </span>
                    {tpCatalog.length > 0 && (
                      <select
                        value={tpCatalog.includes(q.tpLabel) ? q.tpLabel : '__custom__'}
                        onChange={(e) => {
                          if (e.target.value !== '__custom__') {
                            const val = e.target.value;
                            setDrafts((prev) =>
                              prev.map((item) =>
                                item.id === q.id ? { ...item, tpLabel: val } : item
                              )
                            );
                          }
                        }}
                        className="sg-input h-7 max-w-[260px] rounded-md px-2 text-[11.5px]"
                      >
                        <option value="__custom__">Pilih dari Daftar TP...</option>
                        {tpCatalog.map((tpItem, tpIdx) => (
                          <option key={tpIdx} value={tpItem}>
                            {tpItem.length > 62 ? `${tpItem.slice(0, 62)}...` : tpItem}
                          </option>
                        ))}
                      </select>
                    )}
                    <input
                      type="text"
                      value={q.tpLabel}
                      onChange={(e) =>
                        setDrafts((prev) =>
                          prev.map((item) =>
                            item.id === q.id ? { ...item, tpLabel: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Redaksi Tujuan Pembelajaran (TP)"
                      className="sg-input h-7 min-w-[220px] flex-1 rounded-md px-2.5 text-[11.5px]"
                    />
                  </div>

                  <textarea
                    rows={2}
                    value={q.prompt}
                    onChange={(e) =>
                      setDrafts((prev) =>
                        prev.map((item) =>
                          item.id === q.id ? { ...item, prompt: e.target.value } : item
                        )
                      )
                    }
                    placeholder="Tulis pertanyaan..."
                    className="sg-input w-full rounded-[9px] px-3 py-2 text-[12.5px]"
                  />

                  <div className="grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, oIdx) => (
                      <label
                        key={oIdx}
                        className={`flex items-center gap-2 rounded-[9px] border px-2.5 py-1.5 ${
                          q.correctIndex === oIdx
                            ? 'border-emerald-500 bg-emerald-50 dark:border-emerald-400/60 dark:bg-emerald-500/14'
                            : 'border-slate-200 bg-slate-50/70 dark:border-white/10 dark:bg-white/[0.03]'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`pdf-key-${q.id}`}
                          checked={q.correctIndex === oIdx}
                          onChange={() =>
                            setDrafts((prev) =>
                              prev.map((item) =>
                                item.id === q.id ? { ...item, correctIndex: oIdx } : item
                              )
                            )
                          }
                          className="accent-emerald-600"
                        />
                        <span className="font-mono text-[11.5px] font-bold">
                          {OPTION_LETTERS[oIdx]}
                        </span>
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) =>
                            setDrafts((prev) =>
                              prev.map((item) => {
                                if (item.id !== q.id) return item;
                                const nextOpts = [...item.options] as [
                                  string,
                                  string,
                                  string,
                                  string,
                                ];
                                nextOpts[oIdx] = e.target.value;
                                return { ...item, options: nextOpts };
                              })
                            )
                          }
                          placeholder={`Opsi ${OPTION_LETTERS[oIdx]}`}
                          className="sg-bare-input h-7 flex-1 bg-transparent text-[12px]"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--acc)]/12 px-5 py-3.5 dark:border-white/10">
          <span className="text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
            Kunci hijau menandakan jawaban benar. Daftar TP &amp; bobot poin tersinkron otomatis ke asesmen dan rapor.
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={extracting || saving}
              onClick={onClose}
              className="sg-btn-secondary h-9 px-4 text-[12.5px] font-semibold"
            >
              Batal
            </button>
            {secondaryActionLabel && onConfirmSecondary && (
              <button
                type="button"
                disabled={extracting || saving || drafts.length === 0}
                onClick={() => void runAction(true)}
                className="sg-btn-soft inline-flex h-9 items-center gap-1.5 px-4 text-[12.5px] font-semibold whitespace-nowrap shrink-0 disabled:opacity-45"
              >
                <span>{secondaryActionLabel}</span>
              </button>
            )}
            <button
              type="button"
              disabled={extracting || saving || drafts.length === 0}
              onClick={() => void runAction(false)}
              className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-5 text-[12.5px] font-bold text-white whitespace-nowrap shrink-0 disabled:opacity-45"
            >
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
              <span>{saving ? 'Menyimpan...' : primaryActionLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
