import {
  AlertCircle,
  CheckCircle2,
  ClipboardPaste,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  Upload,
  X,
} from './icons/SolarIconFamily';
import { ChangeEvent, useMemo, useRef, useState } from 'react';
import { StudentRecord } from '../types';
import {
  AppliedImportPayload,
  ColumnMapping,
  ColumnRole,
  ParsedImportFile,
  buildMatchedRows,
  detectColumnMappings,
  downloadGradeTemplateXlsx,
  parseGradeImportFile,
  parsePastedGradeText,
} from '../utils/gradeImport';

interface GradeImportModalProps {
  open: boolean;
  className: string;
  subject: string;
  semester: string;
  students: StudentRecord[];
  sourceAppUrl: string;
  onChangeSourceAppUrl: (nextUrl: string) => void;
  onClose: () => void;
  onApply: (payload: AppliedImportPayload) => void;
}

type ImportTab = 'file' | 'paste' | 'template';

const ROLE_OPTIONS: Array<{ value: ColumnRole; label: string }> = [
  { value: 'ignore', label: 'Abaikan' },
  { value: 'name', label: 'Nama Murid' },
  { value: 'nisn', label: 'NISN' },
  { value: 'nis', label: 'NIS / NIPD' },
  { value: 'sh', label: 'Sumatif Harian' },
  { value: 'sas', label: 'SAS' },
  { value: 'tpAchieved', label: 'TP Tercapai' },
  { value: 'tpUnachieved', label: 'TP Belum Tercapai' },
];

