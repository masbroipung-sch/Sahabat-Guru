import {
  AlertCircle,
  CalendarCheck2,
  CheckCircle2,
  ClipboardList,
  Loader2,
  Printer,
  Save,
  Search,
  UserCheck,
  Wand2,
} from './icons/SolarIconFamily';
import { useEffect, useMemo, useState } from 'react';
import {
  saveReportNote,
  subscribeReportNotes,
} from '../services/gradeExtrasService';
import {
  fetchClassSubjectGradebooks,
  GradebookSheet,
  StudentGradeRow,
} from '../services/gradebookService';
import {
  SchoolProfile,
  StudentAttendanceRecord,
  StudentRecord,
  SubjectMaster,
} from '../types';
import {
  AttitudeGrade,
  EkskulEntry,
  KokurikulerEntry,
  ReportNoteRecord,
} from '../types/exam';
import { aggregateClassAttendanceForSemester } from '../utils/attendanceSummary';
import {
  formatKokurikulerActivityLine,
  formatKokurikulerDimensionLine,
  KOKURIKULER_REGULATION_REF,
} from '../utils/kokurikulerRegulasi';
import { SHEET_FIELD_CLASS } from './CleanSheet';
import { useDocumentPreview } from './DocumentExportPreviewModal';

export interface StudentComputedSummary {
  student: StudentRecord;
  avgSh: number | null;
  sasVal: number | null;
  raporScore: number | null;
  tpAchieved: string[];
  tpUnachieved: string[];
  finalTpAchievedText: string;
  finalTpUnachievedText: string;
}

interface CatatanRaporPanelProps {
  sheetId: string | null;
  legacySheetId?: string | null;
  cloudUid: string | null;
  profile: SchoolProfile;
  userName: string;
  userNip?: string;
  classNameLabel: string;
  semesterLabel: 'Ganjil' | 'Genap';
  subjects: SubjectMaster[];
  computedRows: StudentComputedSummary[];
  attendanceRecords?: StudentAttendanceRecord[];
  onGoToDaftarHadir?: () => void;
  onGoToKokurikuler?: () => void;
}

type AspectKey =
  | 'akademik'
  | 'sikap'
  | 'kedisiplinan'
  | 'sosialEmosional'
  | 'kemandirian';

type AspectRating = 'Sangat Baik' | 'Baik' | 'Perlu Bimbingan';

interface ObservationAspects {
  akademik: string;
  sikap: string;
  kedisiplinan: string;
  sosialEmosional: string;
  kemandirian: string;
}

interface StructuredAiNote {
  insufficientData?: boolean;
  missingPrompt?: string;
  namaPesertaDidik: string;
  yangSudahBaik: string;
  yangPerluDitingkatkan: string;
  saranTargetBelajar: string;
  raporParagraph: string;
}

interface LocalHomeroomCacheEntry {
  attitude: AttitudeGrade;
  characterNotes: string;
  teacherNote: string;
  attendanceSick: number;
  attendancePermit: number;
  attendanceAlpha: number;
  observations?: ObservationAspects;
  aspectRatings?: Partial<Record<AspectKey, AspectRating>>;
}

interface LocalRaporExtrasEntry {
  kokurikulerItems: KokurikulerEntry[];
  ekskulItems: EkskulEntry[];
  parentResponse: string;
}

const ATTITUDE_OPTIONS: AttitudeGrade[] = [
  'Sangat Baik',
  'Baik',
  'Cukup',
  'Perlu Bimbingan',
];

const ASPECT_RATINGS: AspectRating[] = [
  'Sangat Baik',
  'Baik',
  'Perlu Bimbingan',
];

interface AspectConfig {
  key: AspectKey;
  title: string;
  description: string;
  phrases: string[];
  starterByRating: Record<AspectRating, string>;
}

const ASPECT_CONFIGS: AspectConfig[] = [
  {
    key: 'akademik',
    title: 'Akademik',
    description:
      'Kemampuan memahami materi, membaca, menulis, berhitung, ketelitian, dan penyelesaian tugas.',
    phrases: [
      'Cepat memahami materi baru',
      'Membaca dan menulis dengan lancar',
      'Teliti saat mengerjakan soal',
      'Perlu latihan berhitung bertahap',
      'Perlu lebih teliti memeriksa jawaban',
    ],
    starterByRating: {
      'Sangat Baik': 'Menunjukkan fokus, ketekunan, dan kemauan belajar yang sangat baik di kelas.',
      Baik: 'Mampu memahami materi pelajaran dan menyelesaikan tugas dengan baik.',
      'Perlu Bimbingan': 'Memerlukan pendampingan bertahap dalam memahami materi dan ketelitian mengerjakan tugas.',
    },
  },
  {
    key: 'sikap',
    title: 'Sikap dan Karakter',
    description:
      'Sopan santun, tanggung jawab, kejujuran, kepedulian, dan perilaku sehari-hari.',
    phrases: [
      'Sopan santun kepada guru dan teman',
      'Jujur dalam mengerjakan tugas',
      'Peduli dan suka membantu teman',
      'Bertanggung jawab pada tugas piket',
      'Perlu diingatkan untuk menghargai giliran bicara',
    ],
    starterByRating: {
      'Sangat Baik': 'Menunjukkan sopan santun, kejujuran, kepedulian, dan tanggung jawab yang sangat baik.',
      Baik: 'Menunjukkan sopan santun, kejujuran, dan tanggung jawab terhadap tugas dengan baik.',
      'Perlu Bimbingan': 'Perlu bimbingan berkelanjutan dalam membangun kebiasaan santun dan tanggung jawab harian.',
    },
  },
  {
    key: 'kedisiplinan',
    title: 'Kedisiplinan',
    description:
      'Ketepatan waktu, kepatuhan terhadap aturan, kehadiran, dan tanggung jawab terhadap tugas.',
    phrases: [
      'Hadir tepat waktu di sekolah',
      'Tertib mengikuti aturan kelas',
      'Mengumpulkan tugas tepat waktu',
      'Perlu diingatkan tentang batas waktu tugas',
      'Perlu menjaga konsistensi kehadiran',
    ],
    starterByRating: {
      'Sangat Baik': 'Sangat disiplin hadir tepat waktu, mematuhi aturan kelas, dan tertib menyelesaikan tugas.',
      Baik: 'Tertib mengikuti aturan kelas dan cukup konsisten dalam kehadiran serta tugas.',
      'Perlu Bimbingan': 'Perlu diingatkan secara konsisten terkait ketepatan waktu dan penyelesaian tugas.',
    },
  },
  {
    key: 'sosialEmosional',
    title: 'Sosial dan Emosional',
    description:
      'Kemampuan berinteraksi, bekerja sama, percaya diri, komunikasi, dan pengendalian emosi.',
    phrases: [
      'Aktif bekerja sama dalam kelompok',
      'Percaya diri saat menyampaikan pendapat',
      'Mudah bergaul dengan teman sebaya',
      'Mampu mengendalikan emosi dengan baik',
      'Perlu dorongan agar lebih berani bertanya',
    ],
    starterByRating: {
      'Sangat Baik': 'Mampu berinteraksi, bekerja sama, dan berkomunikasi dengan sangat percaya diri.',
      Baik: 'Dapat bekerja sama dengan teman dan mengelola emosi secara wajar di kelas.',
      'Perlu Bimbingan': 'Perlu dorongan dan ruang aman untuk membangun rasa percaya diri saat berinteraksi.',
    },
  },
  {
    key: 'kemandirian',
    title: 'Kemandirian',
    description:
      'Kemampuan mengurus keperluan pribadi, menyiapkan perlengkapan, belajar mandiri, dan mengambil tanggung jawab.',
    phrases: [
      'Mandiri menyiapkan perlengkapan belajar',
      'Inisiatif mengerjakan tugas sendiri',
      'Mampu merapikan barang pribadi',
      'Perlu pendampingan dalam mengatur jadwal belajar',
      'Perlu latihan mengambil tanggung jawab sederhana',
    ],
    starterByRating: {
      'Sangat Baik': 'Sangat mandiri menyiapkan perlengkapan belajar dan bertanggung jawab atas tugasnya.',
      Baik: 'Mampu mengurus keperluan pribadi dan mengerjakan tugas sekolah secara mandiri.',
      'Perlu Bimbingan': 'Perlu pendampingan bertahap agar terbiasa menyiapkan perlengkapan dan belajar mandiri.',
    },
  },
];

