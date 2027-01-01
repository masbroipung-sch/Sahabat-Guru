import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Copy,
  FileCheck2,
  FileText,
  History,
  Lock,
  MapPin,
  NotebookPen,
  Pencil,
  Plus,
  Printer,
  Search,
  Trash2,
  UserRound,
  Wand2,
  X,
} from './icons/SolarIconFamily';
import { useEffect, useMemo, useState } from 'react';
import { classNameToSdPhase, gradeToSdPhase } from '../data/guruDefaults';
import {
  AssessmentGroup,
  AssessmentRecord,
  CalendarEvent,
  ClassRoom,
  NavRoute,
  Role,
  RpmStructure,
  SchoolProfile,
  StudentAttendanceRecord,
  SubjectMaster,
  TeachingJournal,
  TeachingMaterial,
  TeachingMaterialType,
  TeachingPrepRecord,
  TeachingScheduleItem,
} from '../types';
import { formatShortDate, TODAY_ISO, TODAY_DAY } from '../utils/date';
import { ExportDocumentPayload } from '../utils/exportDoc';
import {
  CleanSheet,
  CleanSheetHistoryItem,
  SHEET_FIELD_CLASS,
  SHEET_META_SELECT_CLASS,
  SHEET_TITLE_AREA_CLASS,
  SheetSection,
  StepBar,
  StepFooter,
} from './CleanSheet';
import { useDocumentPreview } from './DocumentExportPreviewModal';
import {
  computeRubricRangeLabel,
  createEmptyRpm,
  RpmEditorSection,
} from './RpmEditorSection';
import { UnderlineTabs } from './ScheduleShared';

const INPUT_CLASS = 'sg-input w-full rounded-[11px] px-3 py-2 text-[13px]';

const LABEL_CLASS = 'mb-1.5 block text-[12.5px] font-medium text-[#2B3D4E] dark:text-[#C8DCE2]';

const MATERIAL_TYPES: TeachingMaterialType[] = [
  'RPM',
  'Modul Ajar',
  'Bahan Ajar',
  'LKPD',
  'Media Pembelajaran',
  'Instrumen Asesmen',
  'Rubrik Penilaian',
  'ATP',
  'Bank Soal',
];

function buildEditableMaterialScaffold(params: {
  type: TeachingMaterialType;
  subject: string;
  className: string;
  phase: string;
  objective: string;
  studentCharacteristics: string;
  schoolContext: string;
}): string {
  const obj = params.objective.trim() || '[Isi tujuan pembelajaran sesuai CP resmi & KSP sekolah]';
  const char =
    params.studentCharacteristics.trim() || '[Isi karakteristik/kebutuhan belajar nyata murid kelas Anda]';
  const ctx =
    params.schoolContext.trim() || 'Konteks SDN di Kota Batu, Jawa Timur (sesuaikan lingkungan sekolah)';

  if (params.type === 'LKPD') {
    return `Judul LKPD: [${params.subject} — ${params.className} / ${params.phase}]
Tujuan Pembelajaran: ${obj}
Konteks: ${ctx}
Karakteristik Murid: ${char}

Petunjuk Belajar:
1. [Tulis langkah kerja sederhana dan jelas]
2. [Aktivitas pengamatan / diskusi / latihan]

Pertanyaan Refleksi Murid:
- Apa hal baru yang kamu pahami hari ini?
- Bagian mana yang masih membingungkan?

CATATAN: Draf rekomendasi ini wajib diedit & disetujui guru sebelum digunakan.`;
  }
  if (params.type === 'Rubrik Penilaian') {
    return `Rubrik Penilaian (${params.subject} · ${params.className} / ${params.phase})
Tujuan yang Dinilai: ${obj}

Kriteria Penilaian (ubah sesuai instrumen Anda):
- Kriteria 1 (Pemahaman Konsep): [Perlu Bimbingan / Cukup / Baik / Sangat Baik]
- Kriteria 2 (Ketepatan Proses / Bukti Kerja): [Isi indikator teramati]
- Kriteria 3 (Kemandirian & Tanggung Jawab): [Isi indikator teramati]

Catatan Kebijakan: Tidak menetapkan KKM angka otomatis — selaraskan kriteria ketuntasan dengan KSP sekolah.`;
  }
  return `Draf Kerangka ${params.type} — ${params.subject} (${params.className} · ${params.phase})
1. Tujuan Pembelajaran (Wajib Standar Proses):
${obj}

2. Konteks & Karakteristik Murid:
- Sekolah/Wilayah: ${ctx}
- Karakteristik Murid: ${char}

3. Langkah / Isi Utama:
- Pembukaan: [Apersepsi kontekstual & kesiapan belajar]
- Inti: [Aktivitas belajar aktif, media sederhana, diferensiasi bila perlu]
- Penutup: [Refleksi singkat & penguatan]

4. Asesmen Terhubung (Wajib Standar Proses):
- [Asesmen awal / formatif / sumatif sesuai tujuan]

Sumber Regulasi: Permendikbudristek 16/2022 (Pasal 3–4) & Permendikdasmen 13/2025. Format fleksibel — bukan template kaku wajib pemerintah.`;
}

// ---------------- JADWAL MENGAJAR ----------------
const SCHEDULE_DAYS = [
  { key: 'Senin', short: 'SEN' },
  { key: 'Selasa', short: 'SEL' },
  { key: 'Rabu', short: 'RAB' },
  { key: 'Kamis', short: 'KAM' },
  { key: 'Jumat', short: 'JUM' },
] as const;

type ScheduleDayName = (typeof SCHEDULE_DAYS)[number]['key'];

const SCHEDULE_TIME_SLOTS: Array<{
  start: string;
  end: string;
  label: string;
  period: string;
  duration: string;
  isBreak?: boolean;
}> = [
  { start: '06:00', end: '07:00', label: '06.00 – 07.00', period: 'PAGI', duration: '60 mnt' },
  { start: '07:15', end: '07:50', label: '07.15 – 07.50', period: 'PEMBIASAAN', duration: '35 mnt' },
  { start: '07:50', end: '08:25', label: '07.50 – 08.25', period: 'JAM 1', duration: '35 mnt' },
  { start: '08:25', end: '09:00', label: '08.25 – 09.00', period: 'JAM 2', duration: '35 mnt' },
  { start: '09:00', end: '09:35', label: '09.00 – 09.35', period: 'JAM 3', duration: '35 mnt' },
  { start: '09:35', end: '09:55', label: '09.35 – 09.55', period: 'ISTIRAHAT', duration: '20 mnt', isBreak: true },
  { start: '09:55', end: '10:30', label: '09.55 – 10.30', period: 'JAM 4', duration: '35 mnt' },
  { start: '10:30', end: '11:05', label: '10.30 – 11.05', period: 'JAM 5', duration: '35 mnt' },
  { start: '11:05', end: '11:25', label: '11.05 – 11.25', period: 'ISTIRAHAT', duration: '20 mnt', isBreak: true },
  { start: '11:25', end: '11:55', label: '11.25 – 11.55', period: 'JAM 6', duration: '30 mnt' },
  { start: '11:55', end: '12:30', label: '11.55 – 12.30', period: 'JAM 7', duration: '35 mnt' },
  { start: '12:30', end: '13:05', label: '12.30 – 13.05', period: 'JAM 8', duration: '35 mnt' },
  { start: '13:05', end: '13:35', label: '13.05 – 13.35', period: 'DHUHUR', duration: '30 mnt' },
  { start: '13:35', end: '14:05', label: '13.35 – 14.05', period: 'JAM 9', duration: '30 mnt' },
  { start: '14:05', end: '14:30', label: '14.05 – 14.30', period: 'JAM 10', duration: '25 mnt' },
];

const SCHEDULE_LEGEND: Array<{ abbr: string; full: string }> = [
  { abbr: 'BTQ', full: "Baca Tulis Al-Qur'an" },
  { abbr: 'PJOK', full: 'Pendidikan Jasmani, Olahraga, dan Kesehatan' },
  { abbr: 'MTK', full: 'Matematika' },
  { abbr: 'IPAS', full: 'Ilmu Pengetahuan Alam dan Sosial' },
  { abbr: 'PAI', full: 'Pendidikan Agama Islam' },
  { abbr: 'KKA', full: 'Koding dan Kecerdasan Artifisial' },
  { abbr: 'PLH', full: 'Pendidikan Lingkungan Hidup' },
];

type ScheduleCategoryKey =
  | 'keagamaan'
  | 'bahasa'
  | 'matematika'
  | 'sains'
  | 'pjok'
  | 'seni-pancasila'
  | 'kokurikuler'
  | 'ekskul'
  | 'pembiasaan';

interface ScheduleTone {
  card: string;
  title: string;
  dot: string;
  badge: string;
  meta: string;
  pillText: string;
}

const SCHEDULE_CATEGORIES: Array<{
  key: ScheduleCategoryKey;
  label: string;
  tone: ScheduleTone;
}> = [
  {
    key: 'keagamaan',
    label: 'BTQ / PAI / Agama',
    tone: {
      card: 'border-[#CBEBD7] bg-[#EEF8F2] dark:border-emerald-400/20 dark:bg-[#152D23]',
      title: 'text-[#145C39] dark:text-[#9FE6BF]',
      dot: 'bg-emerald-500 dark:bg-emerald-400',
      badge: 'border-[#CBEBD7]/90 bg-white/85 text-[#145C39] dark:border-emerald-400/25 dark:bg-[#1E3B2E] dark:text-[#B9F2D3]',
      meta: 'text-[#396A52] dark:text-[#86BFA1]',
      pillText: 'text-[#145C39] dark:text-[#9FE6BF]',
    },
  },
  {
    key: 'bahasa',
    label: 'Bahasa',
    tone: {
      card: 'border-[#D3DCF7] bg-[#EFF2FC] dark:border-indigo-400/20 dark:bg-[#1B233B]',
      title: 'text-[#28408B] dark:text-[#BAC9F9]',
      dot: 'bg-indigo-500 dark:bg-indigo-400',
      badge: 'border-[#D3DCF7]/90 bg-white/85 text-[#28408B] dark:border-indigo-400/25 dark:bg-[#232E4D] dark:text-[#CED9FC]',
      meta: 'text-[#4C5E8F] dark:text-[#9AAAD9]',
      pillText: 'text-[#28408B] dark:text-[#BAC9F9]',
    },
  },
  {
    key: 'matematika',
    label: 'Matematika',
    tone: {
      card: 'border-[#DDD5F8] bg-[#F3F0FD] dark:border-violet-400/20 dark:bg-[#231D38]',
      title: 'text-[#5B319F] dark:text-[#D4C4FB]',
      dot: 'bg-violet-500 dark:bg-violet-400',
      badge: 'border-[#DDD5F8]/90 bg-white/85 text-[#5B319F] dark:border-violet-400/25 dark:bg-[#2E264A] dark:text-[#E1D6FC]',
      meta: 'text-[#6C5791] dark:text-[#AE9DD6]',
      pillText: 'text-[#5B319F] dark:text-[#D4C4FB]',
    },
  },
  {
    key: 'sains',
    label: 'IPAS / KKA / PLH',
    tone: {
      card: 'border-[#CAE2F6] bg-[#EEF6FC] dark:border-sky-400/20 dark:bg-[#15293A]',
      title: 'text-[#134D7B] dark:text-[#A8D5FA]',
      dot: 'bg-sky-500 dark:bg-sky-400',
      badge: 'border-[#CAE2F6]/90 bg-white/85 text-[#134D7B] dark:border-sky-400/25 dark:bg-[#1B354B] dark:text-[#C1E2FC]',
      meta: 'text-[#406888] dark:text-[#8BB8DE]',
      pillText: 'text-[#134D7B] dark:text-[#A8D5FA]',
    },
  },
  {
    key: 'pjok',
    label: 'PJOK',
    tone: {
      card: 'border-[#BFE8EC] bg-[#EBF9FA] dark:border-cyan-400/20 dark:bg-[#132B30]',
      title: 'text-[#0D5B66] dark:text-[#8EE2EC]',
      dot: 'bg-cyan-500 dark:bg-cyan-400',
      badge: 'border-[#BFE8EC]/90 bg-white/85 text-[#0D5B66] dark:border-cyan-400/25 dark:bg-[#18383F] dark:text-[#AAECF4]',
      meta: 'text-[#396E76] dark:text-[#7BBFC8]',
      pillText: 'text-[#0D5B66] dark:text-[#8EE2EC]',
    },
  },
  {
    key: 'seni-pancasila',
    label: 'Seni & Pancasila',
    tone: {
      card: 'border-[#C2E3E6] bg-[#ECF7F8] dark:border-[var(--acc-dark)]/25 dark:bg-[#132A2E]',
      title: 'text-[#0F5B64] dark:text-[#88D8E0]',
      dot: 'bg-[var(--acc)] dark:bg-[var(--acc-dark)]',
      badge: 'border-[#C2E3E6]/90 bg-white/85 text-[#0F5B64] dark:border-[var(--acc-dark)]/30 dark:bg-[#19363B] dark:text-[#A3E3EA]',
      meta: 'text-[#3D6D73] dark:text-[#7FB6BE]',
      pillText: 'text-[#0F5B64] dark:text-[#88D8E0]',
    },
  },
  {
    key: 'kokurikuler',
    label: 'Kokurikuler / Literasi',
    tone: {
      card: 'border-[#DCE0ED] bg-[#F4F5FA] dark:border-slate-400/20 dark:bg-[#1E2430]',
      title: 'text-[#33415C] dark:text-[#CBD5E1]',
      dot: 'bg-slate-500 dark:bg-slate-400',
      badge: 'border-[#DCE0ED]/90 bg-white/85 text-[#33415C] dark:border-slate-400/25 dark:bg-[#283040] dark:text-[#DDE4EE]',
      meta: 'text-[#5A6780] dark:text-[#98A6BC]',
      pillText: 'text-[#33415C] dark:text-[#CBD5E1]',
    },
  },
  {
    key: 'ekskul',
    label: 'Ekstrakurikuler',
    tone: {
      card: 'border-[#F4CFDC] bg-[#FDF0F4] dark:border-rose-400/20 dark:bg-[#331B25]',
      title: 'text-[#8E224A] dark:text-[#F8BCD2]',
      dot: 'bg-rose-500 dark:bg-rose-400',
      badge: 'border-[#F4CFDC]/90 bg-white/85 text-[#8E224A] dark:border-rose-400/25 dark:bg-[#432331] dark:text-[#FBD0E0]',
      meta: 'text-[#8E5368] dark:text-[#D59CB1]',
      pillText: 'text-[#8E224A] dark:text-[#F8BCD2]',
    },
  },
  {
    key: 'pembiasaan',
    label: 'Pembiasaan',
    tone: {
      card: 'border-[#DCE7EA] bg-[#F5F9FA] dark:border-white/10 dark:bg-[#1B272C]',
      title: 'text-[#365159] dark:text-[#B8CCD2]',
      dot: 'bg-slate-400 dark:bg-slate-400',
      badge: 'border-[#DCE7EA]/90 bg-white/85 text-[#365159] dark:border-white/15 dark:bg-[#24333A] dark:text-[#D2E0E4]',
      meta: 'text-[#5A737B] dark:text-[#8CA4AC]',
      pillText: 'text-[#48636B] dark:text-[#B0C5CB]',
    },
  },
];

const SCHEDULE_TONE_MAP: Record<ScheduleCategoryKey, ScheduleTone> = SCHEDULE_CATEGORIES.reduce(
  (acc, item) => {
    acc[item.key] = item.tone;
    return acc;
  },
  {} as Record<ScheduleCategoryKey, ScheduleTone>
);

function getScheduleCategory(subject: string): ScheduleCategoryKey {
  if (/istighosah|btq|al-qur|pai|sholat dhuhur|keputrian/i.test(subject)) return 'keagamaan';
  if (/ekstrakurikuler|pramuka/i.test(subject)) return 'ekskul';
  if (/matematika|mtk/i.test(subject)) return 'matematika';
  if (/ipas|ilmu pengetahuan|kka|koding|plh|lingkungan hidup/i.test(subject)) return 'sains';
  if (/pjok|jasmani|olahraga/i.test(subject)) return 'pjok';
  if (/bahasa/i.test(subject)) return 'bahasa';
  if (/seni|pancasila/i.test(subject)) return 'seni-pancasila';
  if (/kokurikuler|literasi/i.test(subject)) return 'kokurikuler';
  return 'pembiasaan';
}

function shortSubjectLabel(raw: string): string {
  const abbrMatch = raw.match(/\(([^)]+)\)$/);
  if (abbrMatch && abbrMatch[1] !== 'Pembiasaan') return abbrMatch[1];
  return raw.replace(/\s*\(Pembiasaan\)$/, '');
}

function compactTeacherName(raw: string): string {
  const withoutTitle = raw.split(',')[0].trim();
  const parts = withoutTitle.split(/\s+/);
  if (parts.length <= 2) return withoutTitle;
  return `${parts[0]} ${parts[1][0]}.`;
}

function compactRoomLabel(raw: string): string {
  return raw
    .replace(/^Ruang\s+/i, '')
    .replace(/\s*\/\s*Chromebook/i, ' · CB')
    .replace(/^Halaman\s*\/\s*/i, '')
    .replace(/^Perpustakaan\s*\/\s*/i, 'Perpus · ');
}

function getTeacherInitials(name: string): string {
  const clean = name.split(',')[0].trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'GR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function getCurrentIndonesianWeekday(): ScheduleDayName | null {
  const dayMap: Record<number, ScheduleDayName> = {
    1: 'Senin',
    2: 'Selasa',
    3: 'Rabu',
    4: 'Kamis',
    5: 'Jumat',
  };
  return dayMap[new Date().getDay()] ?? null;
}

function computeSlotSpanCount(startTime: string, endTime: string): number {
  const count = SCHEDULE_TIME_SLOTS.filter(
    (s) => !s.isBreak && s.start >= startTime && s.end <= endTime
  ).length;
  return Math.max(1, count);
}

