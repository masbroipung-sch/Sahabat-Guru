import { ArrowLeft, ArrowRight, CheckCircle2, Lock, Trash2, Wand2 } from './icons/SolarIconFamily';
import { useMemo, useState } from 'react';
import {
  ClassRoom,
  ProgressNoteCategory,
  Role,
  SchoolProfile,
  StudentProgressNote,
  StudentRecord,
  SubjectMaster,
} from '../types';
import { formatShortDate, TODAY_ISO } from '../utils/date';
import { ExportDocumentPayload } from '../utils/exportDoc';
import {
  CleanSheet,
  CleanSheetHistoryItem,
  SHEET_FIELD_CLASS,
  SHEET_META_SELECT_CLASS,
  StepBar,
  StepFooter,
} from './CleanSheet';
import { useDocumentPreview } from './DocumentExportPreviewModal';

interface PerkembanganMuridViewProps {
  profile: SchoolProfile;
  role: Role;
  userName: string;
  assignedClass?: string;
  classes: ClassRoom[];
  students: StudentRecord[];
  subjects: SubjectMaster[];
  notes: StudentProgressNote[];
  onSaveNote: (note: StudentProgressNote, isNew: boolean) => void;
  onDeleteNote: (id: string) => void;
  onOpenAi: () => void;
}

const CATEGORIES: ProgressNoteCategory[] = [
  'Observasi Perilaku',
  'Kejadian',
  'Bimbingan Individual',
  'Pendampingan',
  'Tindak Lanjut',
  'Kemajuan',
  'Umpan Balik',
];

const BK_STEPS = [
  { id: 1, label: 'Murid & Observasi' },
  { id: 2, label: 'Tindak Lanjut & Simpan' },
];

function categoryTone(cat: ProgressNoteCategory): CleanSheetHistoryItem['statusTone'] {
  if (cat === 'Kejadian') return 'rose';
  if (cat === 'Kemajuan') return 'emerald';
  if (cat === 'Bimbingan Individual' || cat === 'Umpan Balik') return 'indigo';
  if (cat === 'Observasi Perilaku' || cat === 'Pendampingan') return 'teal';
  return 'slate';
}

