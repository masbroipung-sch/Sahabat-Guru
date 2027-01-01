import {
  Check,
  ChevronRight,
  Download,
  FileText,
  Minus,
  Plus,
  Printer,
  SlidersHorizontal,
  X,
} from './icons/SolarIconFamily';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ExportDocumentPayload,
  exportStructuredDocxDocument,
  printStructuredPdfDocument,
} from '../utils/exportDoc';

interface DocumentPreviewState {
  payload: ExportDocumentPayload;
  format: 'pdf' | 'word';
}

interface DocumentPreviewContextValue {
  openPreview: (payload: ExportDocumentPayload, format?: 'pdf' | 'word') => void;
}

const DocumentPreviewContext = createContext<DocumentPreviewContextValue | null>(null);

export function useDocumentPreview(): DocumentPreviewContextValue {
  const ctx = useContext(DocumentPreviewContext);
  if (ctx) return ctx;
  return {
    openPreview: (payload, format = 'pdf') => {
      if (format === 'word') void exportStructuredDocxDocument(payload);
      else printStructuredPdfDocument(payload);
    },
  };
}

const STUDIO_INPUT =
  'w-full rounded-[10px] border-0 bg-[#F4F6F9] px-3.5 py-2.5 text-[13px] text-[#1B2B31] placeholder:text-[#94A3B8] transition-all hover:bg-[#EEF2F6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--acc)]/25 dark:bg-white/[0.06] dark:text-[#EAF2F4] dark:placeholder:text-[#64748B] dark:hover:bg-white/[0.09] dark:focus:bg-[#162228]';

const STUDIO_LABEL = 'mb-1.5 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#D9E7EC]';

