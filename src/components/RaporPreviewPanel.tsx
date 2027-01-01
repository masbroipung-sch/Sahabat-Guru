import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  FileDown,
  Loader2,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  Search,
  SlidersHorizontal,
  UploadCloud,
  X,
} from './icons/SolarIconFamily';
import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildUnifiedCompetencyDescription,
  fetchClassSubjectGradebooks,
  GradebookSheet,
  StudentGradeRow,
} from '../services/gradebookService';
import { subscribeReportNotes } from '../services/gradeExtrasService';
import { SchoolProfile, StudentAttendanceRecord, SubjectMaster } from '../types';
import { EkskulEntry, KokurikulerEntry, ReportNoteRecord } from '../types/exam';
import { aggregateClassAttendanceForSemester } from '../utils/attendanceSummary';
import {
  exportOfficialRaporPdf,
  RaporMode,
  RaporSubjectRow,
} from '../utils/raporPdf';
import { getDefaultSchoolCrestSvgDataUrl } from '../utils/schoolCrest';
import {
  DEFAULT_EKSKUL_TEMPLATE,
  DEFAULT_KOKURIKULER_TEMPLATE,
  StudentComputedSummary,
} from './CatatanRaporPanel';
import { useDocumentPreview } from './DocumentExportPreviewModal';

interface RaporPreviewPanelProps {
  sheetId: string | null;
  legacySheetId?: string | null;
  cloudUid: string | null;
  profile: SchoolProfile;
  userName: string;
  userNip?: string;
  classNameLabel: string;
  subjectName: string;
  semesterLabel: 'Ganjil' | 'Genap';
  sheet: GradebookSheet;
  subjects?: SubjectMaster[];
  computedRows: Array<
    StudentComputedSummary & {
      row: { shScores: Record<string, string>; sasScore: string };
      needsSupport: boolean;
    }
  >;
  attendanceRecords?: StudentAttendanceRecord[];
  onGoToCatatanRapor: () => void;
  onSaveProfile?: (nextProfile: SchoolProfile) => void;
}

interface LocalRaporExtrasEntry {
  kokurikulerItems: KokurikulerEntry[];
  ekskulItems: EkskulEntry[];
  parentResponse: string;
}

interface RaporPrefs {
  mode: RaporMode;
  scope: 'all' | 'active';
  showHeaderLogo: boolean;
  showWatermark: boolean;
  showKokurikuler: boolean;
  showEkskul: boolean;
  headerLogoSizeMm: number;
  watermarkSizeMm: number;
  watermarkOpacity: number;
}

const RAPOR_PREFS_KEY = 'sahabat_guru_rapor_prefs_v1';
const RAPOR_EXTRAS_STORAGE_KEY = 'sahabat_guru_rapor_extras_v1';
const LOCAL_HOMEROOM_NOTES_KEY = 'sahabat_guru_homeroom_notes_v1';

const DEFAULT_RAPOR_PREFS: RaporPrefs = {
  mode: 'semester',
  scope: 'all',
  showHeaderLogo: true,
  showWatermark: true,
  showKokurikuler: true,
  showEkskul: true,
  headerLogoSizeMm: 16,
  watermarkSizeMm: 112,
  watermarkOpacity: 0.13,
};

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function readRaporPrefs(): RaporPrefs {
  try {
    const raw = localStorage.getItem(RAPOR_PREFS_KEY);
    if (!raw) return DEFAULT_RAPOR_PREFS;
    const p = JSON.parse(raw) as Partial<RaporPrefs>;
    return {
      mode: p.mode === 'tengah-semester' ? 'tengah-semester' : 'semester',
      scope: p.scope === 'active' ? 'active' : 'all',
      showHeaderLogo: p.showHeaderLogo ?? true,
      showWatermark: p.showWatermark ?? true,
      showKokurikuler: p.showKokurikuler ?? true,
      showEkskul: p.showEkskul ?? true,
      headerLogoSizeMm: Math.round(clampNum(p.headerLogoSizeMm, 10, 26, 16)),
      watermarkSizeMm: Math.round(clampNum(p.watermarkSizeMm, 60, 150, 112)),
      watermarkOpacity: Number(clampNum(p.watermarkOpacity, 0.05, 0.4, 0.13).toFixed(2)),
    };
  } catch {
    return DEFAULT_RAPOR_PREFS;
  }
}

function readLocalExtrasStore(): Record<string, LocalRaporExtrasEntry> {
  try {
    const raw = localStorage.getItem(RAPOR_EXTRAS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, LocalRaporExtrasEntry>)
      : {};
  } catch {
    return {};
  }
}

function makeExtrasKey(className: string, semester: string, studentId: string): string {
  return `${className.trim().toLowerCase()}__${semester.trim().toLowerCase()}__${studentId}`;
}

function derivePhaseFromClass(className: string): string {
  const lower = className.toLowerCase();
  if (/\b(1|2|i|ii)\b/.test(lower)) return 'A';
  if (/\b(3|4|iii|iv)\b/.test(lower)) return 'B';
  if (/\b(5|6|v|vi)\b/.test(lower)) return 'C';
  return 'C';
}

function detectSubjectGroup(subject: SubjectMaster | undefined, subjectName: string): 'A' | 'B' {
  if (subject?.group === 'Muatan Lokal') return 'B';
  if (/muatan lokal|mulok|bahasa daerah|bahasa jawa|potensi daerah/i.test(subjectName)) {
    return 'B';
  }
  return 'A';
}

function parseScoreNum(raw: string | undefined): number | null {
  if (raw === undefined || raw.trim() === '') return null;
  const num = Number(raw);
  return Number.isFinite(num) ? Math.max(0, Math.min(100, num)) : null;
}

function computeRowSummaryForSheet(
  targetSheet: GradebookSheet,
  row: StudentGradeRow | undefined,
  mode: RaporMode
): {
  score: number | null;
  achieved: string[];
  unachieved: string[];
} {
  if (!row) {
    return { score: null, achieved: [], unachieved: [] };
  }
  const shNums = targetSheet.shColumns
    .map((c) => parseScoreNum(row.shScores?.[c.id]))
    .filter((v): v is number => v !== null);
  const avgSh =
    shNums.length > 0 ? shNums.reduce((sum, v) => sum + v, 0) / shNums.length : null;
  const sasNum = parseScoreNum(row.sasScore);

  let finalScore: number | null = null;
  if (mode === 'tengah-semester') {
    finalScore = avgSh !== null ? Math.round(avgSh) : null;
  } else if (!targetSheet.includeSas) {
    finalScore = avgSh !== null ? Math.round(avgSh) : null;
  } else {
    const shW = Math.max(0, Math.min(100, targetSheet.shWeight));
    const sasW = 100 - shW;
    if (avgSh !== null && sasNum !== null) {
      finalScore = Math.round((avgSh * shW + sasNum * sasW) / 100);
    } else if (avgSh !== null) {
      finalScore = Math.round(avgSh);
    } else if (sasNum !== null) {
      finalScore = Math.round(sasNum);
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
    targetSheet.shColumns.forEach((col) => {
      const val = parseScoreNum(row.shScores?.[col.id]);
      if (val === null) return;
      const tp = (col.tpLabel || col.label).trim();
      if (!tp) return;
      if (val >= targetSheet.kktp) {
        achieved.push(tp);
      } else {
        unachieved.push(tp);
      }
    });
  }

  return { score: finalScore, achieved, unachieved };
}

function resizeLogoImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!rawUrl) {
        reject(new Error('Berkas gambar kosong.'));
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxSide = 320;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(48, Math.round((img.width || 240) * scale));
        const h = Math.max(48, Math.round((img.height || 240) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.clearRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => reject(new Error('Format logo tidak didukung.'));
      img.src = rawUrl;
    };
    reader.onerror = () => reject(new Error('Gagal membaca file logo.'));
    reader.readAsDataURL(file);
  });
}