export function PerkembanganMuridView({
  profile,
  role,
  userName,
  assignedClass,
  classes,
  students,
  subjects,
  notes,
  onSaveNote,
  onDeleteNote,
  onOpenAi,
}: PerkembanganMuridViewProps) {
  const { openPreview } = useDocumentPreview();

  const scopedStudents = useMemo(() => {
    if (role === 'guru' && assignedClass) {
      return students.filter((s) => s.className === assignedClass);
    }
    return students;
  }, [students, role, assignedClass]);

  const scopedNotes = useMemo(() => {
    if (role === 'guru' && assignedClass) {
      return notes.filter((n) => n.className === assignedClass);
    }
    return notes;
  }, [notes, role, assignedClass]);

  const sortedNotes = useMemo(
    () => [...scopedNotes].sort((a, b) => b.date.localeCompare(a.date)),
    [scopedNotes]
  );

  const [catFilter, setCatFilter] = useState<'Semua' | ProgressNoteCategory>('Semua');
  const [activeId, setActiveId] = useState<string | null>(sortedNotes[0]?.id ?? null);
  const [step, setStep] = useState<number>(1);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const [fStudentId, setFStudentId] = useState(scopedStudents[0]?.id || '');
  const [fDate, setFDate] = useState(TODAY_ISO);
  const [fSubject, setFSubject] = useState('Bimbingan & Konseling Kelas');
  const [fCategory, setFCategory] = useState<ProgressNoteCategory>('Observasi Perilaku');
  const [fNote, setFNote] = useState('');
  const [fFollowUp, setFFollowUp] = useState('');

  const activeNote = useMemo(
    () => sortedNotes.find((n) => n.id === activeId) ?? null,
    [sortedNotes, activeId]
  );

  const filteredNotes = useMemo(
    () => (catFilter === 'Semua' ? sortedNotes : sortedNotes.filter((n) => n.category === catFilter)),
    [sortedNotes, catFilter]
  );

  const historyItems: CleanSheetHistoryItem[] = useMemo(
    () =>
      filteredNotes.map((n) => ({
        id: n.id,
        title: n.studentName,
        meta: `${n.category} · ${formatShortDate(n.date)} · ${n.subject}`,
        status: n.category,
        statusTone: categoryTone(n.category),
      })),
    [filteredNotes]
  );

  if (role === 'operator') {
    return (
      <div className="sg-glass-card rounded-[22px] p-10 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-500/12 text-indigo-700 dark:bg-indigo-400/20 dark:text-indigo-200">
          <Lock className="h-5 w-5" strokeWidth={1.7} />
        </div>
        <h2 className="mt-3 text-[17px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
          Akses Dibatasi untuk Perlindungan Data Pribadi
        </h2>
        <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-[#587078] dark:text-[#98AEB6]">
          Catatan perkembangan pedagogis dan pendampingan murid hanya dapat diakses oleh Guru kelas terkait dan Kepala Sekolah.
        </p>
      </div>
    );
  }

  const flashSaved = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(null), 2400);
  };

  const handleStartNew = () => {
    setActiveId(null);
    setStep(1);
    setFStudentId(scopedStudents[0]?.id || '');
    setFDate(TODAY_ISO);
    setFSubject('Bimbingan & Konseling Kelas');
    setFCategory('Observasi Perilaku');
    setFNote('');
    setFFollowUp('');
  };

  const updateActive = (patch: Partial<StudentProgressNote>) => {
    if (!activeNote) return;
    onSaveNote({ ...activeNote, ...patch }, false);
  };

  const handleCreate = () => {
    const stu = students.find((s) => s.id === fStudentId) || scopedStudents[0];
    if (!stu || !fNote.trim()) return;
    const created: StudentProgressNote = {
      id: `sp-${Date.now()}`,
      studentId: stu.id,
      studentName: stu.name,
      className: stu.className,
      date: fDate,
      subject: fSubject,
      category: fCategory,
      note: fNote.trim(),
      followUp: fFollowUp.trim(),
      recordedBy: userName,
    };
    onSaveNote(created, true);
    setActiveId(created.id);
    setFNote('');
    setFFollowUp('');
    flashSaved('Catatan tersimpan');
  };

  const buildPayload = (note: StudentProgressNote): ExportDocumentPayload => ({
    filename: `bk-perilaku-${note.className.toLowerCase().replace(/\s+/g, '-')}-${note.date}`,
    title: `CATATAN BK & PERILAKU — ${note.studentName}`,
    subtitle: `${note.className} · ${note.subject} · ${note.category} · ${formatShortDate(note.date)}`,
    schoolName: profile.name,
    schoolMeta: `NPSN ${profile.npsn} · ${profile.city}, ${profile.province}`,
    author: note.recordedBy,
    sections: [
      { heading: '1. Observasi Faktual Guru', body: note.note },
      { heading: '2. Rencana Umpan Balik & Tindak Lanjut', body: note.followUp || 'Belum diisi.' },
    ],
    regulationBasis: [
      'Permendikbudristek Nomor 21 Tahun 2022 (umpan balik & evaluasi kemajuan belajar).',
      'Prinsip perlindungan data pribadi peserta didik — dokumen bersifat terbatas.',
    ],
    requirementStatus:
      'Dokumen terbatas untuk keperluan pembinaan belajar oleh guru terkait, kepala sekolah, dan orang tua/wali resmi.',
  });

  const currentStudentId = activeNote ? activeNote.studentId : fStudentId;
  const currentStudent =
    scopedStudents.find((s) => s.id === currentStudentId) ||
    students.find((s) => s.id === currentStudentId);
  const currentNoteText = activeNote ? activeNote.note : fNote;
  const currentCategory = activeNote ? activeNote.category : fCategory;
  const currentDate = activeNote ? activeNote.date : fDate;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5 text-[12px] text-[#587078] dark:text-[#98AEB6]">
        <span className="inline-flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5 text-[var(--acc)] dark:text-[#52C6D2]" strokeWidth={1.75} />
          {role === 'guru' && assignedClass
            ? `${assignedClass} · ${scopedStudents.length} murid · Akses terbatas`
            : `${classes.length} rombel · Akses terbatas`}
        </span>
        {savedToast && (
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
            {savedToast}
          </span>
        )}
      </div>

      <CleanSheet
        historyLabel="Riwayat"
        historyCount={filteredNotes.length}
        historyItems={historyItems}
        activeHistoryId={activeId}
        onSelectHistory={(id) => {
          setActiveId(id);
          setStep(1);
        }}
        onCreateNew={handleStartNew}
        createLabel="Catatan Baru"
        historyHeaderSlot={
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as 'Semua' | ProgressNoteCategory)}
            aria-label="Filter kategori"
            className="sg-input h-9 w-full rounded-full px-3.5 text-[12.5px] font-medium"
          >
            <option value="Semua">Semua Kategori ({sortedNotes.length})</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        }
        onPreviewWord={activeNote ? () => openPreview(buildPayload(activeNote), 'word') : undefined}
        onPreviewPdf={activeNote ? () => openPreview(buildPayload(activeNote), 'pdf') : undefined}
        actions={
          activeNote ? (
            <button
              type="button"
              onClick={() => {
                const id = activeNote.id;
                onDeleteNote(id);
                const rest = sortedNotes.filter((n) => n.id !== id);
                setActiveId(rest[0]?.id ?? null);
              }}
              aria-label="Hapus catatan"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#587078] transition-colors hover:bg-rose-500/12 hover:text-rose-600 dark:text-[#98AEB6] dark:hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          ) : undefined
        }
      >
        <StepBar steps={BK_STEPS} currentStep={step} onStepChange={setStep} />

        {step === 1 ? (
          <div className="space-y-4">
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <div className="min-w-0">
                <label className="mb-1.5 block text-[12px] font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                  Nama Murid
                </label>
                <select
                  value={currentStudentId}
                  onChange={(e) => {
                    const stu = students.find((s) => s.id === e.target.value);
                    if (activeNote && stu) {
                      updateActive({ studentId: stu.id, studentName: stu.name, className: stu.className });
                    } else {
                      setFStudentId(e.target.value);
                    }
                  }}
                  className={`${SHEET_META_SELECT_CLASS} w-full`}
                >
                  {scopedStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.className})
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0">
                <label className="mb-1.5 block text-[12px] font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                  Kategori Catatan
                </label>
                <select
                  value={currentCategory}
                  onChange={(e) => {
                    const nextCat = e.target.value as ProgressNoteCategory;
                    if (activeNote) updateActive({ category: nextCat });
                    else setFCategory(nextCat);
                  }}
                  className={`${SHEET_META_SELECT_CLASS} w-full`}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0">
                <label className="mb-1.5 block text-[12px] font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                  Tanggal
                </label>
                <input
                  type="date"
                  value={currentDate}
                  onChange={(e) => {
                    if (activeNote) updateActive({ date: e.target.value });
                    else setFDate(e.target.value);
                  }}
                  className={`${SHEET_META_SELECT_CLASS} w-full tabular-nums`}
                />
              </div>
              <div className="min-w-0">
                <label className="mb-1.5 block text-[12px] font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                  Konteks / Mata Pelajaran
                </label>
                <select
                  value={activeNote ? activeNote.subject : fSubject}
                  onChange={(e) => {
                    if (activeNote) updateActive({ subject: e.target.value });
                    else setFSubject(e.target.value);
                  }}
                  className={`${SHEET_META_SELECT_CLASS} w-full`}
                >
                  <option value="Bimbingan & Konseling Kelas">Bimbingan &amp; Konseling</option>
                  <option value="Pembiasaan & Karakter">Pembiasaan &amp; Karakter</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label className="text-[13px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Observasi Faktual
                </label>
                <span className="text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
                  Catat fakta objektif tanpa label negatif.
                </span>
              </div>
              <textarea
                rows={5}
                value={currentNoteText}
                onChange={(e) => {
                  if (activeNote) updateActive({ note: e.target.value });
                  else setFNote(e.target.value);
                }}
                placeholder="Tuliskan perilaku, peristiwa, atau kemajuan yang teramati secara faktual..."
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
                  <span>Bantu Format AI</span>
                </button>
              }
              right={
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-white"
                >
                  <span>Lanjut: Tindak Lanjut</span>
                  <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
              }
            />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-[14px] bg-[var(--acc)]/[0.045] px-4 py-3 dark:bg-white/[0.045]">
              <p className="text-[11.5px] font-semibold text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">
                {currentCategory} · {formatShortDate(currentDate)}
              </p>
              <h3 className="mt-0.5 break-words text-[18px] font-bold leading-snug text-[#1B2B31] dark:text-[#EAF2F4]">
                {currentStudent?.name || 'Pilih Murid'}
              </h3>
              {currentNoteText && (
                <p className="mt-1.5 whitespace-pre-line break-words text-[13px] leading-relaxed text-[#334A52] dark:text-[#C8DCE2]">
                  {currentNoteText}
                </p>
              )}
            </div>

            <div>
              <label className="mb-1.5 block text-[13px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                Umpan Balik &amp; Tindak Lanjut
              </label>
              <textarea
                rows={4}
                value={activeNote ? activeNote.followUp : fFollowUp}
                onChange={(e) => {
                  if (activeNote) updateActive({ followUp: e.target.value });
                  else setFFollowUp(e.target.value);
                }}
                placeholder="Langkah pendampingan, komunikasi orang tua, atau rencana penguatan..."
                className={SHEET_FIELD_CLASS}
              />
            </div>

            {activeNote && (
              <p className="text-[12px] text-[#587078] dark:text-[#98AEB6]">
                Dicatat oleh {activeNote.recordedBy} · {formatShortDate(activeNote.date)}
              </p>
            )}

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
                activeNote ? (
                  <button
                    type="button"
                    onClick={() => flashSaved('Catatan sudah tersimpan')}
                    className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-white"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                    <span>Selesai</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!fNote.trim() || scopedStudents.length === 0}
                    onClick={handleCreate}
                    className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-white disabled:opacity-50"
                  >
                    <span>Simpan Catatan</span>
                  </button>
                )
              }
            />
          </div>
        )}
      </CleanSheet>
    </div>
  );
}