const VALID_SLOT_STARTS = SCHEDULE_TIME_SLOTS.filter((s) => !s.isBreak).map((s) => s.start);
const VALID_SLOT_ENDS = SCHEDULE_TIME_SLOTS.filter((s) => !s.isBreak).map((s) => s.end);

export function JadwalMengajarView({
  schedules,
  classes = [],
  onNavigateToJournal,
  onSaveSchedule,
  onDeleteSchedule,
  teacherName,
  academicYear,
  semester,
  defaultClass,
}: {
  schedules: TeachingScheduleItem[];
  classes?: ClassRoom[];
  onNavigateToJournal: () => void;
  onSaveSchedule?: (item: TeachingScheduleItem) => void;
  onDeleteSchedule?: (id: string) => void;
  teacherName?: string;
  academicYear?: string;
  semester?: string;
  defaultClass?: string;
}) {
  const canEdit = Boolean(onSaveSchedule);

  const availableClasses = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const s of schedules) {
      if (s.className && !seen.has(s.className)) {
        seen.add(s.className);
        list.push(s.className);
      }
    }
    return list.length > 0 ? list : ['Kelas V'];
  }, [schedules]);

  const editableClassOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const c of classes) {
      if (c.name && !seen.has(c.name)) {
        seen.add(c.name);
        list.push(c.name);
      }
    }
    for (const name of availableClasses) {
      if (!seen.has(name)) {
        seen.add(name);
        list.push(name);
      }
    }
    return list.length > 0 ? list : ['Kelas V'];
  }, [classes, availableClasses]);

  const subjectSuggestions = useMemo(() => {
    const set = new Set<string>();
    schedules.forEach((s) => set.add(s.subject));
    return Array.from(set).sort();
  }, [schedules]);

  const initialClass = useMemo(() => {
    if (defaultClass && availableClasses.includes(defaultClass)) return defaultClass;
    return availableClasses[0];
  }, [availableClasses, defaultClass]);

  const [selectedClass, setSelectedClass] = useState<string>(initialClass);
  const [viewMode, setViewMode] = useState<'tabel' | 'kartu'>('tabel');
  const [selectedDay, setSelectedDay] = useState<'Semua' | ScheduleDayName>('Semua');
  const [editMode, setEditMode] = useState(false);
  const [editingItem, setEditingItem] = useState<TeachingScheduleItem | null>(null);
  const [isNewEditing, setIsNewEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!availableClasses.includes(selectedClass)) {
      setSelectedClass(availableClasses[0]);
    }
  }, [availableClasses, selectedClass]);

  const classSchedules = useMemo(
    () => schedules.filter((s) => s.className === selectedClass),
    [schedules, selectedClass]
  );

  const todayName = useMemo(() => getCurrentIndonesianWeekday(), []);
  const visibleDays =
    selectedDay === 'Semua'
      ? SCHEDULE_DAYS
      : SCHEDULE_DAYS.filter((d) => d.key === selectedDay);

  const totalWeeklyJp = useMemo(
    () => classSchedules.reduce((sum, s) => sum + s.hours, 0),
    [classSchedules]
  );
  const subtitleParts = [
    semester ? `Semester ${semester}` : null,
    academicYear ? `TA ${academicYear}` : null,
    `${totalWeeklyJp} JP`,
  ].filter(Boolean);

  const openEditModal = (item: TeachingScheduleItem) => {
    setIsNewEditing(false);
    setConfirmDelete(false);
    setEditingItem({ ...item });
  };

  const openCreateModal = (preset?: Partial<TeachingScheduleItem>) => {
    const startTime = preset?.startTime || '07:50';
    const endTime = preset?.endTime || '08:25';
    setIsNewEditing(true);
    setConfirmDelete(false);
    setEditingItem({
      id: `sc-${Date.now()}`,
      day: preset?.day || 'Senin',
      startTime,
      endTime,
      subject: preset?.subject || '',
      className: preset?.className || selectedClass,
      room: preset?.room || `Ruang ${selectedClass}`,
      teacherName: preset?.teacherName || teacherName || '',
      hours: preset?.hours ?? computeSlotSpanCount(startTime, endTime),
    });
  };

  const closeEditorModal = () => {
    setEditingItem(null);
    setConfirmDelete(false);
  };

  const handleSubmitEditor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !onSaveSchedule) return;
    if (!editingItem.subject.trim()) return;
    if (editingItem.endTime <= editingItem.startTime) return;
    onSaveSchedule({
      ...editingItem,
      subject: editingItem.subject.trim(),
      room: editingItem.room.trim() || `Ruang ${editingItem.className}`,
      teacherName: editingItem.teacherName.trim() || teacherName || 'Guru',
      hours: Math.max(1, Number(editingItem.hours) || 1),
    });
    if (editingItem.className !== selectedClass) {
      setSelectedClass(editingItem.className);
    }
    closeEditorModal();
  };

  const findSlotItem = (day: ScheduleDayName, slotStart: string, slotEnd: string) =>
    classSchedules.find(
      (s) => s.day === day && s.startTime <= slotStart && s.endTime >= slotEnd
    );

  // Build merged table matrix cells cleanly matching consecutive blocks
  const skipKeys = new Set<string>();

  return (
    <div className="min-w-0 max-w-full space-y-4">
      {/* Standard tab header matching other views */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4] sm:text-[18px]">
            Jadwal Pelajaran {selectedClass}
          </h2>
          <p className="mt-0.5 text-[13px] text-[#587078] dark:text-[#98AEB6]">
            {subtitleParts.join(' · ')} · Istirahat 09.35–09.55 &amp; 11.05–11.25
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {availableClasses.length > 1 && (
            <div className="sg-glass-segment inline-flex h-9 items-center rounded-full p-1">
              {availableClasses.map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setSelectedClass(cls)}
                  className={`h-7 rounded-full px-3 text-[12px] font-semibold transition-colors ${
                    selectedClass === cls
                      ? 'bg-white text-[var(--acc)] shadow-xs dark:bg-[#1E2E35] dark:text-[var(--acc-ink-dark)]'
                      : 'text-[#587078] hover:text-[#1B2B31] dark:text-[#98AEB6]'
                  }`}
                >
                  {cls}
                </button>
              ))}
            </div>
          )}

          <div className="sg-glass-segment inline-flex h-9 items-center rounded-full p-1">
            <button
              type="button"
              onClick={() => setViewMode('tabel')}
              className={`h-7 rounded-full px-3 text-[12px] font-semibold transition-colors ${
                viewMode === 'tabel'
                  ? 'bg-white text-[var(--acc)] shadow-xs dark:bg-[#1E2E35] dark:text-[var(--acc-ink-dark)]'
                  : 'text-[#587078] hover:text-[#1B2B31] dark:text-[#98AEB6]'
              }`}
            >
              Tabel
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kartu')}
              className={`h-7 rounded-full px-3 text-[12px] font-semibold transition-colors ${
                viewMode === 'kartu'
                  ? 'bg-white text-[var(--acc)] shadow-xs dark:bg-[#1E2E35] dark:text-[var(--acc-ink-dark)]'
                  : 'text-[#587078] hover:text-[#1B2B31] dark:text-[#98AEB6]'
              }`}
            >
              Per Hari
            </button>
          </div>

          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => setEditMode((prev) => !prev)}
                title={editMode ? 'Selesai mengedit jadwal' : 'Edit jadwal pelajaran'}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[12.5px] font-semibold transition-colors ${
                  editMode
                    ? 'border-[var(--acc)]/40 bg-[var(--acc)]/10 text-[var(--acc)] dark:border-[var(--acc-ink-dark)]/40 dark:bg-[var(--acc-dark)]/20 dark:text-[#7CE0EA]'
                    : 'border-[#DCE7EA] bg-white/90 text-[#334A52] hover:border-[var(--acc)]/35 hover:text-[var(--acc)] dark:border-white/10 dark:bg-[#152228]/90 dark:text-[#C8DCE2] dark:hover:text-[#7CE0EA]'
                }`}
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>{editMode ? 'Selesai' : 'Edit'}</span>
              </button>

              {editMode && (
                <button
                  type="button"
                  onClick={() => openCreateModal()}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--acc)]/30 bg-white px-3.5 text-[12.5px] font-semibold text-[var(--acc)] transition-colors hover:bg-[#F2F9FA] dark:border-[var(--acc-ink-dark)]/30 dark:bg-[#152228] dark:text-[#7CE0EA]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Tambah</span>
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={onNavigateToJournal}
            className="sg-glass-teal inline-flex h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-full px-4 text-[12.5px] font-semibold text-white"
          >
            Buka Jurnal
          </button>
        </div>
      </div>

      {editMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-[var(--acc)]/20 bg-[#F1F8F9] px-3.5 py-2 text-[12px] text-[#0F5B64] dark:border-[var(--acc-dark)]/25 dark:bg-[#16272D] dark:text-[#8EE2EC]">
          <span className="inline-flex items-center gap-2 font-medium">
            <Pencil className="h-3.5 w-3.5 shrink-0" />
            <span>Mode edit aktif — klik kartu jadwal untuk mengubah/menghapus, atau klik slot kosong untuk menambah sesi baru.</span>
          </span>
        </div>
      )}

      {viewMode === 'tabel' ? (
        <div className="min-w-0 space-y-4">
          <section className="overflow-hidden rounded-[22px] border border-[#E1ECEF] bg-white shadow-[0_8px_30px_-14px_rgba(15,118,130,0.1)] dark:border-white/10 dark:bg-[#131F25]">
            <div className="overflow-x-auto">
              <div className="grid min-w-[840px] grid-cols-[126px_repeat(5,minmax(0,1fr))] text-[12px]">
                {/* Header Row */}
                <div className="col-start-1 row-start-1 flex items-end border-b border-r border-[#E8F0F2] px-4 py-3.5 dark:border-white/[0.08]">
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#7D939B] dark:text-[#7E97A0]">
                    WAKTU
                  </span>
                </div>
                {SCHEDULE_DAYS.map((day, idx) => {
                  const isToday = day.key === todayName;
                  const colStartClass =
                    (['col-start-2', 'col-start-3', 'col-start-4', 'col-start-5', 'col-start-6'] as const)[idx];
                  return (
                    <div
                      key={day.key}
                      className={`${colStartClass} row-start-1 border-b border-[#E8F0F2] px-3.5 py-3.5 dark:border-white/[0.08] ${
                        idx < SCHEDULE_DAYS.length - 1
                          ? 'border-r border-[#E8F0F2] dark:border-white/[0.08]'
                          : ''
                      } ${isToday ? 'bg-[#F2F9FA] dark:bg-[#17282E]' : ''}`}
                    >
                      <div className="flex items-end justify-between gap-2">
                        <div>
                          <span
                            className={`block text-[10.5px] font-semibold uppercase tracking-[0.08em] ${
                              isToday
                                ? 'text-[var(--acc)] dark:text-[var(--acc-ink-dark)]'
                                : 'text-[#7D939B] dark:text-[#7E97A0]'
                            }`}
                          >
                            {day.short}
                          </span>
                          <span
                            className={`mt-0.5 block text-[13.5px] font-bold tracking-[-0.01em] ${
                              isToday
                                ? 'text-[var(--acc)] dark:text-[#7CE0EA]'
                                : 'text-[#1B2B31] dark:text-[#EAF2F4]'
                            }`}
                          >
                            {day.key}
                          </span>
                        </div>
                        {isToday && (
                          <span className="rounded-full bg-[var(--acc)]/10 px-2 py-0.5 text-[10px] font-semibold text-[var(--acc)] dark:bg-[var(--acc-dark)]/20 dark:text-[#7CE0EA]">
                            Hari Ini
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}

                {/* Slot Rows (strictly equal height so 3 JP = 3×, 2 JP = 2×, 1 JP = 1×) */}
                {SCHEDULE_TIME_SLOTS.map((slot, rowIdx) => {
                  const rowStartClass = (
                    [
                      'row-start-[2]',
                      'row-start-[3]',
                      'row-start-[4]',
                      'row-start-[5]',
                      'row-start-[6]',
                      'row-start-[7]',
                      'row-start-[8]',
                      'row-start-[9]',
                      'row-start-[10]',
                      'row-start-[11]',
                      'row-start-[12]',
                      'row-start-[13]',
                      'row-start-[14]',
                      'row-start-[15]',
                      'row-start-[16]',
                    ] as const
                  )[rowIdx];
                  const isLastRow = rowIdx === SCHEDULE_TIME_SLOTS.length - 1;

                  if (slot.isBreak) {
                    return (
                      <div key={`slot-${slot.label}`} className="contents">
                        <div
                          className={`col-start-1 ${rowStartClass} flex h-[48px] flex-col justify-center border-b border-r border-[#E8F0F2] px-4 dark:border-white/[0.08]`}
                        >
                          <p className="text-[10.5px] font-bold uppercase tracking-[0.04em] text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">
                            {slot.period}
                          </p>
                          <p className="mt-0.5 whitespace-nowrap text-[11px] font-medium tabular-nums text-[#587078] dark:text-[#98AEB6]">
                            {slot.label}
                          </p>
                        </div>
                        <div
                          className={`col-start-2 col-span-5 ${rowStartClass} flex h-[48px] items-center border-b border-[#E8F0F2] px-2 dark:border-white/[0.08]`}
                        >
                          <div className="flex w-full items-center justify-center gap-2 rounded-[12px] border border-[#CBE4E8] bg-[#F1F8F9] px-4 py-1.5 text-center text-[11px] font-bold tracking-[0.08em] text-[var(--acc)] dark:border-[var(--acc-dark)]/25 dark:bg-[#192B31] dark:text-[#7CE0EA]">
                            <span>ISTIRAHAT • {slot.label}</span>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div key={`slot-${slot.label}`} className="contents">
                      {/* Time Column Cell — locks row height to exactly 106px per 1 JP slot */}
                      <div
                        className={`col-start-1 ${rowStartClass} flex h-[106px] flex-col justify-between border-r border-[#E8F0F2] px-4 py-2.5 dark:border-white/[0.08] ${
                          isLastRow ? '' : 'border-b border-[#EEF3F5] dark:border-white/[0.06]'
                        }`}
                      >
                        <div>
                          <p className="text-[10.5px] font-bold uppercase tracking-[0.04em] text-[#1B2B31] dark:text-[#E2ECEF]">
                            {slot.period}
                          </p>
                          <p className="mt-0.5 whitespace-nowrap text-[11px] font-medium tabular-nums text-[#587078] dark:text-[#9BB0B7]">
                            {slot.label}
                          </p>
                        </div>
                        <p className="text-[10px] tabular-nums text-[#90A4AB] dark:text-[#6D858E]">
                          {slot.duration}
                        </p>
                      </div>

                      {/* Subtle background row guides for day columns */}
                      {SCHEDULE_DAYS.map((day, dIdx) => {
                        const isToday = day.key === todayName;
                        const colStartClass = (
                          ['col-start-2', 'col-start-3', 'col-start-4', 'col-start-5', 'col-start-6'] as const
                        )[dIdx];
                        return (
                          <div
                            key={`bg-${rowIdx}-${day.key}`}
                            className={`${colStartClass} ${rowStartClass} ${
                              isLastRow
                                ? ''
                                : 'border-b border-[#EEF3F5] dark:border-white/[0.06]'
                            } ${
                              dIdx < SCHEDULE_DAYS.length - 1
                                ? 'border-r border-[#EEF3F5] dark:border-white/[0.06]'
                                : ''
                            } ${isToday ? 'bg-[#F8FCFD] dark:bg-[#162429]/55' : ''}`}
                          />
                        );
                      })}

                      {/* Schedule Cards / Empty Placeholders */}
                      {SCHEDULE_DAYS.map((day, dIdx) => {
                        const key = `${rowIdx}-${dIdx}`;
                        if (skipKeys.has(key)) return null;

                        const colStartClass = (
                          ['col-start-2', 'col-start-3', 'col-start-4', 'col-start-5', 'col-start-6'] as const
                        )[dIdx];
                        const item = findSlotItem(day.key, slot.start, slot.end);
                        if (!item) {
                          return (
                            <div
                              key={`empty-${rowIdx}-${day.key}`}
                              className={`${colStartClass} ${rowStartClass} z-10 p-1.5`}
                            >
                              {editMode && canEdit ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openCreateModal({
                                      day: day.key,
                                      startTime: slot.start,
                                      endTime: slot.end,
                                      className: selectedClass,
                                    })
                                  }
                                  className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-[14px] border border-dashed border-[var(--acc)]/35 bg-[#F4FAFB]/70 text-[11px] font-semibold text-[var(--acc)] transition-colors hover:bg-[#EAF5F7] dark:border-[var(--acc-ink-dark)]/30 dark:bg-[#17272D]/60 dark:text-[#7CE0EA]"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  <span>Tambah</span>
                                </button>
                              ) : (
                                <div className="flex h-full w-full items-center justify-center rounded-[14px] border border-dashed border-[#E3ECEF] text-[11px] text-[#9BB0B7] dark:border-white/[0.07] dark:text-[#5B737C]">
                                  —
                                </div>
                              )}
                            </div>
                          );
                        }

                        // Compute vertical rowSpan matching consecutive slots of the same session
                        let rowSpan = 1;
                        while (rowIdx + rowSpan < SCHEDULE_TIME_SLOTS.length) {
                          const nextSlot = SCHEDULE_TIME_SLOTS[rowIdx + rowSpan];
                          if (nextSlot.isBreak) break;
                          const nextItem = findSlotItem(day.key, nextSlot.start, nextSlot.end);
                          if (nextItem && nextItem.id === item.id) {
                            rowSpan += 1;
                          } else {
                            break;
                          }
                        }

                        // Compute horizontal colSpan for identical afternoon activities (Senin–Kamis) only when not editing
                        let colSpan = 1;
                        if (!editMode && /^(Sholat Dhuhur|Ekstrakurikuler)$/.test(item.subject)) {
                          while (dIdx + colSpan < SCHEDULE_DAYS.length) {
                            const nextDay = SCHEDULE_DAYS[dIdx + colSpan];
                            const adj = findSlotItem(nextDay.key, slot.start, slot.end);
                            if (
                              adj &&
                              adj.subject === item.subject &&
                              adj.startTime === item.startTime &&
                              adj.endTime === item.endTime
                            ) {
                              colSpan += 1;
                            } else {
                              break;
                            }
                          }
                        }

                        for (let r = 0; r < rowSpan; r += 1) {
                          for (let c = 0; c < colSpan; c += 1) {
                            if (r === 0 && c === 0) continue;
                            skipKeys.add(`${rowIdx + r}-${dIdx + c}`);
                          }
                        }

                        const rowSpanClass =
                          (
                            {
                              1: 'row-span-1',
                              2: 'row-span-2',
                              3: 'row-span-3',
                              4: 'row-span-4',
                            } as Record<number, string>
                          )[rowSpan] || 'row-span-1';
                        const colSpanClass =
                          (
                            {
                              1: 'col-span-1',
                              2: 'col-span-2',
                              3: 'col-span-3',
                              4: 'col-span-4',
                              5: 'col-span-5',
                            } as Record<number, string>
                          )[colSpan] || 'col-span-1';

                        const category = getScheduleCategory(item.subject);
                        const tone = SCHEDULE_TONE_MAP[category];
                        const displayLabel = shortSubjectLabel(item.subject);
                        const timeRangeLabel = `${item.startTime.replace(':', '.')} – ${item.endTime.replace(':', '.')}`;

                        return (
                          <div
                            key={`card-${rowIdx}-${day.key}`}
                            className={`${colStartClass} ${colSpanClass} ${rowStartClass} ${rowSpanClass} group relative z-10 p-1.5`}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                editMode && canEdit ? openEditModal(item) : onNavigateToJournal()
                              }
                              title={`${item.subject} (${timeRangeLabel}) · ${item.hours} JP · ${item.room} · ${item.teacherName}`}
                              className={`flex h-full min-h-0 w-full cursor-pointer flex-col justify-between overflow-hidden rounded-[14px] border text-left transition-all duration-150 hover:-translate-y-0.5 hover:shadow-sm ${
                                rowSpan >= 2 ? 'p-3' : 'px-2.5 py-2'
                              } ${tone.card} ${
                                editMode && canEdit ? 'ring-1 ring-[var(--acc)]/25' : ''
                              }`}
                            >
                              <div className="min-w-0 pr-5">
                                <p
                                  className={`${
                                    rowSpan >= 2 ? 'text-[13px]' : 'line-clamp-1 text-[11.5px]'
                                  } font-bold leading-snug ${tone.title}`}
                                >
                                  {displayLabel}
                                </p>

                                <div className="mt-1 flex flex-wrap items-center gap-1">
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold leading-none ${tone.badge}`}
                                  >
                                    <span>{item.hours} JP</span>
                                    {rowSpan >= 2 && (
                                      <span className="font-medium opacity-80">
                                        · {timeRangeLabel}
                                      </span>
                                    )}
                                  </span>
                                  {colSpan === 1 &&
                                    displayLabel !== item.subject &&
                                    item.subject.includes('(Pembiasaan)') && (
                                      <span
                                        className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[9.5px] font-medium leading-none opacity-85 ${tone.badge}`}
                                      >
                                        Pembiasaan
                                      </span>
                                    )}
                                </div>

                                {rowSpan >= 2 && (
                                  <div className="mt-2.5 flex items-center gap-1" aria-hidden="true">
                                    {Array.from({ length: item.hours }).map((_, tickIdx) => (
                                      <span
                                        key={tickIdx}
                                        className={`h-1 w-4 rounded-full opacity-55 ${tone.dot}`}
                                      />
                                    ))}
                                  </div>
                                )}
                              </div>

                              {colSpan > 1 ? (
                                <div
                                  className={`mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10.5px] font-medium ${tone.meta}`}
                                >
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="h-3 w-3 shrink-0 opacity-75" />
                                    <span>{compactRoomLabel(item.room)}</span>
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <UserRound className="h-3 w-3 shrink-0 opacity-75" />
                                    <span>{item.teacherName}</span>
                                  </span>
                                  <span className="inline-flex items-center rounded-md border border-current/15 bg-white/75 px-1.5 py-0.5 text-[10px] font-semibold leading-none dark:bg-black/20">
                                    Senin–Kamis
                                  </span>
                                </div>
                              ) : (
                                <div
                                  className={`space-y-0.5 text-[10px] font-medium leading-tight ${tone.meta}`}
                                >
                                  <p className="flex items-center gap-1 truncate">
                                    <MapPin className="h-3 w-3 shrink-0 opacity-75" />
                                    <span className="truncate">
                                      {compactRoomLabel(item.room)}
                                    </span>
                                  </p>
                                  <p className="flex items-center gap-1 truncate">
                                    <UserRound className="h-3 w-3 shrink-0 opacity-75" />
                                    <span className="truncate">
                                      {compactTeacherName(item.teacherName)}
                                    </span>
                                  </p>
                                </div>
                              )}
                            </button>

                            {canEdit && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditModal(item);
                                }}
                                aria-label={`Edit ${item.subject}`}
                                title="Edit jadwal"
                                className={`absolute right-3 top-3 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-[var(--acc)]/20 bg-white/95 text-[var(--acc)] shadow-xs transition-opacity hover:bg-[var(--acc)] hover:text-white dark:border-white/15 dark:bg-[#1B2B31]/95 dark:text-[#7CE0EA] dark:hover:bg-[var(--acc-dark)] dark:hover:text-[#0B171B] ${
                                  editMode ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                                }`}
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="rounded-[18px] border border-[#E1ECEF] bg-white/90 px-4 py-3.5 dark:border-white/10 dark:bg-[#152228]/90">
            <p className="mb-2 text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#6B848E] dark:text-[#8CA4AC]">
              Keterangan Singkatan
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-[12px] text-[#334A52] dark:text-[#C8DCE2]">
              {SCHEDULE_LEGEND.map((item) => (
                <span key={item.abbr}>
                  <strong className="font-bold text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">
                    {item.abbr}
                  </strong>
                  : {item.full}
                </span>
              ))}
            </div>
          </section>
        </div>
      ) : (
        <div className="min-w-0 space-y-4">
          <UnderlineTabs
            activeId={selectedDay}
            onChange={setSelectedDay}
            tabs={([
              { id: 'Semua' as const, label: 'Semua' },
              ...SCHEDULE_DAYS.map((d) => ({
                id: d.key,
                label: d.key === todayName ? `${d.key} · Hari Ini` : d.key,
              })),
            ])}
          />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visibleDays.map((day) => {
              const dayItems = classSchedules.filter((s) => s.day === day.key);
              const isToday = day.key === todayName;
              return (
                <section
                  key={day.key}
                  className="rounded-[22px] border border-[#E1ECEF] bg-white p-4 shadow-[0_6px_24px_-12px_rgba(15,118,130,0.08)] dark:border-white/10 dark:bg-[#131F25]"
                >
                  <div className="mb-3 flex items-center justify-between border-b border-[#EEF3F5] pb-3 dark:border-white/[0.08]">
                    <div className="flex items-center gap-2">
                      <div>
                        <span className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-[#7D939B] dark:text-[#7E97A0]">
                          {day.short}
                        </span>
                        <h3 className="text-[15px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4]">
                          {day.key}
                        </h3>
                      </div>
                      {isToday && (
                        <span className="rounded-full bg-[var(--acc)]/10 px-2 py-0.5 text-[10px] font-semibold text-[var(--acc)] dark:bg-[var(--acc-dark)]/20 dark:text-[#7CE0EA]">
                          Hari Ini
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-full bg-[#F1F6F8] px-2.5 py-1 text-[11.5px] font-semibold tabular-nums text-[#456069] dark:bg-white/[0.06] dark:text-[#B4C8CF]">
                        {dayItems.reduce((sum, i) => sum + i.hours, 0)} JP
                      </span>
                      {canEdit && editMode && (
                        <button
                          type="button"
                          onClick={() =>
                            openCreateModal({
                              day: day.key,
                              className: selectedClass,
                            })
                          }
                          aria-label={`Tambah jadwal ${day.key}`}
                          title={`Tambah jadwal ${day.key}`}
                          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border border-[var(--acc)]/25 bg-[#F1F8F9] text-[var(--acc)] hover:bg-[var(--acc)] hover:text-white dark:border-[var(--acc-ink-dark)]/30 dark:bg-[#192B31] dark:text-[#7CE0EA]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {dayItems.length === 0 ? (
                    <p className="py-8 text-center text-[13px] text-[#587078] dark:text-[#98AEB6]">
                      Tidak ada jadwal untuk {selectedClass}.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {dayItems.map((item) => {
                        const category = getScheduleCategory(item.subject);
                        const tone = SCHEDULE_TONE_MAP[category];
                        const jpHeightClass =
                          item.hours >= 3
                            ? 'min-h-[124px]'
                            : item.hours === 2
                              ? 'min-h-[100px]'
                              : 'min-h-[80px]';
                        return (
                          <div key={item.id} className="group relative">
                            <button
                              type="button"
                              onClick={() =>
                                editMode && canEdit ? openEditModal(item) : onNavigateToJournal()
                              }
                              className={`flex w-full cursor-pointer flex-col justify-between gap-2 rounded-[14px] border p-3 text-left transition-all hover:-translate-y-0.5 hover:shadow-sm ${jpHeightClass} ${tone.card}`}
                            >
                              <div className="flex items-start justify-between gap-2 pr-7">
                                <span
                                  className={`text-[11px] font-semibold tabular-nums ${tone.meta}`}
                                >
                                  {item.startTime.replace(':', '.')} –{' '}
                                  {item.endTime.replace(':', '.')}
                                </span>
                                <span
                                  className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold leading-none ${tone.badge}`}
                                >
                                  {item.hours} JP
                                </span>
                              </div>
                              <p className={`text-[13px] font-bold leading-snug ${tone.title}`}>
                                {item.subject}
                              </p>
                              <div
                                className={`flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-medium ${tone.meta}`}
                              >
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="h-3 w-3 shrink-0 opacity-75" />
                                  <span>{item.room}</span>
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <UserRound className="h-3 w-3 shrink-0 opacity-75" />
                                  <span>{compactTeacherName(item.teacherName)}</span>
                                </span>
                              </div>
                            </button>

                            {canEdit && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditModal(item);
                                }}
                                aria-label={`Edit ${item.subject}`}
                                title="Edit jadwal"
                                className={`absolute right-2.5 top-2.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-[var(--acc)]/20 bg-white/95 text-[var(--acc)] shadow-xs transition-opacity hover:bg-[var(--acc)] hover:text-white dark:border-white/15 dark:bg-[#1B2B31]/95 dark:text-[#7CE0EA] ${
                                  editMode ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                                }`}
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal Edit / Tambah Jadwal */}
      {editingItem && canEdit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
          onClick={closeEditorModal}
        >
          <form
            onSubmit={handleSubmitEditor}
            onClick={(e) => e.stopPropagation()}
            className="sg-glass w-full max-w-lg space-y-4 rounded-[22px] border border-white/60 bg-white p-5 shadow-2xl dark:border-white/10 dark:bg-[#152228]"
          >
            <div className="flex items-center justify-between border-b border-[#E8F0F2] pb-3 dark:border-white/[0.08]">
              <h3 className="text-[16px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                {isNewEditing ? 'Tambah Jadwal Pelajaran' : 'Edit Jadwal Pelajaran'}
              </h3>
              <button
                type="button"
                onClick={closeEditorModal}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[#587078] hover:bg-slate-100 dark:text-[#98AEB6] dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className={LABEL_CLASS}>Kelas</label>
                <select
                  value={editingItem.className}
                  onChange={(e) =>
                    setEditingItem((prev) =>
                      prev ? { ...prev, className: e.target.value } : prev
                    )
                  }
                  className={INPUT_CLASS}
                >
                  {editableClassOptions.map((cls) => (
                    <option key={cls} value={cls}>
                      {cls}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={LABEL_CLASS}>Hari</label>
                <select
                  value={editingItem.day}
                  onChange={(e) =>
                    setEditingItem((prev) =>
                      prev
                        ? { ...prev, day: e.target.value as TeachingScheduleItem['day'] }
                        : prev
                    )
                  }
                  className={INPUT_CLASS}
                >
                  {SCHEDULE_DAYS.map((d) => (
                    <option key={d.key} value={d.key}>
                      {d.key}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className={LABEL_CLASS}>Mata Pelajaran / Kegiatan</label>
                <input
                  type="text"
                  required
                  list="sg-schedule-subjects"
                  value={editingItem.subject}
                  onChange={(e) =>
                    setEditingItem((prev) =>
                      prev ? { ...prev, subject: e.target.value } : prev
                    )
                  }
                  placeholder="Contoh: Matematika (MTK)"
                  className={INPUT_CLASS}
                />
                <datalist id="sg-schedule-subjects">
                  {subjectSuggestions.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className={LABEL_CLASS}>Jam Mulai</label>
                <select
                  value={editingItem.startTime}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    setEditingItem((prev) => {
                      if (!prev) return prev;
                      const nextEnd =
                        prev.endTime > nextStart
                          ? prev.endTime
                          : VALID_SLOT_ENDS.find((t) => t > nextStart) || prev.endTime;
                      return {
                        ...prev,
                        startTime: nextStart,
                        endTime: nextEnd,
                        hours: computeSlotSpanCount(nextStart, nextEnd),
                      };
                    });
                  }}
                  className={INPUT_CLASS}
                >
                  {VALID_SLOT_STARTS.map((t) => (
                    <option key={t} value={t}>
                      {t.replace(':', '.')}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={LABEL_CLASS}>Jam Selesai</label>
                <select
                  value={editingItem.endTime}
                  onChange={(e) => {
                    const nextEnd = e.target.value;
                    setEditingItem((prev) =>
                      prev
                        ? {
                            ...prev,
                            endTime: nextEnd,
                            hours: computeSlotSpanCount(prev.startTime, nextEnd),
                          }
                        : prev
                    );
                  }}
                  className={INPUT_CLASS}
                >
                  {VALID_SLOT_ENDS.filter((t) => t > editingItem.startTime).map((t) => (
                    <option key={t} value={t}>
                      {t.replace(':', '.')}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={LABEL_CLASS}>Jumlah JP</label>
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={editingItem.hours}
                  onChange={(e) =>
                    setEditingItem((prev) =>
                      prev ? { ...prev, hours: Math.max(1, Number(e.target.value) || 1) } : prev
                    )
                  }
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label className={LABEL_CLASS}>Ruang</label>
                <input
                  type="text"
                  value={editingItem.room}
                  onChange={(e) =>
                    setEditingItem((prev) =>
                      prev ? { ...prev, room: e.target.value } : prev
                    )
                  }
                  placeholder="Ruang Kelas V"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label className={LABEL_CLASS}>Nama Guru / Pembina</label>
                <input
                  type="text"
                  value={editingItem.teacherName}
                  onChange={(e) =>
                    setEditingItem((prev) =>
                      prev ? { ...prev, teacherName: e.target.value } : prev
                    )
                  }
                  placeholder="Nama pengajar"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E8F0F2] pt-3.5 dark:border-white/[0.08]">
              {!isNewEditing && onDeleteSchedule ? (
                confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteSchedule(editingItem.id);
                        closeEditorModal();
                      }}
                      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-rose-600 px-3.5 text-[12.5px] font-semibold text-white hover:bg-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Ya, Hapus</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="h-9 cursor-pointer rounded-full px-3 text-[12.5px] font-semibold text-[#587078] hover:text-[#1B2B31] dark:text-[#98AEB6]"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 text-[12.5px] font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-400/25 dark:bg-rose-500/15 dark:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Hapus</span>
                  </button>
                )
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={closeEditorModal}
                  className="h-9 cursor-pointer rounded-full border border-[#DCE7EA] bg-white px-4 text-[12.5px] font-semibold text-[#334A52] hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.06] dark:text-[#C8DCE2]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="sg-glass-teal h-9 cursor-pointer rounded-full px-4 text-[12.5px] font-semibold text-white"
                >
                  Simpan
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ---------------- JURNAL MENGAJAR ----------------
export function JurnalMengajarView({
  journals,
  classes,
  schedules = [],
  preps = [],
  events = [],
  subjects = [],
  studentAttendance = [],
  profile,
  teacherName,
  teacherNip,
  initialTab = 'harian',
  onChangeTab,
  autoOpenNew,
  prepDraft,
  aiDraftText,
  onClearAutoOpen,
  onClearPrepDraft,
  onClearAiDraft,
  onSaveJournal,
  onDeleteJournal,
}: {
  journals: TeachingJournal[];
  classes: ClassRoom[];
  schedules?: TeachingScheduleItem[];
  preps?: TeachingPrepRecord[];
  events?: CalendarEvent[];
  subjects?: SubjectMaster[];
  studentAttendance?: StudentAttendanceRecord[];
  profile?: SchoolProfile;
  teacherName: string;
  teacherNip?: string;
  initialTab?: 'harian' | 'rekap';
  onChangeTab?: (tab: 'harian' | 'rekap') => void;
  autoOpenNew?: boolean;
  prepDraft?: TeachingPrepRecord | null;
  aiDraftText?: string;
  onClearAutoOpen?: () => void;
  onClearPrepDraft?: () => void;
  onClearAiDraft?: () => void;
  onSaveJournal: (j: TeachingJournal) => void;
  onDeleteJournal: (id: string) => void;
  onOpenAi: () => void;
}) {
  const { openPreview } = useDocumentPreview();
  const [statusFilter, setStatusFilter] = useState<'Semua' | 'Selesai' | 'Draf'>('Semua');
  const [periodFilter, setPeriodFilter] = useState<
    'Hari' | 'Minggu' | 'Bulan' | 'Semester' | 'Tahun' | 'Rentang'
  >('Semester');
  const [rangeStart, setRangeStart] = useState(`${TODAY_ISO.slice(0, 4)}-07-01`);
  const [rangeEnd, setRangeEnd] = useState(TODAY_ISO);
  const [search, setSearch] = useState('');

  const sortedJournals = useMemo(
    () => [...journals].sort((a, b) => b.date.localeCompare(a.date)),
    [journals]
  );

  const [activeId, setActiveId] = useState<string | null>(sortedJournals[0]?.id ?? null);
  const [step, setStep] = useState<number>(1);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const journalSteps = [
    { id: 1, label: 'Pilih & Topik' },
    { id: 2, label: 'Kegiatan Kelas' },
    { id: 3, label: 'Refleksi & Simpan' },
  ];

  const [fDate, setFDate] = useState(TODAY_ISO);
  const [fClass, setFClass] = useState(classes[0]?.name || 'Kelas V');
  const [fSubject, setFSubject] = useState(subjects[0]?.name || 'Matematika');
  const [fTime, setFTime] = useState('07:30 – 09:00');
  const [fGoal, setFGoal] = useState('');
  const [fTopic, setFTopic] = useState('');
  const [fActivities, setFActivities] = useState('');
  const [fPresent, setFPresent] = useState(28);
  const [fTotal, setFTotal] = useState(28);
  const [fNotes, setFNotes] = useState('');
  const [fReflection, setFReflection] = useState('');
  const [fFollowUp, setFFollowUp] = useState('');
  const [fLinkedPrepId, setFLinkedPrepId] = useState<string | undefined>(undefined);
  const [fStatus, setFStatus] = useState<'Selesai' | 'Draf'>('Draf');

  const activeJournal = useMemo(
    () => sortedJournals.find((j) => j.id === activeId) ?? null,
    [sortedJournals, activeId]
  );

  const todaySchedules = useMemo(
    () => schedules.filter((s) => s.day === TODAY_DAY),
    [schedules]
  );

  const currentDate = activeJournal ? activeJournal.date : fDate;
  const calendarHolidayForDate = useMemo(
    () => events.find((e) => e.date === currentDate && e.category === 'hari-libur'),
    [events, currentDate]
  );

  const flashSaved = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(null), 2400);
  };

  const resolveAttendanceForClass = (dateIso: string, clsName: string) => {
    const att = studentAttendance.find((r) => r.date === dateIso && r.className === clsName);
    const total =
      att?.entries.length ||
      classes.find((c) => c.name === clsName)?.studentCount ||
      28;
    const present = att
      ? att.entries.filter((e) => e.status === 'Hadir').length
      : total;
    return { present, total };
  };

  const startNew = (preset?: TeachingScheduleItem) => {
    setActiveId(null);
    setFDate(TODAY_ISO);
    const defaultClass =
      preset?.className || classes.find((c) => c.name.includes('5'))?.name || classes[0]?.name || 'Kelas V';
    const { present, total } = resolveAttendanceForClass(TODAY_ISO, defaultClass);
    setFClass(defaultClass);
    setFSubject(preset?.subject || subjects[0]?.name || 'Matematika');
    setFTime(preset ? `${preset.startTime} – ${preset.endTime}` : '07:30 – 09:00');
    setFGoal('');
    setFTopic('');
    setFActivities('');
    setFPresent(present);
    setFTotal(total);
    setFNotes('');
    setFReflection('');
    setFFollowUp('');
    setFLinkedPrepId(undefined);
    setFStatus('Draf');
    setAiNotice(null);
    setStep(1);
  };

  const startFromPrep = (prep: TeachingPrepRecord) => {
    const existing = prep.linkedJournalId
      ? sortedJournals.find((j) => j.id === prep.linkedJournalId)
      : undefined;
    if (existing) {
      setActiveId(existing.id);
      setStep(1);
      return;
    }
    const targetDate = prep.date || TODAY_ISO;
    const { present, total } = resolveAttendanceForClass(targetDate, prep.className);
    const dl = prep.deepLearningPlan;
    const synthesizedActivities = dl
      ? [
          `• Awal: ${dl.kegiatanAwal}`,
          `• Memahami: ${dl.memahami}`,
          `• Mengaplikasi: ${dl.mengaplikasi}`,
          `• Merefleksi: ${dl.merefleksi}`,
          `• Penutup: ${dl.kegiatanPenutup}`,
        ].join('\n')
      : prep.activityOutline;

    setActiveId(null);
    setFDate(targetDate);
    setFClass(prep.className);
    setFSubject(prep.subject);
    setFTime(prep.timeSlot);
    setFTopic(prep.topic);
    setFGoal(dl?.tujuanPembelajaran || prep.learningGoal);
    setFActivities(synthesizedActivities);
    setFPresent(present);
    setFTotal(total);
    setFNotes('');
    setFReflection(
      dl
        ? `Pembelajaran mendalam (${dl.prinsipDeepLearning}) terlaksana. Sesuaikan catatan ketercapaian murid.`
        : ''
    );
    setFFollowUp('');
    setFLinkedPrepId(prep.id);
    setFStatus('Selesai');
    setAiNotice('Terisi otomatis dari Persiapan Mengajar. Silakan tinjau lalu lanjut ke refleksi.');
    setStep(2);
    onChangeTab?.('harian');
  };

  useEffect(() => {
    if (autoOpenNew) {
      startNew();
      onClearAutoOpen?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenNew]);

  useEffect(() => {
    if (prepDraft) {
      startFromPrep(prepDraft);
      onClearPrepDraft?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prepDraft]);

  useEffect(() => {
    if (aiDraftText) {
      if (activeJournal) {
        onSaveJournal({
          ...activeJournal,
          learningActivities: activeJournal.learningActivities
            ? `${activeJournal.learningActivities}\n\n${aiDraftText}`
            : aiDraftText,
        });
      } else {
        setFActivities((prev) => (prev ? `${prev}\n\n${aiDraftText}` : aiDraftText));
      }
      onClearAiDraft?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aiDraftText]);

  const updateActive = (patch: Partial<TeachingJournal>) => {
    if (!activeJournal) return;
    const nextPresent = patch.presentCount ?? activeJournal.presentCount;
    const nextTotal = patch.totalStudents ?? activeJournal.totalStudents;
    const absent = Math.max(0, nextTotal - nextPresent);
    onSaveJournal({
      ...activeJournal,
      ...patch,
      attendanceSummary: absent === 0 ? `${nextPresent} Hadir` : `${nextPresent} Hadir, ${absent} Tidak hadir`,
    });
  };

  const handleSaveNew = () => {
    if (!fTopic.trim()) return;
    const absent = Math.max(0, fTotal - fPresent);
    const id = `jr-${Date.now()}`;
    onSaveJournal({
      id,
      date: fDate,
      className: fClass,
      subject: fSubject,
      timeSlot: fTime,
      topic: fTopic.trim(),
      learningGoal: fGoal.trim() || undefined,
      learningActivities: fActivities.trim(),
      attendanceSummary: absent === 0 ? `${fPresent} Hadir` : `${fPresent} Hadir, ${absent} Tidak hadir`,
      presentCount: fPresent,
      totalStudents: fTotal,
      studentNotes: fNotes.trim(),
      reflection: fReflection.trim(),
      followUp: fFollowUp.trim() || undefined,
      linkedPrepId: fLinkedPrepId,
      status: fStatus,
      teacherName,
    });
    setActiveId(id);
    flashSaved('Jurnal tersimpan');
  };

  const handleAiAssistJournal = async () => {
    const cleanTopic = (activeJournal ? activeJournal.topic : fTopic).trim();
    const cls = activeJournal ? activeJournal.className : fClass;
    const sbj = activeJournal ? activeJournal.subject : fSubject;
    const tm = activeJournal ? activeJournal.timeSlot : fTime;
    if (!cleanTopic) {
      setAiNotice('Isi judul materi terlebih dahulu agar saran AI tepat.');
      return;
    }
    setAiLoading(true);
    setAiNotice(null);
    try {
      const phase = classNameToSdPhase(cls);
      const response = await fetch('/api/gemini/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `Susun ringkasan singkat Jurnal Mengajar untuk ${cls} (${phase}), mapel ${sbj}, jam ${tm}, materi "${cleanTopic}". Berikan 3 poin padat: (1) Kegiatan Pembelajaran Mendalam (Awal, Memahami, Mengaplikasi, Merefleksi, Penutup), (2) Refleksi Guru singkat, dan (3) Tindak Lanjut 1 kalimat. Gunakan Bahasa Indonesia langsung tanpa basa-basi.`,
          contextTitle: 'Jurnal Mengajar',
          schoolName: profile?.name || 'SD Negeri Pesanggrahan 01 Batu',
          schoolJenjang: profile?.jenjang || 'SD',
          activeRegulations: [
            'Permendikbudristek 16/2022 (Standar Proses)',
            'Permendikdasmen 13/2025 (Pembelajaran Mendalam)',
          ],
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.text) {
        throw new Error(data?.error || 'Gagal mendapatkan saran AI.');
      }
      const generated = String(data.text).trim();
      const autoGoal = `Murid ${cls} (${phase}) memahami dan mempraktikkan "${cleanTopic}" pada ${sbj}.`;
      const autoRef = `Pembelajaran "${cleanTopic}" berlangsung bermakna dan menggembirakan; sesuaikan catatan pencapaian aktual murid.`;

      if (activeJournal) {
        updateActive({
          learningGoal: activeJournal.learningGoal?.trim() || autoGoal,
          learningActivities: generated,
          reflection: activeJournal.reflection.trim() || autoRef,
        });
      } else {
        if (!fGoal.trim()) setFGoal(autoGoal);
        setFActivities(generated);
        if (!fReflection.trim()) setFReflection(autoRef);
      }
      setAiNotice('Draf AI siap — tinjau dan sesuaikan dengan kondisi nyata di kelas.');
      setStep(2);
    } catch (err) {
      setAiNotice(err instanceof Error ? err.message : 'Gagal menghubungi AI.');
    } finally {
      setAiLoading(false);
    }
  };

  const schoolMeta = profile
    ? `${profile.address}, ${profile.city}, ${profile.province}${profile.postalCode ? `, ${profile.postalCode}` : ''} · Telp ${profile.phone}`
    : 'Kota Batu, Jawa Timur';

  const buildJournalPayload = (
    rowsToExport: TeachingJournal[],
    labelSlug: string
  ): ExportDocumentPayload => ({
    filename: `jurnal-mengajar-${labelSlug}-${TODAY_ISO}`,
    title: 'JURNAL MENGAJAR HARIAN GURU',
    subtitle: `SEMESTER ${profile?.semester === 'Genap' ? 'II' : 'I'} TAHUN AJARAN ${profile?.academicYear || '2026/2027'}`,
    orientation: 'landscape',
    kopTop: profile?.kopHeaderTop,
    kopSub: profile?.kopHeaderSub,
    schoolName: profile?.name || 'SD Negeri Pesanggrahan 01 Batu',
    schoolMeta,
    author: teacherName,
    sections: [],
    tables: [
      {
        headers: [
          'Tanggal',
          'Kelas',
          'Mata Pelajaran',
          'Materi/Kegiatan Pembelajaran',
          'Refleksi Guru (Deep Learning)',
          'Catatan Siswa',
        ],
        rows: rowsToExport.map((j) => [
          formatShortDate(j.date),
          j.className,
          j.subject,
          `${j.topic}\n${j.learningActivities || ''}`.trim(),
          `${j.reflection || '—'}${j.followUp ? `\nTindak lanjut: ${j.followUp}` : ''}`,
          `${j.attendanceSummary}\n${j.studentNotes || '—'}`,
        ]),
      },
    ],
    signature: {
      leftRole: `Kepala ${profile?.name || 'SD Negeri Pesanggrahan 01'}`,
      leftName: profile?.principalName || 'Miswanto, S.Ag., M.Pd.H.',
      leftNip: profile?.principalNip,
      rightPlaceDate: `${profile?.city || 'Batu'}, ${formatShortDate(TODAY_ISO)}`,
      rightRole: 'Guru Kelas/Mapel',
      rightName: teacherName,
      rightNip: teacherNip,
    },
    regulationBasis: [
      'Permendikbudristek Nomor 16 Tahun 2022 (Standar Proses — menekankan refleksi pembelajaran).',
    ],
    requirementStatus: 'Format 6 kolom siap cetak dan unduh.',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const todayTs = new Date(TODAY_ISO).getTime();
    return sortedJournals.filter((j) => {
      if (statusFilter !== 'Semua' && j.status !== statusFilter) return false;
      const jTs = new Date(j.date).getTime();
      const diffDays = Math.abs(todayTs - jTs) / (1000 * 60 * 60 * 24);
      if (periodFilter === 'Hari' && j.date !== TODAY_ISO) return false;
      if (periodFilter === 'Minggu' && diffDays > 7) return false;
      if (periodFilter === 'Bulan' && j.date.slice(0, 7) !== TODAY_ISO.slice(0, 7)) return false;
      if (periodFilter === 'Tahun' && j.date.slice(0, 4) !== TODAY_ISO.slice(0, 4)) return false;
      if (periodFilter === 'Rentang') {
        if (rangeStart && j.date < rangeStart) return false;
        if (rangeEnd && j.date > rangeEnd) return false;
      }
      if (!q) return true;
      return (
        j.topic.toLowerCase().includes(q) ||
        j.subject.toLowerCase().includes(q) ||
        j.className.toLowerCase().includes(q)
      );
    });
  }, [sortedJournals, statusFilter, periodFilter, rangeStart, rangeEnd, search]);

  const historyItems: CleanSheetHistoryItem[] = useMemo(
    () =>
      sortedJournals.map((j) => ({
        id: j.id,
        title: j.topic,
        meta: `${formatShortDate(j.date)} · ${j.className} · ${j.subject}`,
        status: j.status,
        statusTone: j.status === 'Selesai' ? 'emerald' : 'indigo',
      })),
    [sortedJournals]
  );

  return (
    <div className="space-y-3">
      {(initialTab === 'rekap' || savedToast) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[13px] text-[#587078] dark:text-[#98AEB6]">
            {initialTab === 'rekap' ? (
              <span>
                <strong className="font-bold text-[#1B2B31] dark:text-[#EAF2F4]">{journals.length}</strong> entri ·{' '}
                {journals.filter((j) => j.status === 'Selesai').length} selesai
              </span>
            ) : (
              <span />
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {savedToast && (
              <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                {savedToast}
              </span>
            )}
            {initialTab === 'rekap' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openPreview(buildJournalPayload(filtered, periodFilter.toLowerCase()), 'word')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/80 bg-white/75 px-3.5 text-[12.5px] font-medium text-[#334A52] hover:bg-white dark:border-white/12 dark:bg-white/[0.06] dark:text-[#EAF2F4]"
                >
                  <FileText className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300" strokeWidth={1.7} />
                  Word
                </button>
                <button
                  type="button"
                  onClick={() => openPreview(buildJournalPayload(filtered, periodFilter.toLowerCase()), 'pdf')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/80 bg-white/75 px-3.5 text-[12.5px] font-medium text-[#334A52] hover:bg-white dark:border-white/12 dark:bg-white/[0.06] dark:text-[#EAF2F4]"
                >
                  <Printer className="h-3.5 w-3.5 text-[var(--acc)] dark:text-[#52C6D2]" strokeWidth={1.7} />
                  PDF
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {initialTab === 'harian' ? (
        <CleanSheet
          historyLabel="Riwayat"
          historyCount={sortedJournals.length}
          historyItems={historyItems}
          activeHistoryId={activeId}
          onSelectHistory={(id) => {
            setActiveId(id);
            setStep(1);
            setAiNotice(null);
          }}
          onCreateNew={() => startNew()}
          createLabel="Baru"
          onPreviewWord={
            activeJournal
              ? () => openPreview(buildJournalPayload([activeJournal], activeJournal.className.toLowerCase().replace(/\s+/g, '-')), 'word')
              : undefined
          }
          onPreviewPdf={
            activeJournal
              ? () => openPreview(buildJournalPayload([activeJournal], activeJournal.className.toLowerCase().replace(/\s+/g, '-')), 'pdf')
              : undefined
          }
          actions={
            activeJournal ? (
              <button
                type="button"
                onClick={() => {
                  const id = activeJournal.id;
                  onDeleteJournal(id);
                  const rest = sortedJournals.filter((j) => j.id !== id);
                  setActiveId(rest[0]?.id ?? null);
                  setStep(1);
                }}
                aria-label="Hapus jurnal"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#587078] transition-colors hover:bg-rose-500/12 hover:text-rose-600 dark:text-[#98AEB6] dark:hover:text-rose-300"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            ) : undefined
          }
        >
          <StepBar steps={journalSteps} currentStep={step} onStepChange={setStep} />

          {calendarHolidayForDate && (
            <div className="mb-4 flex items-center gap-2 rounded-[12px] bg-rose-50/80 px-3.5 py-2 text-[12.5px] text-rose-700 dark:bg-rose-500/15 dark:text-rose-200">
              <AlertTriangle className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              <span className="break-words">Tanggal ini tercatat hari libur: {calendarHolidayForDate.title}</span>
            </div>
          )}

          {aiNotice && (
            <div className="mb-4 rounded-[12px] bg-indigo-50/75 px-3.5 py-2.5 text-[12.5px] leading-snug text-[#334A52] dark:bg-indigo-500/[0.14] dark:text-[#D0DCF2]">
              {aiNotice}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              {(preps.length > 0 || todaySchedules.length > 0) && (
                <div>
                  <p className="mb-2 text-[12px] font-medium text-[#587078] dark:text-[#98AEB6]">
                    Ambil cepat dari persiapan atau jadwal hari ini
                  </p>
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    {preps.slice(0, 3).map((prep) => (
                      <button
                        key={prep.id}
                        type="button"
                        onClick={() => startFromPrep(prep)}
                        className="max-w-full truncate rounded-full border border-[var(--acc)]/20 bg-[var(--acc)]/[0.08] px-3 py-1.5 text-left text-[12px] font-medium text-[#0B5E68] transition-colors hover:bg-[var(--acc)]/[0.14] dark:border-[var(--acc-dark)]/30 dark:bg-[var(--acc-dark)]/16 dark:text-[#7CE0EA]"
                      >
                        {prep.topic}
                      </button>
                    ))}
                    {todaySchedules.slice(0, 3).map((sc) => (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => startNew(sc)}
                        className="max-w-full truncate rounded-full border border-white/80 bg-white/65 px-3 py-1.5 text-left text-[12px] font-medium text-[#334A52] transition-colors hover:bg-white dark:border-white/10 dark:bg-white/[0.05] dark:text-[#C8DCE2]"
                      >
                        {sc.subject} · {sc.className}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block min-w-0">
                  <span className={LABEL_CLASS}>Tanggal</span>
                  <input
                    type="date"
                    value={activeJournal ? activeJournal.date : fDate}
                    onChange={(e) => {
                      if (activeJournal) updateActive({ date: e.target.value });
                      else setFDate(e.target.value);
                    }}
                    className={`${SHEET_META_SELECT_CLASS} w-full tabular-nums`}
                  />
                </label>

                <label className="block min-w-0">
                  <span className={LABEL_CLASS}>Kelas</span>
                  <select
                    value={activeJournal ? activeJournal.className : fClass}
                    onChange={(e) => {
                      if (activeJournal) updateActive({ className: e.target.value });
                      else setFClass(e.target.value);
                    }}
                    className={`${SHEET_META_SELECT_CLASS} w-full`}
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block min-w-0">
                  <span className={LABEL_CLASS}>Mata Pelajaran</span>
                  <select
                    value={activeJournal ? activeJournal.subject : fSubject}
                    onChange={(e) => {
                      if (activeJournal) updateActive({ subject: e.target.value });
                      else setFSubject(e.target.value);
                    }}
                    className={`${SHEET_META_SELECT_CLASS} w-full`}
                  >
                    {subjects.length > 0 ? (
                      subjects.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name}
                        </option>
                      ))
                    ) : (
                      <option value={activeJournal ? activeJournal.subject : fSubject}>
                        {activeJournal ? activeJournal.subject : fSubject}
                      </option>
                    )}
                  </select>
                </label>

                <label className="block min-w-0">
                  <span className={LABEL_CLASS}>Jam Pelajaran</span>
                  <input
                    type="text"
                    value={activeJournal ? activeJournal.timeSlot : fTime}
                    onChange={(e) => {
                      if (activeJournal) updateActive({ timeSlot: e.target.value });
                      else setFTime(e.target.value);
                    }}
                    placeholder="07:30 – 09:00"
                    className={`${SHEET_META_SELECT_CLASS} w-full tabular-nums`}
                  />
                </label>
              </div>

              <div>
                <span className={LABEL_CLASS}>Materi / Topik yang Diajarkan</span>
                <textarea
                  rows={2}
                  value={activeJournal ? activeJournal.topic : fTopic}
                  onChange={(e) => {
                    if (activeJournal) updateActive({ topic: e.target.value });
                    else setFTopic(e.target.value);
                  }}
                  placeholder="Contoh: Penjumlahan Pecahan Berpenyebut Berbeda"
                  className={SHEET_TITLE_AREA_CLASS}
                />
              </div>

              <StepFooter
                left={
                  <button
                    type="button"
                    disabled={aiLoading || !(activeJournal ? activeJournal.topic : fTopic).trim()}
                    onClick={() => void handleAiAssistJournal()}
                    className="sg-btn-ai inline-flex h-9 items-center gap-1.5 px-3.5 text-[12.5px] font-semibold disabled:opacity-50"
                  >
                    <Wand2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {aiLoading ? 'Menyusun...' : 'Bantu Isi AI'}
                  </button>
                }
                right={
                  <button
                    type="button"
                    disabled={!(activeJournal ? activeJournal.topic : fTopic).trim()}
                    onClick={() => setStep(2)}
                    className="sg-btn-soft inline-flex h-9 items-center gap-1.5 px-4 text-[12.5px] font-semibold disabled:opacity-50"
                  >
                    <span>Lanjut Manual</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                }
              />
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--acc)]/[0.09] pb-4 dark:border-white/[0.08]">
                <div className="min-w-0 flex-1">
                  <p className="text-[11.5px] font-medium text-[#587078] dark:text-[#98AEB6]">
                    {activeJournal ? `${activeJournal.className} · ${activeJournal.subject} · ${formatShortDate(activeJournal.date)}` : `${fClass} · ${fSubject} · ${formatShortDate(fDate)}`}
                  </p>
                  <h3 className="mt-0.5 break-words text-[17px] font-bold leading-snug text-[#1B2B31] dark:text-[#EAF2F4]">
                    {activeJournal ? activeJournal.topic : fTopic}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-9 items-center gap-1 rounded-full bg-[var(--acc)]/[0.07] px-3 text-[12px] font-medium tabular-nums text-[#334A52] dark:bg-white/[0.06] dark:text-[#C8DCE2]">
                    Hadir
                    <input
                      type="number"
                      min={0}
                      value={activeJournal ? activeJournal.presentCount : fPresent}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (activeJournal) updateActive({ presentCount: v });
                        else setFPresent(v);
                      }}
                      aria-label="Jumlah hadir"
                      className="w-9 bg-transparent text-center font-bold focus:outline-none"
                    />
                    /
                    <input
                      type="number"
                      min={1}
                      value={activeJournal ? activeJournal.totalStudents : fTotal}
                      onChange={(e) => {
                        const v = Math.max(1, Number(e.target.value));
                        if (activeJournal) updateActive({ totalStudents: v });
                        else setFTotal(v);
                      }}
                      aria-label="Total murid"
                      className="w-9 bg-transparent text-center font-bold focus:outline-none"
                    />
                  </span>

                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={() => void handleAiAssistJournal()}
                    className="sg-btn-ai inline-flex h-9 shrink-0 items-center gap-1.5 px-3.5 text-[12.5px] font-semibold disabled:opacity-60"
                  >
                    <Wand2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {aiLoading ? 'Menyusun...' : 'Bantu Isi AI'}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Tujuan Pembelajaran
                </label>
                <input
                  type="text"
                  value={activeJournal ? activeJournal.learningGoal || '' : fGoal}
                  onChange={(e) => {
                    if (activeJournal) updateActive({ learningGoal: e.target.value });
                    else setFGoal(e.target.value);
                  }}
                  placeholder="Tujuan yang ditargetkan pada pertemuan ini..."
                  className={SHEET_FIELD_CLASS}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Kegiatan Pembelajaran
                </label>
                <textarea
                  rows={6}
                  value={activeJournal ? activeJournal.learningActivities : fActivities}
                  onChange={(e) => {
                    if (activeJournal) updateActive({ learningActivities: e.target.value });
                    else setFActivities(e.target.value);
                  }}
                  placeholder="Awal, Memahami, Mengaplikasi, Merefleksi, Penutup..."
                  className={SHEET_FIELD_CLASS}
                />
              </div>

              <StepFooter
                left={
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-[#587078] transition-colors hover:bg-black/[0.04] hover:text-[#1B2B31] dark:text-[#98AEB6] dark:hover:bg-white/[0.06] dark:hover:text-[#EAF2F4]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} />
                    <span>Ubah Topik</span>
                  </button>
                }
                right={
                  <button
                    type="button"
                    onClick={() => setStep(3)}
                    className="sg-glass-teal inline-flex h-10 items-center gap-1.5 rounded-full px-5 text-[13px] font-semibold text-white"
                  >
                    <span>Lanjut: Refleksi</span>
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                }
              />
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--acc)]/[0.09] pb-4 dark:border-white/[0.08]">
                <div className="min-w-0 flex-1">
                  <p className="text-[11.5px] font-medium text-[#587078] dark:text-[#98AEB6]">
                    Langkah akhir · Refleksi &amp; status jurnal
                  </p>
                  <h3 className="mt-0.5 break-words text-[17px] font-bold leading-snug text-[#1B2B31] dark:text-[#EAF2F4]">
                    {activeJournal ? activeJournal.topic : fTopic}
                  </h3>
                </div>
                <select
                  value={activeJournal ? activeJournal.status : fStatus}
                  onChange={(e) => {
                    const next = e.target.value as 'Selesai' | 'Draf';
                    if (activeJournal) updateActive({ status: next });
                    else setFStatus(next);
                  }}
                  aria-label="Status jurnal"
                  className={SHEET_META_SELECT_CLASS}
                >
                  <option value="Draf">Draf</option>
                  <option value="Selesai">Selesai</option>
                </select>
              </div>

              <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                <div className="min-w-0">
                  <label className="mb-1.5 block text-[13px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Refleksi Guru
                  </label>
                  <textarea
                    rows={3}
                    value={activeJournal ? activeJournal.reflection : fReflection}
                    onChange={(e) => {
                      if (activeJournal) updateActive({ reflection: e.target.value });
                      else setFReflection(e.target.value);
                    }}
                    placeholder="Hal yang berjalan baik dan tantangan..."
                    className={SHEET_FIELD_CLASS}
                  />
                </div>
                <div className="min-w-0">
                  <label className="mb-1.5 block text-[13px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Catatan Murid
                  </label>
                  <textarea
                    rows={3}
                    value={activeJournal ? activeJournal.studentNotes : fNotes}
                    onChange={(e) => {
                      if (activeJournal) updateActive({ studentNotes: e.target.value });
                      else setFNotes(e.target.value);
                    }}
                    placeholder="Keaktifan atau murid yang perlu pendampingan..."
                    className={SHEET_FIELD_CLASS}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[13px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Tindak Lanjut
                </label>
                <input
                  type="text"
                  value={activeJournal ? activeJournal.followUp || '' : fFollowUp}
                  onChange={(e) => {
                    if (activeJournal) updateActive({ followUp: e.target.value });
                    else setFFollowUp(e.target.value);
                  }}
                  placeholder="Langkah penguatan atau perbaikan pertemuan berikutnya..."
                  className={SHEET_FIELD_CLASS}
                />
              </div>

              <StepFooter
                left={
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-[#587078] transition-colors hover:bg-black/[0.04] hover:text-[#1B2B31] dark:text-[#98AEB6] dark:hover:bg-white/[0.06] dark:hover:text-[#EAF2F4]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} />
                    <span>Kembali</span>
                  </button>
                }
                right={
                  activeJournal ? (
                    <button
                      type="button"
                      onClick={() => {
                        updateActive({ status: 'Selesai' });
                        flashSaved('Jurnal diperbarui');
                      }}
                      className="sg-glass-teal inline-flex h-10 items-center gap-1.5 rounded-full px-5 text-[13px] font-semibold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                      <span>Tandai Selesai</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!fTopic.trim()}
                      onClick={handleSaveNew}
                      className="sg-glass-teal inline-flex h-10 items-center gap-1.5 rounded-full px-5 text-[13px] font-semibold text-white disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                      <span>Simpan Jurnal</span>
                    </button>
                  )
                }
              />
            </div>
          )}
        </CleanSheet>
      ) : (
        <div className="sg-glass overflow-hidden rounded-[20px]">
          <div className="space-y-3 border-b border-slate-200/70 px-5 py-4 dark:border-white/[0.08]">
            <div>
              <h2 className="text-[15px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4]">
                Rekap Jurnal Mengajar
              </h2>
              <p className="mt-0.5 text-[12px] text-[#587078] dark:text-[#98AEB6]">
                {filtered.length} catatan jurnal pembelajaran
              </p>
            </div>
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2.5">
              <div className="sg-input flex h-9 w-full min-w-0 flex-1 items-center gap-2 rounded-[10px] px-3 sm:min-w-[200px] sm:max-w-[280px]">
                <Search className="h-3.5 w-3.5 shrink-0 text-[#587078] dark:text-[#98AEB6]" strokeWidth={1.7} />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari materi atau mapel..."
                  className="w-full min-w-0 bg-transparent text-[12.5px] text-[#1B2B31] placeholder:text-[#587078] focus:outline-none dark:text-[#EAF2F4] dark:placeholder:text-[#7D959E]"
                />
              </div>

              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <select
                  value={periodFilter}
                  onChange={(e) =>
                    setPeriodFilter(
                      e.target.value as 'Hari' | 'Minggu' | 'Bulan' | 'Semester' | 'Tahun' | 'Rentang'
                    )
                  }
                  aria-label="Filter periode"
                  className="sg-input h-9 max-w-full rounded-[10px] px-3 text-[12.5px] font-medium"
                >
                  <option value="Hari">Hari Ini</option>
                  <option value="Minggu">Minggu Ini</option>
                  <option value="Bulan">Bulan Ini</option>
                  <option value="Semester">Semester</option>
                  <option value="Tahun">Tahun Ini</option>
                  <option value="Rentang">Rentang Tanggal</option>
                </select>

                {periodFilter === 'Rentang' && (
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <input
                      type="date"
                      value={rangeStart}
                      onChange={(e) => setRangeStart(e.target.value)}
                      className="sg-input h-9 min-w-0 max-w-full rounded-[10px] px-2.5 text-[12.5px] tabular-nums"
                    />
                    <span className="text-[12px] text-[#587078]">–</span>
                    <input
                      type="date"
                      value={rangeEnd}
                      onChange={(e) => setRangeEnd(e.target.value)}
                      className="sg-input h-9 min-w-0 max-w-full rounded-[10px] px-2.5 text-[12.5px] tabular-nums"
                    />
                  </div>
                )}

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'Semua' | 'Selesai' | 'Draf')}
                  aria-label="Filter status"
                  className="sg-input h-9 max-w-full rounded-[10px] px-3 text-[12.5px] font-medium"
                >
                  <option value="Semua">Semua Status</option>
                  <option value="Selesai">Selesai</option>
                  <option value="Draf">Draf</option>
                </select>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="sg-table-grid w-full min-w-[820px] text-left text-[12.5px]">
              <thead>
                <tr>
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-4 py-3">Kelas &amp; Mapel</th>
                  <th className="px-4 py-3">Materi &amp; Kegiatan</th>
                  <th className="px-4 py-3">Refleksi</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-[13px] text-[#587078] dark:text-[#98AEB6]">
                      Belum ada catatan jurnal pada filter ini.
                    </td>
                  </tr>
                ) : (
                  filtered.map((j) => (
                    <tr key={j.id} className="align-top transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.03]">
                      <td className="px-5 py-3.5 tabular-nums text-[#334A52] dark:text-[#C8DCE2] whitespace-nowrap">
                        <div className="font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">{formatShortDate(j.date)}</div>
                        <div className="text-[11px] text-[#587078] dark:text-[#98AEB6]">{j.timeSlot}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">{j.subject}</div>
                        <div className="text-[11.5px] text-[#587078] dark:text-[#98AEB6]">{j.className} · {j.attendanceSummary}</div>
                      </td>
                      <td className="max-w-[280px] px-4 py-3.5">
                        <p className="break-words font-semibold leading-snug text-[#1B2B31] dark:text-[#EAF2F4]">{j.topic}</p>
                        <p className="mt-0.5 break-words leading-snug text-[#587078] dark:text-[#98AEB6]">{j.learningActivities || '—'}</p>
                      </td>
                      <td className="max-w-[220px] px-4 py-3.5">
                        <p className="break-words leading-snug text-[#334A52] dark:text-[#C8DCE2]">{j.reflection || '—'}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center rounded-[6px] border px-2 py-0.5 text-[11.5px] font-semibold whitespace-nowrap ${
                            j.status === 'Selesai'
                              ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'border-indigo-200/80 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300'
                          }`}
                        >
                          {j.status}
                        </span>
                      </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openPreview(buildJournalPayload([j], j.className.toLowerCase().replace(/\s+/g, '-')), 'word')}
                              aria-label="Pratinjau Word"
                              className="flex h-8 w-8 items-center justify-center rounded-full text-indigo-600 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-500/15"
                            >
                              <FileText className="h-3.5 w-3.5" strokeWidth={1.7} />
                            </button>
                            <button
                              type="button"
                              onClick={() => openPreview(buildJournalPayload([j], j.className.toLowerCase().replace(/\s+/g, '-')), 'pdf')}
                              aria-label="Pratinjau PDF"
                              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--acc)] hover:bg-[var(--acc)]/10 dark:text-[#52C6D2]"
                            >
                              <Printer className="h-3.5 w-3.5" strokeWidth={1.7} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveId(j.id);
                                onChangeTab?.('harian');
                              }}
                              aria-label="Edit jurnal"
                              className="flex h-8 w-8 items-center justify-center rounded-full text-[#587078] hover:bg-white/80 dark:text-[#98AEB6] dark:hover:bg-white/10"
                            >
                              <Pencil className="h-3.5 w-3.5" strokeWidth={1.7} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteJournal(j.id)}
                              aria-label="Hapus jurnal"
                              className="flex h-8 w-8 items-center justify-center rounded-full text-[#587078] hover:bg-rose-500/12 hover:text-rose-600 dark:text-[#98AEB6] dark:hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.7} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
      )}
    </div>
  );
}

// ---------------- PERANGKAT AJAR ----------------
export type MaterialFilterGroup =
  | 'Semua'
  | TeachingMaterialType
  | 'Modul-RPP'
  | 'Bahan-Media'
  | 'Instrumen-Rubrik';

export function PerangkatAjarView({
  materials,
  classes,
  subjects = [],
  profile,
  role,
  authorName,
  initialTypeFilter = 'Semua',
  autoOpenNew,
  onClearAutoOpen,
  onSaveMaterial,
  onDeleteMaterial,
  onUpdateStatus,
  onOpenAi,
}: {
  materials: TeachingMaterial[];
  classes: ClassRoom[];
  subjects?: SubjectMaster[];
  profile?: SchoolProfile;
  role: Role;
  authorName: string;
  initialTypeFilter?: MaterialFilterGroup;
  autoOpenNew?: boolean;
  onClearAutoOpen?: () => void;
  onSaveMaterial: (m: TeachingMaterial, isEdit?: boolean) => void;
  onDeleteMaterial?: (id: string) => void;
  onUpdateStatus: (id: string, status: TeachingMaterial['status']) => void;
  onOpenAi: () => void;
}) {
  const { openPreview } = useDocumentPreview();
  const [typeFilter, setTypeFilter] = useState<MaterialFilterGroup>(initialTypeFilter);

  useEffect(() => {
    setTypeFilter(initialTypeFilter);
  }, [initialTypeFilter]);

  const filtered = useMemo(
    () =>
      materials.filter((m) => {
        if (typeFilter === 'Modul-RPP') {
          return m.type === 'RPM' || m.type === 'Modul Ajar';
        }
        if (typeFilter === 'Bahan-Media') {
          return m.type === 'Bahan Ajar' || m.type === 'Media Pembelajaran';
        }
        if (typeFilter === 'Instrumen-Rubrik') {
          return (
            m.type === 'Instrumen Asesmen' ||
            m.type === 'Rubrik Penilaian' ||
            m.type === 'Bank Soal'
          );
        }
        if (typeFilter !== 'Semua' && m.type !== typeFilter) return false;
        return true;
      }),
    [materials, typeFilter]
  );

  const [activeId, setActiveId] = useState<string | null>(filtered[0]?.id ?? materials[0]?.id ?? null);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const activeMaterial = useMemo(
    () => materials.find((m) => m.id === activeId) ?? null,
    [materials, activeId]
  );

  // Draft fields when creating new
  const [fTitle, setFTitle] = useState('');
  const [fType, setFType] = useState<TeachingMaterialType>('RPM');
  const [fSubject, setFSubject] = useState(
    subjects.find((s) => s.name.includes('IPAS'))?.name || subjects[0]?.name || 'IPAS'
  );
  const [fClass, setFClass] = useState(
    classes.find((c) => c.name.includes('V') || c.name.includes('5'))?.name || classes[0]?.name || 'Kelas V'
  );
  const [fObjective, setFObjective] = useState('');
  const [fSummary, setFSummary] = useState('');
  const [fStudentChar, setFStudentChar] = useState('');
  const [fSchoolCtx, setFSchoolCtx] = useState(
    profile ? `${profile.name}, ${profile.city}` : 'Lingkungan SDN Kota Batu'
  );
  const [fContentBody, setFContentBody] = useState('');
  const [fRpm, setFRpm] = useState<RpmStructure>(createEmptyRpm);

  const flashSaved = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast(null), 2400);
  };

  const handleStartNew = () => {
    setActiveId(null);
    setFTitle('');
    setFType('RPM');
    setFObjective('');
    setFSummary('');
    setFStudentChar('');
    setFSchoolCtx(profile ? `${profile.name}, ${profile.city}` : 'Lingkungan SDN Kota Batu');
    setFContentBody('');
    setFRpm(createEmptyRpm());
  };

  useEffect(() => {
    if (autoOpenNew) {
      handleStartNew();
      onClearAutoOpen?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenNew]);

  const updateActive = (patch: Partial<TeachingMaterial>) => {
    if (!activeMaterial) return;
    const nextClass = patch.className ?? activeMaterial.className;
    onSaveMaterial(
      {
        ...activeMaterial,
        ...patch,
        phase: classNameToSdPhase(nextClass),
        updatedAt: TODAY_ISO,
      },
      true
    );
  };

  const handleDuplicate = (m: TeachingMaterial) => {
    const id = `ma-${Date.now()}`;
    onSaveMaterial(
      {
        ...m,
        id,
        title: `${m.title} (Salinan)`,
        status: 'Draf',
        updatedAt: TODAY_ISO,
        author: authorName,
        rpm: m.rpm ? JSON.parse(JSON.stringify(m.rpm)) : undefined,
      },
      false
    );
    setActiveId(id);
    flashSaved('Dokumen diduplikat');
  };

  const handleGenerateDraft = () => {
    const curType = activeMaterial ? activeMaterial.type : fType;
    const curSubject = activeMaterial ? activeMaterial.subject : fSubject;
    const curClass = activeMaterial ? activeMaterial.className : fClass;
    const curObj = activeMaterial ? activeMaterial.objective : fObjective;
    const curChar = activeMaterial ? activeMaterial.studentCharacteristics || '' : fStudentChar;
    const curCtx = activeMaterial ? activeMaterial.schoolContext || '' : fSchoolCtx;
    const phase = classNameToSdPhase(curClass);
    const scaffold = buildEditableMaterialScaffold({
      type: curType,
      subject: curSubject,
      className: curClass,
      phase,
      objective: curObj,
      studentCharacteristics: curChar,
      schoolContext: curCtx,
    });
    if (activeMaterial) {
      updateActive({ contentBody: scaffold });
    } else {
      setFContentBody(scaffold);
      if (!fTitle.trim()) {
        setFTitle(`${curType} ${curSubject} — ${curClass} (${phase})`);
      }
    }
    flashSaved('Kerangka dibuat');
  };

  const handleCreateNew = () => {
    if (!fTitle.trim()) return;
    const id = `ma-${Date.now()}`;
    onSaveMaterial(
      {
        id,
        title: fTitle.trim(),
        type: fType,
        subject: fSubject.trim(),
        className: fClass,
        phase: classNameToSdPhase(fClass),
        semester: profile ? `${profile.semester} ${profile.academicYear}` : 'Ganjil 2026/2027',
        objective: fObjective.trim(),
        summary: fSummary.trim() || `Dokumen ${fType} untuk ${fClass} (${classNameToSdPhase(fClass)}).`,
        contentBody: fContentBody.trim() || undefined,
        studentCharacteristics: fStudentChar.trim() || undefined,
        schoolContext: fSchoolCtx.trim() || undefined,
        regulationRefs:
          fType === 'RPM'
            ? [
                'Permendikbudristek 16/2022 (Standar Proses)',
                'Permendikdasmen 10/2025 (8 Dimensi Profil Lulusan)',
                'Permendikdasmen 13/2025 (Kurikulum / KKA mapel pilihan SD)',
                'Permendikbudristek 21/2022 (Standar Penilaian)',
              ]
            : ['Permendikbudristek 16/2022 (Pasal 3–4)', 'Permendikdasmen 13/2025'],
        rpm: fType === 'RPM' ? fRpm : undefined,
        updatedAt: TODAY_ISO,
        status: 'Draf',
        author: authorName,
      },
      false
    );
    setActiveId(id);
    flashSaved('Perangkat tersimpan');
  };

  const buildMaterialPayload = (m: TeachingMaterial): ExportDocumentPayload => {
    const schoolMeta = profile
      ? `${profile.address}, ${profile.city}, ${profile.province}${profile.postalCode ? `, ${profile.postalCode}` : ''} · Telp. ${profile.phone}`
      : 'Kota Batu, Jawa Timur';

    if (m.type === 'RPM' && m.rpm) {
      const r = m.rpm;
      return {
        filename: `rpm-${m.subject.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${m.className.toLowerCase().replace(/\s+/g, '-')}`,
        title: 'RENCANA PEMBELAJARAN MENDALAM (RPM)',
        subtitle: `${m.subject} · ${m.phase || classNameToSdPhase(m.className)} / ${m.className} · Alokasi: ${r.allocation}`,
        kopTop: profile?.kopHeaderTop,
        kopSub: profile?.kopHeaderSub,
        schoolName: profile?.name || 'SD Negeri Pesanggrahan 01 Batu',
        schoolMeta,
        author: m.author,
        sections: [
          {
            heading: '1. IDENTIFIKASI',
            body: `Peserta Didik:\n${r.identifikasi.pesertaDidik}\n\nMateri Pelajaran:\n${r.identifikasi.materiPelajaran}\n\nPengetahuan Esensial:\n${r.identifikasi.pengetahuanEsensial}\n\nPengetahuan Aplikatif:\n${r.identifikasi.pengetahuanAplikatif}\n\nPengetahuan Nilai & Karakter:\n${r.identifikasi.pengetahuanNilaiKarakter}\n\nDimensi Profil Lulusan:\n${r.identifikasi.dimensiProfilLulusan}`,
          },
          {
            heading: '2. DESAIN PEMBELAJARAN',
            body: `Capaian Pembelajaran:\n${r.desain.capaianPembelajaran}\n\nLintas Disiplin Ilmu:\n${r.desain.lintasDisiplin}\n\nTujuan Pembelajaran:\n${r.desain.tujuanPembelajaran}\n\nPraktik Pedagogis:\n${r.desain.praktikPedagogis}\n\nBudaya Belajar: ${r.desain.budayaBelajar}\nRuang Fisik & Virtual: ${r.desain.ruangFisikVirtual}\nPemanfaatan Digital: ${r.desain.pemanfaatanDigital}\nKemitraan: ${r.desain.kemitraan}`,
          },
          {
            heading: `3. PENGALAMAN BELAJAR (Prinsip: ${r.pengalaman.prinsip})`,
            body: `Kegiatan Awal:\n${r.pengalaman.kegiatanAwal}\n\nA. Memahami:\n${r.pengalaman.memahami}\n\nB. Mengaplikasi:\n${r.pengalaman.mengaplikasi}\n\nC. Merefleksi:\n${r.pengalaman.merefleksi}\n\nKegiatan Penutup:\n${r.pengalaman.kegiatanPenutup}`,
          },
          { heading: 'Lampiran 1: Bahan Ajar', body: r.lampiran.bahanAjar },
          { heading: 'Lampiran 2: Lembar Kerja Peserta Didik (LKPD)', body: r.lampiran.lkpd },
          { heading: 'Lampiran 4: Asesmen Literasi dan Numerasi', body: r.lampiran.literasiNumerasi },
        ],
        tables: [
          {
            caption: '4. ASESMEN PEMBELAJARAN',
            headers: ['Jenis Asesmen', 'Teknik', 'Instrumen'],
            rows: [
              ['Asesmen Awal (Non-Rapor)', r.asesmen.awalTeknik, r.asesmen.awalInstrumen],
              ['Asesmen Proses (AfL & AaL · Non-Rapor)', r.asesmen.prosesTeknik, r.asesmen.prosesInstrumen],
              ['Asesmen Akhir (AoL · Sumatif)', r.asesmen.akhirTeknik, r.asesmen.akhirInstrumen],
            ],
          },
          ...r.lampiran.rubrikTables.map((tb) => ({
            caption: `Lampiran 3 — ${tb.title}`,
            headers: ['Aspek', 'Skor 1', 'Skor 2', 'Skor 3', 'Skor 4'],
            rows: tb.rows.map((row) => [row.aspect, row.level1, row.level2, row.level3, row.level4]),
            note: `Rentang Predikat: ${computeRubricRangeLabel(tb)}`,
          })),
        ],
        signature: {
          leftRole: 'Kepala Sekolah',
          leftName: profile?.principalName || 'Miswanto, S.Ag., M.Pd.H.',
          leftNip: profile?.principalNip,
          rightPlaceDate: `Batu, ${formatShortDate(m.updatedAt)}`,
          rightRole: `Guru ${m.subject.includes('KKA') ? 'Mata Pelajaran KKA' : 'Kelas/Mapel'}`,
          rightName: m.author,
        },
        regulationBasis: m.regulationRefs || [],
        requirementStatus: '3 komponen wajib Standar Proses terpenuhi.',
      };
    }

    return {
      filename: `${m.type.toLowerCase().replace(/\s+/g, '-')}-${m.className.toLowerCase().replace(/\s+/g, '-')}`,
      title: m.title,
      subtitle: `${m.type} · ${m.subject} · ${m.className} (${m.phase || classNameToSdPhase(m.className)}) · ${m.semester}`,
      kopTop: profile?.kopHeaderTop,
      kopSub: profile?.kopHeaderSub,
      schoolName: profile?.name || 'SD Negeri Pesanggrahan 01 Batu',
      schoolMeta,
      author: m.author,
      sections: [
        { heading: 'Tujuan Pembelajaran', body: m.objective || 'Belum diisi.' },
        { heading: 'Ringkasan', body: m.summary || 'Belum diisi.' },
        { heading: 'Isi Dokumen / Perangkat Ajar', body: m.contentBody || 'Belum ada rincian isi.' },
      ],
      regulationBasis: m.regulationRefs || [
        'Permendikbudristek Nomor 16 Tahun 2022 (Standar Proses).',
        'Permendikdasmen Nomor 13 Tahun 2025.',
      ],
      requirementStatus: 'Format perangkat ajar bersifat fleksibel.',
    };
  };

  const historyItems: CleanSheetHistoryItem[] = useMemo(
    () =>
      filtered.map((m) => ({
        id: m.id,
        title: m.title,
        meta: `${m.type} · ${m.subject} · ${m.className}`,
        status: m.status,
        statusTone:
          m.status === 'Disetujui'
            ? 'emerald'
            : m.status === 'Menunggu Tinjauan'
              ? 'indigo'
              : 'slate',
      })),
    [filtered]
  );

  const currentType = activeMaterial ? activeMaterial.type : fType;
  const currentSubject = activeMaterial ? activeMaterial.subject : fSubject;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4] sm:text-[18px]">
            Perangkat Ajar &amp; RPM
          </h2>
          <p className="mt-0.5 text-[13px] text-[#587078] dark:text-[#98AEB6]">
            {materials.length} dokumen tersimpan
          </p>
        </div>

        <div className="flex items-center gap-3">
          {savedToast && (
            <span className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
              {savedToast}
            </span>
          )}
          <button
            type="button"
            onClick={onOpenAi}
            className="sg-btn-ai inline-flex h-9 items-center gap-1.5 px-3.5 text-[12.5px] font-semibold"
          >
            <Wand2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>Bantu Susun AI</span>
          </button>
        </div>
      </div>

      <CleanSheet
        historyLabel="Riwayat Perangkat"
        historyCount={filtered.length}
        historyItems={historyItems}
        activeHistoryId={activeId}
        onSelectHistory={(id) => setActiveId(id)}
        onCreateNew={handleStartNew}
        createLabel="Dokumen Baru"
        historyHeaderSlot={
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as MaterialFilterGroup)}
            aria-label="Filter jenis perangkat"
            className="sg-input h-9 w-full rounded-full px-3.5 text-[12.5px] font-medium"
          >
            <option value="Semua">Semua Jenis ({materials.length})</option>
            <option value="Modul-RPP">RPM &amp; Modul Ajar</option>
            <option value="Bahan-Media">Bahan &amp; Media</option>
            <option value="Instrumen-Rubrik">Instrumen &amp; Rubrik</option>
            {MATERIAL_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        }
        onPreviewWord={activeMaterial ? () => openPreview(buildMaterialPayload(activeMaterial), 'word') : undefined}
        onPreviewPdf={activeMaterial ? () => openPreview(buildMaterialPayload(activeMaterial), 'pdf') : undefined}
        actions={
          activeMaterial ? (
            <>
              <button
                type="button"
                onClick={() => handleDuplicate(activeMaterial)}
                aria-label="Duplikat"
                title="Duplikat"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/80 bg-white/75 text-[#587078] hover:bg-white dark:border-white/12 dark:bg-white/[0.06] dark:text-[#C8DCE2]"
              >
                <Copy className="h-3.5 w-3.5" strokeWidth={1.7} />
              </button>
              {role === 'kepsek' && activeMaterial.status !== 'Disetujui' ? (
                <button
                  type="button"
                  onClick={() => onUpdateStatus(activeMaterial.id, 'Disetujui')}
                  className="sg-glass-teal h-9 rounded-full px-3.5 text-[12.5px] font-semibold text-white"
                >
                  Setujui
                </button>
              ) : null}
              {onDeleteMaterial && (
                <button
                  type="button"
                  onClick={() => {
                    const id = activeMaterial.id;
                    onDeleteMaterial(id);
                    const rest = materials.filter((m) => m.id !== id);
                    setActiveId(rest[0]?.id ?? null);
                  }}
                  aria-label="Hapus perangkat"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#587078] hover:bg-rose-500/12 hover:text-rose-600 dark:text-[#98AEB6] dark:hover:text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              disabled={!fTitle.trim()}
              onClick={handleCreateNew}
              className="sg-glass-teal inline-flex h-9 shrink-0 items-center rounded-full px-4 text-[12.5px] font-semibold text-white disabled:opacity-50"
            >
              Simpan Dokumen
            </button>
          )
        }
      >
        {/* Borderless Document Title */}
        <input
          type="text"
          value={activeMaterial ? activeMaterial.title : fTitle}
          onChange={(e) => {
            if (activeMaterial) updateActive({ title: e.target.value });
            else setFTitle(e.target.value);
          }}
          placeholder="Judul perangkat ajar atau RPM..."
          className="w-full bg-transparent text-[16px] font-semibold leading-snug tracking-[-0.01em] text-[#1B2B31] placeholder:text-[#587078]/50 focus:outline-none dark:text-[#EAF2F4] dark:placeholder:text-[#7D959E]/70 sm:text-[17px]"
        />

        {/* Inline Metadata */}
        <div className="mt-4 grid min-w-0 grid-cols-1 gap-2 pb-4 sm:flex sm:flex-wrap sm:items-center">
          <select
            value={currentType}
            onChange={(e) => {
              const t = e.target.value as TeachingMaterialType;
              if (activeMaterial) {
                updateActive({
                  type: t,
                  rpm: t === 'RPM' ? activeMaterial.rpm || createEmptyRpm() : activeMaterial.rpm,
                });
              } else {
                setFType(t);
              }
            }}
            aria-label="Jenis perangkat"
            className={`${SHEET_META_SELECT_CLASS} w-full sm:w-auto`}
          >
            {MATERIAL_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={currentSubject}
            onChange={(e) => {
              if (activeMaterial) updateActive({ subject: e.target.value });
              else setFSubject(e.target.value);
            }}
            aria-label="Mata pelajaran"
            className={`${SHEET_META_SELECT_CLASS} w-full sm:w-auto`}
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.name}>
                {s.name}
              </option>
            ))}
            {!subjects.some((s) => s.name === currentSubject) && (
              <option value={currentSubject}>{currentSubject}</option>
            )}
          </select>

          <select
            value={activeMaterial ? activeMaterial.className : fClass}
            onChange={(e) => {
              if (activeMaterial) updateActive({ className: e.target.value });
              else setFClass(e.target.value);
            }}
            aria-label="Kelas dan fase"
            className={`${SHEET_META_SELECT_CLASS} w-full sm:w-auto`}
          >
            {classes.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name} ({gradeToSdPhase(c.grade)})
              </option>
            ))}
          </select>

          {activeMaterial && (
            <span className="w-fit rounded-full bg-[var(--acc)]/[0.08] px-3 py-1 text-[11.5px] font-semibold text-[#0B5E68] dark:bg-[var(--acc-dark)]/16 dark:text-[#7CE0EA]">
              {activeMaterial.status}
            </span>
          )}
        </div>

        <SheetSection title="Tujuan Pembelajaran">
          <textarea
            rows={2}
            value={activeMaterial ? activeMaterial.objective : fObjective}
            onChange={(e) => {
              if (activeMaterial) updateActive({ objective: e.target.value });
              else setFObjective(e.target.value);
            }}
            placeholder="Rumuskan tujuan belajar yang ingin dicapai..."
            className={SHEET_FIELD_CLASS}
          />
        </SheetSection>

        {currentType === 'RPM' ? (
          <SheetSection title="Rancangan Pembelajaran Mendalam (RPM)">
            <RpmEditorSection
              rpm={activeMaterial ? activeMaterial.rpm || createEmptyRpm() : fRpm}
              onChange={(nextRpm) => {
                if (activeMaterial) updateActive({ rpm: nextRpm });
                else setFRpm(nextRpm);
              }}
            />
          </SheetSection>
        ) : (
          <SheetSection
            title="Isi Dokumen / Kerangka Perangkat"
            action={
              <button
                type="button"
                onClick={handleGenerateDraft}
                className="sg-btn-ai inline-flex h-8 items-center gap-1.5 px-3 text-[12px] font-semibold"
              >
                <Wand2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                Buat Kerangka
              </button>
            }
          >
            <textarea
              rows={10}
              value={activeMaterial ? activeMaterial.contentBody || '' : fContentBody}
              onChange={(e) => {
                if (activeMaterial) updateActive({ contentBody: e.target.value });
                else setFContentBody(e.target.value);
              }}
              placeholder="Tulis isi modul ajar, LKPD, bahan ajar, rubrik, atau klik Buat Kerangka..."
              className={SHEET_FIELD_CLASS}
            />
          </SheetSection>
        )}

        <SheetSection title="Ringkasan Singkat">
          <input
            type="text"
            value={activeMaterial ? activeMaterial.summary : fSummary}
            onChange={(e) => {
              if (activeMaterial) updateActive({ summary: e.target.value });
              else setFSummary(e.target.value);
            }}
            placeholder="Ringkasan singkat isi dokumen..."
            className={SHEET_FIELD_CLASS}
          />
        </SheetSection>
      </CleanSheet>
    </div>
  );
}

