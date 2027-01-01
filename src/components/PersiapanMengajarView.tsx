import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  CheckSquare,
  Eye,
  Plus,
  Square,
  Trash2,
  Wand2,
} from './icons/SolarIconFamily';
import { useMemo, useState } from 'react';
import { classNameToSdPhase } from '../data/guruDefaults';
import {
  ClassRoom,
  DeepLearningLessonPlan,
  LearningPlanRecord,
  NavRoute,
  SchoolProfile,
  SubjectMaster,
  TeachingMaterial,
  TeachingPrepRecord,
  TeachingScheduleItem,
  WorkflowStatus,
} from '../types';
import { formatLongDate, formatShortDate, TODAY_ISO } from '../utils/date';
import { ExportDocumentPayload, ExportTable } from '../utils/exportDoc';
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
import { computeRubricRangeLabel } from './RpmEditorSection';

const PREP_STEPS = [
  { id: 1, label: 'Materi & Jadwal' },
  { id: 2, label: 'Tujuan & Kegiatan' },
  { id: 3, label: 'Kesiapan & Ekspor' },
];

interface PersiapanMengajarViewProps {
  profile: SchoolProfile;
  teacherName?: string;
  teacherNip?: string;
  schedules: TeachingScheduleItem[];
  classes: ClassRoom[];
  subjects: SubjectMaster[];
  plans: LearningPlanRecord[];
  materials: TeachingMaterial[];
  preps: TeachingPrepRecord[];
  onSavePrep: (prep: TeachingPrepRecord, isNew: boolean) => void;
  onDeletePrep: (id: string) => void;
  onStartJournalFromPrep: (prep: TeachingPrepRecord) => void;
  onNavigate: (route: NavRoute) => void;
}

function buildOutlineFromPlan(plan: DeepLearningLessonPlan): string {
  return [
    `• Awal: ${plan.kegiatanAwal}`,
    `• Memahami: ${plan.memahami}`,
    `• Mengaplikasi: ${plan.mengaplikasi}`,
    `• Merefleksi: ${plan.merefleksi}`,
    `• Penutup: ${plan.kegiatanPenutup}`,
  ].join('\n');
}

