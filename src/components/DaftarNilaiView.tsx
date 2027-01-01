import { onAuthStateChanged, User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  FileDown,
  Info,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
  Upload,
  Users,
  Award,
} from './icons/SolarIconFamily';
import { useEffect, useMemo, useRef, useState } from 'react';
import { auth } from '../lib/firebase';
import {
  GradebookSheet,
  GradebookStore,
  ShColumn,
  StudentGradeRow,
  loadLocalGradebookStore,
  makeGradebookDocId,
  makeHomeroomNoteSheetId,
  makeLocalSheetKey,
  saveGradebookSheet,
  saveLocalGradebookSheet,
  subscribeGradebookSheet,
} from '../services/gradebookService';
import {
  AssessmentRecord,
  ClassRoom,
  NavRoute,
  SchoolProfile,
  StudentAttendanceRecord,
  StudentRecord,
  SubjectMaster,
} from '../types';
import { AppliedImportPayload } from '../utils/gradeImport';
import { getSubjectKktp, setSubjectKktp } from '../utils/subjectKktpStorage';
import { useDocumentPreview } from './DocumentExportPreviewModal';
import { GradeImportModal } from './GradeImportModal';
import { CatatanRaporPanel } from './CatatanRaporPanel';
import { KokurikulerEkskulPanel } from './KokurikulerEkskulPanel';
import { RaporPreviewPanel } from './RaporPreviewPanel';
import { RekapTpPanel } from './RekapTpPanel';
import { RemidialPanel } from './RemidialPanel';

export type GradebookTab =
  | 'leger'
  | 'remidial'
  | 'catatan-rapor'
  | 'kokurikuler'
  | 'rekap-tp'
  | 'rapor-murid';

const SOURCE_APP_URL_KEY = 'sahabat_guru_asesmen_app_url';
const DEFAULT_ASESMEN_APP_URL = 'https://ai.studio/apps/29fd97ba-032f-4948-9de6-51ae2a4adf55';

interface DaftarNilaiViewProps {
  profile: SchoolProfile;
  userName: string;
  userNip?: string;
  classes: ClassRoom[];
  students: StudentRecord[];
  subjects: SubjectMaster[];
  assessments: AssessmentRecord[];
  attendanceRecords?: StudentAttendanceRecord[];
  section?: GradebookTab;
  onNavigate?: (route: NavRoute) => void;
  onSaveProfile?: (profile: SchoolProfile) => void;
}

function makeSheetKey(className: string, subject: string, semester: string): string {
  return makeLocalSheetKey(className, subject, semester);
}

function parseScore(raw: string | undefined): number | null {
  if (raw === undefined || raw.trim() === '') return null;
  const num = Number(raw);
  if (!Number.isFinite(num)) return null;
  return Math.max(0, Math.min(100, num));
}

function sanitizeScoreInput(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return '';
  const num = Number(digits);
  if (num > 100) return '100';
  return String(num);
}

function formatScore(value: number | null): string {
  if (value === null) return '—';
  return Number.isInteger(value) ? String(value) : value.toFixed(1).replace('.', ',');
}

function buildSeededSheet(
  matchingAssessments: AssessmentRecord[],
  classStudents: StudentRecord[],
  defaultKktp = 75
): GradebookSheet {
  const summativeDaily = matchingAssessments.filter(
    (a) =>
      (a.assessmentGroup === 'sumatif' || a.type === 'Sumatif' || a.type === 'Proyek') &&
      !/akhir semester|sas|pas/i.test(a.title)
  );

  const shColumns: ShColumn[] =
    summativeDaily.length > 0
      ? summativeDaily.map((a, idx) => ({
          id: `sh-${a.id}`,
          label: `SH ${idx + 1}`,
          tpLabel: a.tpReference?.trim() || a.scopeMaterial?.trim() || a.title,
          sourceAssessmentId: a.id,
        }))
      : [
          { id: 'sh-1', label: 'SH 1', tpLabel: 'TP 1' },
          { id: 'sh-2', label: 'SH 2', tpLabel: 'TP 2' },
          { id: 'sh-3', label: 'SH 3', tpLabel: 'TP 3' },
        ];

  const rows: Record<string, StudentGradeRow> = {};

  // Seed deterministic starter values ONLY if there are matching summative records
  if (summativeDaily.length > 0 && classStudents.length > 0) {
    const offsets = [6, -3, 10, -12, 3, -7, 8, -1, 4, -5];
    const sasAssessment = matchingAssessments.find((a) =>
      /akhir semester|sas|pas/i.test(a.title)
    );
    classStudents.forEach((stu, sIdx) => {
      const shScores: Record<string, string> = {};
      shColumns.forEach((col, cIdx) => {
        const src = summativeDaily[cIdx];
        const base = src?.averageScore ? Math.round(src.averageScore) : 80;
        const delta = offsets[(sIdx + cIdx * 3) % offsets.length];
        shScores[col.id] = String(Math.max(55, Math.min(98, base + delta)));
      });
      const sasBase = sasAssessment?.averageScore ? Math.round(sasAssessment.averageScore) : 82;
      const sasDelta = offsets[(sIdx + 2) % offsets.length];
      rows[stu.id] = {
        shScores,
        sasScore: String(Math.max(58, Math.min(98, sasBase + sasDelta))),
      };
    });
  }

  return {
    shColumns,
    includeSas: true,
    shWeight: 60,
    kktp: defaultKktp,
    rows,
  };
}

function loadStore(): GradebookStore {
  return loadLocalGradebookStore();
}