export function DocumentPreviewProvider({
  children,
  defaultLogoLeftUrl,
  defaultLogoRightUrl,
}: {
  children: ReactNode;
  defaultLogoLeftUrl?: string;
  defaultLogoRightUrl?: string;
}) {
  const [state, setState] = useState<DocumentPreviewState | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Live Print Studio settings
  const [docTitle, setDocTitle] = useState('');
  const [docSubtitle, setDocSubtitle] = useState('');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [showKop, setShowKop] = useState(true);
  const [showLogos, setShowLogos] = useState(true);
  const [showSignature, setShowSignature] = useState(true);
  const [placeDate, setPlaceDate] = useState('');
  const [zoomPct, setZoomPct] = useState(100);

  const openPreview = useCallback(
    (payload: ExportDocumentPayload, format: 'pdf' | 'word' = 'pdf') => {
      setNotice(null);
      const mergedPayload: ExportDocumentPayload = {
        ...payload,
        logoLeftUrl: payload.logoLeftUrl || defaultLogoLeftUrl,
        logoRightUrl: payload.logoRightUrl || defaultLogoRightUrl,
      };
      setDocTitle(mergedPayload.title);
      setDocSubtitle(mergedPayload.subtitle || '');
      setOrientation(mergedPayload.orientation || 'portrait');
      setShowKop(true);
      setShowLogos(Boolean(mergedPayload.logoLeftUrl || mergedPayload.logoRightUrl));
      setShowSignature(Boolean(mergedPayload.signature));
      setPlaceDate(mergedPayload.signature?.rightPlaceDate || 'Batu, 2026');
      setZoomPct(100);
      setState({ payload: mergedPayload, format });
    },
    [defaultLogoLeftUrl, defaultLogoRightUrl]
  );

  useEffect(() => {
    if (!state) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setState(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state]);

  const effectivePayload = useMemo<ExportDocumentPayload | null>(() => {
    if (!state) return null;
    return {
      ...state.payload,
      title: docTitle.trim() || state.payload.title,
      subtitle: docSubtitle.trim() || undefined,
      orientation,
      kopTop: showKop ? state.payload.kopTop : undefined,
      kopSub: showKop ? state.payload.kopSub : undefined,
      logoLeftUrl: showKop && showLogos ? state.payload.logoLeftUrl : undefined,
      logoRightUrl: showKop && showLogos ? state.payload.logoRightUrl : undefined,
      signature:
        showSignature && state.payload.signature
          ? {
              ...state.payload.signature,
              rightPlaceDate: placeDate.trim() || state.payload.signature.rightPlaceDate,
            }
          : undefined,
    };
  }, [state, docTitle, docSubtitle, orientation, showKop, showLogos, showSignature, placeDate]);

  const handleDownload = async (target: 'pdf' | 'word') => {
    if (!effectivePayload) return;
    setDownloading(true);
    try {
      if (target === 'word') {
        await exportStructuredDocxDocument(effectivePayload);
        setNotice('Dokumen Word (.docx) berhasil diunduh.');
      } else {
        printStructuredPdfDocument(effectivePayload);
        setNotice('Pratinjau cetak PDF dibuka.');
      }
    } finally {
      setDownloading(false);
    }
  };

  return (
    <DocumentPreviewContext.Provider value={{ openPreview }}>
      {children}

      {state && effectivePayload && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-2.5 sm:p-5">
          <div
            className="sg-modal-backdrop absolute inset-0"
            onClick={() => setState(null)}
          />

          {/* Reference Split-Screen Studio Container */}
          <div className="relative z-10 flex h-[92dvh] w-full max-w-[1220px] flex-col overflow-hidden rounded-[24px] bg-white shadow-[0_28px_80px_-20px_rgba(15,23,42,0.28)] dark:bg-[#111B1F] dark:ring-1 dark:ring-white/10">
            {/* Minimal Top Step Bar */}
            <header className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-100 px-5 py-3.5 dark:border-white/[0.07] sm:px-7">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--acc)] text-white shadow-xs dark:bg-[var(--acc-dark)]">
                  <Printer className="h-4 w-4" strokeWidth={1.85} />
                </span>
                <span className="hidden text-[13px] font-bold tracking-[-0.01em] text-[#1B2B31] dark:text-[#EAF2F4] sm:inline whitespace-nowrap">
                  Pratinjau Cetak
                </span>
              </div>

              {/* Center Step Switcher (PDF / Word) */}
              <nav aria-label="Format ekspor dokumen" className="flex items-center gap-2 text-[12.5px] sm:gap-3">
                <button
                  type="button"
                  onClick={() => setState({ ...state, format: 'pdf' })}
                  className={`inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
                    state.format === 'pdf'
                      ? 'font-semibold text-[#1B2B31] dark:text-[#EAF2F4]'
                      : 'font-medium text-[#8B98A5] hover:text-[#334A52] dark:text-[#7E959E] dark:hover:text-[#EAF2F4]'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                      state.format === 'pdf'
                        ? 'bg-[var(--acc)] text-white dark:bg-[var(--acc-dark)]'
                        : 'bg-[#EEF2F6] text-[#64748B] dark:bg-white/10 dark:text-[#98AEB6]'
                    }`}
                  >
                    1
                  </span>
                  <span>PDF / Cetak</span>
                </button>

                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#CBD5E1] dark:text-white/20" />

                <button
                  type="button"
                  onClick={() => setState({ ...state, format: 'word' })}
                  className={`inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
                    state.format === 'word'
                      ? 'font-semibold text-[#1B2B31] dark:text-[#EAF2F4]'
                      : 'font-medium text-[#8B98A5] hover:text-[#334A52] dark:text-[#7E959E] dark:hover:text-[#EAF2F4]'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                      state.format === 'word'
                        ? 'bg-[var(--acc)] text-white dark:bg-[var(--acc-dark)]'
                        : 'bg-[#EEF2F6] text-[#64748B] dark:bg-white/10 dark:text-[#98AEB6]'
                    }`}
                  >
                    2
                  </span>
                  <span>Word (.docx)</span>
                </button>
              </nav>

              <button
                type="button"
                onClick={() => setState(null)}
                aria-label="Tutup pratinjau"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F4F6F9] text-[#587078] transition-colors hover:bg-[#E7ECF2] hover:text-[#1B2B31] dark:bg-white/[0.08] dark:text-[#98AEB6] dark:hover:bg-white/15 dark:hover:text-[#EAF2F4]"
              >
                <X className="h-4 w-4" strokeWidth={1.85} />
              </button>
            </header>

            {/* Split-Screen Body */}
            <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[400px_1fr]">
              {/* Left Pure White Settings Column */}
              <aside className="flex min-h-0 flex-col justify-between overflow-y-auto px-6 py-6 sm:px-8">
                <div className="space-y-5">
                  {/* Heading Lockup */}
                  <div className="border-b border-slate-100 pb-4 dark:border-white/[0.07]">
                    <SlidersHorizontal
                      className="mb-2.5 h-4.5 w-4.5 text-[#1B2B31] dark:text-[#EAF2F4]"
                      strokeWidth={1.8}
                    />
                    <h2 className="text-[20px] font-bold leading-snug tracking-[-0.025em] text-[#1B2B31] dark:text-[#EAF2F4]">
                      Pengaturan Dokumen
                    </h2>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-[#64748B] dark:text-[#90A6AF]">
                      Sesuaikan judul, tata letak kertas, kop surat, dan tanda tangan sebelum mencetak.
                    </p>
                  </div>

                  {/* Form Fields — Flat Filled Borderless Style */}
                  <div className="space-y-4">
                    <div>
                      <label htmlFor="doc-preview-title" className={STUDIO_LABEL}>
                        Judul Dokumen
                      </label>
                      <input
                        id="doc-preview-title"
                        type="text"
                        value={docTitle}
                        onChange={(e) => setDocTitle(e.target.value)}
                        placeholder="Masukkan judul dokumen"
                        className={STUDIO_INPUT}
                      />
                    </div>

                    <div>
                      <label htmlFor="doc-preview-subtitle" className={STUDIO_LABEL}>
                        Subjudul / Keterangan
                      </label>
                      <input
                        id="doc-preview-subtitle"
                        type="text"
                        value={docSubtitle}
                        onChange={(e) => setDocSubtitle(e.target.value)}
                        placeholder="Opsional: kelas, mata pelajaran, semester"
                        className={STUDIO_INPUT}
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <span className={STUDIO_LABEL}>Orientasi Kertas</span>
                        <div className="grid grid-cols-2 rounded-[10px] bg-[#F4F6F9] p-1 dark:bg-white/[0.06]">
                          <button
                            type="button"
                            onClick={() => setOrientation('portrait')}
                            className={`rounded-[7px] py-1.5 text-[11.5px] font-semibold transition-all whitespace-nowrap ${
                              orientation === 'portrait'
                                ? 'bg-white text-[var(--acc)] shadow-xs dark:bg-[#1E2E35] dark:text-[var(--acc-ink-dark)]'
                                : 'text-[#64748B] hover:text-[#1B2B31] dark:text-[#90A6AF]'
                            }`}
                          >
                            Potret
                          </button>
                          <button
                            type="button"
                            onClick={() => setOrientation('landscape')}
                            className={`rounded-[7px] py-1.5 text-[11.5px] font-semibold transition-all whitespace-nowrap ${
                              orientation === 'landscape'
                                ? 'bg-white text-[var(--acc)] shadow-xs dark:bg-[#1E2E35] dark:text-[var(--acc-ink-dark)]'
                                : 'text-[#64748B] hover:text-[#1B2B31] dark:text-[#90A6AF]'
                            }`}
                          >
                            Lanskap
                          </button>
                        </div>
                      </div>

                      <div>
                        <span className={STUDIO_LABEL}>Zoom Pratinjau</span>
                        <div className="flex h-[38px] items-center justify-between rounded-[10px] bg-[#F4F6F9] px-1.5 dark:bg-white/[0.06]">
                          <button
                            type="button"
                            onClick={() => setZoomPct((z) => Math.max(70, z - 10))}
                            aria-label="Perkecil pratinjau"
                            className="flex h-7 w-7 items-center justify-center rounded-[7px] text-[#456069] transition-colors hover:bg-white hover:text-[#1B2B31] dark:text-[#A4B9C1] dark:hover:bg-white/10"
                          >
                            <Minus className="h-3.5 w-3.5" strokeWidth={2} />
                          </button>
                          <span className="font-mono text-[12px] font-semibold tabular-nums text-[#1B2B31] dark:text-[#EAF2F4]">
                            {zoomPct}%
                          </span>
                          <button
                            type="button"
                            onClick={() => setZoomPct((z) => Math.min(120, z + 10))}
                            aria-label="Perbesar pratinjau"
                            className="flex h-7 w-7 items-center justify-center rounded-[7px] text-[#456069] transition-colors hover:bg-white hover:text-[#1B2B31] dark:text-[#A4B9C1] dark:hover:bg-white/10"
                          >
                            <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                          </button>
                        </div>
                      </div>
                    </div>

                    {state.payload.signature && (
                      <div>
                        <label htmlFor="doc-preview-date" className={STUDIO_LABEL}>
                          Tempat &amp; Tanggal Cetak
                        </label>
                        <input
                          id="doc-preview-date"
                          type="text"
                          value={placeDate}
                          onChange={(e) => setPlaceDate(e.target.value)}
                          placeholder="Batu, 28 Desember 2026"
                          className={STUDIO_INPUT}
                        />
                      </div>
                    )}

                    {/* Clean Toggle List */}
                    <div className="space-y-2 pt-1">
                      <span className={STUDIO_LABEL}>Komponen Halaman</span>
                      <div className="space-y-2">
                        <label className="flex cursor-pointer items-center justify-between rounded-[10px] bg-[#F4F6F9] px-3.5 py-2.5 text-[12.5px] font-medium text-[#1B2B31] transition-colors hover:bg-[#EEF2F6] dark:bg-white/[0.06] dark:text-[#EAF2F4]">
                          <span>Kop Surat Sekolah</span>
                          <input
                            type="checkbox"
                            checked={showKop}
                            onChange={(e) => setShowKop(e.target.checked)}
                            className="h-4 w-4 accent-[var(--acc)]"
                          />
                        </label>

                        {(state.payload.logoLeftUrl || state.payload.logoRightUrl) && (
                          <label
                            className={`flex cursor-pointer items-center justify-between rounded-[10px] bg-[#F4F6F9] px-3.5 py-2.5 text-[12.5px] font-medium text-[#1B2B31] transition-colors hover:bg-[#EEF2F6] dark:bg-white/[0.06] dark:text-[#EAF2F4] ${
                              !showKop ? 'opacity-50' : ''
                            }`}
                          >
                            <span>Logo Daerah &amp; Sekolah</span>
                            <input
                              type="checkbox"
                              disabled={!showKop}
                              checked={showLogos && showKop}
                              onChange={(e) => setShowLogos(e.target.checked)}
                              className="h-4 w-4 accent-[var(--acc)]"
                            />
                          </label>
                        )}

                        {state.payload.signature && (
                          <label className="flex cursor-pointer items-center justify-between rounded-[10px] bg-[#F4F6F9] px-3.5 py-2.5 text-[12.5px] font-medium text-[#1B2B31] transition-colors hover:bg-[#EEF2F6] dark:bg-white/[0.06] dark:text-[#EAF2F4]">
                            <span>Kolom Tanda Tangan</span>
                            <input
                              type="checkbox"
                              checked={showSignature}
                              onChange={(e) => setShowSignature(e.target.checked)}
                              className="h-4 w-4 accent-[var(--acc)]"
                            />
                          </label>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Action Block */}
                <div className="mt-6 space-y-2.5 border-t border-slate-100 pt-4 dark:border-white/[0.07]">
                  {notice && (
                    <div className="flex items-center gap-1.5 rounded-[10px] bg-emerald-50 px-3 py-2 text-[12px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                      <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} />
                      <span>{notice}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={downloading}
                      onClick={() => void handleDownload('word')}
                      className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[10px] bg-[#F4F6F9] px-3.5 text-[12.5px] font-semibold text-[#1B2B31] transition-colors hover:bg-[#E7ECF2] disabled:opacity-60 dark:bg-white/[0.08] dark:text-[#EAF2F4] dark:hover:bg-white/[0.14] whitespace-nowrap"
                    >
                      <FileText className="h-3.5 w-3.5" strokeWidth={1.8} />
                      <span>Unduh Word</span>
                    </button>
                    <button
                      type="button"
                      disabled={downloading}
                      onClick={() => void handleDownload('pdf')}
                      className="sg-glass-teal inline-flex h-10 flex-[1.35] items-center justify-center gap-1.5 rounded-[10px] px-4 text-[12.5px] font-semibold text-white transition-all hover:brightness-105 disabled:opacity-60 whitespace-nowrap"
                    >
                      {state.format === 'pdf' ? (
                        <Printer className="h-3.5 w-3.5" strokeWidth={1.8} />
                      ) : (
                        <Download className="h-3.5 w-3.5" strokeWidth={1.8} />
                      )}
                      <span>Unduh / Cetak PDF</span>
                    </button>
                  </div>
                </div>
              </aside>

              {/* Right Soft-Gray PREVIEW Stage */}
              <div className="flex min-h-0 flex-col bg-[#F5F7FA] p-4 dark:bg-[#0B1215] sm:p-6">
                <div className="mb-4 shrink-0 px-1">
                  <p className="text-[11px] font-bold tracking-[0.08em] text-[#1B2B31] dark:text-[#EAF2F4]">
                    PREVIEW
                  </p>
                  <p className="mt-0.5 text-[12px] text-[#64748B] dark:text-[#8CA3AC]">
                    Beginilah tampilan dokumen Anda saat dicetak ({orientation === 'landscape' ? 'A4 Lanskap' : 'A4 Potret'}).
                  </p>
                </div>

                <div className="flex-1 overflow-auto pb-4">
                  <div
                    style={{
                      transform: `scale(${zoomPct / 100})`,
                      transformOrigin: 'top center',
                    }}
                    className={`mx-auto rounded-[14px] bg-white px-7 py-8 text-[#102D29] shadow-[0_14px_40px_-18px_rgba(15,23,42,0.16)] transition-transform duration-150 sm:px-10 sm:py-10 ${
                      orientation === 'landscape' ? 'max-w-[760px]' : 'max-w-[620px]'
                    }`}
                  >
                    {/* KOP */}
                    {showKop && (
                      <div className="mb-5 flex items-center gap-3 border-b-[3px] border-double border-[#102D29] pb-3">
                        {effectivePayload.logoLeftUrl && (
                          <img
                            src={effectivePayload.logoLeftUrl}
                            alt="Logo Daerah"
                            className="h-12 w-12 shrink-0 object-contain"
                          />
                        )}
                        <div className="min-w-0 flex-1 text-center">
                          {effectivePayload.kopTop && (
                            <p className="text-[11px] font-bold tracking-[0.04em]">
                              {effectivePayload.kopTop}
                            </p>
                          )}
                          {effectivePayload.kopSub && (
                            <p className="text-[11px] font-bold tracking-[0.04em]">
                              {effectivePayload.kopSub}
                            </p>
                          )}
                          <p className="mt-0.5 text-[15px] font-extrabold uppercase tracking-[0.02em]">
                            {effectivePayload.schoolName}
                          </p>
                          <p className="mt-0.5 text-[10px] text-[#354E4B]">
                            {effectivePayload.schoolMeta}
                          </p>
                        </div>
                        {effectivePayload.logoRightUrl && (
                          <img
                            src={effectivePayload.logoRightUrl}
                            alt="Logo Sekolah"
                            className="h-12 w-12 shrink-0 object-contain"
                          />
                        )}
                      </div>
                    )}

                    {/* Title */}
                    <div className="mb-5 text-center">
                      <h4 className="text-[14px] font-bold uppercase tracking-[0.02em] text-[var(--acc)]">
                        {effectivePayload.title}
                      </h4>
                      {effectivePayload.subtitle && (
                        <p className="mt-1 text-[11px] text-[#405853]">
                          {effectivePayload.subtitle}
                        </p>
                      )}
                    </div>

                    {/* Sections */}
                    <div className="space-y-4 text-[11.5px] leading-[1.6]">
                      {effectivePayload.sections.map((s, idx) => (
                        <section key={idx}>
                          <h5 className="mb-1 border-b border-slate-200 pb-0.5 text-[11.5px] font-bold text-[#102D29]">
                            {s.heading}
                          </h5>
                          <p className="whitespace-pre-line text-[#243B38]">{s.body}</p>
                        </section>
                      ))}

                      {/* Tables */}
                      {effectivePayload.tables?.map((tb, tIdx) => (
                        <section key={tIdx} className="space-y-1.5">
                          {tb.caption && (
                            <h5 className="text-[11.5px] font-bold text-[#102D29]">
                              {tb.caption}
                            </h5>
                          )}
                          <div className="overflow-x-auto">
                            <table className="w-full border-collapse border border-slate-300 text-left text-[10.5px]">
                              <thead>
                                <tr className="bg-slate-100">
                                  {tb.headers.map((h, hIdx) => (
                                    <th
                                      key={hIdx}
                                      className="border border-slate-300 px-2 py-1.5 font-bold"
                                    >
                                      {h}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {tb.rows.map((row, rIdx) => (
                                  <tr key={rIdx}>
                                    {row.map((cell, cIdx) => (
                                      <td
                                        key={cIdx}
                                        className="whitespace-pre-line border border-slate-300 px-2 py-1.5 align-top"
                                      >
                                        {cell}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          {tb.note && (
                            <p className="text-[10px] italic text-[#405853]">{tb.note}</p>
                          )}
                        </section>
                      ))}

                      {/* Signature */}
                      {effectivePayload.signature && (
                        <div className="mt-8 grid grid-cols-2 gap-6 pt-3 text-[11px]">
                          <div>
                            <p>Mengetahui,</p>
                            <p>{effectivePayload.signature.leftRole},</p>
                            <div className="h-12" />
                            <p className="font-bold underline">
                              {effectivePayload.signature.leftName}
                            </p>
                            {effectivePayload.signature.leftNip && (
                              <p className="text-[10px]">
                                NIP {effectivePayload.signature.leftNip}
                              </p>
                            )}
                          </div>
                          <div>
                            <p>{effectivePayload.signature.rightPlaceDate || 'Batu, 2026'}</p>
                            <p>{effectivePayload.signature.rightRole},</p>
                            <div className="h-12" />
                            <p className="font-bold underline">
                              {effectivePayload.signature.rightName}
                            </p>
                            {effectivePayload.signature.rightNip && (
                              <p className="text-[10px]">
                                NIP {effectivePayload.signature.rightNip}
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </DocumentPreviewContext.Provider>
  );
}