function buildPreviewExportPayload(
  prep: TeachingPrepRecord,
  profile: SchoolProfile,
  teacherName: string,
  teacherNip?: string
): ExportDocumentPayload {
  const dl = prep.deepLearningPlan;
  const schoolMeta = `${profile.address}, ${profile.city}, ${profile.province}${
    profile.postalCode ? `, ${profile.postalCode}` : ''
  } · Telp ${profile.phone}`;
  const phase = classNameToSdPhase(prep.className);

  const tables: ExportTable[] = [
    {
      caption: 'IDENTITAS PEMBELAJARAN',
      headers: ['Komponen', 'Keterangan'],
      rows: [
        ['Satuan Pendidikan', profile.name],
        ['Nama Guru / Penyusun', teacherName],
        ['Mata Pelajaran', prep.subject],
        ['Kelas / Fase', `${prep.className} (${phase})`],
        ['Materi Pokok', prep.topic],
        ['Alokasi Waktu', dl?.alokasiWaktu || prep.timeSlot],
      ],
    },
  ];

  if (dl) {
    const idn = dl.identifikasi;
    const des = dl.desain;
    const asm = dl.asesmen;
    const lmp = dl.lampiran;

    const sections: Array<{ heading: string; body: string }> = [
      {
        heading: '1. IDENTIFIKASI',
        body: idn
          ? [
              `Peserta Didik:\n${idn.pesertaDidik}`,
              `Materi Pelajaran:\n${idn.materiPelajaran}`,
              `Pengetahuan Esensial:\n${idn.pengetahuanEsensial}`,
              `Pengetahuan Aplikatif:\n${idn.pengetahuanAplikatif}`,
              `Nilai & Karakter:\n${idn.pengetahuanNilaiKarakter}`,
              `Dimensi Profil Lulusan:\n${dl.dimensiProfilLulusan.map((d, i) => `${i + 1}. ${d}`).join('\n')}`,
            ].join('\n\n')
          : `Dimensi Profil Lulusan:\n${dl.dimensiProfilLulusan.map((d, i) => `${i + 1}. ${d}`).join('\n')}`,
      },
      {
        heading: '2. DESAIN PEMBELAJARAN',
        body: des
          ? [
              `Capaian Pembelajaran:\n${des.capaianPembelajaran}`,
              `Lintas Disiplin Ilmu:\n${des.lintasDisiplin}`,
              `Tujuan Pembelajaran:\n${dl.tujuanPembelajaran}`,
              `Praktik Pedagogis:\n${des.praktikPedagogis}`,
              `Budaya Belajar:\n${des.budayaBelajar}`,
              `Ruang Fisik & Virtual:\n${des.ruangFisikVirtual}`,
              `Pemanfaatan Digital:\n${des.pemanfaatanDigital}`,
              `Kemitraan:\n${des.kemitraan}`,
            ].join('\n\n')
          : `Tujuan Pembelajaran:\n${dl.tujuanPembelajaran}`,
      },
      {
        heading: '3. PENGALAMAN BELAJAR',
        body: [
          `Prinsip Pembelajaran: ${dl.prinsipDeepLearning}`,
          `Kegiatan Awal:\n${dl.kegiatanAwal}`,
          `A. Memahami:\n${dl.memahami}`,
          `B. Mengaplikasi:\n${dl.mengaplikasi}`,
          `C. Merefleksi:\n${dl.merefleksi}`,
          `Kegiatan Penutup:\n${dl.kegiatanPenutup}`,
        ].join('\n\n'),
      },
    ];

    if (lmp && (lmp.bahanAjarRingkas || lmp.lkpdSingkat)) {
      sections.push({
        heading: 'LAMPIRAN BAHAN AJAR & LKPD',
        body: [
          lmp.bahanAjarRingkas ? `A. Bahan Ajar Ringkas:\n${lmp.bahanAjarRingkas}` : '',
          lmp.lkpdSingkat ? `B. LKPD Singkat:\n${lmp.lkpdSingkat}` : '',
        ]
          .filter(Boolean)
          .join('\n\n'),
      });
    }

    const assessmentRows: string[][] = [];
    if (asm?.awalInstrumen || asm?.awalTeknik) {
      assessmentRows.push([
        'Asesmen Awal (Diagnostik)',
        asm.awalTeknik || 'Pertanyaan Diagnostik',
        asm.awalInstrumen || '-',
      ]);
    }
    assessmentRows.push([
      'Asesmen Formatif (Proses · AfL & AaL · Non-Rapor)',
      asm?.prosesTeknik || 'Observasi, Diskusi & Refleksi',
      asm?.prosesInstrumen || dl.asesmenFormatif || '-',
    ]);
    const showSummative =
      (asm ? asm.akhirPerlu !== false : true) &&
      Boolean((asm?.akhirInstrumen || dl.asesmenSumatif || '').trim());
    if (showSummative) {
      assessmentRows.push([
        'Asesmen Sumatif (Ketercapaian Tujuan · AoL)',
        asm?.akhirTeknik || 'Penilaian Produk / Unjuk Kerja / Tes',
        asm?.akhirInstrumen || dl.asesmenSumatif,
      ]);
    }

    tables.push({
      caption: '4. ASESMEN PEMBELAJARAN',
      headers: ['Jenis Asesmen', 'Teknik', 'Instrumen'],
      rows: assessmentRows,
    });

    if (lmp?.rubrik && lmp.rubrik.rows?.length > 0) {
      const rbTable = {
        id: 'preview-rubrik',
        title: lmp.rubrik.title || 'Rubrik Penilaian',
        maxScorePerAspect: 4,
        rows: lmp.rubrik.rows,
      };
      tables.push({
        caption: rbTable.title,
        headers: ['Aspek Penilaian', '1 · Perlu Bimbingan', '2 · Cukup', '3 · Baik', '4 · Sangat Baik'],
        rows: rbTable.rows.map((r) => [r.aspect, r.level1, r.level2, r.level3, r.level4]),
        note: computeRubricRangeLabel(rbTable),
      });
    }

    return {
      filename: `rpm-${prep.subject.toLowerCase().replace(/\s+/g, '-')}-${TODAY_ISO}`,
      title: 'RENCANA PEMBELAJARAN MENDALAM (RPM)',
      subtitle: `${prep.topic} · ${prep.subject} · ${prep.className} (${phase})`,
      orientation: 'portrait',
      kopTop: profile.kopHeaderTop,
      kopSub: profile.kopHeaderSub,
      schoolName: profile.name,
      schoolMeta,
      author: teacherName,
      sections,
      tables,
      signature: {
        leftRole: `Kepala ${profile.shortName}`,
        leftName: profile.principalName,
        leftNip: profile.principalNip,
        rightPlaceDate: `${profile.city}, ${formatShortDate(TODAY_ISO)}`,
        rightRole: 'Guru Kelas/Mapel',
        rightName: teacherName,
        rightNip: teacherNip,
      },
      regulationBasis: dl.dasarRegulasi?.length
        ? dl.dasarRegulasi
        : [
            'Permendikbudristek No. 16 Tahun 2022 (Standar Proses)',
            'Permendikdasmen No. 10 & 13 Tahun 2025 (Dimensi Profil Lulusan & Pembelajaran Mendalam)',
            'Permendikbudristek No. 21 Tahun 2022 (Standar Penilaian)',
          ],
      requirementStatus:
        'Rancangan Pembelajaran Mendalam disusun berbasis regulasi pemerintah dan siap disesuaikan guru.',
    };
  }

  return {
    filename: `rpm-${prep.subject.toLowerCase().replace(/\s+/g, '-')}-${TODAY_ISO}`,
    title: 'RENCANA PEMBELAJARAN MENDALAM (RPM)',
    subtitle: `${prep.topic} · ${prep.subject} · ${prep.className} (${phase})`,
    orientation: 'portrait',
    kopTop: profile.kopHeaderTop,
    kopSub: profile.kopHeaderSub,
    schoolName: profile.name,
    schoolMeta,
    author: teacherName,
    sections: [
      { heading: '1. Tujuan Pembelajaran', body: prep.learningGoal },
      { heading: '2. Alur Kegiatan Pembelajaran', body: prep.activityOutline },
    ],
    tables,
    signature: {
      leftRole: `Kepala ${profile.shortName}`,
      leftName: profile.principalName,
      leftNip: profile.principalNip,
      rightPlaceDate: `${profile.city}, ${formatShortDate(TODAY_ISO)}`,
      rightRole: 'Guru Kelas/Mapel',
      rightName: teacherName,
      rightNip: teacherNip,
    },
    regulationBasis: [
      'Permendikbudristek No. 16 Tahun 2022 (Standar Proses)',
      'Permendikdasmen No. 10 & 13 Tahun 2025 (Dimensi Profil Lulusan & Pembelajaran Mendalam)',
      'Permendikbudristek No. 21 Tahun 2022 (Standar Penilaian)',
    ],
    requirementStatus: 'Format ringkas persiapan pembelajaran guru.',
  };
}