// ---------------- ASESMEN ----------------
type AssessmentSubType = NonNullable<AssessmentRecord['assessmentSubType']>;

const FORMATIF_SUBTYPES: AssessmentSubType[] = [
  'Asesmen Awal (Diagnostik)',
  'Formatif (AfL)',
  'Formatif (AaL)',
];

const SUMATIF_SUBTYPES: AssessmentSubType[] = [
  'Sumatif (AoL)',
  'Proyek Sumatif',
];

function resolveAssessmentGroup(a: AssessmentRecord): AssessmentGroup {
  if (a.assessmentGroup) return a.assessmentGroup;
  return a.type === 'Sumatif' || a.type === 'Proyek' ? 'sumatif' : 'formatif';
}

function resolveAssessmentSubType(a: AssessmentRecord): AssessmentSubType {
  if (a.assessmentSubType) return a.assessmentSubType;
  if (a.type === 'Asesmen Awal') return 'Asesmen Awal (Diagnostik)';
  if (a.type === 'Formatif') return 'Formatif (AfL)';
  if (a.type === 'Proyek') return 'Proyek Sumatif';
  return 'Sumatif (AoL)';
}

function mapSubTypeToLegacyType(subType: AssessmentSubType): AssessmentRecord['type'] {
  if (subType === 'Asesmen Awal (Diagnostik)') return 'Asesmen Awal';
  if (subType === 'Formatif (AfL)' || subType === 'Formatif (AaL)') return 'Formatif';
  if (subType === 'Proyek Sumatif') return 'Proyek';
  return 'Sumatif';
}

