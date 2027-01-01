import { ArrowLeft, ArrowRight, CheckCircle2, Plus, Trash2, Wand2, X } from './icons/SolarIconFamily';
import { useMemo, useState } from 'react';
import { classNameToSdPhase, gradeToSdPhase } from '../data/guruDefaults';
import { REQUIREMENT_LEVEL_META } from '../data/regulatoryKnowledgeBase';
import {
  ClassRoom,
  LearningPlanRecord,
  Role,
  SchoolProfile,
  SdPhase,
  SubjectMaster,
} from '../types';
import { TODAY_ISO } from '../utils/date';
import { ExportDocumentPayload } from '../utils/exportDoc';
import { getSubjectKktp, setSubjectKktp } from '../utils/subjectKktpStorage';
import {
  CleanSheet,
  CleanSheetHistoryItem,
  SHEET_FIELD_CLASS,
  SHEET_META_SELECT_CLASS,
  SHEET_TITLE_AREA_CLASS,
  StepBar,
  StepFooter,
} from './CleanSheet';
import { useDocumentPreview } from './DocumentExportPreviewModal';
import { UnderlineTabs } from './ScheduleShared';

const PLAN_STEPS = [
  { id: 1, label: 'Identitas & CP' },
  { id: 2, label: 'TP & ATP' },
  { id: 3, label: 'Kegiatan & Asesmen' },
];

interface PerencanaanViewProps {
  profile: SchoolProfile;
  classes: ClassRoom[];
  subjects: SubjectMaster[];
  plans: LearningPlanRecord[];
  role: Role;
  authorName: string;
  onSavePlan: (plan: LearningPlanRecord, isNew: boolean) => void;
  onDeletePlan: (id: string) => void;
  onSaveSubject: (subject: SubjectMaster) => void;
  onDeleteSubject: (id: string) => void;
  onOpenAi: () => void;
}

const INPUT_CLASS = 'sg-input w-full rounded-[10px] px-3 py-2 text-[13px]';
const LABEL_CLASS = 'mb-1.5 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]';