export function PersiapanMengajarView({
  profile,
  teacherName = 'Guru Kelas',
  teacherNip,
  schedules,
  classes,
  subjects,
  plans,
  materials,
  preps,
  onSavePrep,
  onDeletePrep,
  onStartJournalFromPrep,
  onNavigate,
}: PersiapanMengajarViewProps) {
  const { openPreview } = useDocumentPreview();
  const defaultClass =
    classes.find((c) => c.name.includes('V'))?.name || classes[0]?.name || 'Kelas V';
  const defaultSubject = subjects[0]?.name || 'Matematika';

  const [activeId, setActiveId] = useState<string | null>(preps[0]?.id ?? null);
  const [step, setStep] = useState<number>(1);
  const activePrep = useMemo(
    () => preps.find((p) => p.id === activeId) ?? null,
    [preps, activeId]
  );

  // Composer / draft state (used when activeId is null)
  const [aiClass, setAiClass] = useState(defaultClass);
  const [aiSubject, setAiSubject] = useState(defaultSubject);
  const [aiTime, setAiTime] = useState('07:00 – 08:10');
  const [aiScheduleId, setAiScheduleId] = useState<string | undefined>(undefined);
  const [aiMateri, setAiMateri] = useState('');
  const [mGoal, setMGoal] = useState('');
  const [mOutline, setMOutline] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [newCheckLabel, setNewCheckLabel] = useState('');
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const historyItems: CleanSheetHistoryItem[] = useMemo(
    () =>
      preps.map((p) => ({
        id: p.id,
        title: p.topic,
        meta: `${p.className} · ${p.subject} · ${p.timeSlot}`,
        status: p.status,
        statusTone:
          p.status === 'Selesai'
            ? 'emerald'
            : p.status === 'Sedang dikerjakan'
              ? 'indigo'
              : 'slate',
      })),
    [preps]
  );

  const flashSaved = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(null), 2600);
  };

  const handleStartNew = () => {
    setActiveId(null);
    setStep(1);
    setAiMateri('');
    setMGoal('');
    setMOutline('');
    setAiError(null);
  };

  const handleGenerateDeepLearningPlan = async () => {
    const materiClean = (activePrep ? activePrep.topic : aiMateri).trim();
    if (!materiClean) {
      setAiError('Masukkan topik atau materi pembelajaran terlebih dahulu.');
      return;
    }

    const targetClass = activePrep ? activePrep.className : aiClass;
    const targetSubject = activePrep ? activePrep.subject : aiSubject;
    const targetTime = activePrep ? activePrep.timeSlot : aiTime;

    setAiLoading(true);
    setAiError(null);

    try {
      const phase = classNameToSdPhase(targetClass);
      const response = await fetch('/api/gemini/lesson-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          materi: materiClean,
          subject: targetSubject,
          className: targetClass,
          phase,
          timeSlot: targetTime,
          schoolName: profile.name,
          city: `${profile.city}, ${profile.province}`,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.plan) {
        throw new Error(
          data?.error || 'Tidak dapat menyusun rencana pembelajaran AI saat ini.'
        );
      }

      const plan = data.plan as DeepLearningLessonPlan;
      const matchedMat = materials.find(
        (m) =>
          m.className === targetClass &&
          m.subject.toLowerCase().includes(targetSubject.toLowerCase().split(' ')[0])
      );

      if (activePrep) {
        const updated: TeachingPrepRecord = {
          ...activePrep,
          topic: plan.judul || materiClean,
          learningGoal: plan.tujuanPembelajaran,
          linkedMaterialId: activePrep.linkedMaterialId ?? matchedMat?.id,
          deepLearningPlan: plan,
          mediaChecklist: (plan.kesiapanMedia || []).map((label, idx) => ({
            id: `chk-${Date.now()}-${idx}`,
            label,
            done: false,
          })),
          activityOutline: buildOutlineFromPlan(plan),
          status: 'Sedang dikerjakan',
          updatedAt: TODAY_ISO,
        };
        onSavePrep(updated, false);
        setStep(2);
        flashSaved('RPM diperbarui dengan AI');
      } else {
        const newPrep: TeachingPrepRecord = {
          id: `prep-${Date.now()}`,
          scheduleId: aiScheduleId,
          date: TODAY_ISO,
          className: targetClass,
          subject: targetSubject,
          timeSlot: targetTime,
          topic: plan.judul || materiClean,
          learningGoal: plan.tujuanPembelajaran,
          linkedMaterialId: matchedMat?.id,
          deepLearningPlan: plan,
          mediaChecklist: (plan.kesiapanMedia || []).map((label, idx) => ({
            id: `chk-${Date.now()}-${idx}`,
            label,
            done: false,
          })),
          activityOutline: buildOutlineFromPlan(plan),
          status: 'Sedang dikerjakan',
          updatedAt: TODAY_ISO,
        };
        onSavePrep(newPrep, true);
        setActiveId(newPrep.id);
        setStep(2);
        setAiMateri('');
        setAiScheduleId(undefined);
        flashSaved('RPM tersimpan');
      }
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Terjadi kendala saat menghubungi asisten AI.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveManual = () => {
    const materiClean = aiMateri.trim();
    if (!materiClean) {
      setAiError('Isi judul materi pembelajaran terlebih dahulu.');
      return;
    }

    const matchedPlan = plans.find(
      (pl) =>
        pl.className === aiClass &&
        pl.subject.toLowerCase().includes(aiSubject.toLowerCase().split(' ')[0])
    );

    const created: TeachingPrepRecord = {
      id: `prep-${Date.now()}`,
      scheduleId: aiScheduleId,
      date: TODAY_ISO,
      className: aiClass,
      subject: aiSubject,
      timeSlot: aiTime,
      topic: materiClean,
      learningGoal:
        mGoal.trim() ||
        matchedPlan?.tpList.split('\n')[0] ||
        `Murid ${aiClass} memahami materi "${materiClean}" pada ${aiSubject}.`,
      mediaChecklist: [
        { id: `chk-${Date.now()}-1`, label: 'Cek kesiapan perangkat & media ajar', done: false },
      ],
      activityOutline:
        mOutline.trim() ||
        matchedPlan?.activitiesSummary ||
        'Pendahuluan → Memahami → Mengaplikasi → Merefleksi & Penutup.',
      status: 'Belum dimulai',
      updatedAt: TODAY_ISO,
    };

    onSavePrep(created, true);
    setActiveId(created.id);
    setStep(2);
    setAiMateri('');
    setMGoal('');
    setMOutline('');
    setAiScheduleId(undefined);
    setAiError(null);
    flashSaved('Persiapan tersimpan');
  };

  const updateActive = (patch: Partial<TeachingPrepRecord>) => {
    if (!activePrep) return;
    onSavePrep({ ...activePrep, ...patch, updatedAt: TODAY_ISO }, false);
  };

  const toggleChecklist = (itemId: string) => {
    if (!activePrep) return;
    const nextChecklist = activePrep.mediaChecklist.map((c) =>
      c.id === itemId ? { ...c, done: !c.done } : c
    );
    const allDone = nextChecklist.length > 0 && nextChecklist.every((c) => c.done);
    updateActive({
      mediaChecklist: nextChecklist,
      status: allDone ? 'Selesai' : 'Sedang dikerjakan',
    });
  };

  const addChecklistItem = () => {
    if (!activePrep || !newCheckLabel.trim()) return;
    updateActive({
      mediaChecklist: [
        ...activePrep.mediaChecklist,
        { id: `chk-${Date.now()}`, label: newCheckLabel.trim(), done: false },
      ],
    });
    setNewCheckLabel('');
  };

  const handleOpenPreview = (format: 'pdf' | 'word') => {
    if (!activePrep) return;
    openPreview(buildPreviewExportPayload(activePrep, profile, teacherName, teacherNip), format);
  };

  const doneCheckCount = activePrep
    ? activePrep.mediaChecklist.filter((c) => c.done).length
    : 0;

  const currentTopic = activePrep ? activePrep.topic : aiMateri;
  const currentClass = activePrep ? activePrep.className : aiClass;
  const currentSubject = activePrep ? activePrep.subject : aiSubject;
  const currentTime = activePrep ? activePrep.timeSlot : aiTime;

  return (
    <div className="space-y-3">
      {savedToast && (
        <div className="flex items-center justify-end gap-2 px-0.5 text-[12px] text-[#587078] dark:text-[#98AEB6]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
            {savedToast}
          </span>
        </div>
      )}

      <CleanSheet
        historyLabel="Riwayat"
        historyCount={preps.length}
        historyItems={historyItems}
        activeHistoryId={activeId}
        onSelectHistory={(id) => {
          setActiveId(id);
          setStep(1);
          setAiError(null);
        }}
        onCreateNew={handleStartNew}
        createLabel="Baru"
        onPreviewWord={activePrep ? () => handleOpenPreview('word') : undefined}
        onPreviewPdf={activePrep ? () => handleOpenPreview('pdf') : undefined}
        actions={
          activePrep ? (
            <button
              type="button"
              onClick={() => {
                const idToDelete = activePrep.id;
                onDeletePrep(idToDelete);
                const rest = preps.filter((p) => p.id !== idToDelete);
                setActiveId(rest[0]?.id ?? null);
                setStep(1);
              }}
              aria-label="Hapus persiapan"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#587078] transition-colors hover:bg-rose-500/12 hover:text-rose-600 dark:text-[#98AEB6] dark:hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          ) : undefined
        }
      >
        <StepBar steps={PREP_STEPS} currentStep={step} onStepChange={setStep} />

        {/* STEP 1: MATERI & JADWAL */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="grid min-w-0 gap-3 sm:grid-cols-3">
              <div className="min-w-0">
                <label className="mb-1.5 block text-[12px] font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                  Kelas
                </label>
                <select
                  value={currentClass}
                  onChange={(e) => {
                    if (activePrep) updateActive({ className: e.target.value });
                    else setAiClass(e.target.value);
                  }}
                  className={`${SHEET_META_SELECT_CLASS} w-full`}
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name} ({classNameToSdPhase(c.name)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0">
                <label className="mb-1.5 block text-[12px] font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                  Mata Pelajaran
                </label>
                <select
                  value={currentSubject}
                  onChange={(e) => {
                    if (activePrep) updateActive({ subject: e.target.value });
                    else setAiSubject(e.target.value);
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
                  Alokasi Waktu
                </label>
                <input
                  type="text"
                  value={currentTime}
                  onChange={(e) => {
                    if (activePrep) updateActive({ timeSlot: e.target.value });
                    else setAiTime(e.target.value);
                  }}
                  placeholder="07:00 – 08:10"
                  className={`${SHEET_META_SELECT_CLASS} w-full tabular-nums`}
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                Materi apa yang akan diajarkan?
              </label>
              <textarea
                rows={2}
                value={currentTopic}
                onChange={(e) => {
                  if (activePrep) updateActive({ topic: e.target.value });
                  else setAiMateri(e.target.value);
                }}
                placeholder="Contoh: Pecahan Senilai dengan Media Benda Konkret"
                className={SHEET_TITLE_AREA_CLASS}
              />
            </div>

            {aiError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-[12px] bg-rose-50 px-3.5 py-2.5 text-[12.5px] text-rose-700 dark:bg-rose-500/15 dark:text-rose-200"
              >
                <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{aiError}</span>
              </div>
            )}

            <StepFooter
              left={
                <button
                  type="button"
                  onClick={() => {
                    if (activePrep) {
                      setStep(2);
                    } else if (aiMateri.trim()) {
                      handleSaveManual();
                    } else {
                      setStep(2);
                    }
                  }}
                  className="sg-btn-soft inline-flex h-9 items-center gap-1.5 px-4 text-[12.5px] font-semibold"
                >
                  <span>{activePrep ? 'Lanjut Edit' : 'Tulis Manual'}</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
              }
              right={
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => void handleGenerateDeepLearningPlan()}
                  className="sg-btn-ai inline-flex h-9 items-center gap-1.5 px-4 text-[12.5px] font-semibold disabled:opacity-60"
                >
                  <Wand2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>
                    {aiLoading
                      ? 'Menyusun RPM...'
                      : activePrep
                        ? 'Susun Ulang AI'
                        : 'Susun Otomatis dengan AI'}
                  </span>
                </button>
              }
            />
          </div>
        )}

        {/* STEP 2: TUJUAN & KEGIATAN */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-[14px] bg-[var(--acc)]/[0.045] px-4 py-3 dark:bg-white/[0.045]">
              <div className="min-w-0 flex-1">
                <p className="text-[11.5px] font-semibold text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">
                  {currentClass} · {currentSubject} · {currentTime}
                </p>
                <p className="mt-0.5 break-words text-[16px] font-bold leading-snug text-[#1B2B31] dark:text-[#EAF2F4]">
                  {currentTopic || 'Belum ada judul materi'}
                </p>
              </div>
              <button
                type="button"
                disabled={aiLoading}
                onClick={() => void handleGenerateDeepLearningPlan()}
                className="sg-btn-ai inline-flex h-9 shrink-0 items-center gap-1.5 px-3.5 text-[12.5px] font-semibold disabled:opacity-60"
              >
                <Wand2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                {aiLoading ? 'Menyusun...' : 'Susun Ulang AI'}
              </button>
            </div>

            {aiError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-[12px] bg-rose-50 px-3.5 py-2 text-[12.5px] text-rose-700 dark:bg-rose-500/15 dark:text-rose-200"
              >
                <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{aiError}</span>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-[13px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                Tujuan Pembelajaran
              </label>
              <textarea
                rows={3}
                value={activePrep ? activePrep.learningGoal : mGoal}
                onChange={(e) => {
                  if (activePrep) updateActive({ learningGoal: e.target.value });
                  else setMGoal(e.target.value);
                }}
                placeholder="Rumuskan tujuan belajar pada pertemuan ini..."
                className={SHEET_FIELD_CLASS}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                Alur Kegiatan Pembelajaran
              </label>
              <textarea
                rows={6}
                value={activePrep ? activePrep.activityOutline : mOutline}
                onChange={(e) => {
                  if (activePrep) updateActive({ activityOutline: e.target.value });
                  else setMOutline(e.target.value);
                }}
                placeholder="Awal → Memahami → Mengaplikasi → Merefleksi & Penutup..."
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
                  <span>Ubah Materi</span>
                </button>
              }
              right={
                activePrep ? (
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-white"
                  >
                    <span>Lanjut: Kesiapan</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!aiMateri.trim()}
                    onClick={handleSaveManual}
                    className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-white disabled:opacity-50"
                  >
                    <span>Simpan &amp; Lanjut</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                )
              }
            />
          </div>
        )}

        {/* STEP 3: KESIAPAN & EKSPOR */}
        {step === 3 && (
          <div className="space-y-5">
            {activePrep ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-[var(--acc)]/[0.045] px-4 py-3 dark:bg-white/[0.045]">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11.5px] font-semibold text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">
                      {activePrep.className} · {activePrep.subject} · {activePrep.timeSlot}
                    </p>
                    <p className="mt-0.5 break-words text-[16px] font-bold leading-snug text-[#1B2B31] dark:text-[#EAF2F4]">
                      {activePrep.topic}
                    </p>
                  </div>
                  <select
                    value={activePrep.status}
                    onChange={(e) => updateActive({ status: e.target.value as WorkflowStatus })}
                    aria-label="Status persiapan"
                    className={`${SHEET_META_SELECT_CLASS} w-full sm:w-auto`}
                  >
                    <option value="Belum dimulai">Belum dimulai</option>
                    <option value="Sedang dikerjakan">Sedang dikerjakan</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <h3 className="text-[13.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                      Daftar Kesiapan Media ({doneCheckCount}/{activePrep.mediaChecklist.length})
                    </h3>
                    <button
                      type="button"
                      onClick={() => onNavigate('daftar-hadir')}
                      className="text-[12px] font-semibold text-[var(--acc)] hover:underline dark:text-[var(--acc-ink-dark)]"
                    >
                      Buka Daftar Hadir →
                    </button>
                  </div>

                  <ul className="space-y-1">
                    {activePrep.mediaChecklist.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => toggleChecklist(item.id)}
                          className="flex w-full items-start gap-2.5 rounded-[10px] px-2.5 py-1.5 text-left text-[13px] transition-colors hover:bg-[var(--acc)]/[0.05] dark:hover:bg-white/[0.05]"
                        >
                          {item.done ? (
                            <CheckSquare
                              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--acc)] dark:text-[var(--acc-dark)]"
                              strokeWidth={1.85}
                            />
                          ) : (
                            <Square
                              className="mt-0.5 h-4 w-4 shrink-0 text-[#587078] dark:text-[#98AEB6]"
                              strokeWidth={1.65}
                            />
                          )}
                          <span
                            className={`break-words ${
                              item.done
                                ? 'text-[#587078] line-through dark:text-[#98AEB6]'
                                : 'text-[#1B2B31] dark:text-[#EAF2F4]'
                            }`}
                          >
                            {item.label}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-3 flex min-w-0 items-center gap-2">
                    <input
                      type="text"
                      value={newCheckLabel}
                      onChange={(e) => setNewCheckLabel(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addChecklistItem();
                        }
                      }}
                      placeholder="Tambah item kesiapan lain..."
                      className={`${SHEET_FIELD_CLASS} min-w-0 flex-1 py-2 text-[13px]`}
                    />
                    <button
                      type="button"
                      onClick={addChecklistItem}
                      className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-[var(--acc)]/12 px-3.5 text-[12px] font-semibold text-[var(--acc)] hover:bg-[var(--acc)]/20 dark:bg-[var(--acc-dark)]/20 dark:text-[var(--acc-ink-dark)]"
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                      Tambah
                    </button>
                  </div>
                </div>

                {activePrep.deepLearningPlan && (
                  <div className="border-t border-[var(--acc)]/[0.09] pt-4 dark:border-white/[0.08]">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <h3 className="text-[13.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                        Ringkasan RPM
                      </h3>
                      <button
                        type="button"
                        onClick={() => handleOpenPreview('pdf')}
                        className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--acc)] hover:underline dark:text-[var(--acc-ink-dark)]"
                      >
                        <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                        Pratinjau A4
                      </button>
                    </div>
                    <div className="space-y-3 rounded-[14px] bg-[var(--acc)]/[0.04] p-4 text-[13px] leading-relaxed text-[#2B3D4E] dark:bg-white/[0.04] dark:text-[#C8DCE2]">
                      {activePrep.deepLearningPlan.dimensiProfilLulusan?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {activePrep.deepLearningPlan.dimensiProfilLulusan.map((dim) => (
                            <span
                              key={dim}
                              className="rounded-full bg-[var(--acc)]/[0.09] px-2.5 py-0.5 text-[11.5px] font-medium text-[#0B5E68] dark:bg-[var(--acc-dark)]/[0.16] dark:text-[#7CE0EA]"
                            >
                              {dim}
                            </span>
                          ))}
                        </div>
                      )}
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#587078] dark:text-[#98AEB6]">
                          Prinsip Pembelajaran
                        </p>
                        <p className="mt-0.5 break-words">
                          {activePrep.deepLearningPlan.prinsipDeepLearning}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#587078] dark:text-[#98AEB6]">
                          Asesmen Formatif
                        </p>
                        <p className="mt-0.5 whitespace-pre-line break-words">
                          {activePrep.deepLearningPlan.asesmen?.prosesInstrumen ||
                            activePrep.deepLearningPlan.asesmenFormatif ||
                            '-'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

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
                    <button
                      type="button"
                      onClick={() => onStartJournalFromPrep(activePrep)}
                      className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-white"
                    >
                      <BookOpenCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                      <span>{activePrep.linkedJournalId ? 'Lihat Jurnal' : 'Isi Jurnal Mengajar'}</span>
                    </button>
                  }
                />
              </>
            ) : (
              <div className="py-8 text-center">
                <p className="text-[14px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Simpan materi di Langkah 1 atau 2 terlebih dahulu.
                </p>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="sg-glass-teal mt-4 inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={1.9} />
                  <span>Kembali ke Langkah 1</span>
                </button>
              </div>
            )}
          </div>
        )}
      </CleanSheet>
    </div>
  );
}