const EMPTY_OBSERVATIONS: ObservationAspects = {
  akademik: '',
  sikap: '',
  kedisiplinan: '',
  sosialEmosional: '',
  kemandirian: '',
};

const LOCAL_HOMEROOM_NOTES_KEY = 'sahabat_guru_homeroom_notes_v1';
const RAPOR_EXTRAS_STORAGE_KEY = 'sahabat_guru_rapor_extras_v1';

export const DEFAULT_KOKURIKULER_TEMPLATE: KokurikulerEntry[] = [
  {
    id: 'koku-1',
    text: formatKokurikulerActivityLine('Eksplorasi Proyek Lintas Disiplin & 7 Kebiasaan Anak Indonesia Hebat'),
    hidden: false,
  },
  {
    id: 'koku-2',
    text: formatKokurikulerDimensionLine('Kreativitas', 'Fleksibilitas berpikir', 'Cakap'),
    hidden: false,
  },
  {
    id: 'koku-3',
    text: formatKokurikulerDimensionLine('Kolaborasi', 'Kerja sama', 'Cakap'),
    hidden: false,
  },
];

export const DEFAULT_EKSKUL_TEMPLATE: EkskulEntry[] = [
  {
    id: 'eks-1',
    name: 'Pramuka',
    description:
      'Mengikuti latihan dengan antusias, mandiri, serta mampu bekerja sama dan mengamalkan Dasa Darma dalam keseharian.',
    hidden: false,
  },
  {
    id: 'eks-2',
    name: "Baca Tulis Al-Qur'an",
    description:
      'Menunjukkan perkembangan yang baik dalam ketertiban membaca dan menulis ayat sesuai kaidah dasar.',
    hidden: false,
  },
];

export const EKSKUL_PRESETS: Array<{ name: string; description: string }> = [
  {
    name: 'Pramuka',
    description:
      'Memiliki semangat dan kemandirian yang sangat baik selama kegiatan serta mampu bekerja sama dalam regu.',
  },
  {
    name: "Baca Tulis Al-Qur'an",
    description:
      'Tekun mengikuti kegiatan mengaji dengan kemajuan pelafalan huruf dan bacaan yang cukup stabil.',
  },
  {
    name: 'OSN IPS',
    description:
      'Menguasai konsep dasar kajian sosial serta aktif berlatih menganalisis soal pemecahan masalah.',
  },
  {
    name: 'OSN IPA',
    description:
      'Antusias dan disiplin mengikuti latihan sains serta mampu memahami konsep IPA dasar dengan baik.',
  },
  {
    name: 'OSN Matematika',
    description:
      'Aktif berlatih dan berani mencoba menyelesaikan soal penalaran logika serta bilangan.',
  },
  {
    name: 'Seni Tari',
    description:
      'Mampu menguasai teknik dasar, wiraga, serta struktur koreografi gerak tari dengan baik.',
  },
  {
    name: 'Public Speaking',
    description:
      'Perkembangan keberanian berbicara di depan kelas sudah baik dan artikulasi semakin jelas.',
  },
  {
    name: 'Bulutangkis',
    description:
      'Disiplin hadir berlatih, menguasai teknik dasar memegang raket serta servis, dan menjunjung sportivitas.',
  },
  {
    name: 'Seni Rupa',
    description:
      'Kreatif mengeksplorasi unsur rupa dan terampil berkarya dua maupun tiga dimensi.',
  },
  {
    name: 'Seni Kriya',
    description:
      'Tekun, teliti, dan kreatif menghasilkan karya kerajinan tangan yang rapi serta estetis.',
  },
];

function makeLocalHomeroomKey(className: string, semester: string, studentId: string): string {
  return `${className.trim().toLowerCase()}__${semester.trim().toLowerCase()}__${studentId}`;
}

function readLocalHomeroomStore(): Record<string, LocalHomeroomCacheEntry> {
  try {
    const raw = window.localStorage.getItem(LOCAL_HOMEROOM_NOTES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, LocalHomeroomCacheEntry>)
      : {};
  } catch {
    return {};
  }
}