export function RaporPreviewPanel({
  sheetId,
  legacySheetId,
  cloudUid,
  profile,
  userName,
  userNip,
  classNameLabel,
  subjectName,
  semesterLabel,
  sheet,
  subjects,
  computedRows,
  attendanceRecords = [],
  onGoToCatatanRapor,
  onSaveProfile,
}: RaporPreviewPanelProps) {
  const { openPreview } = useDocumentPreview();
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const [homeroomNotesMap, setHomeroomNotesMap] = useState<Record<string, ReportNoteRecord>>({});
  const [legacyNotesMap, setLegacyNotesMap] = useState<Record<string, ReportNoteRecord>>({});
  const [selectedId, setSelectedId] = useState<string>('');
  const [localExtrasVersion, setLocalExtrasVersion] = useState(0);

  const [prefs, setPrefs] = useState<RaporPrefs>(readRaporPrefs);
  const [allSubjectSheets, setAllSubjectSheets] = useState<Record<string, GradebookSheet>>({});
  const [loadingSubjects, setLoadingSubjects] = useState(false);

  const [printDateLabel, setPrintDateLabel] = useState(() =>
    new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  );

  const [isDraggingLogo, setIsDraggingLogo] = useState(false);
  const [kokurikulerItems, setKokurikulerItems] = useState<KokurikulerEntry[]>(
    DEFAULT_KOKURIKULER_TEMPLATE
  );
  const [ekskulItems, setEkskulItems] = useState<EkskulEntry[]>(DEFAULT_EKSKUL_TEMPLATE);
  const [parentResponse, setParentResponse] = useState('');
  const [exportingPdf, setExportingPdf] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!previewOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewOpen]);

  useEffect(() => {
    const onUpdated = () => setLocalExtrasVersion((v) => v + 1);
    window.addEventListener('sg-rapor-extras-updated', onUpdated);
    return () => window.removeEventListener('sg-rapor-extras-updated', onUpdated);
  }, []);

  const updatePrefs = (updater: (prev: RaporPrefs) => RaporPrefs) => {
    setPrefs((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(RAPOR_PREFS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const flashNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3400);
  };

  const notesMap = useMemo(
    () => ({ ...legacyNotesMap, ...homeroomNotesMap }),
    [legacyNotesMap, homeroomNotesMap]
  );

  useEffect(() => {
    if (!sheetId || !cloudUid) {
      setHomeroomNotesMap({});
      return;
    }
    const unsub = subscribeReportNotes(
      sheetId,
      cloudUid,
      (map) => setHomeroomNotesMap(map),
      () => {}
    );
    return unsub;
  }, [sheetId, cloudUid]);

  useEffect(() => {
    if (!legacySheetId || !cloudUid || legacySheetId === sheetId) {
      setLegacyNotesMap({});
      return;
    }
    const unsub = subscribeReportNotes(
      legacySheetId,
      cloudUid,
      (map) => setLegacyNotesMap(map),
      () => {}
    );
    return unsub;
  }, [legacySheetId, sheetId, cloudUid]);

  const effectiveSubjects = useMemo<SubjectMaster[]>(() => {
    const fallbackSub: SubjectMaster = {
      id: 'active-sub',
      code: 'MAPEL',
      name: subjectName,
      group: 'Wajib',
      requirementLevel: 'wajib',
      regulationNote: 'Kurikulum Merdeka',
    };
    if (subjects && subjects.length > 0) {
      const hasCurrent = subjects.some((s) => s.name === subjectName);
      return hasCurrent ? subjects : [...subjects, fallbackSub];
    }
    return [fallbackSub];
  }, [subjects, subjectName]);

  useEffect(() => {
    if (prefs.scope !== 'all') return;
    let cancelled = false;
    setLoadingSubjects(true);
    void fetchClassSubjectGradebooks({
      teacherUid: cloudUid,
      className: classNameLabel,
      subjectNames: effectiveSubjects.map((s) => s.name),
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
  }, [prefs.scope, cloudUid, classNameLabel, semesterLabel, effectiveSubjects]);

  const activeIdx = useMemo(
    () => computedRows.findIndex((r) => r.student.id === selectedId),
    [computedRows, selectedId]
  );

  const handleStepStudent = (dir: -1 | 1) => {
    if (computedRows.length === 0) return;
    const base = activeIdx >= 0 ? activeIdx : 0;
    const nextIdx = (base + dir + computedRows.length) % computedRows.length;
    setSelectedId(computedRows[nextIdx].student.id);
  };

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
    () => computedRows.find((r) => r.student.id === selectedId) || computedRows[0] || null,
    [computedRows, selectedId]
  );

  const localHomeroomStore = useMemo(() => {
    try {
      const raw = localStorage.getItem(LOCAL_HOMEROOM_NOTES_KEY);
      if (!raw) return {} as Record<
        string,
        {
          attitude?: string;
          teacherNote?: string;
          attendanceSick?: number;
          attendancePermit?: number;
          attendanceAlpha?: number;
        }
      >;
      return JSON.parse(raw) as Record<
        string,
        {
          attitude?: string;
          teacherNote?: string;
          attendanceSick?: number;
          attendancePermit?: number;
          attendanceAlpha?: number;
        }
      >;
    } catch {
      return {};
    }
  }, [localExtrasVersion]);

  const localExtrasStoreSnapshot = useMemo(
    () => readLocalExtrasStore(),
    [localExtrasVersion]
  );

  const localHomeroomEntry = useMemo(() => {
    if (!activeRow) return undefined;
    return localHomeroomStore[makeExtrasKey(classNameLabel, semesterLabel, activeRow.student.id)];
  }, [activeRow?.student.id, classNameLabel, semesterLabel, localHomeroomStore]);

  const classAttendanceSummary = useMemo(
    () => aggregateClassAttendanceForSemester(attendanceRecords, classNameLabel, semesterLabel),
    [attendanceRecords, classNameLabel, semesterLabel]
  );

  const filteredStudentRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return computedRows;
    return computedRows.filter(
      (r) =>
        r.student.name.toLowerCase().includes(q) ||
        (r.student.nis || '').toLowerCase().includes(q)
    );
  }, [computedRows, searchQuery]);

  const activeNote = activeRow ? notesMap[activeRow.student.id] : undefined;
  const liveStuAtt = activeRow ? classAttendanceSummary.byStudentId[activeRow.student.id] : undefined;
  const resolvedAttendanceSick =
    classAttendanceSummary.sessionCount > 0
      ? liveStuAtt?.sakit ?? 0
      : activeNote?.attendanceSick ?? localHomeroomEntry?.attendanceSick ?? 0;
  const resolvedAttendancePermit =
    classAttendanceSummary.sessionCount > 0
      ? liveStuAtt?.izin ?? 0
      : activeNote?.attendancePermit ?? localHomeroomEntry?.attendancePermit ?? 0;
  const resolvedAttendanceAlpha =
    classAttendanceSummary.sessionCount > 0
      ? liveStuAtt?.alpa ?? 0
      : activeNote?.attendanceAlpha ?? localHomeroomEntry?.attendanceAlpha ?? 0;
  const resolvedTeacherNote =
    activeNote?.teacherNote?.trim() || localHomeroomEntry?.teacherNote?.trim() || '';

  // Hydrate Kokurikuler, Ekskul, Parent Response when student or cloud/local note changes
  useEffect(() => {
    if (!activeRow) return;
    const localKey = makeExtrasKey(classNameLabel, semesterLabel, activeRow.student.id);
    const localStore = readLocalExtrasStore();
    const localEntry = localStore[localKey];

    const cloudKoku = activeNote?.kokurikulerItems;
    const cloudEks = activeNote?.ekskulItems;
    const cloudParent = activeNote?.parentResponse;

    if (cloudKoku && cloudKoku.length > 0) {
      setKokurikulerItems(cloudKoku);
    } else if (localEntry?.kokurikulerItems && localEntry.kokurikulerItems.length > 0) {
      setKokurikulerItems(localEntry.kokurikulerItems);
    } else {
      setKokurikulerItems(DEFAULT_KOKURIKULER_TEMPLATE);
    }

    if (cloudEks && cloudEks.length > 0) {
      setEkskulItems(cloudEks);
    } else if (localEntry?.ekskulItems && localEntry.ekskulItems.length > 0) {
      setEkskulItems(localEntry.ekskulItems);
    } else {
      setEkskulItems(DEFAULT_EKSKUL_TEMPLATE);
    }

    setParentResponse(cloudParent ?? localEntry?.parentResponse ?? '');
  }, [activeRow?.student.id, activeNote, classNameLabel, semesterLabel, localExtrasVersion]);

  const activeLogoUrl = useMemo(
    () =>
      profile.schoolLogoUrl?.trim() ||
      getDefaultSchoolCrestSvgDataUrl(profile.shortName || profile.name),
    [profile.schoolLogoUrl, profile.shortName, profile.name]
  );

  // Build Kelompok A & Kelompok B rows for active student
  const { kelompokA, kelompokB } = useMemo(() => {
    if (!activeRow) return { kelompokA: [] as RaporSubjectRow[], kelompokB: [] as RaporSubjectRow[] };

    const targetSubjects =
      prefs.scope === 'active'
        ? effectiveSubjects.filter((s) => s.name === subjectName)
        : effectiveSubjects;

    const listA: RaporSubjectRow[] = [];
    const listB: RaporSubjectRow[] = [];

    targetSubjects.forEach((sub) => {
      const isCurrent = sub.name === subjectName;
      const subSheet = isCurrent ? sheet : allSubjectSheets[sub.name];
      const group = detectSubjectGroup(sub, sub.name);

      let score: number | null = null;
      let description = '';

      if (isCurrent) {
        if (prefs.mode === 'tengah-semester') {
          score = activeRow.avgSh !== null ? Math.round(activeRow.avgSh) : null;
        } else {
          score = activeRow.raporScore;
        }
        description =
          activeNote?.customDescription?.trim() ||
          buildUnifiedCompetencyDescription(
            activeRow.student.name,
            sub.name,
            activeRow.tpAchieved,
            activeRow.tpUnachieved
          );
      } else if (subSheet) {
        const res = computeRowSummaryForSheet(
          subSheet,
          subSheet.rows?.[activeRow.student.id],
          prefs.mode
        );
        score = res.score;
        description = buildUnifiedCompetencyDescription(
          activeRow.student.name,
          sub.name,
          res.achieved,
          res.unachieved,
          'Belum ada nilai sumatif pada mata pelajaran ini.'
        );
      } else {
        score = null;
        description = `Belum ada leger nilai untuk mata pelajaran ${sub.name} di ${classNameLabel}.`;
      }

      const entry: RaporSubjectRow = {
        no: 0,
        subjectName: sub.name,
        group,
        score,
        description,
      };
      if (group === 'B') listB.push(entry);
      else listA.push(entry);
    });

    return {
      kelompokA: listA.map((item, idx) => ({ ...item, no: idx + 1 })),
      kelompokB: listB.map((item, idx) => ({ ...item, no: idx + 1 })),
    };
  }, [
    activeRow,
    prefs.scope,
    prefs.mode,
    effectiveSubjects,
    subjectName,
    sheet,
    allSubjectSheets,
    activeNote,
    classNameLabel,
  ]);

  const visibleKokurikuler = useMemo(
    () =>
      prefs.showKokurikuler
        ? kokurikulerItems.filter((k) => !k.hidden && k.text.trim().length > 0)
        : [],
    [prefs.showKokurikuler, kokurikulerItems]
  );

  const visibleEkskul = useMemo(
    () =>
      prefs.showEkskul
        ? ekskulItems.filter((e) => !e.hidden && e.name.trim().length > 0)
        : [],
    [prefs.showEkskul, ekskulItems]
  );

  const applyLogoFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      flashNotice('Pilih file gambar (PNG, JPG, WEBP, atau SVG).');
      return;
    }
    try {
      const dataUrl = await resizeLogoImageToDataUrl(file);
      if (onSaveProfile) {
        onSaveProfile({ ...profile, schoolLogoUrl: dataUrl });
        flashNotice('Logo sekolah berhasil diperbarui untuk header & watermark rapor.');
      }
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Gagal mengunggah logo sekolah.');
    }
  };

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    await applyLogoFile(file);
  };

  const semesterNumberText = useMemo(() => {
    const num = semesterLabel === 'Ganjil' ? '1' : '2';
    return prefs.mode === 'tengah-semester' ? `Tengah Semester ${num}` : num;
  }, [semesterLabel, prefs.mode]);

  const handleDownloadOfficialPdf = async () => {
    if (!activeRow) return;
    setExportingPdf(true);
    try {
      const stu = activeRow.student;
      const modeTag = prefs.mode === 'tengah-semester' ? 'STS' : 'Semester';
      await exportOfficialRaporPdf({
        filename: `Rapor_${modeTag}_${stu.name.replace(/\s+/g, '_')}_${classNameLabel.replace(/\s+/g, '_')}.pdf`,
        mode: prefs.mode,
        studentName: stu.name,
        nis: stu.nis || '-',
        schoolName: profile.name,
        schoolAddress: profile.address,
        className: classNameLabel,
        fase: derivePhaseFromClass(classNameLabel),
        semesterNumberLabel: semesterNumberText,
        academicYear: profile.academicYear,
        city: profile.city || 'Batu',
        printDateLabel,
        teacherName: userName,
        teacherNip: userNip,
        principalName: profile.principalName || 'Kepala Sekolah',
        principalNip: profile.principalNip,
        logoUrl: activeLogoUrl,
        showHeaderLogo: prefs.showHeaderLogo,
        showWatermark: prefs.showWatermark,
        headerLogoSizeMm: prefs.headerLogoSizeMm,
        watermarkSizeMm: prefs.watermarkSizeMm,
        watermarkOpacity: prefs.watermarkOpacity,
        kelompokA,
        kelompokB,
        showKokurikuler: prefs.showKokurikuler,
        kokurikulerLines: visibleKokurikuler.map((k) => k.text.trim()),
        showEkskul: prefs.showEkskul,
        ekskulRows: visibleEkskul.map((e) => ({
          name: e.name.trim(),
          description: e.description.trim(),
        })),
        attendanceSick: resolvedAttendanceSick,
        attendancePermit: resolvedAttendancePermit,
        attendanceAlpha: resolvedAttendanceAlpha,
        teacherNote:
          resolvedTeacherNote ||
          `Ananda ${stu.name} menunjukkan perkembangan belajar yang positif selama semester ini. Pertahankan semangat belajar dan kemandirian.`,
        parentResponse,
      });
      flashNotice('PDF Rapor resmi berhasil diunduh.');
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Gagal membuat PDF Rapor.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrintAllClassRapor = () => {
    const rows = computedRows.map((row, idx) => {
      const saved = notesMap[row.student.id];
      const score =
        prefs.mode === 'tengah-semester'
          ? row.avgSh !== null
            ? Math.round(row.avgSh)
            : null
          : row.raporScore;
      const desc =
        saved?.customDescription?.trim() ||
        buildUnifiedCompetencyDescription(
          row.student.name,
          subjectName,
          row.tpAchieved,
          row.tpUnachieved
        );
      return [
        String(idx + 1),
        row.student.name,
        row.student.nis || '—',
        score !== null ? String(score) : '—',
        saved?.attitude || 'Baik',
        desc,
      ];
    });

    openPreview(
      {
        filename: `Rekap_Rapor_${classNameLabel.replace(/\s+/g, '_')}_${subjectName.replace(/\s+/g, '_')}.pdf`,
        title:
          prefs.mode === 'tengah-semester'
            ? 'REKAPITULASI NILAI RAPOR TENGAH SEMESTER'
            : 'REKAPITULASI NILAI RAPOR SEMESTER',
        subtitle: `${subjectName} · ${classNameLabel} · Semester ${semesterLabel}`,
        orientation: 'landscape',
        kopTop: profile.kopHeaderTop,
        kopSub: profile.kopHeaderSub,
        logoLeftUrl: profile.cityLogoUrl,
        logoRightUrl: profile.schoolLogoUrl || activeLogoUrl,
        schoolName: profile.name,
        schoolMeta: `${profile.address} · Tahun Pelajaran ${profile.academicYear}`,
        author: userName,
        sections: [],
        tables: [
          {
            caption: `Ringkasan Nilai & Capaian Kompetensi (${rows.length} Murid · KKTP ${sheet.kktp})`,
            headers: ['No', 'Nama Murid', 'NIS', 'Nilai Akhir', 'Sikap', 'Capaian Kompetensi'],
            rows,
          },
        ],
        signature: {
          leftRole: 'Kepala Sekolah',
          leftName: profile.principalName || 'Kepala Sekolah',
          leftNip: profile.principalNip,
          rightPlaceDate: `${profile.city || 'Batu'}, ${printDateLabel}`,
          rightRole: `Wali ${classNameLabel}`,
          rightName: userName,
          rightNip: userNip,
        },
        regulationBasis: [
          'Permendikbudristek Nomor 21 Tahun 2022 tentang Standar Penilaian Pendidikan',
          'Panduan Pembelajaran dan Asesmen (PPA) Kurikulum Merdeka',
        ],
        requirementStatus: 'Arsip Rekap Rapor',
      },
      'pdf'
    );
  };

  return (
    <>
      {/* Clean Non-Sticky Student List for Pratinjau & Cetak Rapor */}
      <section className="sg-glass-card overflow-hidden rounded-[20px]">
        <div className="flex flex-col gap-3 border-b border-[var(--acc)]/10 p-4 dark:border-white/[0.08] sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h3 className="text-[15px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4]">
                Daftar Rapor {classNameLabel}
              </h3>
              <p className="text-[12px] text-[#587078] dark:text-[#98AEB6] tabular-nums">
                {computedRows.length} murid · Klik tombol <strong>Pratinjau</strong> untuk mengatur tampilan &amp; mencetak PDF.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Compact Mode Switch */}
            <div className="inline-flex rounded-[10px] bg-[#F4F6F9] p-1 dark:bg-white/[0.06]">
              <button
                type="button"
                onClick={() => updatePrefs((p) => ({ ...p, mode: 'semester' }))}
                className={`rounded-[7px] px-3 py-1.5 text-[11.5px] font-semibold transition-all whitespace-nowrap ${
                  prefs.mode === 'semester'
                    ? 'bg-white text-[var(--acc)] shadow-xs dark:bg-[#1E2E35] dark:text-[var(--acc-ink-dark)]'
                    : 'text-[#64748B] dark:text-[#90A6AF]'
                }`}
              >
                Rapor Semester
              </button>
              <button
                type="button"
                onClick={() => updatePrefs((p) => ({ ...p, mode: 'tengah-semester' }))}
                className={`rounded-[7px] px-3 py-1.5 text-[11.5px] font-semibold transition-all whitespace-nowrap ${
                  prefs.mode === 'tengah-semester'
                    ? 'bg-white text-[var(--acc)] shadow-xs dark:bg-[#1E2E35] dark:text-[var(--acc-ink-dark)]'
                    : 'text-[#64748B] dark:text-[#90A6AF]'
                }`}
              >
                STS
              </button>
            </div>

            <div className="sg-input flex h-9 min-w-[180px] flex-1 items-center gap-2 rounded-[10px] px-3 sm:max-w-[220px]">
              <Search className="h-3.5 w-3.5 shrink-0 text-[#587078] dark:text-[#98AEB6]" strokeWidth={1.75} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama / NIS..."
                className="w-full bg-transparent text-[12.5px] text-[#1B2B31] placeholder:text-[#587078] focus:outline-none dark:text-[#EAF2F4] dark:placeholder:text-[#7D959E]"
              />
            </div>

            <button
              type="button"
              onClick={handlePrintAllClassRapor}
              className="sg-btn-soft inline-flex h-9 items-center gap-1.5 px-3.5 text-[12px] font-semibold whitespace-nowrap shrink-0"
            >
              <FileDown className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Rekap Kelas</span>
            </button>
          </div>
        </div>

        {computedRows.length === 0 ? (
          <div className="px-6 py-12 text-center text-[13px] text-[#587078] dark:text-[#98AEB6]">
            Belum ada data murid pada {classNameLabel}. Tambahkan murid melalui menu Arsip → Siswa.
          </div>
        ) : filteredStudentRows.length === 0 ? (
          <div className="px-6 py-10 text-center text-[13px] text-[#587078] dark:text-[#98AEB6]">
            Tidak ada murid yang cocok dengan pencarian &ldquo;{searchQuery}&rdquo;.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-[var(--acc)]/10 bg-[#F7FAFB] text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[#587078] dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-[#98AEB6]">
                  <th className="w-12 px-4 py-3 text-center">No</th>
                  <th className="px-4 py-3">Nama Murid</th>
                  <th className="px-4 py-3 text-center">
                    {prefs.mode === 'tengah-semester' ? 'Nilai STS' : 'Nilai Akhir'}
                  </th>
                  <th className="px-4 py-3 text-center">S / I / A</th>
                  <th className="px-4 py-3">Kelengkapan</th>
                  <th className="w-36 px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--acc)]/[0.07] dark:divide-white/[0.06]">
                {filteredStudentRows.map((row, idx) => {
                  const key = makeExtrasKey(classNameLabel, semesterLabel, row.student.id);
                  const note = notesMap[row.student.id];
                  const localHr = localHomeroomStore[key];
                  const localEx = localExtrasStoreSnapshot[key];
                  const liveAtt = classAttendanceSummary.byStudentId[row.student.id];
                  const s =
                    classAttendanceSummary.sessionCount > 0
                      ? liveAtt?.sakit ?? 0
                      : note?.attendanceSick ?? localHr?.attendanceSick ?? 0;
                  const i =
                    classAttendanceSummary.sessionCount > 0
                      ? liveAtt?.izin ?? 0
                      : note?.attendancePermit ?? localHr?.attendancePermit ?? 0;
                  const a =
                    classAttendanceSummary.sessionCount > 0
                      ? liveAtt?.alpa ?? 0
                      : note?.attendanceAlpha ?? localHr?.attendanceAlpha ?? 0;
                  const score =
                    prefs.mode === 'tengah-semester'
                      ? row.avgSh !== null
                        ? Math.round(row.avgSh)
                        : null
                      : row.raporScore;
                  const hasNote = Boolean(note?.teacherNote?.trim() || localHr?.teacherNote?.trim());
                  const kokuList = note?.kokurikulerItems?.length
                    ? note.kokurikulerItems
                    : localEx?.kokurikulerItems?.length
                      ? localEx.kokurikulerItems
                      : DEFAULT_KOKURIKULER_TEMPLATE;
                  const eksList = note?.ekskulItems?.length
                    ? note.ekskulItems
                    : localEx?.ekskulItems?.length
                      ? localEx.ekskulItems
                      : DEFAULT_EKSKUL_TEMPLATE;
                  const kokuCount = kokuList.filter((k) => !k.hidden && k.text.trim()).length;
                  const eksCount = eksList.filter((e) => !e.hidden && e.name.trim()).length;

                  return (
                    <tr
                      key={row.student.id}
                      onClick={() => {
                        setSelectedId(row.student.id);
                        setPreviewOpen(true);
                      }}
                      className="cursor-pointer transition-colors hover:bg-[var(--acc)]/[0.04] dark:hover:bg-white/[0.04]"
                    >
                      <td className="px-4 py-3 text-center font-mono text-[12px] text-[#587078] tabular-nums dark:text-[#98AEB6]">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                          {row.student.name}
                        </p>
                        <p className="text-[11.5px] font-mono text-[#587078] tabular-nums dark:text-[#98AEB6]">
                          NIS {row.student.nis || '—'}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-center font-mono text-[13px] font-bold tabular-nums text-[#0B5962] dark:text-[var(--acc-ink-dark)]">
                        {score !== null ? score : '—'}
                      </td>
                      <td className="px-4 py-3 text-center font-mono text-[12px] tabular-nums text-[#334A52] dark:text-[#C8DCE2]">
                        {s} / {i} / {a}
                      </td>
                      <td className="px-4 py-3 text-[12px] text-[#587078] dark:text-[#98AEB6]">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              hasNote ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-white/25'
                            }`}
                          />
                          <span>
                            {hasNote ? 'Catatan siap' : 'Belum ada catatan'} · {kokuCount} koku ·{' '}
                            {eksCount} ekskul
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedId(row.student.id);
                            setPreviewOpen(true);
                          }}
                          className="sg-glass-teal inline-flex h-8.5 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold text-white transition-all hover:brightness-105 whitespace-nowrap"
                        >
                          <Eye className="h-3.5 w-3.5" strokeWidth={1.85} />
                          <span>Pratinjau</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Split-Screen Rapor Preview & Print Studio Modal */}
      {previewOpen && (
        <div
          className="fixed inset-0 z-[65] flex items-center justify-center p-2.5 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau & Pengaturan Cetak Rapor"
        >
          <div
            className="sg-modal-backdrop absolute inset-0"
            onClick={() => setPreviewOpen(false)}
          />
          <section className="relative z-10 flex h-[92dvh] w-full max-w-[1260px] flex-col overflow-hidden rounded-[24px] bg-white shadow-[0_28px_80px_-20px_rgba(15,23,42,0.38)] dark:border dark:border-white/10 dark:bg-[#111B1F]">
            {/* Minimal Studio Top Bar with Numbered Mode Steps & Close */}
            <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 dark:border-white/[0.07] sm:px-6">
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--acc)] text-white dark:bg-[var(--acc-dark)]">
                  <Printer className="h-4 w-4" strokeWidth={1.85} />
                </span>
                <span className="hidden text-[13px] font-bold tracking-[-0.01em] text-[#1B2B31] dark:text-[#EAF2F4] sm:inline whitespace-nowrap">
                  Studio Rapor
                </span>
              </div>

              <nav aria-label="Jenis rapor" className="flex items-center gap-2 text-[12.5px] sm:gap-3">
                <button
                  type="button"
                  onClick={() => updatePrefs((p) => ({ ...p, mode: 'semester' }))}
                  className={`inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
                    prefs.mode === 'semester'
                      ? 'font-semibold text-[#1B2B31] dark:text-[#EAF2F4]'
                      : 'font-medium text-[#8B98A5] hover:text-[#334A52] dark:text-[#7E959E] dark:hover:text-[#EAF2F4]'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                      prefs.mode === 'semester'
                        ? 'bg-[var(--acc)] text-white dark:bg-[var(--acc-dark)]'
                        : 'bg-[#EEF2F6] text-[#64748B] dark:bg-white/10 dark:text-[#98AEB6]'
                    }`}
                  >
                    1
                  </span>
                  <span>Rapor Semester</span>
                </button>

                <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#CBD5E1] dark:text-white/20" />

                <button
                  type="button"
                  onClick={() => updatePrefs((p) => ({ ...p, mode: 'tengah-semester' }))}
                  className={`inline-flex items-center gap-2 whitespace-nowrap transition-colors ${
                    prefs.mode === 'tengah-semester'
                      ? 'font-semibold text-[#1B2B31] dark:text-[#EAF2F4]'
                      : 'font-medium text-[#8B98A5] hover:text-[#334A52] dark:text-[#7E959E] dark:hover:text-[#EAF2F4]'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                      prefs.mode === 'tengah-semester'
                        ? 'bg-[var(--acc)] text-white dark:bg-[var(--acc-dark)]'
                        : 'bg-[#EEF2F6] text-[#64748B] dark:bg-white/10 dark:text-[#98AEB6]'
                    }`}
                  >
                    2
                  </span>
                  <span>Tengah Semester (STS)</span>
                </button>
              </nav>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    updatePrefs((p) => ({
                      ...p,
                      showHeaderLogo: true,
                      showWatermark: true,
                      showKokurikuler: true,
                      showEkskul: true,
                      headerLogoSizeMm: 16,
                      watermarkSizeMm: 112,
                      watermarkOpacity: 0.13,
                    }))
                  }
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-[#F4F6F9] px-3 text-[11.5px] font-semibold text-[#587078] transition-colors hover:bg-[#E7ECF2] hover:text-[#1B2B31] dark:bg-white/[0.07] dark:text-[#98AEB6] dark:hover:bg-white/15 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span className="hidden sm:inline">Reset</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  aria-label="Tutup pratinjau rapor"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F4F6F9] text-[#456069] transition-colors hover:bg-[#E7ECF2] hover:text-[#1B2B31] dark:bg-white/[0.08] dark:text-[#C8DCE2] dark:hover:bg-white/15"
                >
                  <X className="h-4 w-4" strokeWidth={1.85} />
                </button>
              </div>
            </header>

            {/* Split-Screen Studio Body */}
            <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[370px_1fr] xl:grid-cols-[390px_1fr]">
              {/* Left Scrollable Pure-White Settings Pane */}
              <aside className="overflow-y-auto px-6 py-5 sm:px-7 lg:border-r lg:border-slate-100 dark:lg:border-white/[0.07]">
                <div className="space-y-5">
                  {/* Heading Lockup */}
                  <div className="border-b border-slate-100 pb-4 dark:border-white/[0.07]">
                    <SlidersHorizontal
                      className="mb-2 h-4.5 w-4.5 text-[#1B2B31] dark:text-[#EAF2F4]"
                      strokeWidth={1.8}
                    />
                    <h3 className="text-[18px] font-bold leading-snug tracking-[-0.025em] text-[#1B2B31] dark:text-[#EAF2F4]">
                      Pengaturan Rapor
                    </h3>
                    <p className="mt-1 text-[12px] leading-relaxed text-[#64748B] dark:text-[#90A6AF]">
                      Atur murid, cakupan mapel, logo, dan ukuran watermark sebelum mencetak PDF resmi.
                    </p>
                  </div>

            {/* Pilih Murid */}
            <div>
              <label
                htmlFor="rapor-student-select"
                className="mb-1.5 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#D9E7EC]"
              >
                Nama Murid
              </label>
              <div className="flex items-center gap-1.5">
                <select
                  id="rapor-student-select"
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                  className="h-10 min-w-0 flex-1 rounded-[10px] border-0 bg-[#F4F6F9] px-3 text-[12.5px] font-semibold text-[#1B2B31] transition-all hover:bg-[#EEF2F6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--acc)]/25 dark:bg-white/[0.06] dark:text-[#EAF2F4]"
                >
                  {computedRows.map((row, idx) => {
                    const previewVal =
                      prefs.mode === 'tengah-semester'
                        ? row.avgSh !== null
                          ? Math.round(row.avgSh)
                          : null
                        : row.raporScore;
                    return (
                      <option key={row.student.id} value={row.student.id}>
                        {idx + 1}. {row.student.name} ({previewVal !== null ? previewVal : '—'})
                      </option>
                    );
                  })}
                </select>
                <button
                  type="button"
                  onClick={() => handleStepStudent(-1)}
                  aria-label="Murid sebelumnya"
                  title="Murid sebelumnya"
                  className="flex h-10 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#F4F6F9] text-[#456069] transition-colors hover:bg-[#E7ECF2] hover:text-[#1B2B31] dark:bg-white/[0.06] dark:text-[#A4B9C1] dark:hover:bg-white/15"
                >
                  <ChevronLeft className="h-4 w-4" strokeWidth={1.8} />
                </button>
                <button
                  type="button"
                  onClick={() => handleStepStudent(1)}
                  aria-label="Murid berikutnya"
                  title="Murid berikutnya"
                  className="flex h-10 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#F4F6F9] text-[#456069] transition-colors hover:bg-[#E7ECF2] hover:text-[#1B2B31] dark:bg-white/[0.06] dark:text-[#A4B9C1] dark:hover:bg-white/15"
                >
                  <ChevronRight className="h-4 w-4" strokeWidth={1.8} />
                </button>
              </div>
            </div>

            {/* Cakupan & Tanggal Cetak */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="mb-1.5 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#D9E7EC]">
                  Cakupan Mapel
                </span>
                <div className="grid grid-cols-2 rounded-[10px] bg-[#F4F6F9] p-1 dark:bg-white/[0.06]">
                  <button
                    type="button"
                    onClick={() => updatePrefs((p) => ({ ...p, scope: 'all' }))}
                    className={`rounded-[7px] py-1.5 text-[11px] font-semibold transition-all whitespace-nowrap ${
                      prefs.scope === 'all'
                        ? 'bg-white text-[var(--acc)] shadow-xs dark:bg-[#1E2E35] dark:text-[var(--acc-ink-dark)]'
                        : 'text-[#64748B] dark:text-[#90A6AF]'
                    }`}
                  >
                    Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => updatePrefs((p) => ({ ...p, scope: 'active' }))}
                    className={`rounded-[7px] py-1.5 text-[11px] font-semibold transition-all whitespace-nowrap ${
                      prefs.scope === 'active'
                        ? 'bg-white text-[var(--acc)] shadow-xs dark:bg-[#1E2E35] dark:text-[var(--acc-ink-dark)]'
                        : 'text-[#64748B] dark:text-[#90A6AF]'
                    }`}
                  >
                    1 Mapel
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="rapor-print-date"
                  className="mb-1.5 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#D9E7EC]"
                >
                  Tanggal Cetak
                </label>
                <input
                  id="rapor-print-date"
                  type="text"
                  value={printDateLabel}
                  onChange={(e) => setPrintDateLabel(e.target.value)}
                  className="h-[38px] w-full rounded-[10px] border-0 bg-[#F4F6F9] px-3 text-[12px] font-medium text-[#1B2B31] transition-all hover:bg-[#EEF2F6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--acc)]/25 dark:bg-white/[0.06] dark:text-[#EAF2F4]"
                />
              </div>
            </div>

            {/* Numeric - / + Steppers (Matching Reference) */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="mb-1.5 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#D9E7EC]">
                  Logo Header
                </span>
                <div
                  className={`flex h-10 items-center justify-between rounded-[10px] bg-[#F4F6F9] px-1.5 dark:bg-white/[0.06] ${
                    !prefs.showHeaderLogo ? 'opacity-45' : ''
                  }`}
                >
                  <button
                    type="button"
                    disabled={!prefs.showHeaderLogo}
                    onClick={() =>
                      updatePrefs((p) => ({
                        ...p,
                        headerLogoSizeMm: Math.max(10, p.headerLogoSizeMm - 1),
                      }))
                    }
                    aria-label="Perkecil logo header"
                    className="flex h-7 w-7 items-center justify-center rounded-[7px] text-[#456069] transition-colors hover:bg-white hover:text-[#1B2B31] dark:text-[#A4B9C1] dark:hover:bg-white/10"
                  >
                    <Minus className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                  <span className="font-mono text-[12.5px] font-semibold tabular-nums text-[#1B2B31] dark:text-[#EAF2F4]">
                    {prefs.headerLogoSizeMm} mm
                  </span>
                  <button
                    type="button"
                    disabled={!prefs.showHeaderLogo}
                    onClick={() =>
                      updatePrefs((p) => ({
                        ...p,
                        headerLogoSizeMm: Math.min(26, p.headerLogoSizeMm + 1),
                      }))
                    }
                    aria-label="Perbesar logo header"
                    className="flex h-7 w-7 items-center justify-center rounded-[7px] text-[#456069] transition-colors hover:bg-white hover:text-[#1B2B31] dark:text-[#A4B9C1] dark:hover:bg-white/10"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#D9E7EC]">
                  Ukuran Watermark
                </span>
                <div
                  className={`flex h-10 items-center justify-between rounded-[10px] bg-[#F4F6F9] px-1.5 dark:bg-white/[0.06] ${
                    !prefs.showWatermark ? 'opacity-45' : ''
                  }`}
                >
                  <button
                    type="button"
                    disabled={!prefs.showWatermark}
                    onClick={() =>
                      updatePrefs((p) => ({
                        ...p,
                        watermarkSizeMm: Math.max(60, p.watermarkSizeMm - 4),
                      }))
                    }
                    aria-label="Perkecil watermark"
                    className="flex h-7 w-7 items-center justify-center rounded-[7px] text-[#456069] transition-colors hover:bg-white hover:text-[#1B2B31] dark:text-[#A4B9C1] dark:hover:bg-white/10"
                  >
                    <Minus className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                  <span className="font-mono text-[12.5px] font-semibold tabular-nums text-[#1B2B31] dark:text-[#EAF2F4]">
                    {prefs.watermarkSizeMm} mm
                  </span>
                  <button
                    type="button"
                    disabled={!prefs.showWatermark}
                    onClick={() =>
                      updatePrefs((p) => ({
                        ...p,
                        watermarkSizeMm: Math.min(150, p.watermarkSizeMm + 4),
                      }))
                    }
                    aria-label="Perbesar watermark"
                    className="flex h-7 w-7 items-center justify-center rounded-[7px] text-[#456069] transition-colors hover:bg-white hover:text-[#1B2B31] dark:text-[#A4B9C1] dark:hover:bg-white/10"
                  >
                    <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                </div>
              </div>
            </div>

            {/* Opasitas Watermark Stepper + Slider */}
            <div className={!prefs.showWatermark ? 'opacity-45' : ''}>
              <div className="mb-1.5 flex items-center justify-between text-[12px]">
                <span className="font-semibold text-[#1B2B31] dark:text-[#D9E7EC]">
                  Opasitas Watermark
                </span>
                <span className="font-mono font-semibold tabular-nums text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">
                  {Math.round(prefs.watermarkOpacity * 100)}%
                </span>
              </div>
              <div className="flex items-center gap-2.5 rounded-[10px] bg-[#F4F6F9] px-3 py-2.5 dark:bg-white/[0.06]">
                <input
                  type="range"
                  min={5}
                  max={40}
                  step={1}
                  disabled={!prefs.showWatermark}
                  value={Math.round(prefs.watermarkOpacity * 100)}
                  onChange={(e) =>
                    updatePrefs((p) => ({
                      ...p,
                      watermarkOpacity: Number(e.target.value) / 100,
                    }))
                  }
                  className="w-full accent-[var(--acc)]"
                />
              </div>
            </div>

            {/* Tampilkan Bagian Rapor */}
            <div className="space-y-2">
              <span className="block text-[12px] font-semibold text-[#1B2B31] dark:text-[#D9E7EC]">
                Bagian yang Dicetak
              </span>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex cursor-pointer items-center justify-between rounded-[10px] bg-[#F4F6F9] px-3 py-2 text-[12px] font-medium text-[#1B2B31] hover:bg-[#EEF2F6] dark:bg-white/[0.06] dark:text-[#EAF2F4]">
                  <span>Logo Header</span>
                  <input
                    type="checkbox"
                    checked={prefs.showHeaderLogo}
                    onChange={(e) =>
                      updatePrefs((p) => ({ ...p, showHeaderLogo: e.target.checked }))
                    }
                    className="h-3.5 w-3.5 accent-[var(--acc)]"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between rounded-[10px] bg-[#F4F6F9] px-3 py-2 text-[12px] font-medium text-[#1B2B31] hover:bg-[#EEF2F6] dark:bg-white/[0.06] dark:text-[#EAF2F4]">
                  <span>Watermark</span>
                  <input
                    type="checkbox"
                    checked={prefs.showWatermark}
                    onChange={(e) =>
                      updatePrefs((p) => ({ ...p, showWatermark: e.target.checked }))
                    }
                    className="h-3.5 w-3.5 accent-[var(--acc)]"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between rounded-[10px] bg-[#F4F6F9] px-3 py-2 text-[12px] font-medium text-[#1B2B31] hover:bg-[#EEF2F6] dark:bg-white/[0.06] dark:text-[#EAF2F4]">
                  <span>Kokurikuler</span>
                  <input
                    type="checkbox"
                    checked={prefs.showKokurikuler}
                    onChange={(e) =>
                      updatePrefs((p) => ({ ...p, showKokurikuler: e.target.checked }))
                    }
                    className="h-3.5 w-3.5 accent-[var(--acc)]"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between rounded-[10px] bg-[#F4F6F9] px-3 py-2 text-[12px] font-medium text-[#1B2B31] hover:bg-[#EEF2F6] dark:bg-white/[0.06] dark:text-[#EAF2F4]">
                  <span>Ekskul</span>
                  <input
                    type="checkbox"
                    checked={prefs.showEkskul}
                    onChange={(e) =>
                      updatePrefs((p) => ({ ...p, showEkskul: e.target.checked }))
                    }
                    className="h-3.5 w-3.5 accent-[var(--acc)]"
                  />
                </label>
              </div>
            </div>

            {/* Dashed Logo Upload Dropzone (Matching Bottom of Reference) */}
            {onSaveProfile && (
              <div>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="hidden"
                  onChange={(e) => void handleLogoUpload(e)}
                />
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDraggingLogo(true);
                  }}
                  onDragLeave={() => setIsDraggingLogo(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingLogo(false);
                    void applyLogoFile(e.dataTransfer.files?.[0]);
                  }}
                  className={`flex w-full flex-col items-center justify-center rounded-[14px] border border-dashed px-4 py-4 text-center transition-colors ${
                    isDraggingLogo
                      ? 'border-[var(--acc)] bg-[var(--acc)]/[0.06]'
                      : 'border-slate-300 bg-[#FAFBFC] hover:border-[var(--acc)]/50 hover:bg-[#F4F6F9] dark:border-white/15 dark:bg-white/[0.02] dark:hover:border-[var(--acc-ink-dark)]/45'
                  }`}
                >
                  <UploadCloud
                    className="mb-1.5 h-5 w-5 text-[#587078] dark:text-[#98AEB6]"
                    strokeWidth={1.7}
                  />
                  <span className="text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    {profile.schoolLogoUrl ? 'Ganti logo sekolah atau seret ke sini' : 'Pilih logo sekolah atau seret ke sini'}
                  </span>
                  <span className="mt-0.5 text-[11px] text-[#8B98A5] dark:text-[#7E959E]">
                    PNG, JPG, WEBP, atau SVG (dipakai di header &amp; watermark)
                  </span>
                </button>
              </div>
            )}

            {/* Synced Data Link */}
            <div className="space-y-2 border-t border-slate-100 pt-4 text-[11.5px] dark:border-white/[0.07]">
              <div className="flex items-center justify-between text-[#64748B] dark:text-[#90A6AF] tabular-nums">
                <span>Kehadiran (Daftar Hadir)</span>
                <strong className="font-mono text-[#1B2B31] dark:text-[#EAF2F4]">
                  S {resolvedAttendanceSick} · I {resolvedAttendancePermit} · A {resolvedAttendanceAlpha}
                </strong>
              </div>
              <div className="flex items-center justify-between text-[#64748B] dark:text-[#90A6AF] tabular-nums">
                <span>Kokurikuler &amp; Ekskul</span>
                <strong className="text-[#1B2B31] dark:text-[#EAF2F4]">
                  {visibleKokurikuler.length} poin · {visibleEkskul.length} ekskul
                </strong>
              </div>
              <button
                type="button"
                onClick={onGoToCatatanRapor}
                className="inline-flex w-full items-center justify-between rounded-[10px] bg-[#F4F6F9] px-3 py-2 text-[12px] font-semibold text-[var(--acc)] transition-colors hover:bg-[#E8EFF2] dark:bg-white/[0.06] dark:text-[var(--acc-ink-dark)] dark:hover:bg-white/10"
              >
                <span>Kelola Catatan, Kokurikuler &amp; Ekskul</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              </button>
            </div>

            {/* Primary Print Actions */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrintAllClassRapor}
                  className="sg-btn-soft inline-flex h-10 items-center justify-center gap-1.5 px-3.5 text-[12px] font-semibold whitespace-nowrap shrink-0"
                >
                  <FileDown className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Rekap Kelas</span>
                </button>
                <button
                  type="button"
                  disabled={!activeRow || exportingPdf}
                  onClick={() => void handleDownloadOfficialPdf()}
                  className="sg-glass-teal inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-white whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {exportingPdf ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.75} />
                  ) : (
                    <Printer className="h-3.5 w-3.5" strokeWidth={1.75} />
                  )}
                  <span>{exportingPdf ? 'Menyusun PDF...' : 'Cetak PDF Rapor'}</span>
                </button>
              </div>

              {notice && (
                <div className="flex items-center gap-2 rounded-[10px] bg-emerald-50 px-3 py-2 text-[11.5px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                  <span>{notice}</span>
                </div>
              )}
            </div>
          </div>
        </aside>

        {/* Right Soft-Gray PREVIEW Stage */}
        <div className="min-w-0 overflow-y-auto bg-[#F5F7FA] p-4 dark:bg-[#0B1215] sm:p-7">
          <div className="mb-4 px-1">
            <p className="text-[11px] font-bold tracking-[0.08em] text-[#1B2B31] dark:text-[#EAF2F4]">
              PREVIEW
            </p>
            <p className="mt-0.5 text-[12px] text-[#64748B] dark:text-[#8CA3AC]">
              Beginilah tampilan rapor resmi {activeRow ? activeRow.student.name : ''} saat dicetak.
            </p>
          </div>

          {activeRow && (
            <article className="relative mx-auto max-w-[820px] overflow-hidden rounded-[16px] bg-white p-6 text-slate-900 shadow-[0_14px_40px_-18px_rgba(15,23,42,0.16)] sm:p-9">
              {/* Centered School Watermark Behind Page */}
              {prefs.showWatermark && activeLogoUrl && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <img
                    src={activeLogoUrl}
                    alt=""
                    aria-hidden="true"
                    style={{
                      width: `${Math.round(prefs.watermarkSizeMm * 2.6)}px`,
                      height: `${Math.round(prefs.watermarkSizeMm * 2.6)}px`,
                      opacity: prefs.watermarkOpacity,
                    }}
                    className="object-contain select-none"
                  />
                </div>
              )}

              <div className="relative z-10 space-y-4">
                {/* Identity Block + Header School Logo */}
                <div className="flex items-start gap-4">
                  {prefs.showHeaderLogo && activeLogoUrl && (
                    <img
                      src={activeLogoUrl}
                      alt={`Logo ${profile.name}`}
                      style={{
                        width: `${Math.round(prefs.headerLogoSizeMm * 3.4)}px`,
                        height: `${Math.round(prefs.headerLogoSizeMm * 3.4)}px`,
                      }}
                      className="shrink-0 object-contain"
                    />
                  )}
                  <div className="grid flex-1 gap-x-6 gap-y-1 text-[11.5px] sm:grid-cols-2">
                    <div className="space-y-0.5">
                      <p className="flex gap-2">
                        <span className="w-24 shrink-0">Nama Murid</span>
                        <span>:</span>
                        <span className="font-bold uppercase">{activeRow.student.name}</span>
                      </p>
                      <p className="flex gap-2">
                        <span className="w-24 shrink-0">NIS/NISN</span>
                        <span>:</span>
                        <span>{activeRow.student.nis || '—'}</span>
                      </p>
                      <p className="flex gap-2">
                        <span className="w-24 shrink-0">Sekolah</span>
                        <span>:</span>
                        <span className="uppercase">{profile.name}</span>
                      </p>
                      <p className="flex gap-2">
                        <span className="w-24 shrink-0">Alamat</span>
                        <span>:</span>
                        <span>{profile.address}</span>
                      </p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="flex gap-2">
                        <span className="w-24 shrink-0">Kelas</span>
                        <span>:</span>
                        <span>{classNameLabel}</span>
                      </p>
                      <p className="flex gap-2">
                        <span className="w-24 shrink-0">Fase</span>
                        <span>:</span>
                        <span>{derivePhaseFromClass(classNameLabel)}</span>
                      </p>
                      <p className="flex gap-2">
                        <span className="w-24 shrink-0">Semester</span>
                        <span>:</span>
                        <span>{semesterNumberText}</span>
                      </p>
                      <p className="flex gap-2">
                        <span className="w-24 shrink-0">Tahun Ajaran</span>
                        <span>:</span>
                        <span>{profile.academicYear}</span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Main Rapor Title */}
                <div className="pt-1 text-center">
                  <h3 className="text-[14px] font-extrabold uppercase tracking-wide text-slate-900">
                    {prefs.mode === 'tengah-semester'
                      ? 'LAPORAN HASIL BELAJAR TENGAH SEMESTER'
                      : 'LAPORAN HASIL BELAJAR'}
                  </h3>
                  {prefs.scope === 'all' && loadingSubjects && (
                    <p className="text-[11px] text-slate-500">Memuat nilai lintas mata pelajaran...</p>
                  )}
                </div>

                {/* Academic Table (Kelompok A & Kelompok B) */}
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse border border-slate-700 text-[11.5px]">
                    <thead>
                      <tr className="bg-slate-50/90 text-center font-bold">
                        <th className="w-9 border border-slate-700 px-2 py-1.5">No</th>
                        <th className="w-44 border border-slate-700 px-2 py-1.5">
                          Mata Pelajaran
                        </th>
                        <th className="w-20 border border-slate-700 px-2 py-1.5">Nilai Akhir</th>
                        <th className="border border-slate-700 px-2 py-1.5">
                          Capaian Kompetensi
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {kelompokA.length > 0 && (
                        <>
                          <tr>
                            <td
                              colSpan={4}
                              className="border border-slate-700 px-2.5 py-1 font-bold text-slate-900"
                            >
                              Kelompok A
                            </td>
                          </tr>
                          {kelompokA.map((row) => (
                            <tr key={`A-${row.subjectName}`}>
                              <td className="border border-slate-700 px-2 py-1.5 text-center">
                                {row.no}
                              </td>
                              <td className="border border-slate-700 px-2 py-1.5 font-medium">
                                {row.subjectName}
                              </td>
                              <td className="border border-slate-700 px-2 py-1.5 text-center font-mono font-bold">
                                {row.score !== null ? row.score : '—'}
                              </td>
                              <td className="whitespace-pre-line border border-slate-700 px-2.5 py-1.5 leading-relaxed">
                                {row.description}
                              </td>
                            </tr>
                          ))}
                        </>
                      )}

                      {kelompokB.length > 0 && (
                        <>
                          <tr>
                            <td
                              colSpan={4}
                              className="border border-slate-700 px-2.5 py-1 font-bold text-slate-900"
                            >
                              Kelompok B
                            </td>
                          </tr>
                          {kelompokB.map((row) => (
                            <tr key={`B-${row.subjectName}`}>
                              <td className="border border-slate-700 px-2 py-1.5 text-center">
                                {row.no}
                              </td>
                              <td className="border border-slate-700 px-2 py-1.5 font-medium">
                                {row.subjectName}
                              </td>
                              <td className="border border-slate-700 px-2 py-1.5 text-center font-mono font-bold">
                                {row.score !== null ? row.score : '—'}
                              </td>
                              <td className="whitespace-pre-line border border-slate-700 px-2.5 py-1.5 leading-relaxed">
                                {row.description}
                              </td>
                            </tr>
                          ))}
                        </>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Kokurikuler Box */}
                {visibleKokurikuler.length > 0 && (
                  <div className="border border-slate-700 text-[11.5px]">
                    <div className="border-b border-slate-700 bg-slate-50/90 py-1 text-center font-bold">
                      Kokurikuler
                    </div>
                    <div className="space-y-1 p-2.5 leading-relaxed">
                      {visibleKokurikuler.map((item) => (
                        <p key={item.id}>{item.text}</p>
                      ))}
                    </div>
                  </div>
                )}

                {/* Ekstrakurikuler Table */}
                {visibleEkskul.length > 0 && (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-slate-700 text-[11.5px]">
                      <thead>
                        <tr className="bg-slate-50/90 text-center font-bold">
                          <th className="w-9 border border-slate-700 px-2 py-1.5">No</th>
                          <th className="w-48 border border-slate-700 px-2 py-1.5">
                            Ekstrakurikuler
                          </th>
                          <th className="border border-slate-700 px-2 py-1.5">Keterangan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleEkskul.map((item, idx) => (
                          <tr key={item.id}>
                            <td className="border border-slate-700 px-2 py-1.5 text-center">
                              {idx + 1}
                            </td>
                            <td className="border border-slate-700 px-2 py-1.5 font-medium">
                              {item.name}
                            </td>
                            <td className="border border-slate-700 px-2.5 py-1.5 leading-relaxed">
                              {item.description || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Side-by-side Ketidakhadiran & Catatan Wali Kelas */}
                <div className="grid gap-4 text-[11.5px] sm:grid-cols-12">
                  <div className="border border-slate-700 sm:col-span-5">
                    <div className="border-b border-slate-700 bg-slate-50/90 py-1 text-center font-bold">
                      Ketidakhadiran
                    </div>
                    <table className="w-full border-collapse text-[11.5px]">
                      <tbody>
                        <tr className="border-b border-slate-300">
                          <td className="px-2.5 py-1">Sakit</td>
                          <td className="px-2 py-1">: {resolvedAttendanceSick} hari</td>
                        </tr>
                        <tr className="border-b border-slate-300">
                          <td className="px-2.5 py-1">Izin</td>
                          <td className="px-2 py-1">: {resolvedAttendancePermit} hari</td>
                        </tr>
                        <tr>
                          <td className="px-2.5 py-1">Tanpa Keterangan</td>
                          <td className="px-2 py-1">: {resolvedAttendanceAlpha} hari</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="flex flex-col border border-slate-700 sm:col-span-7">
                    <div className="border-b border-slate-700 bg-slate-50/90 py-1 text-center font-bold">
                      Catatan Wali Kelas
                    </div>
                    <p className="flex-1 p-2.5 leading-relaxed">
                      {resolvedTeacherNote ||
                        `Ananda ${activeRow.student.name} menunjukkan perkembangan baik dalam kedisiplinan, kemandirian, serta fokus belajar di kelas. Pertahankan karakter baik ini pada semester berikutnya.`}
                    </p>
                  </div>
                </div>

                {/* Tanggapan Orang Tua/Wali Murid */}
                <div className="border border-slate-700 text-[11.5px]">
                  <div className="border-b border-slate-700 bg-slate-50/90 py-1 text-center font-bold">
                    Tanggapan Orang Tua/Wali Murid
                  </div>
                  <div className="min-h-[48px] p-2.5">
                    {parentResponse ? (
                      <p className="leading-relaxed">{parentResponse}</p>
                    ) : (
                      <span className="sr-only">Kosong untuk diisi orang tua</span>
                    )}
                  </div>
                </div>

                {/* Signatures (Orang Tua Murid left, Wali Kelas right, Kepala Sekolah centered below) */}
                <div className="space-y-4 pt-3 text-[11.5px]">
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <p className="mt-4">Orang Tua Murid</p>
                      <p className="mt-14">....................................</p>
                    </div>
                    <div className="pl-6 sm:pl-16">
                      <p>
                        {profile.city || 'Batu'}, {printDateLabel}
                      </p>
                      <p>Wali Kelas</p>
                      <p className="mt-14 font-bold underline">{userName}</p>
                      {userNip && <p>NIP. {userNip}</p>}
                    </div>
                  </div>
                  <div className="pt-2 text-center">
                    <p>Kepala Sekolah</p>
                    <p className="mt-14 font-bold underline">
                      {profile.principalName || 'Kepala Sekolah'}
                    </p>
                    {profile.principalNip && <p>NIP. {profile.principalNip}</p>}
                  </div>
                </div>

                {/* Official Page Footer */}
                <div className="flex items-center justify-between border-t border-slate-700 pt-1.5 font-mono text-[10.5px] italic text-slate-700">
                  <span>
                    {classNameLabel} | {activeRow.student.name.toUpperCase()} |{' '}
                    {activeRow.student.nis || '-'}
                  </span>
                  <span>Halaman : 1</span>
                </div>
              </div>
            </article>
          )}
        </div>
      </div>
    </section>
  </div>
      )}
    </>
  );
}
