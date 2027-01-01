import {
  AlertTriangle,
  ArrowUpRight,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  History,
  Pencil,
  Plus,
  RotateCcw,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from './icons/SolarIconFamily';
import { useEffect, useMemo, useState } from 'react';
import {
  MODULE_REGULATION_MAPPINGS,
  REGULATION_DOMAIN_LABELS,
  REGULATION_LEVEL_META,
  REGULATION_MODULE_LABELS,
  REGULATION_STATUS_META,
  REQUIREMENT_LEVEL_META,
} from '../data/regulatoryKnowledgeBase';
import {
  RegulationDomain,
  RegulationModuleKey,
  RegulationRecord,
  RegulationStatus,
  RequirementLevel,
  Role,
} from '../types';
import { formatIsoDateId, getRegulationsForModule } from '../utils/regulatory';
import { UnderlineTabs } from './ScheduleShared';

interface PusatRegulasiViewProps {
  regulations: RegulationRecord[];
  role: Role;
  userName: string;
  initialModuleFilter?: RegulationModuleKey | 'semua';
  initialFocusId?: string | null;
  onClearFocus?: () => void;
  onSaveRegulation: (reg: RegulationRecord, isNew: boolean) => void;
  onVerifyRegulation: (id: string, note: string, verifiedBy: string, nextStatus: RegulationStatus) => void;
  onResetRegulations: () => void;
}

const DOMAIN_OPTIONS = Object.entries(REGULATION_DOMAIN_LABELS) as Array<[RegulationDomain, string]>;
const MODULE_OPTIONS = Object.entries(REGULATION_MODULE_LABELS) as Array<[RegulationModuleKey, string]>;
const STATUS_OPTIONS = Object.entries(REGULATION_STATUS_META) as Array<
  [RegulationStatus, (typeof REGULATION_STATUS_META)[RegulationStatus]]
>;
const REQUIREMENT_OPTIONS = Object.entries(REQUIREMENT_LEVEL_META) as Array<
  [RequirementLevel, (typeof REQUIREMENT_LEVEL_META)[RequirementLevel]]
>;

interface RegulationFormState {
  id?: string;
  title: string;
  number: string;
  year: string;
  issuingBody: string;
  enactedDate: string;
  effectiveDate: string;
  status: RegulationStatus;
  amendedBy: string;
  revokes: string;
  revokedBy: string;
  sourceName: string;
  sourceUrl: string;
  officialDocumentRef: string;
  domain: RegulationDomain;
  jenjangScope: string;
  kurikulumScope: string;
  articlesText: string;
  substanceSummary: string;
  transitionalNotes: string;
  requirementLevel: RequirementLevel;
  complianceNote: string;
  affectedModules: RegulationModuleKey[];
  verificationNote: string;
}

function emptyFormState(): RegulationFormState {
  return {
    title: '',
    number: '',
    year: '2026',
    issuingBody: '',
    enactedDate: '',
    effectiveDate: '',
    status: 'belum-terverifikasi',
    amendedBy: '',
    revokes: '',
    revokedBy: '',
    sourceName: '',
    sourceUrl: '',
    officialDocumentRef: '',
    domain: 'kalender-daerah',
    jenjangScope: 'Sesuai jenjang satuan pendidikan',
    kurikulumScope: '',
    articlesText: '',
    substanceSummary: '',
    transitionalNotes: '',
    requirementLevel: 'belum-terverifikasi',
    complianceNote: '',
    affectedModules: ['administrasi-sekolah'],
    verificationNote: 'Menunggu pengecekan dokumen sumber resmi.',
  };
}

function toFormState(reg: RegulationRecord): RegulationFormState {
  return {
    id: reg.id,
    title: reg.title,
    number: reg.number,
    year: String(reg.year),
    issuingBody: reg.issuingBody,
    enactedDate: reg.enactedDate || '',
    effectiveDate: reg.effectiveDate || '',
    status: reg.status,
    amendedBy: reg.amendedBy || '',
    revokes: reg.revokes || '',
    revokedBy: reg.revokedBy || '',
    sourceName: reg.sourceName,
    sourceUrl: reg.sourceUrl,
    officialDocumentRef: reg.officialDocumentRef,
    domain: reg.domain,
    jenjangScope: reg.jenjangScope,
    kurikulumScope: reg.kurikulumScope,
    articlesText: reg.articlesAndAnnexes.join('\n'),
    substanceSummary: reg.substanceSummary,
    transitionalNotes: reg.transitionalNotes || '',
    requirementLevel: reg.requirementLevel,
    complianceNote: reg.complianceNote,
    affectedModules: [...reg.affectedModules],
    verificationNote: reg.verificationNote,
  };
}

function isValidHttpUrl(url: string): boolean {
  if (!url.trim()) return true;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function PusatRegulasiView({
  regulations,
  role,
  userName,
  initialModuleFilter = 'semua',
  initialFocusId = null,
  onClearFocus,
  onSaveRegulation,
  onVerifyRegulation,
  onResetRegulations,
}: PusatRegulasiViewProps) {
  const canManage = role === 'operator' || role === 'kepsek';

  const [tab, setTab] = useState<'daftar' | 'pemetaan'>('daftar');
  const [search, setSearch] = useState('');
  const [domainFilter, setDomainFilter] = useState<RegulationDomain | 'semua'>('semua');
  const [statusFilter, setStatusFilter] = useState<RegulationStatus | 'semua'>('semua');
  const [moduleFilter, setModuleFilter] = useState<RegulationModuleKey | 'semua'>(
    initialModuleFilter
  );

  const [selectedRegId, setSelectedRegId] = useState<string | null>(initialFocusId);
  const [verifyNote, setVerifyNote] = useState('');
  const [verifyStatus, setVerifyStatus] = useState<RegulationStatus>('berlaku');
  const [verifySuccess, setVerifySuccess] = useState(false);

  const [editorOpen, setEditorOpen] = useState(false);
  const [form, setForm] = useState<RegulationFormState>(emptyFormState);
  const [formError, setFormError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setModuleFilter(initialModuleFilter);
    if (initialModuleFilter !== 'semua') {
      setTab('daftar');
    }
  }, [initialModuleFilter]);

  useEffect(() => {
    if (initialFocusId) {
      setSelectedRegId(initialFocusId);
      const found = regulations.find((r) => r.id === initialFocusId);
      if (found) {
        setVerifyStatus(found.status);
        setVerifyNote('');
      }
      onClearFocus?.();
    }
  }, [initialFocusId, regulations, onClearFocus]);

  const selectedReg = useMemo(
    () => regulations.find((r) => r.id === selectedRegId) || null,
    [regulations, selectedRegId]
  );

  const stats = useMemo(() => {
    const active = regulations.filter((r) => r.status === 'berlaku').length;
    const amended = regulations.filter((r) => r.status === 'diubah').length;
    const unverified = regulations.filter((r) => r.status === 'belum-terverifikasi').length;
    const revoked = regulations.filter((r) => r.status === 'dicabut').length;
    return { active, amended, unverified, revoked };
  }, [regulations]);

  const filteredRegulations = useMemo(() => {
    const q = search.trim().toLowerCase();
    const order: Record<RegulationStatus, number> = {
      berlaku: 0,
      diubah: 1,
      'belum-terverifikasi': 2,
      dicabut: 3,
    };

    return regulations
      .filter((reg) => {
        if (domainFilter !== 'semua' && reg.domain !== domainFilter) return false;
        if (statusFilter !== 'semua' && reg.status !== statusFilter) return false;
        if (moduleFilter !== 'semua' && !reg.affectedModules.includes(moduleFilter)) return false;
        if (!q) return true;
        const haystack = [
          reg.title,
          reg.number,
          String(reg.year),
          reg.issuingBody,
          reg.substanceSummary,
          reg.officialDocumentRef,
          REGULATION_DOMAIN_LABELS[reg.domain],
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => order[a.status] - order[b.status] || b.year - a.year);
  }, [regulations, search, domainFilter, statusFilter, moduleFilter]);

  const openDetail = (reg: RegulationRecord) => {
    setSelectedRegId(reg.id);
    setVerifyStatus(reg.status);
    setVerifyNote('');
    setVerifySuccess(false);
  };

  const openCreateEditor = () => {
    setForm(emptyFormState());
    setFormError('');
    setEditorOpen(true);
  };

  const openEditEditor = (reg: RegulationRecord) => {
    setForm(toFormState(reg));
    setFormError('');
    setSelectedRegId(null);
    setEditorOpen(true);
  };

  const toggleModuleInForm = (mod: RegulationModuleKey) => {
    setForm((prev) => {
      const exists = prev.affectedModules.includes(mod);
      return {
        ...prev,
        affectedModules: exists
          ? prev.affectedModules.filter((m) => m !== mod)
          : [...prev.affectedModules, mod],
      };
    });
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const title = form.title.trim();
    const number = form.number.trim();
    const issuingBody = form.issuingBody.trim();
    const yearNum = Number(form.year);

    if (!title || !number || !issuingBody || Number.isNaN(yearNum) || yearNum < 1945 || yearNum > 2100) {
      setFormError('Lengkapi Nama Peraturan, Nomor, Tahun (1945–2100), dan Instansi Penerbit.');
      return;
    }
    if (!isValidHttpUrl(form.sourceUrl)) {
      setFormError('Tautan sumber resmi harus diawali https:// atau http:// (atau kosongkan bila belum ada).');
      return;
    }
    if (form.affectedModules.length === 0) {
      setFormError('Pilih minimal satu modul aplikasi yang terdampak.');
      return;
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const isNew = !form.id;
    const existing = form.id ? regulations.find((r) => r.id === form.id) : undefined;
    const articles = form.articlesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const record: RegulationRecord = {
      id: form.id || `reg-custom-${Date.now()}`,
      title,
      number,
      year: yearNum,
      issuingBody,
      enactedDate: form.enactedDate.trim() || undefined,
      effectiveDate: form.effectiveDate.trim() || undefined,
      status: form.status,
      amendedBy: form.amendedBy.trim() || undefined,
      revokes: form.revokes.trim() || undefined,
      revokedBy: form.revokedBy.trim() || undefined,
      sourceName: form.sourceName.trim() || 'Sumber perlu dilengkapi',
      sourceUrl: form.sourceUrl.trim(),
      officialDocumentRef: form.officialDocumentRef.trim() || 'Belum dicantumkan',
      domain: form.domain,
      jenjangScope: form.jenjangScope.trim() || 'Sesuai satuan pendidikan',
      kurikulumScope: form.kurikulumScope.trim() || 'Belum dirinci',
      articlesAndAnnexes: articles.length > 0 ? articles : ['Belum dirinci'],
      substanceSummary: form.substanceSummary.trim() || 'Belum ada ringkasan substansi.',
      transitionalNotes: form.transitionalNotes.trim() || undefined,
      requirementLevel: form.requirementLevel,
      complianceNote:
        form.complianceNote.trim() ||
        'Periksa kembali naskah resmi sebelum dijadikan dasar klaim kepatuhan.',
      affectedModules: form.affectedModules,
      lastVerifiedAt:
        form.status === 'belum-terverifikasi'
          ? existing?.lastVerifiedAt
          : todayIso,
      verificationNote:
        form.verificationNote.trim() ||
        `Diperbarui oleh ${userName} pada ${formatIsoDateId(todayIso)}.`,
      history: [
        {
          date: todayIso,
          summary: isNew
            ? `Entri regulasi ditambahkan oleh ${userName}.`
            : `Entri regulasi diperbarui oleh ${userName}.`,
          verifiedBy: userName,
          statusAfter: form.status,
        },
        ...(existing?.history || []),
      ],
    };

    onSaveRegulation(record, isNew);
    setEditorOpen(false);
    setSelectedRegId(record.id);
    setVerifyStatus(record.status);
  };

  const handleConfirmVerify = () => {
    if (!selectedReg) return;
    const note =
      verifyNote.trim() ||
      `Pemeriksaan berkala dicatat oleh ${userName} dengan status ${REGULATION_STATUS_META[verifyStatus].label}.`;
    onVerifyRegulation(selectedReg.id, note, userName, verifyStatus);
    setVerifyNote('');
    setVerifySuccess(true);
    setTimeout(() => setVerifySuccess(false), 2400);
  };

  return (
    <div className="space-y-5">
      {/* Hero / Foundation Banner */}
      <section className="sg-glass-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 max-w-3xl">
            <h2 className="text-[19px] font-bold tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4] sm:text-[21px]">
              Pusat Regulasi Pendidikan Indonesia
            </h2>
            <p className="mt-1 text-[13px] text-[#587078] dark:text-[#98AEB6]">
              Rujukan regulasi pendidikan nasional sebagai dasar alur kerja aplikasi dan asisten AI.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={openCreateEditor}
                  className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-white"
                >
                  <Plus className="h-4 w-4" strokeWidth={1.75} />
                  Tambah Regulasi
                </button>
                {confirmReset ? (
                  <div className="sg-glass-colored inline-flex items-center gap-1.5 rounded-full border-indigo-500/30 bg-indigo-500/14 px-3 py-1 text-[12px] text-indigo-800 dark:text-indigo-200">
                    <span>Reset data awal?</span>
                    <button
                      type="button"
                      onClick={() => {
                        onResetRegulations();
                        setConfirmReset(false);
                      }}
                      className="sg-glass-teal rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold text-white"
                    >
                      Ya
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="rounded-full px-2 py-0.5 text-[11.5px] font-semibold hover:bg-black/5 dark:hover:bg-white/10"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="sg-btn-secondary inline-flex h-9 items-center gap-1.5 px-3.5 text-[12.5px] font-semibold"
                    title="Kembalikan daftar regulasi ke basis awal terverifikasi"
                  >
                    <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.65} />
                    Reset Awal
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {/* Honest Scope Banner */}
      <div className="sg-glass-colored flex items-center gap-2 rounded-2xl border-indigo-500/30 bg-indigo-500/12 px-3.5 py-2 text-[12px] text-indigo-900 dark:border-indigo-400/25 dark:bg-indigo-400/15 dark:text-indigo-100">
        <ShieldAlert className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-300" strokeWidth={1.65} />
        <p>
          Daftar ini tersimpan lokal; lakukan verifikasi berkala terhadap SK Kalender Pendidikan Daerah terbaru.
        </p>
      </div>

      {/* KPI Cards (Simple Beranda Style) */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="sg-glass-card flex items-center gap-3.5 rounded-[16px] p-4">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100/80 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
            <ShieldCheck className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <p className="text-[11.5px] font-medium leading-snug text-[#587078] dark:text-[#98AEB6]">
              Berlaku Aktif
            </p>
            <p className="mt-1 text-[20px] font-bold leading-none tabular-nums tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
              {stats.active}
            </p>
            <p className="mt-1.5 truncate text-[11px] font-medium text-[#587078] dark:text-[#98AEB6]">
              Siap dijadikan acuan
            </p>
          </div>
        </div>

        <div className="sg-glass-card flex items-center gap-3.5 rounded-[16px] p-4">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-100/80 text-[var(--acc)] dark:bg-[var(--acc-dark)]/20 dark:text-[var(--acc-ink-dark)]">
            <Clock className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <p className="text-[11.5px] font-medium leading-snug text-[#587078] dark:text-[#98AEB6]">
              Berlaku (Diubah)
            </p>
            <p className="mt-1 text-[20px] font-bold leading-none tabular-nums tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
              {stats.amended}
            </p>
            <p className="mt-1.5 truncate text-[11px] font-medium text-[#587078] dark:text-[#98AEB6]">
              Ikuti pembaruan
            </p>
          </div>
        </div>

        <div className="sg-glass-card flex items-center gap-3.5 rounded-[16px] p-4">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100/80 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
            <AlertTriangle className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <p className="text-[11.5px] font-medium leading-snug text-[#587078] dark:text-[#98AEB6]">
              Belum Terverifikasi
            </p>
            <p className="mt-1 text-[20px] font-bold leading-none tabular-nums tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
              {stats.unverified}
            </p>
            <p className="mt-1.5 truncate text-[11px] font-medium text-indigo-700 dark:text-indigo-300">
              Menunggu verifikasi
            </p>
          </div>
        </div>

        <div className="sg-glass-card flex items-center gap-3.5 rounded-[16px] p-4">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100/80 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
            <History className="h-4 w-4" strokeWidth={1.75} />
          </span>
          <div className="min-w-0">
            <p className="text-[11.5px] font-medium leading-snug text-[#587078] dark:text-[#98AEB6]">
              Arsip Dicabut
            </p>
            <p className="mt-1 text-[20px] font-bold leading-none tabular-nums tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
              {stats.revoked}
            </p>
            <p className="mt-1.5 truncate text-[11px] font-medium text-[#587078] dark:text-[#98AEB6]">
              Jejak historis
            </p>
          </div>
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <UnderlineTabs
          activeId={tab}
          onChange={setTab}
          tabs={[
            { id: 'daftar', label: 'Daftar Regulasi', count: regulations.length },
            { id: 'pemetaan', label: 'Pemetaan 9 Modul' },
          ]}
        />

        {!canManage && (
          <p className="text-[12px] text-[#587078] dark:text-[#98AEB6]">
            Mode baca untuk peran Guru — penambahan dan verifikasi regulasi dikelola oleh Operator
            atau Kepala Sekolah.
          </p>
        )}
      </div>

      {/* TAB 1: DAFTAR REGULASI */}
      {tab === 'daftar' && (
        <div className="space-y-4">
          {/* Search & Filters */}
          <div className="sg-glass-card rounded-2xl p-3.5 sm:p-4">
            <div className="grid gap-2.5 md:grid-cols-12">
              <div className="relative md:col-span-5">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#587078] dark:text-[#98AEB6]"
                  strokeWidth={1.65}
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nomor, tahun, topik, atau instansi..."
                  className="sg-input min-h-[42px] w-full rounded-[11px] pl-9 pr-3 text-[13.5px]"
                />
              </div>

              <select
                value={domainFilter}
                onChange={(e) => setDomainFilter(e.target.value as RegulationDomain | 'semua')}
                aria-label="Filter bidang regulasi"
                className="sg-input min-h-[42px] rounded-[11px] px-3 text-[13px] md:col-span-2"
              >
                <option value="semua">Semua Bidang</option>
                {DOMAIN_OPTIONS.map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as RegulationStatus | 'semua')}
                aria-label="Filter status keberlakuan"
                className="sg-input min-h-[42px] rounded-[11px] px-3 text-[13px] md:col-span-2"
              >
                <option value="semua">Semua Status</option>
                {STATUS_OPTIONS.map(([val, meta]) => (
                  <option key={val} value={val}>
                    {meta.label}
                  </option>
                ))}
              </select>

              <select
                value={moduleFilter}
                onChange={(e) => setModuleFilter(e.target.value as RegulationModuleKey | 'semua')}
                aria-label="Filter modul terdampak"
                className="sg-input min-h-[42px] rounded-[11px] px-3 text-[13px] md:col-span-3"
              >
                <option value="semua">Semua Modul (9 Modul)</option>
                {MODULE_OPTIONS.map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* List */}
          {filteredRegulations.length === 0 ? (
            <div className="sg-glass-card rounded-2xl px-5 py-10 text-center">
              <p className="text-[14px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                Tidak ada regulasi yang cocok dengan filter ini.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setDomainFilter('semua');
                  setStatusFilter('semua');
                  setModuleFilter('semua');
                }}
                className="sg-btn-soft mt-3 inline-flex h-9 items-center px-4 text-[12.5px] font-semibold"
              >
                Tampilkan semua regulasi
              </button>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {filteredRegulations.map((reg) => {
                const st = REGULATION_STATUS_META[reg.status];
                const req = REQUIREMENT_LEVEL_META[reg.requirementLevel];
                return (
                  <article
                    key={reg.id}
                    className={`sg-glass-card flex flex-col justify-between rounded-2xl p-4 ${
                      reg.status === 'dicabut' ? 'opacity-85' : ''
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {reg.regulationLevel && (
                          <span
                            className="rounded-lg border px-2 py-0.5 text-[11px] font-semibold backdrop-blur-sm"
                            style={{
                              color: REGULATION_LEVEL_META[reg.regulationLevel].textColor,
                              backgroundColor: REGULATION_LEVEL_META[reg.regulationLevel].bgColor,
                              borderColor: REGULATION_LEVEL_META[reg.regulationLevel].borderColor,
                            }}
                          >
                            {REGULATION_LEVEL_META[reg.regulationLevel].shortLabel}
                          </span>
                        )}
                        <span
                          className="inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] font-semibold backdrop-blur-sm"
                          style={{
                            color: st.textColor,
                            backgroundColor: st.bgColor,
                            borderColor: st.borderColor,
                          }}
                        >
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: st.dotColor }}
                          />
                          {st.label}
                        </span>
                        <span
                          className="rounded-lg border px-2 py-0.5 text-[11px] font-semibold backdrop-blur-sm"
                          style={{
                            color: req.textColor,
                            backgroundColor: req.bgColor,
                            borderColor: req.borderColor,
                          }}
                        >
                          {req.shortLabel}
                        </span>
                        <span className="text-[11px] font-medium text-[#587078] dark:text-[#98AEB6]">
                          · {REGULATION_DOMAIN_LABELS[reg.domain]}
                        </span>
                      </div>

                      <h3 className="mt-2.5 text-[15px] font-bold leading-snug text-[#1B2B31] dark:text-[#EAF2F4]">
                        {reg.number} Tahun {reg.year}
                      </h3>
                      <p className="mt-0.5 text-[13px] font-medium leading-snug text-[#2B3D4E] dark:text-[#C8DCE2]">
                        {reg.title}
                      </p>
                      <p className="mt-2 line-clamp-2 text-[12.5px] leading-relaxed text-[#587078] dark:text-[#98AEB6]">
                        {reg.substanceSummary}
                      </p>

                      {reg.status === 'diubah' && reg.amendedBy && (
                        <p className="sg-glass-colored mt-2 rounded-[9px] bg-cyan-500/12 px-2.5 py-1.5 text-[11.5px] text-[var(--acc)] dark:bg-cyan-400/15 dark:text-[#67E8F9]">
                          Diubah oleh <strong>{reg.amendedBy}</strong>.
                        </p>
                      )}
                      {reg.status === 'dicabut' && reg.revokedBy && (
                        <p className="sg-glass-danger mt-2 rounded-[9px] px-2.5 py-1.5 text-[11.5px] text-rose-700 dark:text-rose-200">
                          Dicabut oleh <strong>{reg.revokedBy}</strong>.
                        </p>
                      )}
                      {reg.status === 'belum-terverifikasi' && (
                        <p className="sg-glass-colored mt-2 rounded-[9px] bg-indigo-500/14 px-2.5 py-1.5 text-[11.5px] text-indigo-800 dark:bg-indigo-400/16 dark:text-indigo-200">
                          Belum terverifikasi — jangan dijadikan klaim kepatuhan otomatis.
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/60 pt-3 dark:border-white/10">
                      <div className="min-w-0 text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
                        <span className="font-medium text-[#2B3D4E] dark:text-[#C8DCE2]">
                          {reg.issuingBody}
                        </span>
                        <span className="mx-1.5">·</span>
                        <span>
                          {reg.lastVerifiedAt
                            ? `Cek ${formatIsoDateId(reg.lastVerifiedAt)}`
                            : 'Belum dicek'}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {reg.sourceUrl && (
                          <a
                            href={reg.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="sg-btn-secondary inline-flex h-8 items-center gap-1 px-3 text-[11.5px] font-semibold"
                          >
                            Sumber
                            <ExternalLink className="h-3 w-3" strokeWidth={1.65} />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => openDetail(reg)}
                          className="sg-btn-soft inline-flex h-8 items-center gap-1 px-3 text-[11.5px] font-semibold"
                        >
                          Detail
                          <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.65} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PEMETAAN 9 MODUL */}
      {tab === 'pemetaan' && (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {MODULE_REGULATION_MAPPINGS.map((mapping) => {
            const linkedRegs = getRegulationsForModule(mapping.key, regulations);
            const activeCount = linkedRegs.filter(
              (r) => r.status === 'berlaku' || r.status === 'diubah'
            ).length;
            const unverifiedCount = linkedRegs.filter(
              (r) => r.status === 'belum-terverifikasi'
            ).length;

            return (
              <div
                key={mapping.key}
                className="sg-glass-card flex flex-col justify-between rounded-2xl p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[14.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                      {mapping.label}
                    </h3>
                    <span className="shrink-0 rounded-lg border border-white/80 bg-white/65 px-2 py-0.5 text-[11px] font-semibold text-[#2B3D4E] backdrop-blur-sm dark:border-white/10 dark:bg-white/[0.06] dark:text-[#C8DCE2]">
                      {activeCount} aktif
                      {unverifiedCount > 0 ? ` · ${unverifiedCount} belum cek` : ''}
                    </span>
                  </div>
                  <p className="mt-1 text-[12px] text-[#587078] dark:text-[#98AEB6]">
                    {mapping.description}
                  </p>

                  <div className="mt-3 space-y-2 text-[12px] leading-relaxed">
                    <div className="sg-glass-colored rounded-[10px] bg-emerald-500/12 p-2.5 dark:bg-emerald-400/12">
                      <p className="font-bold text-emerald-800 dark:text-emerald-300">
                        Wajib / Substansi
                      </p>
                      <p className="mt-0.5 text-[#1B2B31] dark:text-[#D5EAE2]">
                        {mapping.mandatoryScope}
                      </p>
                    </div>
                    <div className="sg-glass-colored rounded-[10px] bg-indigo-500/12 p-2.5 dark:bg-indigo-400/14">
                      <p className="font-bold text-indigo-800 dark:text-indigo-300">
                        Praktik Baik / Opsional
                      </p>
                      <p className="mt-0.5 text-indigo-950 dark:text-indigo-100">
                        {mapping.optionalScope}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/60 pt-3 dark:border-white/10">
                  <div className="flex flex-wrap gap-1">
                    {linkedRegs.slice(0, 2).map((reg) => (
                      <button
                        key={reg.id}
                        type="button"
                        onClick={() => openDetail(reg)}
                        className="sg-btn-secondary px-2.5 py-0.5 text-[11px] font-semibold"
                      >
                        {reg.number} Th {reg.year}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setModuleFilter(mapping.key);
                      setTab('daftar');
                    }}
                    className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[var(--acc)] hover:underline dark:text-[#37B7C5]"
                  >
                    Lihat semua
                    <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.65} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* DETAIL MODAL */}
      {selectedReg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
          <div
            className="sg-modal-backdrop absolute inset-0"
            onClick={() => setSelectedRegId(null)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Detail ${selectedReg.number} Tahun ${selectedReg.year}`}
            className="sg-glass-modal relative z-10 flex max-h-[calc(100dvh-1.5rem)] w-full max-w-[680px] flex-col overflow-hidden rounded-[20px] border border-white/85 dark:border-white/15"
          >
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-white/60 bg-white/55 px-4 py-3.5 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04] sm:px-5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] font-semibold backdrop-blur-sm"
                    style={{
                      color: REGULATION_STATUS_META[selectedReg.status].textColor,
                      backgroundColor: REGULATION_STATUS_META[selectedReg.status].bgColor,
                      borderColor: REGULATION_STATUS_META[selectedReg.status].borderColor,
                    }}
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{
                        backgroundColor: REGULATION_STATUS_META[selectedReg.status].dotColor,
                      }}
                    />
                    {REGULATION_STATUS_META[selectedReg.status].label}
                  </span>
                  <span
                    className="rounded-lg border px-2 py-0.5 text-[11px] font-semibold backdrop-blur-sm"
                    style={{
                      color: REQUIREMENT_LEVEL_META[selectedReg.requirementLevel].textColor,
                      backgroundColor: REQUIREMENT_LEVEL_META[selectedReg.requirementLevel].bgColor,
                      borderColor: REQUIREMENT_LEVEL_META[selectedReg.requirementLevel].borderColor,
                    }}
                  >
                    {REQUIREMENT_LEVEL_META[selectedReg.requirementLevel].label}
                  </span>
                </div>
                <h3 className="mt-2 text-[17px] font-bold leading-snug text-[#1B2B31] dark:text-[#EAF2F4]">
                  {selectedReg.number} Tahun {selectedReg.year}
                </h3>
                <p className="text-[13px] font-medium text-[#2B3D4E] dark:text-[#C8DCE2]">
                  {selectedReg.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRegId(null)}
                aria-label="Tutup detail regulasi"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#587078] transition-all hover:bg-white/80 hover:text-[var(--acc)] dark:text-[#98AEB6] dark:hover:bg-white/10 dark:hover:text-[var(--acc-ink-dark)]"
              >
                <X className="h-4 w-4" strokeWidth={1.65} />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
              {/* Key Metadata */}
              <div className="grid gap-2.5 rounded-xl border border-white/80 bg-white/58 p-3.5 text-[12.5px] backdrop-blur-sm dark:border-white/10 dark:bg-white/[0.04] sm:grid-cols-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#587078] dark:text-[#98AEB6]">
                    Instansi Penerbit
                  </span>
                  <p className="mt-0.5 font-medium text-[#1B2B31] dark:text-[#EAF2F4]">
                    {selectedReg.issuingBody}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#587078] dark:text-[#98AEB6]">
                    Referensi Dokumen Resmi
                  </span>
                  <p className="mt-0.5 font-medium text-[#1B2B31] dark:text-[#EAF2F4]">
                    {selectedReg.officialDocumentRef}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#587078] dark:text-[#98AEB6]">
                    Tanggal Penetapan / Pemberlakuan
                  </span>
                  <p className="mt-0.5 font-medium text-[#1B2B31] dark:text-[#EAF2F4]">
                    {formatIsoDateId(selectedReg.enactedDate)} /{' '}
                    {formatIsoDateId(selectedReg.effectiveDate)}
                  </p>
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#587078] dark:text-[#98AEB6]">
                    Jenjang &amp; Kurikulum
                  </span>
                  <p className="mt-0.5 font-medium text-[#1B2B31] dark:text-[#EAF2F4]">
                    {selectedReg.jenjangScope}
                  </p>
                  <p className="text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
                    {selectedReg.kurikulumScope}
                  </p>
                </div>
              </div>

              {/* Official Source Link */}
              <div className="flex flex-col gap-2 rounded-xl border border-white/80 bg-white/58 px-3.5 py-3 backdrop-blur-sm dark:border-white/10 dark:bg-white/[0.04] sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#587078] dark:text-[#98AEB6]">
                    Sumber Resmi
                  </p>
                  <p className="truncate text-[13px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    {selectedReg.sourceName}
                  </p>
                </div>
                {selectedReg.sourceUrl ? (
                  <a
                    href={selectedReg.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="sg-glass-teal inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-[12px] font-semibold text-white"
                  >
                    Buka Portal Resmi
                    <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.65} />
                  </a>
                ) : (
                  <span className="sg-glass-colored inline-flex items-center gap-1 rounded-lg bg-indigo-500/14 px-2.5 py-1 text-[11.5px] font-semibold text-indigo-800 dark:bg-indigo-400/16 dark:text-indigo-200">
                    Belum ada tautan resmi
                  </span>
                )}
              </div>

              {/* Substance & Articles */}
              <div className="space-y-2">
                <h4 className="text-[12.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Ringkasan Substansi
                </h4>
                <p className="text-[13px] leading-relaxed text-[#2B3D4E] dark:text-[#C8DCE2]">
                  {selectedReg.substanceSummary}
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="text-[12.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Pasal, Ketentuan &amp; Lampiran Terkait
                </h4>
                <ul className="list-disc space-y-1 pl-5 text-[12.5px] leading-relaxed text-[#2B3D4E] dark:text-[#C8DCE2]">
                  {selectedReg.articlesAndAnnexes.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>

              {/* Compliance & Transition Notes */}
              <div className="sg-glass-colored rounded-xl bg-emerald-500/12 p-3.5 text-[12.5px] leading-relaxed text-[#1B2B31] dark:bg-emerald-400/12 dark:text-[#D5EAE2]">
                <p className="mb-1 font-bold text-emerald-800 dark:text-emerald-300">
                  Catatan Kepatuhan (Wajib vs Opsional)
                </p>
                <p>{selectedReg.complianceNote}</p>
              </div>

              {(selectedReg.transitionalNotes || selectedReg.amendedBy || selectedReg.revokedBy || selectedReg.revokes) && (
                <div className="sg-glass-colored rounded-xl bg-indigo-500/12 p-3.5 text-[12.5px] leading-relaxed text-indigo-900 dark:bg-indigo-400/14 dark:text-indigo-100">
                  <p className="mb-1 font-bold">Catatan Perubahan &amp; Peralihan</p>
                  {selectedReg.revokes && (
                    <p>
                      Mencabut: <strong>{selectedReg.revokes}</strong>.
                    </p>
                  )}
                  {selectedReg.amendedBy && (
                    <p>
                      Diubah oleh: <strong>{selectedReg.amendedBy}</strong>.
                    </p>
                  )}
                  {selectedReg.revokedBy && (
                    <p>
                      Dicabut oleh: <strong>{selectedReg.revokedBy}</strong>.
                    </p>
                  )}
                  {selectedReg.transitionalNotes && (
                    <p className="mt-1">{selectedReg.transitionalNotes}</p>
                  )}
                </div>
              )}

              {/* Affected Modules */}
              <div>
                <h4 className="mb-1.5 text-[12.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Modul Aplikasi Terdampak
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {selectedReg.affectedModules.map((modKey) => (
                    <span
                      key={modKey}
                      className="rounded-lg border border-white/80 bg-white/65 px-2.5 py-1 text-[11.5px] font-semibold text-[#1B2B31] backdrop-blur-sm dark:border-white/10 dark:bg-white/[0.06] dark:text-[#EAF2F4]"
                    >
                      {REGULATION_MODULE_LABELS[modKey]}
                    </span>
                  ))}
                </div>
              </div>

              {/* Verification History */}
              <div className="rounded-xl border border-white/80 bg-white/58 p-3.5 backdrop-blur-sm dark:border-white/10 dark:bg-white/[0.04]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="flex items-center gap-1.5 text-[12.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                    <History className="h-3.5 w-3.5 text-[var(--acc)] dark:text-[#37B7C5]" strokeWidth={1.65} />
                    Riwayat Verifikasi &amp; Pembaruan
                  </h4>
                  <span className="text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
                    Terakhir:{' '}
                    {selectedReg.lastVerifiedAt
                      ? formatIsoDateId(selectedReg.lastVerifiedAt)
                      : 'Belum terverifikasi'}
                  </span>
                </div>
                <p className="mt-1 text-[12px] text-[#587078] dark:text-[#98AEB6]">
                  {selectedReg.verificationNote}
                </p>
                <div className="mt-3 space-y-2 border-t border-white/60 pt-2.5 dark:border-white/10">
                  {selectedReg.history.map((rev, idx) => (
                    <div
                      key={`${rev.date}-${idx}`}
                      className="flex flex-col gap-0.5 text-[12px] sm:flex-row sm:items-center sm:justify-between"
                    >
                      <span className="text-[#2B3D4E] dark:text-[#C8DCE2]">
                        <strong className="text-[#1B2B31] dark:text-[#EAF2F4]">
                          {formatIsoDateId(rev.date)}
                        </strong>{' '}
                        — {rev.summary}
                      </span>
                      <span className="shrink-0 text-[11px] font-medium text-[#587078] dark:text-[#98AEB6]">
                        {rev.verifiedBy}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Quick verify action for Operator/Kepsek */}
                {canManage && (
                  <div className="mt-4 space-y-2.5 border-t border-white/60 pt-3.5 dark:border-white/10">
                    <p className="text-[12px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                      Catat Verifikasi Baru
                    </p>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <select
                        value={verifyStatus}
                        onChange={(e) => setVerifyStatus(e.target.value as RegulationStatus)}
                        className="sg-input min-h-[38px] rounded-[9px] px-2.5 text-[12.5px]"
                      >
                        {STATUS_OPTIONS.map(([val, meta]) => (
                          <option key={val} value={val}>
                            {meta.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={verifyNote}
                        onChange={(e) => setVerifyNote(e.target.value)}
                        placeholder="Catatan hasil pengecekan JDIH / SK..."
                        className="sg-input min-h-[38px] rounded-[9px] px-3 text-[12.5px] sm:col-span-2"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleConfirmVerify}
                        className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-semibold text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.65} />
                        Simpan Log Verifikasi
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditEditor(selectedReg)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/80 bg-white/75 px-3.5 text-[12.5px] font-semibold text-[#1B2B31] backdrop-blur-md transition-all hover:bg-white hover:text-[var(--acc)] dark:border-white/12 dark:bg-white/[0.06] dark:text-[#EAF2F4] dark:hover:bg-white/12 dark:hover:text-[var(--acc-ink-dark)]"
                      >
                        <Pencil className="h-3.5 w-3.5" strokeWidth={1.65} />
                        Edit Lengkap
                      </button>
                      {verifySuccess && (
                        <span className="text-[12px] font-semibold text-[var(--acc)] dark:text-[#37B7C5]">
                          Verifikasi berhasil dicatat.
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ADD / EDIT MODAL */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5">
          <div
            className="sg-modal-backdrop absolute inset-0"
            onClick={() => setEditorOpen(false)}
          />
          <form
            onSubmit={handleSubmitForm}
            className="sg-glass-modal relative z-10 flex max-h-[calc(100dvh-1.5rem)] w-full max-w-[700px] flex-col overflow-hidden rounded-[20px] border border-white/85 dark:border-white/15"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-white/60 bg-white/55 px-4 py-3.5 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04] sm:px-5">
              <div>
                <h3 className="text-[16px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  {form.id ? 'Edit Entri Regulasi' : 'Tambah Entri Regulasi'}
                </h3>
                <p className="text-[12px] text-[#587078] dark:text-[#98AEB6]">
                  Pastikan nomor, tanggal, dan tautan berasal dari dokumen resmi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#587078] transition-all hover:bg-white/80 hover:text-[var(--acc)] dark:text-[#98AEB6] dark:hover:bg-white/10 dark:hover:text-[var(--acc-ink-dark)]"
              >
                <X className="h-4 w-4" strokeWidth={1.65} />
              </button>
            </div>

            <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-4 sm:px-5">
              {formError && (
                <div className="sg-glass-danger rounded-[10px] px-3 py-2 text-[12.5px] font-medium text-rose-700 dark:text-rose-200">
                  {formError}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Nomor Peraturan *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.number}
                    onChange={(e) => setForm({ ...form, number: e.target.value })}
                    placeholder="Contoh: Keputusan Kepala Dinas Nomor ..."
                    className="sg-input min-h-[40px] w-full rounded-[10px] px-3 text-[13px]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Tahun *
                  </label>
                  <input
                    type="number"
                    required
                    value={form.year}
                    onChange={(e) => setForm({ ...form, year: e.target.value })}
                    className="sg-input min-h-[40px] w-full rounded-[10px] px-3 text-[13px]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Nama / Judul Peraturan *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Contoh: Pedoman Kalender Pendidikan Tahun Ajaran 2026/2027"
                  className="sg-input min-h-[40px] w-full rounded-[10px] px-3 text-[13px]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Instansi Penerbit *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.issuingBody}
                    onChange={(e) => setForm({ ...form, issuingBody: e.target.value })}
                    placeholder="Contoh: Kemendikdasmen RI / Dinas Pendidikan Provinsi"
                    className="sg-input min-h-[40px] w-full rounded-[10px] px-3 text-[13px]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Bidang
                  </label>
                  <select
                    value={form.domain}
                    onChange={(e) => setForm({ ...form, domain: e.target.value as RegulationDomain })}
                    className="sg-input min-h-[40px] w-full rounded-[10px] px-3 text-[13px]"
                  >
                    {DOMAIN_OPTIONS.map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Status Keberlakuan
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as RegulationStatus })}
                    className="sg-input min-h-[40px] w-full rounded-[10px] px-3 text-[13px]"
                  >
                    {STATUS_OPTIONS.map(([val, meta]) => (
                      <option key={val} value={val}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Sifat Ketentuan
                  </label>
                  <select
                    value={form.requirementLevel}
                    onChange={(e) =>
                      setForm({ ...form, requirementLevel: e.target.value as RequirementLevel })
                    }
                    className="sg-input min-h-[40px] w-full rounded-[10px] px-3 text-[13px]"
                  >
                    {REQUIREMENT_OPTIONS.map(([val, meta]) => (
                      <option key={val} value={val}>
                        {meta.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Tanggal Penetapan
                  </label>
                  <input
                    type="date"
                    value={form.enactedDate}
                    onChange={(e) => setForm({ ...form, enactedDate: e.target.value })}
                    className="sg-input min-h-[40px] w-full rounded-[10px] px-3 text-[13px]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Tanggal Pemberlakuan
                  </label>
                  <input
                    type="date"
                    value={form.effectiveDate}
                    onChange={(e) => setForm({ ...form, effectiveDate: e.target.value })}
                    className="sg-input min-h-[40px] w-full rounded-[10px] px-3 text-[13px]"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Nama Sumber Resmi
                  </label>
                  <input
                    type="text"
                    value={form.sourceName}
                    onChange={(e) => setForm({ ...form, sourceName: e.target.value })}
                    placeholder="Contoh: JDIH BPK RI / Website Dinas"
                    className="sg-input min-h-[40px] w-full rounded-[10px] px-3 text-[13px]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Tautan Sumber Resmi (opsional)
                  </label>
                  <input
                    type="url"
                    value={form.sourceUrl}
                    onChange={(e) => setForm({ ...form, sourceUrl: e.target.value })}
                    placeholder="https://peraturan.bpk.go.id"
                    className="sg-input min-h-[40px] w-full rounded-[10px] px-3 text-[13px]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Ringkasan Substansi
                </label>
                <textarea
                  rows={3}
                  value={form.substanceSummary}
                  onChange={(e) => setForm({ ...form, substanceSummary: e.target.value })}
                  className="sg-input w-full rounded-[10px] px-3 py-2 text-[13px]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Pasal / Lampiran Terkait (satu poin per baris)
                </label>
                <textarea
                  rows={2}
                  value={form.articlesText}
                  onChange={(e) => setForm({ ...form, articlesText: e.target.value })}
                  className="sg-input w-full rounded-[10px] px-3 py-2 text-[13px]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Modul Aplikasi Terdampak *
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {MODULE_OPTIONS.map(([modKey, label]) => {
                    const checked = form.affectedModules.includes(modKey);
                    return (
                      <button
                        key={modKey}
                        type="button"
                        onClick={() => toggleModuleInForm(modKey)}
                        className={`rounded-full border px-3 py-1 text-[12px] font-semibold transition-all ${
                          checked ? 'sg-btn-soft' : 'sg-btn-secondary opacity-80'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center justify-end gap-2 border-t border-white/60 bg-white/55 px-4 py-3 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.04] sm:px-5">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="sg-btn-secondary h-9 px-4 text-[12.5px] font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="sg-glass-teal h-9 rounded-full px-4.5 text-[13px] font-semibold text-white"
              >
                Simpan Regulasi
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