export function AsesmenView({
  assessments,
  classes,
  subjects = [],
  profile,
  userName,
  autoOpenNew,
  onClearAutoOpen,
  onSaveAssessment,
  onDeleteAssessment,
  onNavigate,
}: {
  assessments: AssessmentRecord[];
  classes: ClassRoom[];
  subjects?: SubjectMaster[];
  profile?: SchoolProfile;
  userName?: string;
  autoOpenNew?: boolean;
  onClearAutoOpen?: () => void;
  onSaveAssessment: (a: AssessmentRecord, isEdit?: boolean) => void;
  onDeleteAssessment?: (id: string) => void;
  onNavigate?: (route: NavRoute) => void;
}) {
  const { openPreview } = useDocumentPreview();
  const [activeGroup, setActiveGroup] = useState<AssessmentGroup>('formatif');
  const [subTypeFilter, setSubTypeFilter] = useState<'Semua' | AssessmentSubType>('Semua');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AssessmentRecord | null>(null);
  const [auditModalItem, setAuditModalItem] = useState<AssessmentRecord | null>(null);

  const [fTitle, setFTitle] = useState('');
  const [fSubject, setFSubject] = useState('Koding dan Kecerdasan Artifisial (KKA)');
  const [fClass, setFClass] = useState(classes[0]?.name || 'Kelas V');
  const [fGroup, setFGroup] = useState<AssessmentGroup>('formatif');
  const [fSubType, setFSubType] = useState<AssessmentSubType>('Formatif (AfL)');
  const [fScopeMaterial, setFScopeMaterial] = useState('');
  const [fDate, setFDate] = useState(TODAY_ISO);
  const [fStatus, setFStatus] = useState<AssessmentRecord['status']>('Terjadwal');
  const [fSubmitted, setFSubmitted] = useState(0);
  const [fTotal, setFTotal] = useState(28);
  const [fAvg, setFAvg] = useState(0);
  const [fTpRef, setFTpRef] = useState('');
  const [fInstrument, setFInstrument] = useState('');
  const [fRubric, setFRubric] = useState('');
  const [fAchievement, setFAchievement] = useState('');
  const [fQualitative, setFQualitative] = useState('');
  const [fFeedback, setFFeedback] = useState('');
  const [fFollowUp, setFFollowUp] = useState('');
  const [fPolicyNote, setFPolicyNote] = useState('');
  const [fIncludeInReport, setFIncludeInReport] = useState(false);
  const [fChangeNote, setFChangeNote] = useState('');

  useEffect(() => {
    if (autoOpenNew) {
      openCreate(activeGroup);
      onClearAutoOpen?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpenNew]);

  const formatifCount = useMemo(
    () => assessments.filter((a) => resolveAssessmentGroup(a) === 'formatif').length,
    [assessments]
  );
  const sumatifCount = useMemo(
    () => assessments.filter((a) => resolveAssessmentGroup(a) === 'sumatif').length,
    [assessments]
  );

  const handleSwitchGroup = (next: AssessmentGroup) => {
    setActiveGroup(next);
    setSubTypeFilter('Semua');
  };

  const openCreate = (targetGroup: AssessmentGroup = activeGroup) => {
    setEditing(null);
    setFTitle('');
    setFSubject(subjects[0]?.name || 'Matematika');
    const cName =
      classes.find((c) => c.name.includes('V') || c.name.includes('5'))?.name ||
      classes[0]?.name ||
      'Kelas V';
    setFClass(cName);
    setFGroup(targetGroup);
    setFSubType(targetGroup === 'formatif' ? 'Formatif (AfL)' : 'Sumatif (AoL)');
    setFScopeMaterial('');
    setFDate(TODAY_ISO);
    setFStatus('Terjadwal');
    setFSubmitted(0);
    setFTotal(classes.find((c) => c.name === cName)?.studentCount || 28);
    setFAvg(0);
    setFTpRef('');
    setFInstrument('');
    setFRubric('');
    setFAchievement('');
    setFQualitative('');
    setFFeedback('');
    setFFollowUp('');
    setFPolicyNote('');
    setFIncludeInReport(targetGroup === 'sumatif');
    setFChangeNote('');
    setFormOpen(true);
  };

  const openEdit = (a: AssessmentRecord) => {
    const grp = resolveAssessmentGroup(a);
    setEditing(a);
    setFTitle(a.title);
    setFSubject(a.subject);
    setFClass(a.className);
    setFGroup(grp);
    setFSubType(resolveAssessmentSubType(a));
    setFScopeMaterial(a.scopeMaterial || '');
    setFDate(a.date);
    setFStatus(a.status);
    setFSubmitted(a.submittedCount);
    setFTotal(a.totalStudents);
    setFAvg(a.averageScore);
    setFTpRef(a.tpReference || '');
    setFInstrument(a.instrumentNotes || '');
    setFRubric(a.rubricCriteria || '');
    setFAchievement(a.achievementSummary || '');
    setFQualitative(a.qualitativeDescription || '');
    setFFeedback(a.feedback || '');
    setFFollowUp(a.followUpPlan || '');
    setFPolicyNote(a.passingPolicyNote || '');
    setFIncludeInReport(grp === 'formatif' ? false : a.includeInReport !== false);
    setFChangeNote('');
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fTitle.trim()) return;
    const isFormatif = fGroup === 'formatif';
    const actor = userName || 'Guru Pengampu';
    const defaultSummary = editing
      ? `Memperbarui ${fSubType}${!isFormatif && fScopeMaterial.trim() ? ` (${fScopeMaterial.trim()})` : ''}`
      : `Membuat entri ${fSubType} baru`;
    const auditEntry = {
      date: TODAY_ISO,
      by: actor,
      summary: fChangeNote.trim() || defaultSummary,
    };
    const nextAuditLog = editing
      ? [...(editing.auditLog || []), auditEntry]
      : [auditEntry];

    onSaveAssessment(
      {
        id: editing ? editing.id : `as-${Date.now()}`,
        title: fTitle.trim(),
        subject: fSubject,
        className: fClass,
        type: mapSubTypeToLegacyType(fSubType),
        assessmentGroup: fGroup,
        assessmentSubType: fSubType,
        scopeMaterial: isFormatif ? undefined : fScopeMaterial.trim() || undefined,
        date: fDate,
        averageScore: isFormatif ? 0 : Number(fAvg) || 0,
        submittedCount: Number(fSubmitted) || 0,
        totalStudents: Math.max(1, Number(fTotal) || 28),
        status: fStatus,
        tpReference: fTpRef.trim() || undefined,
        instrumentNotes: fInstrument.trim() || undefined,
        rubricCriteria: fRubric.trim() || undefined,
        achievementSummary: fAchievement.trim() || undefined,
        qualitativeDescription: isFormatif ? undefined : fQualitative.trim() || undefined,
        feedback: fFeedback.trim() || undefined,
        followUpPlan: fFollowUp.trim() || undefined,
        passingPolicyNote: fPolicyNote.trim() || undefined,
        includeInReport: isFormatif ? false : fIncludeInReport,
        auditLog: nextAuditLog,
      },
      Boolean(editing)
    );
    setActiveGroup(fGroup);
    setSubTypeFilter('Semua');
    setFormOpen(false);
  };

  const buildAssessmentPayload = (a: AssessmentRecord): ExportDocumentPayload => {
    const grp = resolveAssessmentGroup(a);
    const subType = resolveAssessmentSubType(a);
    const isFormatif = grp === 'formatif';
    const schoolMeta = profile
      ? `${profile.address}${profile.postalCode ? `, ${profile.postalCode}` : ''} · Telp. ${profile.phone || '-'} · NPSN ${profile.npsn}`
      : 'Kota Batu, Jawa Timur';

    return {
      filename: `asesmen-${grp}-${a.subject.toLowerCase().replace(/\s+/g, '-')}-${a.date}`,
      title: `Asesmen ${isFormatif ? 'Formatif (Non-Rapor)' : 'Sumatif (AoL)'}: ${a.title}`,
      subtitle: `${subType} · ${a.subject} · ${a.className} · ${formatShortDate(a.date)}`,
      kopTop: profile?.kopHeaderTop,
      kopSub: profile?.kopHeaderSub,
      schoolName: profile?.name || 'SD Negeri Pesanggrahan 01 Batu',
      schoolMeta,
      author: userName || 'Guru Pengampu',
      sections: [
        {
          heading: 'Klasifikasi & Status Rapor',
          body: isFormatif
            ? `Kelompok: Asesmen Formatif (${subType})\nStatus Rapor: TERKUNCI — TIDAK MASUK PENGOLAHAN NILAI RAPOR (Permendikbudristek 21/2022).`
            : `Kelompok: Asesmen Sumatif (${subType})\nLingkup Materi: ${a.scopeMaterial || '-'}\nStatus Rapor: ${a.includeInReport === false ? 'Tidak disertakan sementara' : 'Dapat dirujuk pada pengolahan nilai rapor'}`,
        },
        { heading: 'Rujukan Tujuan Pembelajaran (TP)', body: a.tpReference || 'Belum dicantumkan.' },
        { heading: 'Instrumen & Soal', body: a.instrumentNotes || 'Belum diisi.' },
        { heading: 'Rubrik Penilaian', body: a.rubricCriteria || 'Belum diisi.' },
        {
          heading: isFormatif ? 'Ringkasan Observasi & Umpan Balik' : 'Rekap Pengolahan Hasil Sumatif',
          body: isFormatif
            ? `Peserta didik teramati: ${a.submittedCount}/${a.totalStudents}\nAnalisis ketercapaian TP: ${a.achievementSummary || 'Belum diisi.'}\nUmpan Balik: ${a.feedback || '-'}\nTindak Lanjut: ${a.followUpPlan || '-'}`
            : `Terkumpul: ${a.submittedCount}/${a.totalStudents}\nRata-rata tercatat (opsional): ${a.averageScore > 0 ? a.averageScore.toFixed(1) : 'Belum diisi'}\nDeskripsi Capaian Kualitatif: ${a.qualitativeDescription || 'Belum diisi.'}\nDasar kebijakan kriteria ketuntasan: ${a.passingPolicyNote || 'Merujuk KSP satuan pendidikan (tanpa KKM otomatis).'}\nTindak Lanjut: ${a.followUpPlan || '-'}`,
        },
      ],
      tables:
        a.auditLog && a.auditLog.length > 0
          ? [
              {
                caption: 'Riwayat Audit Trail Asesmen',
                headers: ['Tanggal', 'Oleh', 'Ringkasan Perubahan'],
                rows: a.auditLog.map((entry) => [
                  formatShortDate(entry.date),
                  entry.by,
                  entry.summary,
                ]),
              },
            ]
          : undefined,
      signature: {
        leftRole: `Kepala ${profile?.name || 'Sekolah'}`,
        leftName: profile?.principalName || 'Kepala Sekolah',
        leftNip: profile?.principalNip,
        rightPlaceDate: `${profile?.city || 'Batu'}, ${formatShortDate(TODAY_ISO)}`,
        rightRole: 'Guru Kelas / Mata Pelajaran',
        rightName: userName || 'Guru Pengampu',
      },
      regulationBasis: [
        'Permendikbudristek Nomor 21 Tahun 2022 (Standar Penilaian — pemisahan fungsi formatif dan sumatif).',
        'Permendikdasmen Nomor 13 Tahun 2025 (Kurikulum pada PAUD, Dikdas, dan Dikmen).',
      ],
      requirementStatus:
        'Asesmen formatif dikunci non-rapor; asesmen sumatif mencatat lingkup materi, deskripsi kualitatif, dan jejak revisi tanpa KKM otomatis.',
    };
  };

  const activeSubTypes = activeGroup === 'formatif' ? FORMATIF_SUBTYPES : SUMATIF_SUBTYPES;
  const filtered = assessments.filter((a) => {
    if (resolveAssessmentGroup(a) !== activeGroup) return false;
    if (subTypeFilter === 'Semua') return true;
    return resolveAssessmentSubType(a) === subTypeFilter;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[17px] font-semibold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4] sm:text-[18px]">
            Asesmen Kelas
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('ujian-online')}
              className="sg-btn-soft inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[12.5px] font-semibold"
            >
              <FileCheck2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              Ujian CBT Poin &amp; PDF
            </button>
          )}
          <button
            type="button"
            onClick={() => openCreate(activeGroup)}
            className="sg-glass-teal inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[12.5px] font-semibold text-white"
          >
            <Plus className="h-4 w-4" strokeWidth={1.65} />
            {activeGroup === 'formatif' ? 'Input Formatif' : 'Input Sumatif'}
          </button>
        </div>
      </div>

      {/* Primary 2-tab separation (Simple Beranda KPI Style) */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => handleSwitchGroup('formatif')}
          className={`sg-glass-interactive flex items-center justify-between gap-3.5 rounded-[16px] p-4 text-left transition-all ${
            activeGroup === 'formatif'
              ? 'border-[var(--acc)]/45 bg-white ring-1 ring-[var(--acc)]/25 dark:border-[var(--acc-dark)]/45 dark:bg-[#1B2B32] dark:ring-[var(--acc-dark)]/25'
              : 'opacity-85 hover:opacity-100'
          }`}
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100/80 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
              <Lock className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <span className="block truncate text-[13.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                Asesmen Formatif (Non-Rapor)
              </span>
              <p className="mt-0.5 truncate text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
                Diagnostik, AfL &amp; AaL · Tidak masuk rapor
              </p>
            </div>
          </div>
          <span className="shrink-0 font-mono text-[20px] font-bold leading-none tabular-nums text-[#1B2B31] dark:text-[#EAF2F4]">
            {formatifCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSwitchGroup('sumatif')}
          className={`sg-glass-interactive flex items-center justify-between gap-3.5 rounded-[16px] p-4 text-left transition-all ${
            activeGroup === 'sumatif'
              ? 'border-[var(--acc)]/45 bg-white ring-1 ring-[var(--acc)]/25 dark:border-[var(--acc-dark)]/45 dark:bg-[#1B2B32] dark:ring-[var(--acc-dark)]/25'
              : 'opacity-85 hover:opacity-100'
          }`}
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100/80 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
              <FileCheck2 className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <span className="block truncate text-[13.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                Asesmen Sumatif (AoL)
              </span>
              <p className="mt-0.5 truncate text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
                Lingkup materi &amp; capaian kualitatif
              </p>
            </div>
          </div>
          <span className="shrink-0 font-mono text-[20px] font-bold leading-none tabular-nums text-[#1B2B31] dark:text-[#EAF2F4]">
            {sumatifCount}
          </span>
        </button>
      </div>

      {/* Sub-type underline filter */}
      <UnderlineTabs
        activeId={subTypeFilter}
        onChange={setSubTypeFilter}
        tabs={(['Semua', ...activeSubTypes] as const).map((t) => ({
          id: t,
          label: t,
        }))}
      />

      {/* Table */}
      <div className="sg-glass overflow-hidden rounded-[20px]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 px-5 py-3.5 dark:border-white/[0.08]">
          <div>
            <h2 className="text-[15px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4]">
              {activeGroup === 'formatif' ? 'Daftar Asesmen Formatif' : 'Daftar Asesmen Sumatif'}
            </h2>
            <p className="mt-0.5 text-[12px] text-[#587078] dark:text-[#98AEB6]">
              {filtered.length} asesmen ditampilkan
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="sg-table-grid w-full min-w-[760px] text-left text-[13px]">
            <thead>
              <tr>
                <th className="px-5 py-3">Judul Asesmen</th>
                <th className="px-4 py-3">Mapel · Kelas</th>
                <th className="px-4 py-3">Sub-Jenis</th>
                <th className="px-4 py-3">Tanggal</th>
                {activeGroup === 'formatif' ? (
                  <>
                    <th className="px-4 py-3">Status Rapor</th>
                    <th className="px-4 py-3 text-right">Teramati</th>
                  </>
                ) : (
                  <>
                    <th className="px-4 py-3">Lingkup Materi &amp; Deskripsi</th>
                    <th className="px-4 py-3 text-right">Skor (Ops.)</th>
                    <th className="px-4 py-3 text-center">Audit</th>
                  </>
                )}
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={activeGroup === 'formatif' ? 8 : 9}
                    className="px-5 py-10 text-center text-[13px] text-[#587078] dark:text-[#98AEB6]"
                  >
                    Belum ada catatan pada kelompok{' '}
                    {activeGroup === 'formatif' ? 'Asesmen Formatif (Non-Rapor)' : 'Asesmen Sumatif (AoL)'}.
                  </td>
                </tr>
              ) : (
                filtered.map((a) => {
                  const subType = resolveAssessmentSubType(a);
                  const auditCount = a.auditLog?.length || 0;
                  return (
                    <tr key={a.id} className="transition-colors hover:bg-white/45 dark:hover:bg-white/[0.04]">
                      <td className="px-5 py-3.5 align-top">
                        <p className="font-medium text-[#1B2B31] dark:text-[#EAF2F4]">{a.title}</p>
                        {a.tpReference && (
                          <p className="mt-0.5 text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
                            TP: {a.tpReference}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 align-top text-[#2B3D4E] dark:text-[#C8DCE2]">
                        {a.subject} · {a.className}
                      </td>
                      <td className="px-4 py-3.5 align-top text-[12px] text-[#2B3D4E] dark:text-[#C8DCE2]">
                        {subType}
                      </td>
                      <td className="px-4 py-3.5 align-top font-mono text-[#587078] tabular-nums dark:text-[#98AEB6] whitespace-nowrap">
                        {formatShortDate(a.date)}
                      </td>
                      {activeGroup === 'formatif' ? (
                        <>
                          <td className="px-4 py-3.5 align-top">
                            <span className="inline-flex items-center gap-1 rounded-[6px] border border-indigo-200/80 bg-indigo-50 px-2 py-0.5 text-[11.5px] font-semibold text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 whitespace-nowrap">
                              <Lock className="h-3 w-3" strokeWidth={1.65} />
                              Tidak Masuk Rapor
                            </span>
                          </td>
                          <td className="px-4 py-3.5 align-top text-right font-mono text-[#2B3D4E] tabular-nums dark:text-[#C8DCE2]">
                            {a.submittedCount}/{a.totalStudents}
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="max-w-[260px] px-4 py-3.5 align-top">
                            <p className="text-[12px] font-medium text-[#1B2B31] dark:text-[#EAF2F4]">
                              {a.scopeMaterial || 'Lingkup materi belum diisi'}
                            </p>
                            {a.qualitativeDescription && (
                              <p className="mt-0.5 break-words text-[11.5px] leading-snug text-[#587078] dark:text-[#98AEB6]">
                                {a.qualitativeDescription}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3.5 align-top text-right font-mono font-semibold text-[#1B2B31] tabular-nums dark:text-[#EAF2F4]">
                            {a.averageScore > 0 ? a.averageScore.toFixed(1) : '—'}
                          </td>
                          <td className="px-4 py-3.5 align-top text-center">
                            <button
                              type="button"
                              onClick={() => setAuditModalItem(a)}
                              className="sg-btn-secondary inline-flex items-center gap-1 px-2.5 py-0.5 font-mono text-[11.5px] font-medium tabular-nums"
                              title="Lihat riwayat perubahan"
                            >
                              <History className="h-3 w-3" strokeWidth={1.65} />
                              {auditCount}
                            </button>
                          </td>
                        </>
                      )}
                      <td className="px-4 py-3.5 align-top">
                        <span
                          className={`inline-flex items-center rounded-[6px] border px-2 py-0.5 text-[11.5px] font-semibold whitespace-nowrap ${
                            a.status === 'Selesai'
                              ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300'
                              : a.status === 'Proses Penilaian'
                                ? 'border-indigo-200/80 bg-indigo-50 text-indigo-700 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300'
                                : 'border-cyan-200/80 bg-cyan-50 text-[#0B5962] dark:border-cyan-500/30 dark:bg-cyan-500/15 dark:text-[var(--acc-ink-dark)]'
                          }`}
                        >
                          {a.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 align-top text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openPreview(buildAssessmentPayload(a), 'word')}
                            aria-label="Pratinjau Word"
                            title="Pratinjau Word (.docx)"
                            className="flex h-8 w-8 items-center justify-center rounded-full text-indigo-600 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-500/15"
                          >
                            <FileText className="h-3.5 w-3.5" strokeWidth={1.7} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openPreview(buildAssessmentPayload(a), 'pdf')}
                            aria-label="Pratinjau PDF"
                            title="Pratinjau / Cetak PDF"
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--acc)] hover:bg-[var(--acc)]/10 dark:text-[#37B7C5] dark:hover:bg-[var(--acc-dark)]/15"
                          >
                            <Printer className="h-3.5 w-3.5" strokeWidth={1.7} />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(a)}
                            aria-label="Kelola asesmen"
                            className="flex h-8 w-8 items-center justify-center rounded-full text-[#587078] transition-all hover:bg-white/85 hover:text-[var(--acc)] dark:text-[#98AEB6] dark:hover:bg-white/10 dark:hover:text-[var(--acc-ink-dark)]"
                          >
                            <Pencil className="h-3.5 w-3.5" strokeWidth={1.65} />
                          </button>
                          {onDeleteAssessment && (
                            <button
                              type="button"
                              onClick={() => onDeleteAssessment(a.id)}
                              aria-label="Hapus asesmen"
                              className="flex h-8 w-8 items-center justify-center rounded-full text-[#587078] transition-all hover:bg-rose-500/12 hover:text-rose-600 dark:text-[#98AEB6] dark:hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.65} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Trail Modal */}
      {auditModalItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <div
            className="sg-modal-backdrop absolute inset-0"
            onClick={() => setAuditModalItem(null)}
          />
          <div className="sg-glass-modal relative z-10 max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-[20px] p-5 sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-white/60 pb-3.5 dark:border-white/10">
              <div>
                <h3 className="flex items-center gap-2 text-[16px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                  <History className="h-4 w-4 text-[var(--acc)] dark:text-[#37B7C5]" strokeWidth={1.65} />
                  Audit Trail Perubahan
                </h3>
                <p className="mt-0.5 text-[12px] text-[#587078] dark:text-[#98AEB6]">
                  {auditModalItem.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuditModalItem(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#587078] transition-all hover:bg-white/80 hover:text-[var(--acc)] dark:text-[#98AEB6] dark:hover:bg-white/10 dark:hover:text-[var(--acc-ink-dark)]"
              >
                <X className="h-4 w-4" strokeWidth={1.65} />
              </button>
            </div>
            {auditModalItem.auditLog && auditModalItem.auditLog.length > 0 ? (
              <ol className="space-y-3">
                {[...auditModalItem.auditLog].reverse().map((entry, idx) => (
                  <li
                    key={`${entry.date}-${idx}`}
                    className="rounded-xl border border-white/80 bg-white/58 p-3 backdrop-blur-sm dark:border-white/10 dark:bg-white/[0.04]"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11.5px]">
                      <span className="font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                        {entry.by}
                      </span>
                      <span className="font-mono text-[#587078] tabular-nums dark:text-[#98AEB6]">
                        {formatShortDate(entry.date)}
                      </span>
                    </div>
                    <p className="mt-1 text-[12.5px] text-[#2B3D4E] dark:text-[#C8DCE2]">
                      {entry.summary}
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="py-6 text-center text-[13px] text-[#587078] dark:text-[#98AEB6]">
                Belum ada log revisi tercatat. Log akan terisi otomatis saat asesmen diperbarui.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <div
            className="sg-modal-backdrop absolute inset-0"
            onClick={() => setFormOpen(false)}
          />
          <form
            onSubmit={handleSubmit}
            className="sg-glass-modal relative z-10 max-h-[calc(100dvh-1.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] w-full max-w-2xl overflow-y-auto rounded-[20px] p-5 sm:p-6"
          >
            <div className="mb-4 flex items-center justify-between border-b border-white/60 pb-3.5 dark:border-white/10">
              <div>
                <h3 className="text-[17px] font-semibold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4]">
                  {editing
                    ? fGroup === 'formatif'
                      ? 'Kelola Asesmen Formatif (Non-Rapor)'
                      : 'Kelola Asesmen Sumatif (AoL)'
                    : fGroup === 'formatif'
                      ? 'Input Asesmen Formatif Baru'
                      : 'Input Asesmen Sumatif Baru'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#587078] transition-all hover:bg-white/80 hover:text-[var(--acc)] dark:text-[#98AEB6] dark:hover:bg-white/10 dark:hover:text-[var(--acc-ink-dark)]"
              >
                <X className="h-4 w-4" strokeWidth={1.65} />
              </button>
            </div>

            <div className="space-y-3.5">
              {/* Group Lock Banner inside modal */}
              {fGroup === 'formatif' ? (
                <div className="sg-glass-colored flex items-center gap-2 rounded-[10px] border-indigo-500/30 bg-indigo-500/12 px-3 py-2 text-[12px] text-indigo-900 dark:border-indigo-400/25 dark:bg-indigo-400/14 dark:text-indigo-100">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-300" strokeWidth={1.65} />
                  <span>
                    Mode <strong>Formatif (Non-Rapor)</strong> terkunci: tidak menyertakan angka
                    bobot rapor.
                  </span>
                </div>
              ) : (
                <div className="sg-glass-colored flex items-center justify-between gap-2 rounded-[10px] border-emerald-500/30 bg-emerald-500/12 px-3 py-2 text-[12px] text-[#1B2B31] dark:border-emerald-400/25 dark:bg-emerald-400/14 dark:text-[#D5EAE2]">
                  <span>
                    Mode <strong>Sumatif (AoL)</strong> — simpan lingkup materi &amp; deskripsi
                    kualitatif.
                  </span>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={fIncludeInReport}
                      onChange={(e) => setFIncludeInReport(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[var(--acc)] dark:accent-[var(--acc-dark)]"
                    />
                    Rujukan rapor
                  </label>
                </div>
              )}

              <div>
                <label className={LABEL_CLASS}>Judul asesmen *</label>
                <input
                  required
                  type="text"
                  value={fTitle}
                  onChange={(e) => setFTitle(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className={LABEL_CLASS}>Mapel</label>
                  {subjects.length > 0 ? (
                    <select
                      value={fSubject}
                      onChange={(e) => setFSubject(e.target.value)}
                      className={INPUT_CLASS}
                    >
                      {subjects.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                      {!subjects.some((s) => s.name === fSubject) && (
                        <option value={fSubject}>{fSubject}</option>
                      )}
                    </select>
                  ) : (
                    <input
                      required
                      type="text"
                      value={fSubject}
                      onChange={(e) => setFSubject(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  )}
                </div>
                <div>
                  <label className={LABEL_CLASS}>Kelas</label>
                  <select
                    value={fClass}
                    onChange={(e) => setFClass(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Sub-jenis</label>
                  <select
                    value={fSubType}
                    onChange={(e) => setFSubType(e.target.value as AssessmentSubType)}
                    className={INPUT_CLASS}
                  >
                    {(fGroup === 'formatif' ? FORMATIF_SUBTYPES : SUMATIF_SUBTYPES).map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div
                className={`grid grid-cols-2 gap-3 ${fGroup === 'sumatif' ? 'sm:grid-cols-4' : 'sm:grid-cols-3'}`}
              >
                <div>
                  <label className={LABEL_CLASS}>Tanggal</label>
                  <input
                    required
                    type="date"
                    value={fDate}
                    onChange={(e) => setFDate(e.target.value)}
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Status</label>
                  <select
                    value={fStatus}
                    onChange={(e) => setFStatus(e.target.value as AssessmentRecord['status'])}
                    className={INPUT_CLASS}
                  >
                    <option>Terjadwal</option>
                    <option>Proses Penilaian</option>
                    <option>Selesai</option>
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLASS}>
                    {fGroup === 'formatif' ? 'Teramati' : 'Terkumpul'}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={fSubmitted}
                    onChange={(e) => setFSubmitted(Number(e.target.value))}
                    className={`${INPUT_CLASS} font-mono tabular-nums`}
                  />
                </div>
                {fGroup === 'sumatif' && (
                  <div>
                    <label className={LABEL_CLASS}>Rata-rata (ops.)</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.1"
                      value={fAvg}
                      onChange={(e) => setFAvg(Number(e.target.value))}
                      className={`${INPUT_CLASS} font-mono tabular-nums`}
                    />
                  </div>
                )}
              </div>

              {fGroup === 'sumatif' && (
                <div>
                  <label className={LABEL_CLASS}>Lingkup Materi</label>
                  <input
                    type="text"
                    value={fScopeMaterial}
                    onChange={(e) => setFScopeMaterial(e.target.value)}
                    placeholder="Contoh: Bab 2 — Kreasi Poster Lingkungan Digital (Canva)"
                    className={INPUT_CLASS}
                  />
                </div>
              )}

              <div>
                <label className={LABEL_CLASS}>Rujukan Tujuan Pembelajaran (TP)</label>
                <input
                  type="text"
                  value={fTpRef}
                  onChange={(e) => setFTpRef(e.target.value)}
                  placeholder="Contoh: TP 1.2 Pecahan senilai..."
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLASS}>Instrumen / Soal</label>
                  <textarea
                    rows={2}
                    value={fInstrument}
                    onChange={(e) => setFInstrument(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Rubrik Penilaian</label>
                  <textarea
                    rows={2}
                    value={fRubric}
                    onChange={(e) => setFRubric(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {fGroup === 'sumatif' && (
                <div>
                  <label className={LABEL_CLASS}>Deskripsi Capaian Kualitatif (Rapor)</label>
                  <textarea
                    rows={2}
                    value={fQualitative}
                    onChange={(e) => setFQualitative(e.target.value)}
                    placeholder="Ringkasan capaian kompetensi tertinggi & aspek yang masih perlu pendampingan..."
                    className={INPUT_CLASS}
                  />
                </div>
              )}

              <div>
                <label className={LABEL_CLASS}>
                  Dasar Kebijakan Ketuntasan (KSP — bukan KKM otomatis)
                </label>
                <input
                  type="text"
                  value={fPolicyNote}
                  onChange={(e) => setFPolicyNote(e.target.value)}
                  placeholder="Kosongkan atau cantumkan kriteria deskriptif/KKTP sesuai KSP sekolah..."
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLASS}>Analisis Ketercapaian TP</label>
                  <textarea
                    rows={2}
                    value={fAchievement}
                    onChange={(e) => setFAchievement(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Umpan Balik &amp; Rencana Tindak Lanjut</label>
                  <textarea
                    rows={2}
                    value={fFollowUp}
                    onChange={(e) => setFFollowUp(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div>
                <label className={LABEL_CLASS}>Catatan Audit Perubahan (opsional)</label>
                <input
                  type="text"
                  value={fChangeNote}
                  onChange={(e) => setFChangeNote(e.target.value)}
                  placeholder="Contoh: Revisi deskripsi capaian pasca remedial..."
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-white/60 pt-4 dark:border-white/10">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="sg-btn-secondary h-9 px-4 text-[12.5px] font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="sg-glass-teal h-9 rounded-full px-4.5 text-[13px] font-semibold text-white"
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