export function PerencanaanView({
  profile,
  classes,
  subjects,
  plans,
  role,
  authorName,
  onSavePlan,
  onDeletePlan,
  onSaveSubject,
  onDeleteSubject,
  onOpenAi,
}: PerencanaanViewProps) {
  const { openPreview } = useDocumentPreview();
  const [tab, setTab] = useState<'rencana' | 'mapel-fase'>('rencana');
  const [phaseFilter, setPhaseFilter] = useState<'Semua' | SdPhase>('Semua');

  const sortedPlans = useMemo(
    () => [...plans].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [plans]
  );

  const [activeId, setActiveId] = useState<string | null>(sortedPlans[0]?.id ?? null);
  const [step, setStep] = useState<number>(1);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  // Draft fields when creating new plan
  const [fTitle, setFTitle] = useState('');
  const [fSubject, setFSubject] = useState(
    subjects.find((s) => s.name === 'Matematika')?.name || subjects[0]?.name || 'Matematika'
  );
  const [fClass, setFClass] = useState(
    classes.find((c) => c.name.includes('5'))?.name || classes[0]?.name || 'Kelas 5A'
  );
  const [fCp, setFCp] = useState('');
  const [fTp, setFTp] = useState('');
  const [fAtp, setFAtp] = useState('');
  const [fActivities, setFActivities] = useState('');
  const [fAssessment, setFAssessment] = useState('');
  const [fContext, setFContext] = useState('');
  const [fStatus, setFStatus] = useState<LearningPlanRecord['status']>('Draf');

  // New subject modal
  const [newSubjectOpen, setNewSubjectOpen] = useState(false);
  const [sCode, setSCode] = useState('');
  const [sName, setSName] = useState('');
  const [sGroup, setSGroup] = useState<SubjectMaster['group']>('Muatan Lokal');
  const [sKktp, setSKktp] = useState(75);
  const [sNote, setSNote] = useState('');
  const [kktpTick, setKktpTick] = useState(0);

  const activePlan = useMemo(
    () => sortedPlans.find((p) => p.id === activeId) ?? null,
    [sortedPlans, activeId]
  );

  const filteredPlans = useMemo(
    () =>
      phaseFilter === 'Semua'
        ? sortedPlans
        : sortedPlans.filter((p) => p.phase === phaseFilter),
    [sortedPlans, phaseFilter]
  );

  const historyItems: CleanSheetHistoryItem[] = useMemo(
    () =>
      filteredPlans.map((p) => ({
        id: p.id,
        title: p.title,
        meta: `${p.phase} · ${p.className} · ${p.subject}`,
        status: p.status,
        statusTone: p.status === 'Disetujui' ? 'emerald' : p.status === 'Menunggu Tinjauan' ? 'indigo' : 'slate',
      })),
    [filteredPlans]
  );

  const flashSaved = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(null), 2400);
  };

  const handleStartNew = () => {
    setActiveId(null);
    setStep(1);
    setFTitle('');
    setFCp('');
    setFTp('');
    setFAtp('');
    setFActivities('');
    setFAssessment('');
    setFContext('');
    setFStatus('Draf');
  };

  const updateActive = (patch: Partial<LearningPlanRecord>) => {
    if (!activePlan) return;
    const nextClass = patch.className ?? activePlan.className;
    onSavePlan(
      {
        ...activePlan,
        ...patch,
        phase: classNameToSdPhase(nextClass),
        updatedAt: TODAY_ISO,
      },
      false
    );
  };

  const handleCreatePlan = () => {
    if (!fTitle.trim() || !fTp.trim()) return;
    const created: LearningPlanRecord = {
      id: `lp-${Date.now()}`,
      title: fTitle.trim(),
      subject: fSubject,
      className: fClass,
      phase: classNameToSdPhase(fClass),
      academicYear: profile.academicYear,
      semester: profile.semester,
      cpText: fCp.trim() || 'Belum diisi — lengkapi CP resmi sesuai kurikulum aktif.',
      tpList: fTp.trim(),
      atpSummary: fAtp.trim() || undefined,
      activitiesSummary: fActivities.trim() || 'Pendahuluan, inti, dan penutup sesuai tujuan.',
      assessmentLink: fAssessment.trim() || 'Asesmen awal, formatif, dan sumatif sesuai tujuan.',
      studentContext: fContext.trim() || undefined,
      status: fStatus,
      updatedAt: TODAY_ISO,
      author: authorName,
      regulationNote:
        'Memenuhi 3 komponen minimal Pasal 4 Permendikbudristek 16/2022 (tujuan, langkah kegiatan, asesmen).',
    };
    onSavePlan(created, true);
    setActiveId(created.id);
    flashSaved('Perencanaan tersimpan');
  };

  const handleSubmitSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sName.trim() || !sCode.trim()) return;
    const cleanKktp = setSubjectKktp(sName.trim(), sKktp);
    onSaveSubject({
      id: `sbj-${Date.now()}`,
      code: sCode.trim().toUpperCase(),
      name: sName.trim(),
      group: sGroup,
      requirementLevel: sGroup === 'Wajib' ? 'wajib' : 'opsional',
      kktp: cleanKktp,
      regulationNote:
        sNote.trim() ||
        'Sesuaikan penetapan dan alokasi JP dengan KSP sekolah serta kebijakan Dinas Pendidikan.',
    });
    setSCode('');
    setSName('');
    setSKktp(75);
    setSNote('');
    setNewSubjectOpen(false);
  };

  const buildPayload = (plan: LearningPlanRecord): ExportDocumentPayload => ({
    filename: `perencanaan-${plan.subject.toLowerCase().replace(/\s+/g, '-')}-${plan.className
      .toLowerCase()
      .replace(/\s+/g, '-')}`,
    title: plan.title,
    subtitle: `${plan.subject} · ${plan.className} (${plan.phase}) · Semester ${plan.semester} TA ${plan.academicYear}`,
    schoolName: profile.name,
    schoolMeta: `NPSN ${profile.npsn} · ${profile.city}, ${profile.province}`,
    author: plan.author,
    sections: [
      { heading: 'Capaian Pembelajaran (CP) Acuan', body: plan.cpText },
      { heading: '1. Tujuan Pembelajaran', body: plan.tpList },
      ...(plan.atpSummary ? [{ heading: 'Alur Tujuan Pembelajaran (ATP)', body: plan.atpSummary }] : []),
      { heading: '2. Langkah / Kegiatan Pembelajaran', body: plan.activitiesSummary },
      { heading: '3. Rencana Asesmen', body: plan.assessmentLink },
      ...(plan.studentContext
        ? [{ heading: 'Konteks Murid & Satuan Pendidikan', body: plan.studentContext }]
        : []),
    ],
    regulationBasis: [
      'Permendikbudristek Nomor 16 Tahun 2022 (Pasal 3–5: perencanaan fleksibel, minimal 3 komponen).',
      'Permendikbudristek Nomor 12 Tahun 2024 jo. Permendikdasmen Nomor 13 Tahun 2025.',
    ],
    requirementStatus:
      '3 komponen inti mengacu regulasi wajib; format/tata letak dokumen bersifat fleksibel.',
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <UnderlineTabs
          activeId={tab}
          onChange={setTab}
          tabs={[
            { id: 'rencana', label: 'CP, TP & ATP', count: plans.length },
            { id: 'mapel-fase', label: 'Mapel & Fase SD', count: subjects.length },
          ]}
        />
        {savedToast && (
          <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
            {savedToast}
          </span>
        )}
      </div>

      {tab === 'rencana' && (
        <CleanSheet
          historyLabel="Riwayat"
          historyCount={filteredPlans.length}
          historyItems={historyItems}
          activeHistoryId={activeId}
          onSelectHistory={(id) => {
            setActiveId(id);
            setStep(1);
          }}
          onCreateNew={handleStartNew}
          createLabel="Rencana Baru"
          historyHeaderSlot={
            <select
              value={phaseFilter}
              onChange={(e) => setPhaseFilter(e.target.value as 'Semua' | SdPhase)}
              aria-label="Filter fase"
              className="sg-input h-9 w-full rounded-full px-3.5 text-[12.5px] font-medium"
            >
              <option value="Semua">Semua Fase ({sortedPlans.length})</option>
              <option value="Fase A">Fase A (Kelas 1–2)</option>
              <option value="Fase B">Fase B (Kelas 3–4)</option>
              <option value="Fase C">Fase C (Kelas 5–6)</option>
            </select>
          }
          onPreviewWord={activePlan ? () => openPreview(buildPayload(activePlan), 'word') : undefined}
          onPreviewPdf={activePlan ? () => openPreview(buildPayload(activePlan), 'pdf') : undefined}
          actions={
            activePlan ? (
              <button
                type="button"
                onClick={() => {
                  const id = activePlan.id;
                  onDeletePlan(id);
                  const rest = sortedPlans.filter((p) => p.id !== id);
                  setActiveId(rest[0]?.id ?? null);
                }}
                aria-label="Hapus perencanaan"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#587078] transition-colors hover:bg-rose-500/12 hover:text-rose-600 dark:text-[#98AEB6] dark:hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            ) : undefined
          }
        >
          <StepBar steps={PLAN_STEPS} currentStep={step} onStepChange={setStep} />

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[12px] font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                  Judul Perencanaan
                </label>
                <textarea
                  rows={2}
                  value={activePlan ? activePlan.title : fTitle}
                  onChange={(e) => {
                    if (activePlan) updateActive({ title: e.target.value });
                    else setFTitle(e.target.value);
                  }}
                  placeholder="Contoh: Pemetaan CP & TP Pecahan Kelas 5"
                  className={SHEET_TITLE_AREA_CLASS}
                />
              </div>

              <div className="grid min-w-0 gap-3 sm:grid-cols-3">
                <div className="min-w-0">
                  <label className="mb-1.5 block text-[12px] font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                    Mata Pelajaran
                  </label>
                  <select
                    value={activePlan ? activePlan.subject : fSubject}
                    onChange={(e) => {
                      if (activePlan) updateActive({ subject: e.target.value });
                      else setFSubject(e.target.value);
                    }}
                    className={`${SHEET_META_SELECT_CLASS} w-full`}
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="min-w-0">
                  <label className="mb-1.5 block text-[12px] font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                    Kelas &amp; Fase
                  </label>
                  <select
                    value={activePlan ? activePlan.className : fClass}
                    onChange={(e) => {
                      if (activePlan) updateActive({ className: e.target.value });
                      else setFClass(e.target.value);
                    }}
                    className={`${SHEET_META_SELECT_CLASS} w-full`}
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name} ({gradeToSdPhase(c.grade)})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="min-w-0">
                  <label className="mb-1.5 block text-[12px] font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                    Status
                  </label>
                  <select
                    value={activePlan ? activePlan.status : fStatus}
                    onChange={(e) => {
                      const next = e.target.value as LearningPlanRecord['status'];
                      if (activePlan) updateActive({ status: next });
                      else setFStatus(next);
                    }}
                    className={`${SHEET_META_SELECT_CLASS} w-full`}
                  >
                    <option value="Draf">Draf</option>
                    <option value="Menunggu Tinjauan">Menunggu Tinjauan</option>
                    {role === 'kepsek' && <option value="Disetujui">Disetujui</option>}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Capaian Pembelajaran (CP) Acuan
                </label>
                <textarea
                  rows={4}
                  value={activePlan ? activePlan.cpText : fCp}
                  onChange={(e) => {
                    if (activePlan) updateActive({ cpText: e.target.value });
                    else setFCp(e.target.value);
                  }}
                  placeholder="Salin CP resmi sesuai kurikulum aktif dan fase..."
                  className={SHEET_FIELD_CLASS}
                />
              </div>

              <StepFooter
                left={
                  <button
                    type="button"
                    onClick={onOpenAi}
                    className="sg-btn-ai inline-flex h-9 items-center gap-1.5 px-3.5 text-[12.5px] font-semibold"
                  >
                    <Wand2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>Bantu Susun TP/ATP</span>
                  </button>
                }
                right={
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-white"
                  >
                    <span>Lanjut: TP &amp; ATP</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                }
              />
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[13px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  1. Tujuan Pembelajaran (TP)
                </label>
                <textarea
                  rows={4}
                  value={activePlan ? activePlan.tpList : fTp}
                  onChange={(e) => {
                    if (activePlan) updateActive({ tpList: e.target.value });
                    else setFTp(e.target.value);
                  }}
                  placeholder="Rumuskan tujuan pembelajaran yang jelas dan terukur..."
                  className={SHEET_FIELD_CLASS}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Alur Tujuan Pembelajaran (ATP)
                </label>
                <textarea
                  rows={4}
                  value={activePlan ? activePlan.atpSummary || '' : fAtp}
                  onChange={(e) => {
                    if (activePlan) updateActive({ atpSummary: e.target.value });
                    else setFAtp(e.target.value);
                  }}
                  placeholder="Urutan tahap belajar bila diperlukan..."
                  className={SHEET_FIELD_CLASS}
                />
              </div>

              <StepFooter
                left={
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="sg-btn-secondary inline-flex h-9 items-center gap-1.5 px-3.5 text-[12.5px] font-semibold"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.9} />
                    <span>Kembali</span>
                  </button>
                }
                right={
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-white"
                  >
                    <span>Lanjut: Kegiatan</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                }
              />
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-[13px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  2. Langkah / Kegiatan Pembelajaran
                </label>
                <textarea
                  rows={4}
                  value={activePlan ? activePlan.activitiesSummary : fActivities}
                  onChange={(e) => {
                    if (activePlan) updateActive({ activitiesSummary: e.target.value });
                    else setFActivities(e.target.value);
                  }}
                  placeholder="Aktivitas belajar yang sederhana, aktif, dan relevan..."
                  className={SHEET_FIELD_CLASS}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  3. Rencana Asesmen Terhubung
                </label>
                <textarea
                  rows={3}
                  value={activePlan ? activePlan.assessmentLink : fAssessment}
                  onChange={(e) => {
                    if (activePlan) updateActive({ assessmentLink: e.target.value });
                    else setFAssessment(e.target.value);
                  }}
                  placeholder="Asesmen awal, formatif, dan sumatif yang selaras dengan TP..."
                  className={SHEET_FIELD_CLASS}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Konteks Murid (Opsional)
                </label>
                <input
                  type="text"
                  value={activePlan ? activePlan.studentContext || '' : fContext}
                  onChange={(e) => {
                    if (activePlan) updateActive({ studentContext: e.target.value });
                    else setFContext(e.target.value);
                  }}
                  placeholder="Contoh: kebutuhan diferensiasi kelas..."
                  className={SHEET_FIELD_CLASS}
                />
              </div>

              <StepFooter
                left={
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="sg-btn-secondary inline-flex h-9 items-center gap-1.5 px-3.5 text-[12.5px] font-semibold"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.9} />
                    <span>Kembali</span>
                  </button>
                }
                right={
                  activePlan ? (
                    <button
                      type="button"
                      onClick={() => flashSaved('Rencana sudah tersimpan')}
                      className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                      <span>Selesai</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!fTitle.trim() || !fTp.trim()}
                      onClick={handleCreatePlan}
                      className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-white disabled:opacity-50"
                    >
                      <span>Simpan Rencana</span>
                    </button>
                  )
                }
              />
            </div>
          )}
        </CleanSheet>
      )}

      {tab === 'mapel-fase' && (
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-3">
            {(['Fase A', 'Fase B', 'Fase C'] as SdPhase[]).map((phase) => {
              const phaseClasses = classes.filter((c) => gradeToSdPhase(c.grade) === phase);
              const desc =
                phase === 'Fase A'
                  ? 'Umumnya Kelas 1–2 SD'
                  : phase === 'Fase B'
                    ? 'Umumnya Kelas 3–4 SD'
                    : 'Umumnya Kelas 5–6 SD';
              return (
                <div key={phase} className="sg-glass-card rounded-[18px] p-5">
                  <h3 className="text-[15px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">{phase}</h3>
                  <p className="mt-0.5 text-[12px] text-[#587078] dark:text-[#98AEB6]">{desc}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {phaseClasses.length > 0 ? (
                      phaseClasses.map((c) => (
                        <span
                          key={c.id}
                          className="rounded-full bg-[var(--acc)]/[0.08] px-2.5 py-0.5 text-[11.5px] font-medium text-[#0B5E68] dark:bg-[var(--acc-dark)]/16 dark:text-[#7CE0EA]"
                        >
                          {c.name} · {c.studentCount} siswa
                        </span>
                      ))
                    ) : (
                      <span className="text-[12px] text-[#587078] dark:text-[#98AEB6]">
                        Belum ada rombel.
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="sg-glass overflow-hidden rounded-[22px]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--acc)]/[0.08] px-5 py-4 dark:border-white/[0.08]">
              <h3 className="text-[15px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                Daftar Mata Pelajaran
              </h3>
              <button
                type="button"
                onClick={() => setNewSubjectOpen(true)}
                className="sg-glass-teal inline-flex h-8 items-center gap-1 rounded-full px-3.5 text-[12px] font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                Tambah Mapel
              </button>
            </div>
            <div className="overflow-x-auto" data-kktp-rev={kktpTick}>
              <table className="sg-table-grid w-full min-w-[680px] text-left text-[12.5px]">
                <thead className="bg-white/45 text-[11.5px] font-semibold text-[#587078] dark:bg-white/[0.04] dark:text-[#98AEB6]">
                  <tr>
                    <th className="px-5 py-3">Kode</th>
                    <th className="px-5 py-3">Mata Pelajaran</th>
                    <th className="px-5 py-3">Kelompok</th>
                    <th className="px-4 py-3 text-center">KKTP</th>
                    <th className="px-5 py-3">Status Regulasi</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {subjects.map((sbj) => {
                    const req = REQUIREMENT_LEVEL_META[sbj.requirementLevel];
                    const sbjKktp = getSubjectKktp(sbj.name, subjects);
                    return (
                      <tr key={sbj.id}>
                        <td className="px-5 py-3 font-semibold tabular-nums text-[#1B2B31] dark:text-[#EAF2F4]">
                          {sbj.code}
                        </td>
                        <td className="px-5 py-3 font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                          {sbj.name}
                        </td>
                        <td className="px-5 py-3 text-[#334A52] dark:text-[#C8DCE2]">{sbj.group}</td>
                        <td className="px-4 py-2 text-center">
                          <input
                            type="number"
                            min={1}
                            max={100}
                            aria-label={`KKTP ${sbj.name}`}
                            value={sbjKktp}
                            onChange={(e) => {
                              const nextVal = Math.max(1, Math.min(100, Number(e.target.value) || 75));
                              setSubjectKktp(sbj.name, nextVal);
                              onSaveSubject({ ...sbj, kktp: nextVal });
                              setKktpTick((t) => t + 1);
                            }}
                            className="sg-input h-8 w-16 rounded-lg px-2 text-center font-mono text-[12px] font-bold"
                          />
                        </td>
                        <td className="px-5 py-3">
                          <span
                            className="inline-block rounded-[6px] px-2 py-0.5 text-[11.5px] font-semibold"
                            style={{ backgroundColor: req.bgColor, color: req.textColor }}
                          >
                            {req.shortLabel}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => onDeleteSubject(sbj.id)}
                            aria-label={`Hapus ${sbj.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#587078] hover:bg-rose-500/12 hover:text-rose-600 dark:text-[#98AEB6] dark:hover:text-rose-300"
                          >
                            <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah Mapel */}
      {newSubjectOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <div className="sg-modal-backdrop absolute inset-0" onClick={() => setNewSubjectOpen(false)} />
          <form
            onSubmit={handleSubmitSubject}
            className="sg-glass-modal relative z-10 w-full max-w-md rounded-[22px] p-5"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                Tambah Mata Pelajaran
              </h3>
              <button type="button" onClick={() => setNewSubjectOpen(false)}>
                <X className="h-4 w-4 text-[#587078] dark:text-[#98AEB6]" strokeWidth={1.7} />
              </button>
            </div>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="min-w-0">
                  <label className={LABEL_CLASS}>Kode *</label>
                  <input required value={sCode} onChange={(e) => setSCode(e.target.value)} placeholder="BTQ" className={INPUT_CLASS} />
                </div>
                <div className="col-span-2 min-w-0">
                  <label className={LABEL_CLASS}>Kelompok</label>
                  <select value={sGroup} onChange={(e) => setSGroup(e.target.value as SubjectMaster['group'])} className={INPUT_CLASS}>
                    <option value="Wajib">Wajib</option>
                    <option value="Muatan Lokal">Muatan Lokal</option>
                    <option value="Pilihan / Pengembangan">Pilihan / Pengembangan</option>
                  </select>
                </div>
                <div className="min-w-0">
                  <label className={LABEL_CLASS}>KKTP</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={sKktp}
                    onChange={(e) => setSKktp(Math.max(1, Math.min(100, Number(e.target.value) || 75)))}
                    className={`${INPUT_CLASS} text-center font-mono font-bold`}
                  />
                </div>
              </div>
              <div>
                <label className={LABEL_CLASS}>Nama Mata Pelajaran *</label>
                <input required value={sName} onChange={(e) => setSName(e.target.value)} placeholder="Contoh: Muatan Lokal Kota Batu" className={INPUT_CLASS} />
              </div>
              <div>
                <label className={LABEL_CLASS}>Catatan Regulasi / KSP</label>
                <textarea rows={2} value={sNote} onChange={(e) => setSNote(e.target.value)} className={INPUT_CLASS} />
              </div>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewSubjectOpen(false)}
                className="sg-btn-secondary h-9 px-4 text-[12.5px] font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="sg-glass-teal h-9 rounded-full px-4 text-[12.5px] font-semibold text-white"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