export function GradeImportModal({
  open,
  className,
  subject,
  semester,
  students,
  sourceAppUrl,
  onChangeSourceAppUrl,
  onClose,
  onApply,
}: GradeImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [activeTab, setActiveTab] = useState<ImportTab>('file');
  const [parsedFile, setParsedFile] = useState<ParsedImportFile | null>(null);
  const [selectedSheetIdx, setSelectedSheetIdx] = useState<number>(0);
  const [pastedText, setPastedText] = useState<string>('');
  const [mappings, setMappings] = useState<ColumnMapping[]>([]);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [urlDraft, setUrlDraft] = useState<string>(sourceAppUrl);
  const [urlSavedMsg, setUrlSavedMsg] = useState<boolean>(false);

  const activeSheet = useMemo(() => {
    if (!parsedFile) return null;
    return parsedFile.sheets[selectedSheetIdx] || parsedFile.sheets[0] || null;
  }, [parsedFile, selectedSheetIdx]);

  const matchedRows = useMemo(() => {
    if (!activeSheet || mappings.length === 0) return [];
    return buildMatchedRows(activeSheet.rows, mappings, students);
  }, [activeSheet, mappings, students]);

  const stats = useMemo(() => {
    const matched = matchedRows.filter((r) => r.student !== null).length;
    const unmatched = matchedRows.length - matched;
    const shCols = mappings.filter((m) => m.role === 'sh');
    const hasSas = mappings.some((m) => m.role === 'sas');
    const hasTpAch = mappings.some((m) => m.role === 'tpAchieved');
    const hasTpUnach = mappings.some((m) => m.role === 'tpUnachieved');
    return { matched, unmatched, shCols, hasSas, hasTpAch, hasTpUnach };
  }, [matchedRows, mappings]);

  if (!open) return null;

  const resetParsed = () => {
    setParsedFile(null);
    setSelectedSheetIdx(0);
    setMappings([]);
    setErrorMsg(null);
  };

  const applyParsedTable = (file: ParsedImportFile, sheetIndex = 0) => {
    setParsedFile(file);
    setSelectedSheetIdx(sheetIndex);
    const sheet = file.sheets[sheetIndex];
    setMappings(sheet ? detectColumnMappings(sheet.headers) : []);
    setErrorMsg(null);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseGradeImportFile(file);
      applyParsedTable(parsed, 0);
    } catch (err) {
      resetParsed();
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleParsePaste = () => {
    if (!pastedText.trim()) {
      setErrorMsg('Tempelkan dulu baris tabel nilai dari Excel, Sheets, atau aplikasi asesmen.');
      return;
    }
    const table = parsePastedGradeText(pastedText, 'Data Tempel');
    if (table.headers.length === 0 || table.rows.length === 0) {
      setErrorMsg('Data belum terbaca sebagai tabel. Pastikan ada baris judul dan minimal 1 baris murid.');
      return;
    }
    applyParsedTable({ fileName: 'Data Tempel', sheets: [table] }, 0);
  };

  const handleRoleChange = (colIndex: number, role: ColumnRole) => {
    setMappings((prev) =>
      prev.map((m) => {
        if (m.index !== colIndex) {
          // Ensure single-column roles stay unique
          if (
            (role === 'name' ||
              role === 'nisn' ||
              role === 'nis' ||
              role === 'sas' ||
              role === 'tpAchieved' ||
              role === 'tpUnachieved') &&
            m.role === role
          ) {
            return { ...m, role: 'ignore' };
          }
          return m;
        }
        if (role === 'sh' && !m.shLabel) {
          const nextNum = prev.filter((item) => item.role === 'sh').length + 1;
          return {
            ...m,
            role,
            shLabel: `SH ${nextNum}`,
            tpLabel: m.header,
          };
        }
        return { ...m, role };
      })
    );
  };

  const handleConfirmImport = () => {
    if (!activeSheet || stats.matched === 0) return;

    const shColumns = stats.shCols.map((m, idx) => ({
      colIndex: m.index,
      label: m.shLabel?.trim() || `SH ${idx + 1}`,
      tpLabel: m.tpLabel?.trim() || m.header,
    }));

    const rows = matchedRows
      .filter((r) => r.student !== null)
      .map((r) => ({
        studentId: r.student!.id,
        shScoresByColIndex: r.shValues,
        sasScore: stats.hasSas ? r.sasValue : undefined,
        tpAchieved: stats.hasTpAch ? r.tpAchieved : undefined,
        tpUnachieved: stats.hasTpUnach ? r.tpUnachieved : undefined,
      }));

    onApply({
      mode: importMode,
      sourceLabel: parsedFile?.fileName || 'Aplikasi Asesmen',
      shColumns,
      includeSasFound: stats.hasSas,
      rows,
    });
    resetParsed();
    setPastedText('');
    onClose();
  };

  const handleSaveUrl = () => {
    const clean = urlDraft.trim();
    if (!clean) return;
    onChangeSourceAppUrl(clean);
    setUrlSavedMsg(true);
    window.setTimeout(() => setUrlSavedMsg(false), 2200);
  };

  const isValidHttpUrl = /^https?:\/\//i.test(sourceAppUrl.trim());

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5">
      <div className="sg-modal-backdrop absolute inset-0" onClick={onClose} />

      <div className="sg-glass-modal relative z-10 flex max-h-[90dvh] w-full max-w-4xl flex-col overflow-hidden rounded-[22px]">
        {/* Modal Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[var(--acc)]/12 px-5 py-4 dark:border-white/10">
          <div className="min-w-0">
            <h3 className="text-[16px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
              Impor Nilai dari Aplikasi Asesmen
            </h3>
            <p className="mt-0.5 text-[12px] text-[#587078] dark:text-[#98AEB6]">
              {className} · {subject} · Semester {semester} — nilai hasil impor tetap bisa diedit manual kapan saja.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--acc)]/15 bg-white/80 text-[#587078] transition-colors hover:bg-white hover:text-[#1B2B31] dark:border-white/12 dark:bg-white/10 dark:text-[#C8DCE2]"
          >
            <X className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--acc)]/10 px-5 py-2.5 dark:border-white/10">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-full bg-slate-200/70 p-1 dark:bg-white/[0.06]">
            <button
              type="button"
              onClick={() => {
                setActiveTab('file');
                setErrorMsg(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-all ${
                activeTab === 'file'
                  ? 'bg-white text-[#0B5962] shadow-sm dark:bg-[#1C323B] dark:text-[#7CE0EA]'
                  : 'text-[#4B636B] hover:bg-white/50 hover:text-[#1B2B31] dark:text-[#A4B9C1] dark:hover:bg-white/10'
              }`}
            >
              <Upload className="h-3.5 w-3.5" strokeWidth={1.8} />
              <span>Unggah File</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('paste');
                setErrorMsg(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-all ${
                activeTab === 'paste'
                  ? 'bg-white text-[#0B5962] shadow-sm dark:bg-[#1C323B] dark:text-[#7CE0EA]'
                  : 'text-[#4B636B] hover:bg-white/50 hover:text-[#1B2B31] dark:text-[#A4B9C1] dark:hover:bg-white/10'
              }`}
            >
              <ClipboardPaste className="h-3.5 w-3.5" strokeWidth={1.8} />
              <span>Tempel Tabel</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('template');
                setErrorMsg(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-all ${
                activeTab === 'template'
                  ? 'bg-white text-[#0B5962] shadow-sm dark:bg-[#1C323B] dark:text-[#7CE0EA]'
                  : 'text-[#4B636B] hover:bg-white/50 hover:text-[#1B2B31] dark:text-[#A4B9C1] dark:hover:bg-white/10'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" strokeWidth={1.8} />
              <span>Template &amp; Tautan</span>
            </button>
          </div>

          {isValidHttpUrl && (
            <a
              href={sourceAppUrl.trim()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--acc)]/25 bg-[var(--acc)]/10 px-3 py-1.5 text-[11.5px] font-semibold text-[#0B5962] transition-colors hover:bg-[var(--acc)]/16 dark:border-[var(--acc-dark)]/35 dark:bg-[var(--acc-dark)]/16 dark:text-[#7CE0EA]"
            >
              <span>Buka Aplikasi Asesmen</span>
              <ExternalLink className="h-3 w-3" strokeWidth={1.85} />
            </a>
          )}
        </div>

        {/* Modal Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {activeTab === 'file' && (
            <div className="space-y-3">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="flex cursor-pointer flex-col items-center justify-center rounded-[16px] border-2 border-dashed border-[var(--acc)]/30 bg-sky-50/75 px-5 py-7 text-center transition-colors hover:border-[var(--acc)]/55 hover:bg-sky-50 dark:border-[var(--acc-dark)]/35 dark:bg-[#162931] dark:hover:border-[#52C6D2]/60"
              >
                <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--acc)]/14 text-[var(--acc)] dark:bg-[var(--acc-dark)]/20 dark:text-[var(--acc-ink-dark)]">
                  <FileSpreadsheet className="h-5 w-5" strokeWidth={1.75} />
                </div>
                <p className="text-[13.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                  {parsedFile ? `File dimuat: ${parsedFile.fileName}` : 'Pilih file ekspor dari aplikasi asesmen'}
                </p>
                <p className="mt-1 text-[12px] text-[#587078] dark:text-[#98AEB6]">
                  Mendukung Excel (.xlsx, .xls), CSV (.csv), dan JSON (.json). Kolom SH, SAS, dan TP dideteksi otomatis.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv,.tsv,.txt,.json"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              {parsedFile && parsedFile.sheets.length > 1 && (
                <div className="flex flex-wrap items-center gap-2 text-[12px]">
                  <span className="font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                    Pilih Sheet:
                  </span>
                  <select
                    value={selectedSheetIdx}
                    onChange={(e) => {
                      const idx = Number(e.target.value);
                      applyParsedTable(parsedFile, idx);
                    }}
                    className="sg-input h-8 rounded-lg px-2.5 text-[12px] font-semibold"
                  >
                    {parsedFile.sheets.map((s, idx) => (
                      <option key={s.sheetName} value={idx}>
                        {s.sheetName} ({s.rows.length} baris)
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {activeTab === 'paste' && (
            <div className="space-y-2.5">
              <p className="text-[12px] text-[#456069] dark:text-[#A4B9C1]">
                Salin tabel nilai dari aplikasi asesmen, Excel, atau Google Sheets (termasuk baris judul kolom), lalu tempel di bawah ini.
              </p>
              <textarea
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                rows={5}
                placeholder={'Nama Murid\tSH 1\tSH 2\tSAS\tTP Tercapai\tTP Belum Tercapai\nADENA SASKIRANA ARUNDATI\t88\t90\t85\tTP 1, TP 2\t—'}
                className="sg-input w-full rounded-[12px] p-3 font-mono text-[11.5px] leading-relaxed"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleParsePaste}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--acc)] px-4 text-[12px] font-semibold text-white transition-colors hover:bg-[#0B5962]"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" strokeWidth={1.8} />
                  <span>Baca Tabel</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'template' && (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-[16px] border border-[var(--acc)]/16 bg-slate-50/90 p-4 dark:border-white/10 dark:bg-[#16272F]">
                <h4 className="text-[13.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Unduh Template Excel Kelas Ini
                </h4>
                <p className="mt-1 text-[12px] leading-relaxed text-[#587078] dark:text-[#98AEB6]">
                  Berisi daftar {students.length} murid {className} beserta kolom NISN, SH 1–3, SAS, TP Tercapai, dan TP Belum Tercapai yang langsung cocok dengan Daftar Nilai.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    downloadGradeTemplateXlsx({
                      className,
                      subject,
                      semester,
                      students,
                    })
                  }
                  className="mt-3.5 inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--acc)] px-4 text-[12px] font-semibold text-white transition-colors hover:bg-[#0B5962]"
                >
                  <Download className="h-3.5 w-3.5" strokeWidth={1.8} />
                  <span>Unduh Template .xlsx</span>
                </button>
              </div>

              <div className="rounded-[16px] border border-[var(--acc)]/16 bg-slate-50/90 p-4 dark:border-white/10 dark:bg-[#16272F]">
                <h4 className="text-[13.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Tautan Aplikasi Asesmen Anda
                </h4>
                <p className="mt-1 text-[12px] leading-relaxed text-[#587078] dark:text-[#98AEB6]">
                  Simpan alamat aplikasi asesmen Semester 1 agar mudah dibuka dari tombol di atas setiap kali ingin mengekspor nilai.
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <input
                    type="url"
                    value={urlDraft}
                    onChange={(e) => setUrlDraft(e.target.value)}
                    placeholder="https://ai.studio/apps/..."
                    className="sg-input h-9 flex-1 rounded-lg px-3 text-[12px]"
                  />
                  <button
                    type="button"
                    onClick={handleSaveUrl}
                    className="sg-btn-soft h-9 shrink-0 px-4 text-[12px] font-semibold"
                  >
                    Simpan
                  </button>
                </div>
                {urlSavedMsg && (
                  <p className="mt-1.5 text-[11.5px] font-medium text-emerald-700 dark:text-emerald-300">
                    Tautan berhasil disimpan.
                  </p>
                )}
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="flex items-start gap-2 rounded-[12px] border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-[12px] font-medium text-rose-700 dark:text-rose-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.8} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Column Mapping & Match Preview */}
          {activeSheet && activeTab !== 'template' && (
            <div className="space-y-4 border-t border-[var(--acc)]/12 pt-4 dark:border-white/10">
              {/* Summary Row */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-[12px]">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/14 px-2.5 py-1 font-semibold text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-200">
                    <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                    {stats.matched} murid cocok
                  </span>
                  {stats.unmatched > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/14 px-2.5 py-1 font-semibold text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                      {stats.unmatched} belum cocok
                    </span>
                  )}
                  <span className="rounded-full bg-sky-500/14 px-2.5 py-1 font-semibold text-sky-800 dark:bg-sky-400/20 dark:text-sky-200">
                    {stats.shCols.length} kolom SH
                  </span>
                  {stats.hasSas && (
                    <span className="rounded-full bg-indigo-500/14 px-2.5 py-1 font-semibold text-indigo-800 dark:bg-indigo-400/20 dark:text-indigo-200">
                      SAS terdeteksi
                    </span>
                  )}
                  {(stats.hasTpAch || stats.hasTpUnach) && (
                    <span className="rounded-full bg-[var(--acc)]/14 px-2.5 py-1 font-semibold text-[#0B5962] dark:bg-[var(--acc-dark)]/20 dark:text-[#7CE0EA]">
                      TP terdeteksi
                    </span>
                  )}
                </div>

                {/* Merge vs Replace Mode */}
                <div className="flex items-center gap-2 text-[12px]">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-[#334A52] dark:text-[#C8DCE2]">
                    <input
                      type="radio"
                      name="import-mode"
                      checked={importMode === 'merge'}
                      onChange={() => setImportMode('merge')}
                      className="accent-[var(--acc)]"
                    />
                    <span>Gabungkan</span>
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-[#334A52] dark:text-[#C8DCE2]">
                    <input
                      type="radio"
                      name="import-mode"
                      checked={importMode === 'replace'}
                      onChange={() => setImportMode('replace')}
                      className="accent-[var(--acc)]"
                    />
                    <span>Ganti Sheet Ini</span>
                  </label>
                </div>
              </div>

              {/* Column Mapper Grid */}
              <div className="space-y-2">
                <p className="text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Cocokkan Kolom Sumber
                </p>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {mappings.map((col) => (
                    <div
                      key={col.index}
                      className="flex flex-col gap-1.5 rounded-[11px] border border-[var(--acc)]/14 bg-slate-50/90 p-2.5 dark:border-white/10 dark:bg-[#172830]"
                    >
                      <span
                        title={col.header}
                        className="truncate text-[11.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]"
                      >
                        {col.header}
                      </span>
                      <select
                        value={col.role}
                        onChange={(e) => handleRoleChange(col.index, e.target.value as ColumnRole)}
                        className="sg-input h-8 rounded-lg px-2 text-[11.5px] font-medium"
                      >
                        {ROLE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* Preview Table */}
              <div className="space-y-1.5">
                <p className="text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Pratinjau Hasil Pencocokan ({Math.min(8, matchedRows.length)} dari {matchedRows.length} baris)
                </p>
                <div className="overflow-x-auto rounded-[16px] border border-[var(--acc)]/12 bg-white/95 dark:border-white/10 dark:bg-[#162126]/95">
                  <table className="sg-table-grid w-full min-w-[600px] text-left text-[11.5px]">
                    <thead>
                      <tr>
                        <th className="px-2.5 py-2">Nama di File</th>
                        <th className="px-2.5 py-2">Cocok ke Murid</th>
                        {stats.shCols.map((c) => (
                          <th key={c.index} className="px-2 py-2 text-center">
                            {c.shLabel || c.header}
                          </th>
                        ))}
                        {stats.hasSas && <th className="px-2 py-2 text-center">SAS</th>}
                        {stats.hasTpAch && <th className="px-2 py-2">TP Tercapai</th>}
                        {stats.hasTpUnach && <th className="px-2 py-2">TP Belum</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {matchedRows.slice(0, 8).map((r) => (
                        <tr key={r.rowIndex}>
                          <td className="px-2.5 py-1.5 text-[#334A52] dark:text-[#C8DCE2]">
                            {r.rawName || '—'}
                          </td>
                          <td className="px-2.5 py-1.5 font-semibold">
                            {r.student ? (
                              <span className="text-emerald-700 dark:text-emerald-300">
                                {r.student.name}
                              </span>
                            ) : (
                              <span className="text-rose-600 dark:text-rose-300">
                                Tidak ditemukan
                              </span>
                            )}
                          </td>
                          {stats.shCols.map((c) => (
                            <td key={c.index} className="px-2 py-1.5 text-center font-mono">
                              {r.shValues[c.index] || '—'}
                            </td>
                          ))}
                          {stats.hasSas && (
                            <td className="px-2 py-1.5 text-center font-mono">
                              {r.sasValue || '—'}
                            </td>
                          )}
                          {stats.hasTpAch && (
                            <td className="max-w-[140px] truncate px-2 py-1.5 text-[11px]">
                              {r.tpAchieved || '—'}
                            </td>
                          )}
                          {stats.hasTpUnach && (
                            <td className="max-w-[140px] truncate px-2 py-1.5 text-[11px]">
                              {r.tpUnachieved || '—'}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--acc)]/12 px-5 py-3.5 dark:border-white/10">
          <p className="text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
            {activeSheet && stats.matched > 0
              ? `Siap menerapkan nilai untuk ${stats.matched} murid ke ${className}.`
              : 'Pilih file atau tempel tabel untuk melihat pratinjau.'}
          </p>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="sg-btn-secondary h-9 px-4 text-[12.5px] font-semibold"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={!activeSheet || stats.matched === 0}
              onClick={handleConfirmImport}
              className="sg-glass-teal h-9 rounded-full px-5 text-[12.5px] font-semibold text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-45"
            >
              Terapkan ke Daftar Nilai
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