function saveLocalHomeroomEntry(key: string, entry: LocalHomeroomCacheEntry): void {
  try {
    const store = readLocalHomeroomStore();
    store[key] = entry;
    window.localStorage.setItem(LOCAL_HOMEROOM_NOTES_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota errors
  }
}

function readLocalExtrasStore(): Record<string, LocalRaporExtrasEntry> {
  try {
    const raw = window.localStorage.getItem(RAPOR_EXTRAS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, LocalRaporExtrasEntry>)
      : {};
  } catch {
    return {};
  }
}

function parseScoreNum(raw: string | undefined): number | null {
  if (raw === undefined || raw.trim() === '') return null;
  const num = Number(raw);
  return Number.isFinite(num) ? Math.max(0, Math.min(100, num)) : null;
}

function summarizeSheetRowForStudent(
  sheet: GradebookSheet | undefined,
  studentId: string
): { score: number | null; achieved: string[]; unachieved: string[] } {
  if (!sheet) return { score: null, achieved: [], unachieved: [] };
  const row: StudentGradeRow | undefined = sheet.rows?.[studentId];
  if (!row) return { score: null, achieved: [], unachieved: [] };

  const shNums = sheet.shColumns
    .map((c) => parseScoreNum(row.shScores?.[c.id]))
    .filter((v): v is number => v !== null);
  const avgSh =
    shNums.length > 0 ? shNums.reduce((sum, n) => sum + n, 0) / shNums.length : null;
  const sasNum = parseScoreNum(row.sasScore);

  let score: number | null = null;
  if (!sheet.includeSas) {
    score = avgSh !== null ? Math.round(avgSh) : null;
  } else {
    const shW = Math.max(0, Math.min(100, sheet.shWeight));
    const sasW = 100 - shW;
    if (avgSh !== null && sasNum !== null) {
      score = Math.round((avgSh * shW + sasNum * sasW) / 100);
    } else if (avgSh !== null) {
      score = Math.round(avgSh);
    } else if (sasNum !== null) {
      score = Math.round(sasNum);
    }
  }

  const achieved: string[] = [];
  const unachieved: string[] = [];
  if (row.importedTpAchieved?.trim()) {
    achieved.push(
      ...row.importedTpAchieved
        .split(/[,;]+/)
        .map((t) => t.trim())
        .filter(Boolean)
    );
  }
  if (row.importedTpUnachieved?.trim()) {
    unachieved.push(
      ...row.importedTpUnachieved
        .split(/[,;]+/)
        .map((t) => t.trim())
        .filter((t) => t !== '-' && t !== '—')
    );
  }
  if (achieved.length === 0 && unachieved.length === 0) {
    sheet.shColumns.forEach((col) => {
      const val = parseScoreNum(row.shScores?.[col.id]);
      if (val === null) return;
      const label = (col.tpLabel || col.label).trim();
      if (!label) return;
      if (val >= sheet.kktp) achieved.push(label);
      else unachieved.push(label);
    });
  }

  return { score, achieved, unachieved };
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function countFilledAspects(obs?: ObservationAspects): number {
  if (!obs) return 0;
  return [
    obs.akademik,
    obs.sikap,
    obs.kedisiplinan,
    obs.sosialEmosional,
    obs.kemandirian,
  ].filter((v) => v.trim().length > 0).length;
}

function buildObservationSummaryText(obs: ObservationAspects, extra: string): string {
  const parts: string[] = [];
  if (obs.akademik.trim()) parts.push(`Akademik: ${obs.akademik.trim()}`);
  if (obs.sikap.trim()) parts.push(`Sikap: ${obs.sikap.trim()}`);
  if (obs.kedisiplinan.trim()) parts.push(`Disiplin: ${obs.kedisiplinan.trim()}`);
  if (obs.sosialEmosional.trim()) parts.push(`Sosial: ${obs.sosialEmosional.trim()}`);
  if (obs.kemandirian.trim()) parts.push(`Mandiri: ${obs.kemandirian.trim()}`);
  if (extra.trim()) parts.push(extra.trim());
  return parts.join(' | ').slice(0, 800);
}

function mapAttitudeToAspectRating(att: AttitudeGrade): AspectRating {
  if (att === 'Sangat Baik') return 'Sangat Baik';
  if (att === 'Perlu Bimbingan') return 'Perlu Bimbingan';
  return 'Baik';
}

export function CatatanRaporPanel({
  sheetId,
  legacySheetId,
  cloudUid,
  profile,
  userName,
  userNip,
  classNameLabel,
  semesterLabel,
  subjects,
  computedRows,
  attendanceRecords = [],
  onGoToDaftarHadir,
  onGoToKokurikuler,
}: CatatanRaporPanelProps) {
  const { openPreview } = useDocumentPreview();
  const [homeroomNotesMap, setHomeroomNotesMap] = useState<Record<string, ReportNoteRecord>>({});
  const [legacyNotesMap, setLegacyNotesMap] = useState<Record<string, ReportNoteRecord>>({});
  const [localStoreVersion, setLocalStoreVersion] = useState(0);
  const [allSubjectSheets, setAllSubjectSheets] = useState<Record<string, GradebookSheet>>({});
  const [loadingSubjects, setLoadingSubjects] = useState(false);

  const [selectedId, setSelectedId] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'filled' | 'empty'>('all');
  const [attitudeFilter, setAttitudeFilter] = useState<'all' | AttitudeGrade>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'absen' | 'nama' | 'nilai'>('absen');

  const [saving, setSaving] = useState(false);
  const [generatingAi, setGeneratingAi] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiPreview, setAiPreview] = useState<StructuredAiNote | null>(null);

  const [attitude, setAttitude] = useState<AttitudeGrade>('Baik');
  const [characterNotes, setCharacterNotes] = useState('');
  const [teacherNote, setTeacherNote] = useState('');
  const [observations, setObservations] = useState<ObservationAspects>(EMPTY_OBSERVATIONS);
  const [aspectRatings, setAspectRatings] = useState<Partial<Record<AspectKey, AspectRating>>>({});

  const notesMap = useMemo(
    () => ({ ...legacyNotesMap, ...homeroomNotesMap }),
    [legacyNotesMap, homeroomNotesMap]
  );

  const classAttendanceSummary = useMemo(
    () => aggregateClassAttendanceForSemester(attendanceRecords, classNameLabel, semesterLabel),
    [attendanceRecords, classNameLabel, semesterLabel]
  );

  useEffect(() => {
    if (!sheetId || !cloudUid) {
      setHomeroomNotesMap({});
      return;
    }
    return subscribeReportNotes(
      sheetId,
      cloudUid,
      (map) => setHomeroomNotesMap(map),
      () => {}
    );
  }, [sheetId, cloudUid]);

  useEffect(() => {
    if (!legacySheetId || !cloudUid || legacySheetId === sheetId) {
      setLegacyNotesMap({});
      return;
    }
    return subscribeReportNotes(
      legacySheetId,
      cloudUid,
      (map) => setLegacyNotesMap(map),
      () => {}
    );
  }, [legacySheetId, sheetId, cloudUid]);

  useEffect(() => {
    let cancelled = false;
    setLoadingSubjects(true);
    void fetchClassSubjectGradebooks({
      teacherUid: cloudUid,
      className: classNameLabel,
      subjectNames: subjects.map((s) => s.name),
      semester: semesterLabel,
    })
      .then((map) => {
        if (!cancelled) setAllSubjectSheets(map);
      })
      .finally(() => {
        if (!cancelled) setLoadingSubjects(false);
      });
    return () => {
      cancelled = true;
    };
  }, [cloudUid, classNameLabel, subjects, semesterLabel]);

  useEffect(() => {
    if (!selectedId && computedRows.length > 0) {
      setSelectedId(computedRows[0].student.id);
    } else if (
      selectedId &&
      computedRows.length > 0 &&
      !computedRows.some((r) => r.student.id === selectedId)
    ) {
      setSelectedId(computedRows[0].student.id);
    }
  }, [computedRows, selectedId]);

  const activeRow = useMemo(
    () => computedRows.find((r) => r.student.id === selectedId) || null,
    [computedRows, selectedId]
  );

  const activeAttendance = useMemo(() => {
    if (!activeRow) return { hadir: 0, sakit: 0, izin: 0, alpa: 0, total: 0 };
    const fromDaftarHadir = classAttendanceSummary.byStudentId[activeRow.student.id];
    if (classAttendanceSummary.sessionCount > 0) {
      return fromDaftarHadir || { hadir: 0, sakit: 0, izin: 0, alpa: 0, total: 0 };
    }
    const saved = notesMap[activeRow.student.id];
    return {
      hadir: 0,
      sakit: saved?.attendanceSick ?? 0,
      izin: saved?.attendancePermit ?? 0,
      alpa: saved?.attendanceAlpha ?? 0,
      total: 0,
    };
  }, [activeRow, classAttendanceSummary, notesMap]);

  // Hydrate fields when selected student changes
  useEffect(() => {
    if (!activeRow) return;
    const saved = notesMap[activeRow.student.id];
    const localKey = makeLocalHomeroomKey(classNameLabel, semesterLabel, activeRow.student.id);
    const localEntry = readLocalHomeroomStore()[localKey];

    setAiPreview(null);
    setAiError(null);

    if (saved) {
      setAttitude(saved.attitude);
      setCharacterNotes(saved.characterNotes);
      setTeacherNote(saved.teacherNote);
      setObservations(localEntry?.observations || EMPTY_OBSERVATIONS);
      setAspectRatings(localEntry?.aspectRatings || {});
    } else if (localEntry) {
      setAttitude(localEntry.attitude);
      setCharacterNotes(localEntry.characterNotes);
      setTeacherNote(localEntry.teacherNote);
      setObservations(localEntry.observations || EMPTY_OBSERVATIONS);
      setAspectRatings(localEntry.aspectRatings || {});
    } else {
      setAttitude('Baik');
      setCharacterNotes('');
      setTeacherNote('');
      setObservations(EMPTY_OBSERVATIONS);
      setAspectRatings({});
    }
  }, [activeRow?.student.id, notesMap, classNameLabel, semesterLabel]);

  const activeSubjectSummaries = useMemo(() => {
    if (!activeRow) return [];
    return subjects.map((sub) => {
      const sheet = allSubjectSheets[sub.name];
      const summary = summarizeSheetRowForStudent(sheet, activeRow.student.id);
      return {
        subjectName: sub.name,
        score: summary.score,
        achieved: summary.achieved,
        unachieved: summary.unachieved,
      };
    });
  }, [activeRow, subjects, Object.keys(allSubjectSheets).length]);

  const crossSubjectMetrics = useMemo(() => {
    const scored = activeSubjectSummaries.filter((s) => s.score !== null) as Array<{
      subjectName: string;
      score: number;
      achieved: string[];
      unachieved: string[];
    }>;
    const avg =
      scored.length > 0
        ? Math.round((scored.reduce((sum, s) => sum + s.score, 0) / scored.length) * 10) / 10
        : null;
    const sorted = [...scored].sort((a, b) => b.score - a.score);
    const highest = sorted[0] || null;
    const achievedTotal = activeSubjectSummaries.reduce((sum, s) => sum + s.achieved.length, 0);
    return {
      scoredCount: scored.length,
      avg,
      highest,
      achievedTotal,
    };
  }, [activeSubjectSummaries]);

  const studentMetaMap = useMemo(() => {
    const localStore = readLocalHomeroomStore();
    const map: Record<
      string,
      {
        filled: boolean;
        obsCount: number;
        attitude: AttitudeGrade;
        scoredCount: number;
        avg: number | null;
      }
    > = {};

    computedRows.forEach((row) => {
      const saved = notesMap[row.student.id];
      const local = localStore[makeLocalHomeroomKey(classNameLabel, semesterLabel, row.student.id)];
      const noteText = (saved?.teacherNote ?? local?.teacherNote ?? '').trim();
      const att = (saved?.attitude || local?.attitude || 'Baik') as AttitudeGrade;
      const obsCount = countFilledAspects(local?.observations);

      const scoredValues = subjects
        .map((sub) => summarizeSheetRowForStudent(allSubjectSheets[sub.name], row.student.id).score)
        .filter((v): v is number => v !== null);
      const avg =
        scoredValues.length > 0
          ? Math.round((scoredValues.reduce((sum, v) => sum + v, 0) / scoredValues.length) * 10) / 10
          : null;

      map[row.student.id] = {
        filled: Boolean(noteText),
        obsCount,
        attitude: att,
        scoredCount: scoredValues.length,
        avg,
      };
    });
    return map;
  }, [computedRows, notesMap, classNameLabel, semesterLabel, localStoreVersion, subjects, allSubjectSheets]);

  const displayRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const indexed = computedRows.map((row, idx) => ({ row, absen: idx + 1 }));
    const filtered = indexed.filter(({ row, absen }) => {
      const meta = studentMetaMap[row.student.id];
      if (statusFilter === 'filled' && !meta?.filled) return false;
      if (statusFilter === 'empty' && meta?.filled) return false;
      if (attitudeFilter !== 'all' && meta?.attitude !== attitudeFilter) return false;
      if (q) {
        const nameHit = row.student.name.toLowerCase().includes(q);
        const nisHit = (row.student.nis || '').toLowerCase().includes(q);
        const absenHit = String(absen) === q || `#${absen}` === q;
        if (!nameHit && !nisHit && !absenHit) return false;
      }
      return true;
    });

    if (sortBy === 'nama') {
      filtered.sort((a, b) => a.row.student.name.localeCompare(b.row.student.name, 'id'));
    } else if (sortBy === 'nilai') {
      filtered.sort((a, b) => {
        const avgA = studentMetaMap[a.row.student.id]?.avg ?? -1;
        const avgB = studentMetaMap[b.row.student.id]?.avg ?? -1;
        return avgB - avgA;
      });
    }
    return filtered;
  }, [computedRows, studentMetaMap, statusFilter, attitudeFilter, searchQuery, sortBy]);

  const filledObsCount = countFilledAspects(observations);

  const handleToggleAspectRating = (key: AspectKey, rating: AspectRating) => {
    setAspectRatings((prev) => ({ ...prev, [key]: rating }));
  };

  const handleAppendPhrase = (key: AspectKey, phrase: string) => {
    setObservations((prev) => {
      const current = prev[key].trim();
      if (current.toLowerCase().includes(phrase.toLowerCase())) return prev;
      const nextText = current
        ? `${current.replace(/[.,;]+$/, '')}, ${phrase.charAt(0).toLowerCase()}${phrase.slice(1)}.`
        : `${phrase}.`;
      return { ...prev, [key]: nextText };
    });
  };

  const handlePullFromAttitude = () => {
    const baseRating = mapAttitudeToAspectRating(attitude);
    const nextRatings: Partial<Record<AspectKey, AspectRating>> = {};
    const nextObs: ObservationAspects = { ...observations };

    ASPECT_CONFIGS.forEach((cfg) => {
      const r: AspectRating =
        cfg.key === 'akademik' && crossSubjectMetrics.avg !== null
          ? crossSubjectMetrics.avg >= 85
            ? 'Sangat Baik'
            : crossSubjectMetrics.avg < 70
              ? 'Perlu Bimbingan'
              : 'Baik'
          : baseRating;
      nextRatings[cfg.key] = r;
      if (!nextObs[cfg.key].trim()) {
        nextObs[cfg.key] = cfg.starterByRating[r];
      }
    });

    setAspectRatings(nextRatings);
    setObservations(nextObs);
    setNotice(`5 aspek ditarik otomatis dari sikap (${attitude}) dan capaian asesmen.`);
    window.setTimeout(() => setNotice(null), 3000);
  };

  const handleGenerateAiNote = async () => {
    if (!activeRow) return;
    setGeneratingAi(true);
    setAiError(null);
    setAiPreview(null);

    try {
      const response = await fetch('/api/gemini/student-report-note', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentName: activeRow.student.name,
          className: classNameLabel,
          semester: semesterLabel,
          attitude,
          attendance: {
            sick: activeAttendance.sakit,
            permit: activeAttendance.izin,
            alpha: activeAttendance.alpa,
          },
          subjectSummaries: activeSubjectSummaries,
          observations,
          characterNotes,
          peerNamesHint: computedRows.length > 1,
        }),
      });

      const payload = (await response.json()) as StructuredAiNote & { error?: string };
      if (!response.ok) {
        throw new Error(payload.error || 'Gagal menyusun catatan perkembangan siswa.');
      }

      setAiPreview(payload);
      if (!payload.insufficientData && payload.raporParagraph?.trim()) {
        setTeacherNote(payload.raporParagraph.trim().slice(0, 1500));
        setNotice(`Draf catatan AI untuk Ananda ${activeRow.student.name} siap ditinjau dan disimpan.`);
        window.setTimeout(() => setNotice(null), 3500);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Gagal menghubungi layanan AI.');
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleSave = async () => {
    if (!activeRow) return;
    setSaving(true);
    try {
      const mergedCharNotes =
        characterNotes.trim() || buildObservationSummaryText(observations, '');
      const localKey = makeLocalHomeroomKey(classNameLabel, semesterLabel, activeRow.student.id);
      const existingSaved = notesMap[activeRow.student.id];
      const existingExtras = readLocalExtrasStore()[localKey];

      saveLocalHomeroomEntry(localKey, {
        attitude,
        characterNotes: mergedCharNotes,
        teacherNote,
        attendanceSick: activeAttendance.sakit,
        attendancePermit: activeAttendance.izin,
        attendanceAlpha: activeAttendance.alpa,
        observations,
        aspectRatings,
      });
      setLocalStoreVersion((v) => v + 1);

      if (sheetId && cloudUid) {
        await saveReportNote({
          sheetId,
          teacherUid: cloudUid,
          studentId: activeRow.student.id,
          studentName: activeRow.student.name,
          attitude,
          characterNotes: mergedCharNotes,
          teacherNote,
          customDescription: existingSaved?.customDescription || '',
          attendanceSick: activeAttendance.sakit,
          attendancePermit: activeAttendance.izin,
          attendanceAlpha: activeAttendance.alpa,
          kokurikulerItems:
            existingSaved?.kokurikulerItems ??
            existingExtras?.kokurikulerItems ??
            DEFAULT_KOKURIKULER_TEMPLATE,
          ekskulItems:
            existingSaved?.ekskulItems ??
            existingExtras?.ekskulItems ??
            DEFAULT_EKSKUL_TEMPLATE,
          parentResponse: existingSaved?.parentResponse ?? existingExtras?.parentResponse ?? '',
        });
        setNotice(
          `Pengamatan & catatan wali Ananda ${activeRow.student.name} tersimpan ke Cloud.`
        );
      } else {
        setNotice(
          `Pengamatan & catatan wali Ananda ${activeRow.student.name} tersimpan lokal.`
        );
      }
      window.setTimeout(() => setNotice(null), 3200);
    } finally {
      setSaving(false);
    }
  };

  const handlePrintAll = () => {
    const todayLabel = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const localStore = readLocalHomeroomStore();

    const tableRows = computedRows.map((row, idx) => {
      const saved = notesMap[row.student.id];
      const local = localStore[makeLocalHomeroomKey(classNameLabel, semesterLabel, row.student.id)];

      const scoredValues = subjects
        .map((sub) => summarizeSheetRowForStudent(allSubjectSheets[sub.name], row.student.id).score)
        .filter((s): s is number => s !== null);
      const avgCross =
        scoredValues.length > 0
          ? String(Math.round(scoredValues.reduce((a, b) => a + b, 0) / scoredValues.length))
          : '—';

      const att = saved?.attitude || local?.attitude || 'Baik';
      const liveAtt = classAttendanceSummary.byStudentId[row.student.id];
      const s =
        classAttendanceSummary.sessionCount > 0
          ? liveAtt?.sakit ?? 0
          : saved?.attendanceSick ?? local?.attendanceSick ?? 0;
      const i =
        classAttendanceSummary.sessionCount > 0
          ? liveAtt?.izin ?? 0
          : saved?.attendancePermit ?? local?.attendancePermit ?? 0;
      const a =
        classAttendanceSummary.sessionCount > 0
          ? liveAtt?.alpa ?? 0
          : saved?.attendanceAlpha ?? local?.attendanceAlpha ?? 0;
      const noteText = saved?.teacherNote || local?.teacherNote || '—';

      return [
        String(idx + 1),
        row.student.name,
        avgCross,
        att,
        `${s} / ${i} / ${a}`,
        noteText,
      ];
    });

    openPreview(
      {
        filename: `Catatan_Wali_Kelas_${classNameLabel.replace(/\s+/g, '_')}_${semesterLabel}.pdf`,
        title: 'REKAP CATATAN WALI KELAS & KEHADIRAN',
        subtitle: `${classNameLabel} · Semester ${semesterLabel} · TA ${profile.academicYear}`,
        orientation: 'landscape',
        kopTop: profile.kopHeaderTop,
        kopSub: profile.kopHeaderSub,
        logoLeftUrl: profile.cityLogoUrl,
        logoRightUrl: profile.schoolLogoUrl,
        schoolName: profile.name,
        schoolMeta: `${profile.address} · NPSN ${profile.npsn}`,
        author: userName,
        sections: [
          {
            heading: 'Keterangan',
            body: `Rekap sikap, ketidakhadiran semester (Sakit / Izin / Tanpa Keterangan) yang terhubung dari Daftar Hadir, serta catatan perkembangan wali kelas tunggal per murid.`,
          },
        ],
        tables: [
          {
            caption: `Catatan Wali Kelas ${classNameLabel} (${computedRows.length} murid)`,
            headers: [
              'No',
              'Nama Murid',
              'Rata-rata Mapel',
              'Sikap',
              'S / I / A',
              'Catatan Wali Kelas',
            ],
            rows: tableRows,
          },
        ],
        signature: {
          leftRole: 'Kepala Sekolah',
          leftName: profile.principalName || 'Kepala Sekolah',
          leftNip: profile.principalNip,
          rightPlaceDate: `${profile.city || 'Batu'}, ${todayLabel}`,
          rightRole: `Wali ${classNameLabel}`,
          rightName: userName,
          rightNip: userNip,
        },
        regulationBasis: [
          'Permendikbudristek Nomor 21 Tahun 2022 tentang Standar Penilaian Pendidikan',
          KOKURIKULER_REGULATION_REF,
        ],
        requirementStatus: 'Wajib',
      },
      'pdf'
    );
  };

  if (computedRows.length === 0) {
    return (
      <section className="sg-glass rounded-[16px] px-6 py-12 text-center text-[13px] text-[#587078] dark:text-[#98AEB6]">
        Belum ada data murid pada {classNameLabel}. Tambahkan murid melalui menu Arsip → Siswa.
      </section>
    );
  }

  const wordCount = countWords(teacherNote);

  return (
    <div className="space-y-3">
      {notice && (
        <div className="flex items-center gap-2 rounded-[12px] border border-emerald-500/20 bg-emerald-500/10 px-4 py-2 text-[12.5px] font-semibold text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-500/15 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={2} />
          <span>{notice}</span>
        </div>
      )}

      {/* 2-Column Split Layout Matching Reference Screenshot */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[316px_minmax(0,1fr)] lg:items-start">
        {/* LEFT PANE: Compact Student Card Roster */}
        <aside className="rounded-[20px] border border-[#DCE8EA] bg-white/95 p-3.5 dark:border-white/[0.09] dark:bg-[#0F1B20] lg:sticky lg:top-4">
          {/* Top 2 Filter Dropdowns */}
          <div className="grid grid-cols-2 gap-2">
            <select
              value={attitudeFilter}
              onChange={(e) => setAttitudeFilter(e.target.value as 'all' | AttitudeGrade)}
              aria-label="Filter predikat sikap"
              className="sg-input h-9.5 w-full rounded-[12px] px-3 text-[12px] font-medium"
            >
              <option value="all">Semua Sikap</option>
              {ATTITUDE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'filled' | 'empty')}
              aria-label="Filter status catatan"
              className="sg-input h-9.5 w-full rounded-[12px] px-3 text-[12px] font-medium"
            >
              <option value="all">Semua Status</option>
              <option value="filled">Sudah Terisi</option>
              <option value="empty">Belum Diisi</option>
            </select>
          </div>

          {/* Search Bar */}
          <div className="relative mt-2.5">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B828A] dark:text-[#8CA3AB]"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama atau no. absen..."
              aria-label="Cari siswa"
              className="sg-input h-10 w-full rounded-[12px] pl-9 pr-3 text-[12.5px]"
            />
          </div>

          {/* Count + Sort Row */}
          <div className="mt-2.5 flex items-center justify-between gap-2 px-0.5 text-[12px] text-[#5E767E] dark:text-[#90A8B0]">
            <span className="tabular-nums">{displayRows.length} siswa ditampilkan</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'absen' | 'nama' | 'nilai')}
              aria-label="Urutkan siswa"
              className="sg-input h-8 rounded-[9px] px-2.5 text-[11.5px] font-medium"
            >
              <option value="absen">No. Absen</option>
              <option value="nama">Nama A–Z</option>
              <option value="nilai">Nilai Tertinggi</option>
            </select>
          </div>

          {/* Scrollable Student Cards */}
          <div className="mt-3 max-h-[360px] space-y-2 overflow-y-auto pr-1 lg:max-h-[640px]">
            {displayRows.length === 0 ? (
              <div className="rounded-[12px] border border-dashed border-[#D6E3E6] px-4 py-8 text-center text-[12.5px] text-[#6B828A] dark:border-white/[0.12] dark:text-[#8CA3AB]">
                Tidak ada siswa yang cocok dengan filter ini.
              </div>
            ) : (
              displayRows.map(({ row, absen }) => {
                const isSelected = row.student.id === selectedId;
                const meta = studentMetaMap[row.student.id];
                return (
                  <button
                    key={row.student.id}
                    type="button"
                    onClick={() => setSelectedId(row.student.id)}
                    className={`w-full rounded-[14px] border px-3.5 py-3 text-left transition-colors ${
                      isSelected
                        ? 'border-[#8FC0C7] bg-[#EAF4F5] dark:border-[#397D88] dark:bg-[#173238]'
                        : 'border-[#DCE8EA] bg-white hover:bg-[#F5FAFB] dark:border-white/[0.08] dark:bg-[#111F25] dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="truncate text-[13px] font-bold text-[#142328] dark:text-[#EEF4F6]">
                        {row.student.name}
                      </span>
                      <CheckCircle2
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          meta?.filled
                            ? 'text-[var(--acc)] dark:text-[#52C6D2]'
                            : 'text-[#C2D1D5] dark:text-white/25'
                        }`}
                        strokeWidth={1.85}
                      />
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-[#5E767E] dark:text-[#96AEB6]">
                      {classNameLabel} · Absen #{absen}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[11.5px] font-medium tabular-nums text-[#314D56] dark:text-[#C5D8DE]">
                      <span>
                        Asesmen: {meta?.scoredCount ?? 0}/{subjects.length} ·{' '}
                        {meta?.avg !== null && meta?.avg !== undefined ? meta.avg : '—'}
                      </span>
                      <span>Amati: {meta?.obsCount ?? 0}/5</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* RIGHT PANE: Observation 5 Aspects Grid + Catatan Wali Kelas */}
        {activeRow && (
          <section className="space-y-5 rounded-[20px] border border-[#DCE8EA] bg-white p-5 dark:border-white/[0.09] dark:bg-[#0F1B20] sm:p-6">
            {/* Header Block Matching Reference */}
            <div className="space-y-3 border-b border-[#E5EEF0] pb-4 dark:border-white/[0.08]">
              <div>
                <h3 className="flex items-center gap-2 text-[16px] font-bold text-[#142328] dark:text-[#EEF4F6]">
                  <ClipboardList
                    className="h-4.5 w-4.5 shrink-0 text-[var(--acc)] dark:text-[#52C6D2]"
                    strokeWidth={1.85}
                  />
                  <span>Pengamatan Perilaku di Kelas (5 Aspek)</span>
                </h3>
                <p className="mt-0.5 text-[12.5px] text-[#5C747C] dark:text-[#94ACB4]">
                  Isi aspek yang benar-benar diamati saja. Aspek yang dibiarkan kosong tidak dianggap sebagai kekurangan anak.
                </p>
              </div>

              {/* Action Buttons Row */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handlePullFromAttitude}
                  className="sg-btn-soft inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-semibold whitespace-nowrap"
                >
                  <UserCheck className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Tarik dari Sikap Raport</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-white whitespace-nowrap disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>{saving ? 'Menyimpan...' : 'Simpan Pengamatan'}</span>
                </button>
                <button
                  type="button"
                  disabled={generatingAi}
                  onClick={() => void handleGenerateAiNote()}
                  className="sg-btn-ai inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-semibold whitespace-nowrap disabled:opacity-50"
                >
                  {generatingAi ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
                  ) : (
                    <Wand2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                  )}
                  <span>{generatingAi ? 'Menyusun...' : 'Susun Catatan AI'}</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintAll}
                  className="sg-btn-secondary inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-semibold whitespace-nowrap"
                >
                  <Printer className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Cetak Rekap</span>
                </button>
              </div>

              {/* Compact Active Student & Auto Attendance Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[12px] text-[#4C646C] dark:text-[#A4B9C1]">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="font-bold text-[#142328] dark:text-[#EEF4F6]">
                    {activeRow.student.name}
                  </strong>
                  <span aria-hidden="true">·</span>
                  <select
                    id="catatan-attitude-select"
                    aria-label="Predikat sikap murid"
                    value={attitude}
                    onChange={(e) => setAttitude(e.target.value as AttitudeGrade)}
                    className="sg-input h-7.5 rounded-[8px] px-2 text-[11.5px] font-semibold"
                  >
                    {ATTITUDE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        Sikap: {opt}
                      </option>
                    ))}
                  </select>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <CalendarCheck2 className="h-3.5 w-3.5 text-[var(--acc)] dark:text-[#52C6D2]" strokeWidth={1.75} />
                    <span>
                      Hadir {activeAttendance.hadir} · S {activeAttendance.sakit} · I{' '}
                      {activeAttendance.izin} · A {activeAttendance.alpa}
                    </span>
                  </span>
                </div>
                {onGoToDaftarHadir && (
                  <button
                    type="button"
                    onClick={onGoToDaftarHadir}
                    className="text-[11.5px] font-semibold text-[var(--acc)] hover:underline dark:text-[#52C6D2]"
                  >
                    Kelola di Daftar Hadir →
                  </button>
                )}
              </div>
            </div>

            {aiError && (
              <div className="flex items-start gap-2 rounded-[12px] border border-rose-500/20 bg-rose-500/10 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-800 dark:bg-rose-500/15 dark:text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.75} />
                <span>{aiError}</span>
              </div>
            )}

            {/* 2-Column Grid of 5 Aspect Cards (Exact Reference Pattern) */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {ASPECT_CONFIGS.map((aspect) => {
                const selectedRating = aspectRatings[aspect.key];
                const textValue = observations[aspect.key];
                return (
                  <div
                    key={aspect.key}
                    className="flex flex-col rounded-[16px] border border-[#CBE0E3] bg-[#FBFDFE] p-4 dark:border-white/[0.1] dark:bg-[#111F25]"
                  >
                    <h4 className="text-[13.5px] font-bold text-[#142328] dark:text-[#EEF4F6]">
                      {aspect.title}
                    </h4>
                    <p className="mt-0.5 text-[12px] leading-snug text-[#5C747C] dark:text-[#94ACB4]">
                      {aspect.description}
                    </p>

                    <p className="mt-2.5 text-[12px] font-semibold text-[var(--acc)] dark:text-[#52C6D2]">
                      {selectedRating || 'Belum dipilih'}
                    </p>

                    {/* Rating Pill Selector */}
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {ASPECT_RATINGS.map((rating) => {
                        const isActive = selectedRating === rating;
                        return (
                          <button
                            key={rating}
                            type="button"
                            onClick={() => handleToggleAspectRating(aspect.key, rating)}
                            className={`rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-colors whitespace-nowrap ${
                              isActive
                                ? 'border-[#6EB3BD] bg-[#E0F2F4] text-[#0B5962] dark:border-[#397D88] dark:bg-[#173940] dark:text-[#8DE2EB]'
                                : 'border-[#D6E3E6] bg-white text-[#4A636C] hover:bg-[#F3F8F9] dark:border-white/[0.12] dark:bg-[#0D181C] dark:text-[#B2C6CC] dark:hover:bg-white/[0.06]'
                            }`}
                          >
                            {rating}
                          </button>
                        );
                      })}
                    </div>

                    {/* Observation Textarea */}
                    <textarea
                      rows={3}
                      value={textValue}
                      onChange={(e) =>
                        setObservations((prev) => ({ ...prev, [aspect.key]: e.target.value }))
                      }
                      placeholder={`Catatan pengamatan ${aspect.title.toLowerCase()}...`}
                      className="mt-3 w-full resize-none rounded-[12px] border border-[#DFE8EA] bg-white px-3 py-2 text-[12.5px] leading-relaxed text-[#1B2B31] placeholder:text-[#889FA7] focus:border-[var(--acc)] focus:outline-none dark:border-white/[0.1] dark:bg-[#0D181C] dark:text-[#EAF2F4] dark:placeholder:text-[#6D858D]"
                    />

                    {/* Quick-Add Phrase Chips */}
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {aspect.phrases.map((phrase) => (
                        <button
                          key={phrase}
                          type="button"
                          onClick={() => handleAppendPhrase(aspect.key, phrase)}
                          className="rounded-full border border-[#CBE0E3] bg-[#EAF4F5] px-2.5 py-1 text-left text-[11px] font-medium text-[#0F5D66] transition-colors hover:bg-[#DBECEF] dark:border-white/[0.08] dark:bg-white/[0.06] dark:text-[#BBD3DA] dark:hover:bg-white/[0.1]"
                        >
                          + {phrase}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}

              {/* 6th Balanced Card: Additional Character Notes & Cross-Subject Snapshot */}
              <div className="flex flex-col justify-between rounded-[16px] border border-[#CBE0E3] bg-[#FBFDFE] p-4 dark:border-white/[0.1] dark:bg-[#111F25]">
                <div>
                  <h4 className="text-[13.5px] font-bold text-[#142328] dark:text-[#EEF4F6]">
                    Catatan Singkat Tambahan
                  </h4>
                  <p className="mt-0.5 text-[12px] leading-snug text-[#5C747C] dark:text-[#94ACB4]">
                    Informasi pendukung lain di luar 5 aspek utama untuk membantu AI menyusun narasi personal.
                  </p>
                  <textarea
                    rows={4}
                    value={characterNotes}
                    onChange={(e) => setCharacterNotes(e.target.value)}
                    placeholder="Contoh: Menjadi ketua piket semester ini, aktif mengikuti literasi pagi..."
                    className="mt-3 w-full resize-none rounded-[12px] border border-[#DFE8EA] bg-white px-3 py-2 text-[12.5px] leading-relaxed text-[#1B2B31] placeholder:text-[#889FA7] focus:border-[var(--acc)] focus:outline-none dark:border-white/[0.1] dark:bg-[#0D181C] dark:text-[#EAF2F4] dark:placeholder:text-[#6D858D]"
                  />
                </div>

                <div className="mt-3 rounded-[12px] bg-[#EAF4F5]/70 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-[#2D4A53] tabular-nums dark:bg-white/[0.045] dark:text-[#B8CFD6]">
                  {loadingSubjects ? (
                    'Memuat ringkasan asesmen lintas mata pelajaran...'
                  ) : (
                    <>
                      <strong className="font-semibold text-[#142328] dark:text-[#EEF4F6]">
                        Ringkasan Asesmen:
                      </strong>{' '}
                      {crossSubjectMetrics.scoredCount}/{subjects.length} mapel · Rata-rata{' '}
                      {crossSubjectMetrics.avg ?? '—'}
                      {crossSubjectMetrics.highest
                        ? ` · Terkuat ${crossSubjectMetrics.highest.subjectName} (${crossSubjectMetrics.highest.score})`
                        : ''}
                      {` · ${crossSubjectMetrics.achievedTotal} TP tercapai · ${filledObsCount}/5 aspek terisi`}
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Unified Homeroom Report Note Section */}
            <div className="space-y-3 rounded-[16px] border border-[#CBE0E3] bg-[#FBFDFE] p-4 dark:border-white/[0.1] dark:bg-[#111F25]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-[14px] font-bold text-[#142328] dark:text-[#EEF4F6]">
                    Catatan Wali Kelas untuk Rapor
                  </h4>
                  <p className="text-[12px] text-[#5C747C] dark:text-[#94ACB4]">
                    Satu narasi hangat &amp; membangun per murid (~80–130 kata) sebagai mitra orang tua.
                  </p>
                </div>
                <span className="font-mono text-[11.5px] font-semibold tabular-nums text-[#587078] dark:text-[#98AEB6]">
                  {wordCount} kata · {teacherNote.length}/1500
                </span>
              </div>

              {aiPreview?.insufficientData && (
                <div className="flex items-start gap-2.5 rounded-[12px] border border-sky-500/20 bg-sky-500/10 px-4 py-3 text-[12.5px] text-sky-900 dark:bg-sky-500/15 dark:text-sky-100">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-300" strokeWidth={1.75} />
                  <div>
                    <p className="font-bold">Data Belum Cukup untuk Menyusun Catatan Objektif</p>
                    <p className="mt-0.5 leading-relaxed">{aiPreview.missingPrompt}</p>
                  </div>
                </div>
              )}

              {aiPreview && !aiPreview.insufficientData && (
                <div className="grid gap-3 rounded-[12px] border border-[#D4E4E7] bg-white p-3.5 text-[12px] dark:border-white/[0.08] dark:bg-[#0D181C] sm:grid-cols-3">
                  <div className="space-y-1">
                    <p className="font-bold text-emerald-700 dark:text-emerald-300">
                      A. Yang Sudah Baik
                    </p>
                    <p className="leading-relaxed text-[#31474F] dark:text-[#C8DCE2]">
                      {aiPreview.yangSudahBaik}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="font-bold text-sky-700 dark:text-sky-300">
                      B. Perlu Ditingkatkan
                    </p>
                    <p className="leading-relaxed text-[#31474F] dark:text-[#C8DCE2]">
                      {aiPreview.yangPerluDitingkatkan}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="font-bold text-indigo-700 dark:text-indigo-300">
                      C. Saran &amp; Target
                    </p>
                    <p className="leading-relaxed text-[#31474F] dark:text-[#C8DCE2]">
                      {aiPreview.saranTargetBelajar}
                    </p>
                  </div>
                </div>
              )}

              <textarea
                id="catatan-wali-textarea"
                rows={4}
                maxLength={1500}
                value={teacherNote}
                onChange={(e) => setTeacherNote(e.target.value)}
                placeholder={`Ananda ${activeRow.student.name} menunjukkan perkembangan yang baik dalam...`}
                className={SHEET_FIELD_CLASS}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                {onGoToKokurikuler ? (
                  <button
                    type="button"
                    onClick={onGoToKokurikuler}
                    className="text-[12px] font-semibold text-[var(--acc)] hover:underline dark:text-[#52C6D2]"
                  >
                    Kelola Kokurikuler &amp; Ekskul di tab terpisah →
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={generatingAi}
                    onClick={() => void handleGenerateAiNote()}
                    className="sg-btn-ai inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold whitespace-nowrap disabled:opacity-50"
                  >
                    {generatingAi ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
                    ) : (
                      <Wand2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                    )}
                    <span>{generatingAi ? 'Menyusun...' : 'Susun Catatan AI'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSave()}
                    className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12px] font-semibold text-white whitespace-nowrap disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span>{saving ? 'Menyimpan...' : 'Simpan Data Wali'}</span>
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