export function DaftarNilaiView({
  profile,
  userName,
  userNip,
  classes,
  students,
  subjects,
  assessments,
  attendanceRecords = [],
  section = 'leger',
  onNavigate,
  onSaveProfile,
}: DaftarNilaiViewProps) {
  const { openPreview } = useDocumentPreview();

  const defaultClass = classes.find((c) => c.name === 'Kelas V')?.name || classes[0]?.name || 'Kelas V';
  const defaultSubject = subjects[0]?.name || 'Matematika';
  const defaultSemester = /genap/i.test(profile.semester) ? 'Genap' : 'Ganjil';

  const [selectedClass, setSelectedClass] = useState<string>(defaultClass);
  const [selectedSubject, setSelectedSubject] = useState<string>(defaultSubject);
  const [selectedSemester, setSelectedSemester] = useState<string>(defaultSemester);
  const activeTab: GradebookTab = section;
  const [showConfig, setShowConfig] = useState<boolean>(false);
  const [importModalOpen, setImportModalOpen] = useState<boolean>(false);
  const [editingColId, setEditingColId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [sourceAppUrl, setSourceAppUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(SOURCE_APP_URL_KEY) || DEFAULT_ASESMEN_APP_URL;
    } catch {
      return DEFAULT_ASESMEN_APP_URL;
    }
  });

  const [store, setStore] = useState<GradebookStore>(() => loadStore());
  const [authReady, setAuthReady] = useState(false);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudState, setCloudState] = useState<'local' | 'loading' | 'synced' | 'saving' | 'error'>('local');
  const [cloudHasDoc, setCloudHasDoc] = useState(false);
  const saveTimerRef = useRef<number | null>(null);

  const cloudUid = cloudUser && cloudUser.emailVerified ? cloudUser.uid : null;
  const semesterTyped: 'Ganjil' | 'Genap' = selectedSemester === 'Genap' ? 'Genap' : 'Ganjil';
  const currentCloudSheetId = cloudUid
    ? makeGradebookDocId(cloudUid, selectedClass, selectedSubject, semesterTyped)
    : null;
  const homeroomSheetId = cloudUid
    ? makeHomeroomNoteSheetId(cloudUid, selectedClass, semesterTyped)
    : null;

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setCloudUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(SOURCE_APP_URL_KEY, sourceAppUrl);
    } catch {
      // ignore storage quota errors
    }
  }, [sourceAppUrl]);

  const showTempNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => {
      setNotice((prev) => (prev === message ? null : prev));
    }, 3200);
  };

  const classStudents = useMemo(
    () =>
      students
        .filter((s) => s.className === selectedClass)
        .sort((a, b) => a.name.localeCompare(b.name, 'id')),
    [students, selectedClass]
  );

  const matchingAssessments = useMemo(
    () =>
      assessments.filter(
        (a) =>
          a.className === selectedClass &&
          a.subject === selectedSubject &&
          (a.assessmentGroup === 'sumatif' || a.type === 'Sumatif' || a.type === 'Proyek')
      ),
    [assessments, selectedClass, selectedSubject]
  );

  const sheetKey = makeSheetKey(selectedClass, selectedSubject, selectedSemester);

  // Realtime Firestore subscription for current class/subject/semester sheet
  useEffect(() => {
    if (!authReady) return;
    if (!cloudUid) {
      setCloudState('local');
      setCloudHasDoc(false);
      return;
    }

    let cancelled = false;
    const sheetId = makeGradebookDocId(cloudUid, selectedClass, selectedSubject, semesterTyped);
    setCloudState('loading');

    const unsub = subscribeGradebookSheet(
      sheetId,
      (cloudSheet) => {
        if (cancelled) return;
        if (cloudSheet) {
          setCloudHasDoc(true);
          saveLocalGradebookSheet(sheetKey, cloudSheet);
          setStore((prev) => ({ ...prev, [sheetKey]: cloudSheet }));
        } else {
          setCloudHasDoc(false);
        }
        setCloudState('synced');
      },
      () => {
        if (!cancelled) setCloudState('error');
      }
    );

    return () => {
      cancelled = true;
      unsub();
    };
  }, [authReady, cloudUid, selectedClass, selectedSubject, semesterTyped, sheetKey]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [sheetKey]);

  const defaultSubjectKktp = useMemo(
    () => getSubjectKktp(selectedSubject, subjects),
    [selectedSubject, subjects]
  );

  const sheet: GradebookSheet = useMemo(() => {
    return store[sheetKey] || buildSeededSheet(matchingAssessments, classStudents, defaultSubjectKktp);
  }, [store, sheetKey, matchingAssessments, classStudents, defaultSubjectKktp]);

  const hasLocalUnuploadedData = useMemo(() => {
    if (!cloudUid || cloudHasDoc || cloudState !== 'synced') return false;
    const local = store[sheetKey];
    if (!local) return false;
    return Object.values(local.rows || {}).some(
      (r) =>
        Boolean(r.sasScore) ||
        Object.values(r.shScores || {}).some((v) => v !== '')
    );
  }, [cloudUid, cloudHasDoc, cloudState, store, sheetKey]);

  const flushCloudSave = async (nextSheet: GradebookSheet) => {
    if (!cloudUid) return;
    setCloudState('saving');
    try {
      await saveGradebookSheet({
        teacherUid: cloudUid,
        className: selectedClass,
        subject: selectedSubject,
        semester: semesterTyped,
        sheet: nextSheet,
      });
      setCloudHasDoc(true);
      setCloudState('synced');
    } catch {
      setCloudState('error');
    }
  };

  const updateSheet = (updater: (prev: GradebookSheet) => GradebookSheet) => {
    setStore((prevStore) => {
      const current =
        prevStore[sheetKey] ||
        buildSeededSheet(matchingAssessments, classStudents, defaultSubjectKktp);
      const next = updater(current);
      saveLocalGradebookSheet(sheetKey, next);

      if (cloudUid) {
        if (saveTimerRef.current !== null) {
          window.clearTimeout(saveTimerRef.current);
        }
        setCloudState('saving');
        saveTimerRef.current = window.setTimeout(() => {
          void flushCloudSave(next);
        }, 450);
      }

      return {
        ...prevStore,
        [sheetKey]: next,
      };
    });
  };

  const effectiveShWeight = sheet.includeSas ? sheet.shWeight : 100;
  const effectiveSasWeight = sheet.includeSas ? 100 - sheet.shWeight : 0;

  const computedRows = useMemo(() => {
    return classStudents.map((student) => {
      const row = sheet.rows[student.id] || { shScores: {}, sasScore: '' };

      const numericShValues: number[] = [];
      const tpAchieved: string[] = [];
      const tpUnachieved: string[] = [];

      sheet.shColumns.forEach((col) => {
        const val = parseScore(row.shScores[col.id]);
        if (val !== null) {
          numericShValues.push(val);
          const tag = col.tpLabel.trim() || col.label;
          if (val >= sheet.kktp) tpAchieved.push(`${col.label} (${tag})`);
          else tpUnachieved.push(`${col.label} (${tag})`);
        }
      });

      const avgSh =
        numericShValues.length > 0
          ? numericShValues.reduce((sum, n) => sum + n, 0) / numericShValues.length
          : null;
      const sasVal = sheet.includeSas ? parseScore(row.sasScore) : null;

      let raporScore: number | null = null;
      let raporPartial = false;

      if (sheet.includeSas) {
        if (avgSh !== null && sasVal !== null) {
          raporScore = Math.round((avgSh * effectiveShWeight + sasVal * effectiveSasWeight) / 100);
        } else if (avgSh !== null) {
          raporScore = Math.round(avgSh);
          raporPartial = true;
        } else if (sasVal !== null) {
          raporScore = Math.round(sasVal);
          raporPartial = true;
        }
      } else if (avgSh !== null) {
        raporScore = Math.round(avgSh);
      }

      const importedAch = row.importedTpAchieved?.trim() || '';
      const importedUnach = row.importedTpUnachieved?.trim() || '';
      const hasImportedTp = Boolean(importedAch || importedUnach);

      const finalTpAchievedText = importedAch || tpAchieved.join(', ');
      const finalTpUnachievedText = importedUnach || tpUnachieved.join(', ');
      const needsSupport =
        Boolean(importedUnach && importedUnach !== '—' && importedUnach !== '-') ||
        tpUnachieved.length > 0 ||
        (raporScore !== null && raporScore < sheet.kktp);

      return {
        student,
        row,
        avgSh,
        sasVal,
        raporScore,
        raporPartial,
        tpAchieved,
        tpUnachieved,
        hasImportedTp,
        importedAch,
        importedUnach,
        finalTpAchievedText,
        finalTpUnachievedText,
        needsSupport,
      };
    });
  }, [classStudents, sheet, effectiveShWeight, effectiveSasWeight]);

  const summary = useMemo(() => {
    const scoredRapor = computedRows
      .map((r) => r.raporScore)
      .filter((v): v is number => v !== null);
    const classAverage =
      scoredRapor.length > 0
        ? scoredRapor.reduce((acc, n) => acc + n, 0) / scoredRapor.length
        : null;
    const passedCount = scoredRapor.filter((v) => v >= sheet.kktp).length;
    const needSupportCount = computedRows.filter((r) => r.needsSupport).length;

    return {
      totalStudents: classStudents.length,
      scoredCount: scoredRapor.length,
      classAverage,
      passedCount,
      passedPct: scoredRapor.length > 0 ? Math.round((passedCount / scoredRapor.length) * 100) : 0,
      needSupportCount,
    };
  }, [computedRows, classStudents.length, sheet.kktp]);

  const handleAddShColumn = () => {
    updateSheet((prev) => {
      const nextNum = prev.shColumns.length + 1;
      const newCol: ShColumn = {
        id: `sh-${Date.now()}-${nextNum}`,
        label: `SH ${nextNum}`,
        tpLabel: `TP ${nextNum}`,
      };
      return {
        ...prev,
        shColumns: [...prev.shColumns, newCol],
      };
    });
    showTempNotice('Kolom sumatif harian baru ditambahkan.');
  };

  const handleRemoveShColumn = (colId: string) => {
    if (sheet.shColumns.length <= 1) return;
    updateSheet((prev) => {
      const nextCols = prev.shColumns.filter((c) => c.id !== colId);
      const nextRows: Record<string, StudentGradeRow> = {};
      Object.entries(prev.rows).forEach(([stuId, row]) => {
        const nextSh = { ...row.shScores };
        delete nextSh[colId];
        nextRows[stuId] = { ...row, shScores: nextSh };
      });
      return { ...prev, shColumns: nextCols, rows: nextRows };
    });
  };

  const handleUpdateColumn = (colId: string, patch: Partial<Pick<ShColumn, 'label' | 'tpLabel'>>) => {
    updateSheet((prev) => ({
      ...prev,
      shColumns: prev.shColumns.map((c) => (c.id === colId ? { ...c, ...patch } : c)),
    }));
  };

  const handleScoreChange = (studentId: string, field: 'sas' | string, rawValue: string) => {
    const clean = sanitizeScoreInput(rawValue);
    updateSheet((prev) => {
      const existing = prev.rows[studentId] || { shScores: {}, sasScore: '' };
      if (field === 'sas') {
        return {
          ...prev,
          rows: {
            ...prev.rows,
            [studentId]: { ...existing, sasScore: clean },
          },
        };
      }
      return {
        ...prev,
        rows: {
          ...prev.rows,
          [studentId]: {
            ...existing,
            shScores: { ...existing.shScores, [field]: clean },
          },
        },
      };
    });
  };

  const handleSyncFromAssessments = () => {
    const daily = matchingAssessments.filter((a) => !/akhir semester|sas|pas/i.test(a.title));
    if (daily.length === 0) {
      showTempNotice('Belum ada asesmen sumatif harian untuk kelas dan mata pelajaran ini.');
      return;
    }

    let added = 0;
    updateSheet((prev) => {
      const existingIds = new Set(prev.shColumns.map((c) => c.sourceAssessmentId).filter(Boolean));
      const newCols = [...prev.shColumns];
      daily.forEach((a) => {
        if (!existingIds.has(a.id)) {
          added += 1;
          newCols.push({
            id: `sh-${a.id}`,
            label: `SH ${newCols.length + 1}`,
            tpLabel: a.tpReference?.trim() || a.scopeMaterial?.trim() || a.title,
            sourceAssessmentId: a.id,
          });
        }
      });
      return { ...prev, shColumns: newCols };
    });

    showTempNotice(
      added > 0
        ? `${added} kolom sumatif harian berhasil ditambahkan dari menu Asesmen.`
        : 'Semua asesmen sumatif harian sudah terhubung ke tabel.'
    );
  };

  const handleClearImportedTp = (studentId: string) => {
    updateSheet((prev) => {
      const existing = prev.rows[studentId];
      if (!existing) return prev;
      return {
        ...prev,
        rows: {
          ...prev.rows,
          [studentId]: {
            ...existing,
            importedTpAchieved: undefined,
            importedTpUnachieved: undefined,
          },
        },
      };
    });
  };

  const handleApplyImport = (payload: AppliedImportPayload) => {
    const stamp = Date.now();
    updateSheet((prev) => {
      let nextCols: ShColumn[];
      const colIndexToId = new Map<number, string>();

      if (payload.mode === 'replace' && payload.shColumns.length > 0) {
        nextCols = payload.shColumns.map((col, idx) => {
          const id = `sh-imp-${stamp}-${idx}`;
          colIndexToId.set(col.colIndex, id);
          return {
            id,
            label: col.label,
            tpLabel: col.tpLabel,
          };
        });
      } else {
        nextCols = [...prev.shColumns];
        payload.shColumns.forEach((col, idx) => {
          const matchExisting = nextCols.find(
            (c) =>
              c.label.trim().toLowerCase() === col.label.trim().toLowerCase() ||
              (col.tpLabel &&
                c.tpLabel.trim().toLowerCase() === col.tpLabel.trim().toLowerCase())
          );
          if (matchExisting) {
            colIndexToId.set(col.colIndex, matchExisting.id);
          } else {
            const id = `sh-imp-${stamp}-${idx}`;
            colIndexToId.set(col.colIndex, id);
            nextCols.push({
              id,
              label: col.label,
              tpLabel: col.tpLabel,
            });
          }
        });
      }

      const nextRows: Record<string, StudentGradeRow> =
        payload.mode === 'replace' ? {} : { ...prev.rows };

      payload.rows.forEach((impRow) => {
        const prevRow = nextRows[impRow.studentId] || { shScores: {}, sasScore: '' };
        const nextShScores = { ...prevRow.shScores };

        Object.entries(impRow.shScoresByColIndex).forEach(([idxStr, val]) => {
          const colId = colIndexToId.get(Number(idxStr));
          if (!colId) return;
          if (payload.mode === 'replace' || val !== '') {
            nextShScores[colId] = val;
          }
        });

        const nextSas =
          impRow.sasScore !== undefined
            ? payload.mode === 'replace' || impRow.sasScore !== ''
              ? impRow.sasScore
              : prevRow.sasScore
            : prevRow.sasScore;

        nextRows[impRow.studentId] = {
          shScores: nextShScores,
          sasScore: nextSas,
          importedTpAchieved:
            impRow.tpAchieved !== undefined ? impRow.tpAchieved : prevRow.importedTpAchieved,
          importedTpUnachieved:
            impRow.tpUnachieved !== undefined
              ? impRow.tpUnachieved
              : prevRow.importedTpUnachieved,
        };
      });

      return {
        ...prev,
        shColumns: nextCols,
        includeSas: payload.includeSasFound ? true : prev.includeSas,
        rows: nextRows,
        importedSourceLabel: payload.sourceLabel,
      };
    });

    showTempNotice(
      `Berhasil mengimpor nilai untuk ${payload.rows.length} murid dari ${payload.sourceLabel}. Anda tetap bisa mengeditnya manual.`
    );
  };

  const handleExport = () => {
    const headers = [
      'No',
      'Nama Murid',
      ...sheet.shColumns.map((c) => `${c.label}${c.tpLabel ? `\n(${c.tpLabel})` : ''}`),
      'Rata-rata SH',
      ...(sheet.includeSas ? ['SAS'] : []),
      'Nilai Rapor',
      'TP Tercapai',
      'TP Belum Tercapai',
    ];

    const rows = computedRows.map((item, idx) => [
      String(idx + 1),
      item.student.name,
      ...sheet.shColumns.map((c) => item.row.shScores[c.id] || '—'),
      formatScore(item.avgSh),
      ...(sheet.includeSas ? [item.row.sasScore || '—'] : []),
      item.raporScore !== null ? String(item.raporScore) : '—',
      item.finalTpAchievedText || '—',
      item.finalTpUnachievedText || '—',
    ]);

    const todayLabel = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    openPreview(
      {
        filename: `Daftar_Nilai_${selectedClass.replace(/\s+/g, '_')}_${selectedSubject.replace(/\s+/g, '_')}_${selectedSemester}.pdf`,
        title: `DAFTAR NILAI MATA PELAJARAN ${selectedSubject.toUpperCase()}`,
        subtitle: `${selectedClass} · Semester ${selectedSemester} · Tahun Pelajaran ${profile.academicYear}`,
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
            heading: 'Ketentuan Perhitungan Nilai Rapor',
            body: `Formula aktif: ${
              sheet.includeSas
                ? `${effectiveShWeight}% Rata-rata Sumatif Harian + ${effectiveSasWeight}% Sumatif Akhir Semester (SAS)`
                : '100% Rata-rata Sumatif Harian (tanpa SAS)'
            }. Kriteria Ketercapaian Tujuan Pembelajaran (KKTP): ${sheet.kktp}. Sesuai Panduan Pembelajaran dan Asesmen Kurikulum Merdeka, asesmen formatif tidak dimasukkan ke dalam perhitungan nilai rapor.`,
          },
        ],
        tables: [
          {
            caption: `Rekap Nilai ${selectedClass} — ${selectedSubject} (${summary.totalStudents} murid)`,
            headers,
            rows,
            note: `Rata-rata rapor kelas: ${formatScore(summary.classAverage)} · Tuntas KKTP: ${summary.passedCount}/${summary.scoredCount} murid (${summary.passedPct}%).`,
          },
        ],
        signature: {
          leftRole: 'Kepala Sekolah',
          leftName: profile.principalName,
          leftNip: profile.principalNip,
          rightPlaceDate: `${profile.city || 'Batu'}, ${todayLabel}`,
          rightRole: `Guru ${selectedClass}`,
          rightName: userName,
          rightNip: userNip,
        },
        regulationBasis: [
          'Permendikbudristek Nomor 21 Tahun 2022 tentang Standar Penilaian Pendidikan',
          'Panduan Pembelajaran dan Asesmen (PPA) Kurikulum Merdeka',
        ],
        requirementStatus: 'Wajib',
      },
      'pdf'
    );
  };

  const sectionTitle =
    activeTab === 'remidial'
      ? 'Remidial Murid'
      : activeTab === 'rekap-tp'
        ? 'Rekap Ketercapaian TP'
        : activeTab === 'catatan-rapor'
          ? 'Catatan Wali Kelas'
          : activeTab === 'kokurikuler'
            ? 'Kokurikuler & Ekstrakurikuler'
            : activeTab === 'rapor-murid'
              ? 'Pratinjau & Cetak Rapor'
              : 'Leger Nilai & Olahan Rapor';

  return (
    <div className="space-y-4">
      <div className="space-y-4">
      {/* Page Title & Primary Actions */}
      <div className="flex flex-col justify-between gap-2.5 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4] sm:text-[18px]">
            {sectionTitle}
          </h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[#587078] dark:text-[#98AEB6]">
            <span
              className={`inline-flex items-center gap-1 font-medium ${
                cloudState === 'error'
                  ? 'text-rose-600 dark:text-rose-400'
                  : cloudState === 'local'
                    ? 'text-[#6B838B] dark:text-[#849CA5]'
                    : 'text-[var(--acc)] dark:text-[var(--acc-ink-dark)]'
              }`}
            >
              <Cloud className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>
                {cloudState === 'saving'
                  ? 'Menyimpan...'
                  : cloudState === 'loading'
                    ? 'Memuat...'
                    : cloudState === 'synced'
                      ? 'Tersinkron Cloud'
                      : cloudState === 'error'
                        ? 'Tersimpan lokal'
                        : 'Mode Lokal'}
              </span>
            </span>
          </p>
          {hasLocalUnuploadedData && (
            <button
              type="button"
              onClick={() => void flushCloudSave(sheet).then(() => showTempNotice('Nilai lokal berhasil diunggah ke Cloud Firebase.'))}
              className="mt-1.5 inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--acc)] hover:underline dark:text-[var(--acc-ink-dark)]"
            >
              <Upload className="h-3.5 w-3.5" strokeWidth={1.9} />
              <span>Unggah nilai lokal yang sudah ada ke Cloud</span>
            </button>
          )}
        </div>

        {activeTab === 'leger' && (
          <div className="sg-no-scrollbar flex flex-nowrap items-center gap-2 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
            <button
              type="button"
              onClick={() => setImportModalOpen(true)}
              className="sg-btn-import inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap px-3.5 text-[12.5px] font-semibold"
            >
              <Upload className="h-3.5 w-3.5" strokeWidth={1.8} />
              <span>Impor Nilai</span>
            </button>

            <button
              type="button"
              onClick={handleSyncFromAssessments}
              className="sg-btn-soft inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap px-3.5 text-[12.5px] font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.7} />
              <span>Tarik Asesmen</span>
            </button>

            <button
              type="button"
              onClick={handleAddShColumn}
              className="sg-btn-soft inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap px-3.5 text-[12.5px] font-semibold"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.9} />
              <span>Tambah Sumatif Harian</span>
            </button>

            <button
              type="button"
              onClick={handleExport}
              className="sg-glass-teal inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[12.5px] font-semibold text-white"
            >
              <FileDown className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Pratinjau &amp; Ekspor</span>
            </button>
          </div>
        )}
      </div>

      {/* Filters & Formula Bar */}
      <div className="sg-glass-card flex flex-col gap-3 rounded-[16px] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              aria-label="Pilih kelas"
              className="sg-input h-9 rounded-[10px] px-3 text-[12.5px] font-semibold"
            >
              {classes.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>

            {activeTab !== 'catatan-rapor' && activeTab !== 'kokurikuler' && (
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                aria-label="Pilih mata pelajaran"
                className="sg-input h-9 rounded-[10px] px-3 text-[12.5px] font-semibold"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}

            <select
              value={selectedSemester}
              onChange={(e) => setSelectedSemester(e.target.value)}
              aria-label="Pilih semester"
              className="sg-input h-9 rounded-[10px] px-3 text-[12.5px] font-semibold"
            >
              <option value="Ganjil">Semester Ganjil</option>
              <option value="Genap">Semester Genap</option>
            </select>
          </div>

          {activeTab !== 'catatan-rapor' && activeTab !== 'kokurikuler' && (
            <button
              type="button"
              onClick={() => setShowConfig((prev) => !prev)}
              className={`inline-flex h-9 items-center gap-1.5 px-3.5 text-[12.5px] font-semibold transition-all ${
                showConfig ? 'sg-btn-soft' : 'sg-btn-secondary'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" strokeWidth={1.7} />
              <span>Bobot &amp; KKTP</span>
            </button>
          )}
        </div>

        {/* Always-visible compact regulatory formula strip (hidden on homeroom tabs) */}
        {activeTab !== 'catatan-rapor' && activeTab !== 'kokurikuler' && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[var(--acc)]/[0.09] pt-2.5 text-[12px] text-[#456069] dark:border-white/[0.08] dark:text-[#A4B9C1]">
            <span className="inline-flex items-center gap-1.5">
              <Info className="h-3.5 w-3.5 shrink-0 text-[var(--acc)] dark:text-[#52C6D2]" strokeWidth={1.7} />
              <strong className="font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">Formula Rapor:</strong>{' '}
              {sheet.includeSas
                ? `${effectiveShWeight}% Rata-rata Sumatif Harian + ${effectiveSasWeight}% Sumatif Akhir Semester`
                : '100% Rata-rata Sumatif Harian (tanpa SAS)'}
            </span>
            <span className="hidden h-3.5 w-px bg-[var(--acc)]/20 dark:bg-white/15 sm:inline-block" />
            <span>
              <strong className="font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                KKTP {selectedSubject}:
              </strong>{' '}
              {sheet.kktp}
            </span>
            <span className="hidden h-3.5 w-px bg-[var(--acc)]/20 dark:bg-white/15 sm:inline-block" />
            <span className="text-indigo-700 dark:text-indigo-300">
              Asesmen formatif tidak dihitung ke nilai rapor.
            </span>
          </div>
        )}

        {/* Expandable Weight & KKTP Settings Panel */}
        {showConfig && activeTab !== 'catatan-rapor' && activeTab !== 'kokurikuler' && (
          <div className="grid gap-4 rounded-[12px] border border-[var(--acc)]/14 bg-white/55 p-4 dark:border-white/10 dark:bg-white/[0.04] md:grid-cols-3">
            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[10px] border border-white/80 bg-white/70 px-3.5 py-2.5 dark:border-white/10 dark:bg-white/[0.04]">
              <div>
                <p className="text-[12.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Sertakan Nilai SAS
                </p>
                <p className="text-[11px] text-[#587078] dark:text-[#98AEB6]">
                  Sumatif Akhir Semester
                </p>
              </div>
              <input
                type="checkbox"
                checked={sheet.includeSas}
                onChange={(e) =>
                  updateSheet((prev) => ({
                    ...prev,
                    includeSas: e.target.checked,
                  }))
                }
                className="h-4 w-4 accent-[var(--acc)]"
              />
            </label>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Bobot Sumatif Harian
                </span>
                <span className="font-mono font-bold text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">
                  {effectiveShWeight}% {sheet.includeSas ? `· SAS ${effectiveSasWeight}%` : ''}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                disabled={!sheet.includeSas}
                value={effectiveShWeight}
                onChange={(e) =>
                  updateSheet((prev) => ({
                    ...prev,
                    shWeight: Number(e.target.value),
                  }))
                }
                className="w-full accent-[var(--acc)] disabled:opacity-45"
              />
              <p className="text-[11px] text-[#587078] dark:text-[#98AEB6]">
                Rekomendasi umum: 60% Sumatif Harian dan 40% SAS (fleksibel sesuai kebijakan sekolah).
              </p>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="kktp-input"
                className="block text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]"
              >
                Batas KKTP {selectedSubject} (0–100)
              </label>
              <input
                id="kktp-input"
                type="number"
                min={1}
                max={100}
                value={sheet.kktp}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(100, Number(e.target.value) || 75));
                  setSubjectKktp(selectedSubject, val);
                  updateSheet((prev) => ({ ...prev, kktp: val }));
                }}
                className="sg-input h-9 w-28 rounded-[9px] px-3 font-mono text-[13px] font-semibold"
              />
              <p className="text-[11px] text-[#587078] dark:text-[#98AEB6]">
                Khusus mata pelajaran {selectedSubject}; dipakai untuk TP tercapai &amp; ujian online.
              </p>
            </div>
          </div>
        )}

        {notice && (
          <div className="rounded-[10px] border border-[var(--acc)]/20 bg-[var(--acc)]/10 px-3.5 py-2 text-[12px] font-medium text-[#0B5962] dark:border-[var(--acc-dark)]/30 dark:bg-[var(--acc-dark)]/16 dark:text-[#8DE2EB]">
            {notice}
          </div>
        )}
      </div>
      </div>

      {activeTab === 'remidial' && (
        <RemidialPanel
          sheetId={currentCloudSheetId}
          cloudUid={cloudUid}
          sheet={sheet}
          students={classStudents}
          onApplyScoreToGradebook={(studentId, columnId, newScore) =>
            handleScoreChange(studentId, columnId, String(newScore))
          }
        />
      )}

      {activeTab === 'catatan-rapor' && (
        <CatatanRaporPanel
          sheetId={homeroomSheetId}
          legacySheetId={currentCloudSheetId}
          cloudUid={cloudUid}
          profile={profile}
          userName={userName}
          userNip={userNip}
          classNameLabel={selectedClass}
          semesterLabel={semesterTyped}
          subjects={subjects}
          computedRows={computedRows}
          attendanceRecords={attendanceRecords}
          onGoToDaftarHadir={() => onNavigate?.('daftar-hadir')}
          onGoToKokurikuler={() => onNavigate?.('nilai-kokurikuler')}
        />
      )}

      {activeTab === 'kokurikuler' && (
        <KokurikulerEkskulPanel
          sheetId={homeroomSheetId}
          legacySheetId={currentCloudSheetId}
          cloudUid={cloudUid}
          profile={profile}
          userName={userName}
          userNip={userNip}
          classNameLabel={selectedClass}
          semesterLabel={semesterTyped}
          computedRows={computedRows}
          attendanceRecords={attendanceRecords}
        />
      )}

      {activeTab === 'rekap-tp' && (
        <RekapTpPanel sheet={sheet} students={classStudents} />
      )}

      {activeTab === 'rapor-murid' && (
        <RaporPreviewPanel
          sheetId={homeroomSheetId}
          legacySheetId={currentCloudSheetId}
          cloudUid={cloudUid}
          profile={profile}
          userName={userName}
          userNip={userNip}
          classNameLabel={selectedClass}
          subjectName={selectedSubject}
          semesterLabel={semesterTyped}
          sheet={sheet}
          subjects={subjects}
          computedRows={computedRows}
          attendanceRecords={attendanceRecords}
          onGoToCatatanRapor={() => onNavigate?.('nilai-catatan-rapor')}
          onSaveProfile={onSaveProfile}
        />
      )}

      {/* Minimal Summary KPI Row */}
      {activeTab === 'leger' && (
      <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="sg-glass-card flex items-center gap-3 rounded-[14px] px-4 py-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--acc)]/12 text-[var(--acc)] dark:bg-[var(--acc-dark)]/18 dark:text-[var(--acc-ink-dark)]">
            <Users className="h-[18px] w-[18px]" strokeWidth={1.7} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[11.5px] font-medium text-[#587078] dark:text-[#98AEB6]">
              Jumlah Murid
            </p>
            <p className="font-mono text-[19px] font-bold leading-tight text-[#1B2B31] dark:text-[#EAF2F4]">
              {summary.totalStudents}
            </p>
          </div>
        </div>

        <div className="sg-glass-card flex items-center gap-3 rounded-[14px] px-4 py-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/12 text-sky-700 dark:bg-sky-400/18 dark:text-sky-300">
            <Award className="h-[18px] w-[18px]" strokeWidth={1.7} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[11.5px] font-medium text-[#587078] dark:text-[#98AEB6]">
              Rata-rata Rapor
            </p>
            <p className="font-mono text-[19px] font-bold leading-tight text-[#1B2B31] dark:text-[#EAF2F4]">
              {formatScore(summary.classAverage)}
            </p>
          </div>
        </div>

        <div className="sg-glass-card flex items-center gap-3 rounded-[14px] px-4 py-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/18 dark:text-emerald-300">
            <CheckCircle2 className="h-[18px] w-[18px]" strokeWidth={1.7} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[11.5px] font-medium text-[#587078] dark:text-[#98AEB6]">
              Tuntas KKTP
            </p>
            <p className="font-mono text-[19px] font-bold leading-tight text-emerald-700 dark:text-emerald-300">
              {summary.passedCount}{' '}
              <span className="text-[12px] font-semibold opacity-80">({summary.passedPct}%)</span>
            </p>
          </div>
        </div>

        <div className="sg-glass-card flex items-center gap-3 rounded-[14px] px-4 py-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/12 text-rose-700 dark:bg-rose-400/18 dark:text-rose-300">
            <AlertCircle className="h-[18px] w-[18px]" strokeWidth={1.7} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-[11.5px] font-medium text-[#587078] dark:text-[#98AEB6]">
              Perlu Pendampingan
            </p>
            <p className="font-mono text-[19px] font-bold leading-tight text-rose-700 dark:text-rose-300">
              {summary.needSupportCount}
            </p>
          </div>
        </div>
      </div>

      {/* Main Dynamic Grade Table */}
      <section className="sg-glass overflow-hidden rounded-[18px]">
        <div className="overflow-x-auto">
          <table className="sg-table-grid w-full min-w-[820px] text-[12.5px]">
            <thead>
              <tr>
                <th rowSpan={2} className="sg-th-teal w-12 px-2.5 py-2.5 text-[11.5px]">
                  No
                </th>
                <th rowSpan={2} className="sg-th-teal min-w-[190px] px-3.5 py-2.5 text-[11.5px]">
                  Nama Murid
                </th>
                <th
                  colSpan={sheet.shColumns.length}
                  className="sg-th-cyan px-3 py-2 text-[11.5px]"
                >
                  Sumatif Harian (Lingkup Materi)
                </th>
                <th rowSpan={2} className="sg-th-sky w-24 px-2.5 py-2.5 text-[11.5px]">
                  Rata-rata
                  <br />
                  SH
                </th>
                {sheet.includeSas && (
                  <th rowSpan={2} className="sg-th-indigo w-24 px-2.5 py-2.5 text-[11.5px]">
                    SAS
                    <br />
                    ({effectiveSasWeight}%)
                  </th>
                )}
                <th rowSpan={2} className="sg-th-emerald w-24 px-2.5 py-2.5 text-[11.5px]">
                  Nilai
                  <br />
                  Rapor
                </th>
                <th rowSpan={2} className="sg-th-emerald min-w-[160px] px-3 py-2.5 text-[11.5px]">
                  TP Tercapai
                </th>
                <th rowSpan={2} className="sg-th-rose min-w-[160px] px-3 py-2.5 text-[11.5px]">
                  TP Belum Tercapai
                </th>
              </tr>

              <tr>
                {sheet.shColumns.map((col, idx) => {
                  const isEditing = editingColId === col.id;
                  const shadeClass = idx % 2 === 0 ? 'sg-th-cyan' : 'sg-th-sky';
                  return (
                    <th
                      key={col.id}
                      className={`${shadeClass} min-w-[116px] px-2 py-2 align-top`}
                    >
                      {isEditing ? (
                        <div className="space-y-1">
                          <input
                            type="text"
                            value={col.label}
                            onChange={(e) => handleUpdateColumn(col.id, { label: e.target.value })}
                            placeholder="SH"
                            className="sg-input h-6 w-full rounded px-1.5 text-center text-[11px] font-bold"
                          />
                          <input
                            type="text"
                            value={col.tpLabel}
                            onChange={(e) => handleUpdateColumn(col.id, { tpLabel: e.target.value })}
                            placeholder="Label TP"
                            onBlur={() => setEditingColId(null)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') setEditingColId(null);
                            }}
                            autoFocus
                            className="sg-input h-6 w-full rounded px-1.5 text-center text-[10.5px] font-normal"
                          />
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-0.5">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingColId(col.id)}
                              title="Klik untuk ubah nama kolom atau label TP"
                              className="text-[11.5px] font-bold hover:underline"
                            >
                              {col.label}
                            </button>
                            {sheet.shColumns.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveShColumn(col.id)}
                                aria-label={`Hapus ${col.label}`}
                                title={`Hapus ${col.label}`}
                                className="rounded p-0.5 text-rose-600/75 transition-colors hover:bg-rose-500/15 hover:text-rose-700 dark:text-rose-300/80"
                              >
                                <Trash2 className="h-3 w-3" strokeWidth={1.75} />
                              </button>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setEditingColId(col.id)}
                            title={col.tpLabel || 'Klik untuk isi TP'}
                            className="max-w-[110px] truncate text-[10px] font-medium opacity-80 hover:underline"
                          >
                            {col.tpLabel || 'Isi label TP'}
                          </button>
                        </div>
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody>
              {computedRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={sheet.shColumns.length + (sheet.includeSas ? 7 : 6)}
                    className="px-6 py-10 text-center text-[13px] text-[#587078] dark:text-[#98AEB6]"
                  >
                    Belum ada data murid pada {selectedClass}. Tambahkan murid melalui menu Arsip → Siswa.
                  </td>
                </tr>
              ) : (
                computedRows.map((item, rowIdx) => {
                  const isPassed = item.raporScore !== null && item.raporScore >= sheet.kktp;
                  const isBelow = item.raporScore !== null && item.raporScore < sheet.kktp;

                  return (
                    <tr
                      key={item.student.id}
                      className="transition-colors hover:bg-[var(--acc)]/[0.035] dark:hover:bg-white/[0.025]"
                    >
                      <td className="px-2.5 py-2 text-center font-mono text-[12px] text-[#587078] dark:text-[#98AEB6]">
                        {rowIdx + 1}
                      </td>
                      <td className="px-3.5 py-2">
                        <p className="font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                          {item.student.name}
                        </p>
                        <p className="font-mono text-[10.5px] text-[#587078] dark:text-[#98AEB6]">
                          NIS {item.student.nis}
                        </p>
                      </td>

                      {/* Dynamic Sumatif Harian Score Inputs */}
                      {sheet.shColumns.map((col) => {
                        const rawVal = item.row.shScores[col.id] ?? '';
                        const parsed = parseScore(rawVal);
                        const cellBelow = parsed !== null && parsed < sheet.kktp;

                        return (
                          <td key={col.id} className="px-1.5 py-1.5 text-center">
                            <input
                              type="text"
                              inputMode="numeric"
                              value={rawVal}
                              placeholder="—"
                              aria-label={`Nilai ${col.label} untuk ${item.student.name}`}
                              onChange={(e) =>
                                handleScoreChange(item.student.id, col.id, e.target.value)
                              }
                              className={`sg-bare-input h-8 w-16 rounded-lg text-center font-mono text-[12.5px] font-semibold transition-colors focus:bg-[var(--acc)]/10 dark:focus:bg-[var(--acc-dark)]/20 ${
                                cellBelow
                                  ? 'bg-rose-500/10 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                                  : 'bg-transparent text-[#1B2B31] dark:text-[#EAF2F4]'
                              }`}
                            />
                          </td>
                        );
                      })}

                      {/* Average SH */}
                      <td className="px-2.5 py-2 text-center font-mono text-[12.5px] font-semibold text-[#0B5962] dark:text-[var(--acc-ink-dark)]">
                        {formatScore(item.avgSh)}
                      </td>

                      {/* SAS Input */}
                      {sheet.includeSas && (
                        <td className="px-1.5 py-1.5 text-center">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={item.row.sasScore}
                            placeholder="—"
                            aria-label={`Nilai SAS untuk ${item.student.name}`}
                            onChange={(e) =>
                              handleScoreChange(item.student.id, 'sas', e.target.value)
                            }
                            className={`sg-bare-input h-8 w-16 rounded-lg text-center font-mono text-[12.5px] font-semibold transition-colors focus:bg-indigo-500/12 dark:focus:bg-indigo-400/20 ${
                              item.sasVal !== null && item.sasVal < sheet.kktp
                                ? 'bg-rose-500/10 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                                : 'bg-indigo-500/[0.05] text-indigo-800 dark:bg-indigo-400/10 dark:text-indigo-200'
                            }`}
                          />
                        </td>
                      )}

                      {/* Final Nilai Rapor */}
                      <td className="px-2.5 py-2 text-center">
                        <span
                          className={`inline-flex min-w-[44px] items-center justify-center rounded-lg px-2 py-1 font-mono text-[13px] font-bold ${
                            isPassed
                              ? 'bg-emerald-500/14 text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-200'
                              : isBelow
                                ? 'bg-rose-500/14 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300'
                                : 'text-[#587078] dark:text-[#98AEB6]'
                          }`}
                        >
                          {item.raporScore !== null ? item.raporScore : '—'}
                        </span>
                        {item.raporPartial && (
                          <p className="mt-0.5 text-[9.5px] text-[#587078] dark:text-[#98AEB6]">
                            sementara
                          </p>
                        )}
                      </td>

                      {/* TP Tercapai */}
                      <td className="px-3 py-2 align-middle">
                        {item.importedAch ? (
                          <div className="space-y-0.5">
                            <div className="flex items-center justify-between gap-1">
                              <p className="text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                                Tercapai (impor)
                              </p>
                              <button
                                type="button"
                                onClick={() => handleClearImportedTp(item.student.id)}
                                title="Hapus catatan TP impor dan hitung otomatis dari nilai SH"
                                className="text-[10px] font-medium text-[#587078] hover:text-rose-600 hover:underline dark:text-[#98AEB6]"
                              >
                                Hitung ulang
                              </button>
                            </div>
                            <p className="line-clamp-2 text-[10.5px] leading-snug text-[#456069] dark:text-[#A4B9C1]">
                              {item.importedAch}
                            </p>
                          </div>
                        ) : item.tpAchieved.length > 0 ? (
                          <div className="space-y-0.5">
                            <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                              {item.tpAchieved.length} TP tercapai
                            </p>
                            <p className="line-clamp-2 text-[10.5px] leading-snug text-[#456069] dark:text-[#A4B9C1]">
                              {item.tpAchieved.join(', ')}
                            </p>
                          </div>
                        ) : (
                          <p className="text-center text-[11.5px] text-[#94A8B0]">—</p>
                        )}
                      </td>

                      {/* TP Belum Tercapai */}
                      <td className="px-3 py-2 align-middle">
                        {item.importedUnach && item.importedUnach !== '—' && item.importedUnach !== '-' ? (
                          <div className="space-y-0.5">
                            <p className="text-[10.5px] font-semibold text-rose-700 dark:text-rose-300">
                              Perlu bimbingan (impor)
                            </p>
                            <p className="line-clamp-2 text-[10.5px] leading-snug text-[#456069] dark:text-[#A4B9C1]">
                              {item.importedUnach}
                            </p>
                          </div>
                        ) : item.tpUnachieved.length > 0 && !item.hasImportedTp ? (
                          <div className="space-y-0.5">
                            <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                              {item.tpUnachieved.length} TP perlu bimbingan
                            </p>
                            <p className="line-clamp-2 text-[10.5px] leading-snug text-[#456069] dark:text-[#A4B9C1]">
                              {item.tpUnachieved.join(', ')}
                            </p>
                          </div>
                        ) : (
                          <p className="text-center text-[11.5px] text-emerald-700/80 dark:text-emerald-300/75">
                            {item.importedAch || item.tpAchieved.length > 0 ? 'Tuntas semua' : '—'}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--acc)]/[0.1] px-4 py-2.5 text-[11.5px] text-[#587078] dark:border-white/[0.08] dark:text-[#98AEB6]">
          <span>
            Klik judul kolom <strong className="font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">SH</strong> untuk mengubah nama atau label TP. Semua perubahan tersimpan otomatis.
          </span>
          <div className="flex flex-wrap items-center gap-3">
            {sheet.importedSourceLabel && (
              <span className="text-sky-700 dark:text-sky-300">
                Sumber impor: {sheet.importedSourceLabel}
              </span>
            )}
            <span>{sheet.shColumns.length} kolom sumatif harian aktif</span>
          </div>
        </div>
      </section>
      </>
      )}

      <GradeImportModal
        open={importModalOpen}
        className={selectedClass}
        subject={selectedSubject}
        semester={selectedSemester}
        students={classStudents}
        sourceAppUrl={sourceAppUrl}
        onChangeSourceAppUrl={setSourceAppUrl}
        onClose={() => setImportModalOpen(false)}
        onApply={handleApplyImport}
      />
    </div>
  );
}
