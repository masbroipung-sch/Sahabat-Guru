import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { ExamSessionDoc } from '../types/exam';

export const DAFTAR_NILAI_STORAGE_KEY = 'sahabat_guru_daftar_nilai_v2';

export interface ShColumn {
  id: string;
  label: string;
  tpLabel: string;
  sourceAssessmentId?: string;
}

export interface StudentGradeRow {
  shScores: Record<string, string>; // columnId -> '' or '0'..'100'
  sasScore: string; // '' or '0'..'100'
  importedTpAchieved?: string;
  importedTpUnachieved?: string;
}

export interface GradebookSheet {
  shColumns: ShColumn[];
  includeSas: boolean;
  shWeight: number; // 0..100
  kktp: number; // 1..100
  rows: Record<string, StudentGradeRow>; // keyed by student.id
  importedSourceLabel?: string;
}

export type GradebookStore = Record<string, GradebookSheet>;

export function makeLocalSheetKey(className: string, subject: string, semester: string): string {
  return `${className}__${subject}__${semester}`;
}

function stableHash(input: string): string {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function slugSegment(raw: string, maxLen: number): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen) || 'x';
}

/**
 * Deterministic Firestore document ID matching ^[a-zA-Z0-9_\-]+$ and <= 128 chars.
 */
export function makeGradebookDocId(
  teacherUid: string,
  className: string,
  subject: string,
  semester: string
): string {
  const safeUid = teacherUid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'guru';
  const cls = slugSegment(className, 18);
  const sub = slugSegment(subject, 24);
  const sem = semester === 'Genap' ? 'genap' : 'ganjil';
  const hash = stableHash(`${teacherUid}__${className}__${subject}__${semester}`);
  return `gb_${safeUid}_${cls}_${sub}_${sem}_${hash}`.slice(0, 120);
}

/**
 * ID dokumen terpadu lintas semua mata pelajaran untuk Catatan Wali Kelas,
 * Sikap, Ketidakhadiran, Kokurikuler, dan Ekstrakurikuler (1 data per murid/kelas/semester).
 */
export function makeHomeroomNoteSheetId(
  teacherUid: string,
  className: string,
  semester: string
): string {
  return makeGradebookDocId(teacherUid, className, 'walikelas_kelas', semester);
}

export function loadLocalGradebookStore(): GradebookStore {
  try {
    const raw = window.localStorage.getItem(DAFTAR_NILAI_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as GradebookStore;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLocalGradebookSheet(sheetKey: string, sheet: GradebookSheet): void {
  try {
    const store = loadLocalGradebookStore();
    store[sheetKey] = sheet;
    window.localStorage.setItem(DAFTAR_NILAI_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Sanitize rows & columns before sending to Firestore so rules always accept the payload.
 */
function sanitizeSheetForFirestore(sheet: GradebookSheet): {
  shColumns: ShColumn[];
  includeSas: boolean;
  shWeight: number;
  kktp: number;
  rows: Record<string, StudentGradeRow>;
  importedSourceLabel?: string;
} {
  const shColumns: ShColumn[] = sheet.shColumns.slice(0, 20).map((col, idx) => {
    const clean: ShColumn = {
      id: (col.id || `sh-${idx + 1}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `sh-${idx + 1}`,
      label: (col.label || `SH ${idx + 1}`).trim().slice(0, 40),
      tpLabel: (col.tpLabel || '').trim().slice(0, 160),
    };
    if (col.sourceAssessmentId) {
      clean.sourceAssessmentId = col.sourceAssessmentId.slice(0, 100);
    }
    return clean;
  });

  const rows: Record<string, StudentGradeRow> = {};
  Object.entries(sheet.rows || {})
    .slice(0, 80)
    .forEach(([stuId, row]) => {
      if (!stuId) return;
      const cleanSh: Record<string, string> = {};
      Object.entries(row.shScores || {}).forEach(([colId, val]) => {
        if (val !== undefined && val !== '') {
          cleanSh[colId] = String(val).slice(0, 10);
        }
      });
      const entry: StudentGradeRow = {
        shScores: cleanSh,
        sasScore: row.sasScore ? String(row.sasScore).slice(0, 10) : '',
      };
      if (row.importedTpAchieved !== undefined && row.importedTpAchieved !== '') {
        entry.importedTpAchieved = row.importedTpAchieved.slice(0, 300);
      }
      if (row.importedTpUnachieved !== undefined && row.importedTpUnachieved !== '') {
        entry.importedTpUnachieved = row.importedTpUnachieved.slice(0, 300);
      }
      rows[stuId] = entry;
    });

  const cleanedLabel = sheet.importedSourceLabel?.trim().slice(0, 160);
  return {
    shColumns,
    includeSas: Boolean(sheet.includeSas),
    shWeight: Math.max(0, Math.min(100, Math.round(sheet.shWeight))),
    kktp: Math.max(1, Math.min(100, Math.round(sheet.kktp))),
    rows,
    ...(cleanedLabel ? { importedSourceLabel: cleanedLabel } : {}),
  };
}

function docDataToSheet(data: Record<string, unknown>): GradebookSheet {
  const rawCols = Array.isArray(data.shColumns) ? data.shColumns : [];
  const shColumns: ShColumn[] = rawCols
    .filter((c): c is Record<string, unknown> => Boolean(c) && typeof c === 'object')
    .map((c, idx) => ({
      id: typeof c.id === 'string' && c.id ? c.id : `sh-${idx + 1}`,
      label: typeof c.label === 'string' ? c.label : `SH ${idx + 1}`,
      tpLabel: typeof c.tpLabel === 'string' ? c.tpLabel : '',
      ...(typeof c.sourceAssessmentId === 'string' ? { sourceAssessmentId: c.sourceAssessmentId } : {}),
    }));

  const rawRows =
    data.rows && typeof data.rows === 'object' ? (data.rows as Record<string, unknown>) : {};
  const rows: Record<string, StudentGradeRow> = {};
  Object.entries(rawRows).forEach(([stuId, value]) => {
    if (!value || typeof value !== 'object') return;
    const r = value as Record<string, unknown>;
    const rawSh =
      r.shScores && typeof r.shScores === 'object' ? (r.shScores as Record<string, unknown>) : {};
    const shScores: Record<string, string> = {};
    Object.entries(rawSh).forEach(([k, v]) => {
      if (typeof v === 'string') shScores[k] = v;
      else if (typeof v === 'number') shScores[k] = String(v);
    });
    rows[stuId] = {
      shScores,
      sasScore: typeof r.sasScore === 'string' ? r.sasScore : '',
      ...(typeof r.importedTpAchieved === 'string'
        ? { importedTpAchieved: r.importedTpAchieved }
        : {}),
      ...(typeof r.importedTpUnachieved === 'string'
        ? { importedTpUnachieved: r.importedTpUnachieved }
        : {}),
    };
  });

  return {
    shColumns,
    includeSas: typeof data.includeSas === 'boolean' ? data.includeSas : true,
    shWeight: typeof data.shWeight === 'number' ? data.shWeight : 60,
    kktp: typeof data.kktp === 'number' ? data.kktp : 75,
    rows,
    ...(typeof data.importedSourceLabel === 'string'
      ? { importedSourceLabel: data.importedSourceLabel }
      : {}),
  };
}

export function subscribeGradebookSheet(
  sheetId: string,
  onData: (sheet: GradebookSheet | null) => void,
  onError: (err: Error) => void
): () => void {
  const path = `gradebooks/${sheetId}`;
  return onSnapshot(
    doc(db, 'gradebooks', sheetId),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      onData(docDataToSheet(snapshot.data() as Record<string, unknown>));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveGradebookSheet(params: {
  teacherUid: string;
  className: string;
  subject: string;
  semester: 'Ganjil' | 'Genap';
  sheet: GradebookSheet;
}): Promise<void> {
  const { teacherUid, className, subject, semester, sheet } = params;
  const sheetId = makeGradebookDocId(teacherUid, className, subject, semester);
  const path = `gradebooks/${sheetId}`;
  const docRef = doc(db, 'gradebooks', sheetId);
  const sanitized = sanitizeSheetForFirestore(sheet);

  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const updatePayload: Record<string, unknown> = {
        shColumns: sanitized.shColumns,
        includeSas: sanitized.includeSas,
        shWeight: sanitized.shWeight,
        kktp: sanitized.kktp,
        rows: sanitized.rows,
        updatedAt: serverTimestamp(),
      };
      if (sanitized.importedSourceLabel) {
        updatePayload.importedSourceLabel = sanitized.importedSourceLabel;
      }
      await updateDoc(docRef, updatePayload);
    } else {
      await setDoc(docRef, {
        sheetId,
        teacherUid,
        className: className.trim().slice(0, 60) || 'Kelas',
        subject: subject.trim().slice(0, 100) || 'Mapel',
        semester,
        shColumns: sanitized.shColumns,
        includeSas: sanitized.includeSas,
        shWeight: sanitized.shWeight,
        kktp: sanitized.kktp,
        rows: sanitized.rows,
        ...(sanitized.importedSourceLabel
          ? { importedSourceLabel: sanitized.importedSourceLabel }
          : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function mergeExamScoresIntoSheet(
  base: GradebookSheet,
  session: ExamSessionDoc,
  gradedResults: Array<{ studentId: string; score: number }>
): GradebookSheet {
  const nextCols = base.shColumns.map((c) => ({ ...c }));
  let targetShColId: string | null = null;

  if (session.kind === 'SH') {
    const desiredLabel = session.shLabel.trim() || 'SH 1';
    const desiredTp = session.tpLabel.trim() || session.title;
    const match = nextCols.find(
      (c) =>
        c.sourceAssessmentId === `token-${session.token}` ||
        c.label.trim().toLowerCase() === desiredLabel.toLowerCase()
    );
    if (match) {
      match.tpLabel = desiredTp;
      match.sourceAssessmentId = `token-${session.token}`;
      targetShColId = match.id;
    } else {
      targetShColId = `sh-token-${session.token}`;
      nextCols.push({
        id: targetShColId,
        label: desiredLabel,
        tpLabel: desiredTp,
        sourceAssessmentId: `token-${session.token}`,
      });
    }
  }

  const nextRows: Record<string, StudentGradeRow> = { ...base.rows };
  gradedResults.forEach(({ studentId, score }) => {
    const prevRow = nextRows[studentId] || { shScores: {}, sasScore: '' };
    const cleanScore = String(Math.max(0, Math.min(100, Math.round(score))));
    if (session.kind === 'SAS') {
      nextRows[studentId] = {
        ...prevRow,
        sasScore: cleanScore,
      };
    } else if (targetShColId) {
      nextRows[studentId] = {
        ...prevRow,
        shScores: {
          ...prevRow.shScores,
          [targetShColId]: cleanScore,
        },
      };
    }
  });

  return {
    ...base,
    shColumns: nextCols,
    includeSas: session.kind === 'SAS' ? true : base.includeSas,
    kktp: session.kktp || base.kktp,
    rows: nextRows,
    importedSourceLabel: `Ujian Online (${session.token})`,
  };
}

/**
 * Syncs graded CBT scores into BOTH localStorage cache and Firestore /gradebooks/{sheetId}.
 */
export async function syncExamScoresToGradebookCloud(params: {
  teacherUid: string;
  session: ExamSessionDoc;
  gradedResults: Array<{ studentId: string; score: number }>;
}): Promise<{ count: number; syncedCloud: boolean }> {
  const { teacherUid, session, gradedResults } = params;
  if (gradedResults.length === 0) return { count: 0, syncedCloud: false };

  const localKey = makeLocalSheetKey(session.className, session.subject, session.semester);
  const localStore = loadLocalGradebookStore();
  const fallbackBase: GradebookSheet = localStore[localKey] || {
    shColumns: [
      { id: 'sh-1', label: 'SH 1', tpLabel: 'TP 1' },
      { id: 'sh-2', label: 'SH 2', tpLabel: 'TP 2' },
      { id: 'sh-3', label: 'SH 3', tpLabel: 'TP 3' },
    ],
    includeSas: true,
    shWeight: 60,
    kktp: session.kktp || 75,
    rows: {},
  };

  // Prefer latest cloud sheet when reading so cross-device edits are preserved cleanly
  const sheetId = makeGradebookDocId(
    teacherUid,
    session.className,
    session.subject,
    session.semester
  );
  const docRef = doc(db, 'gradebooks', sheetId);
  const path = `gradebooks/${sheetId}`;

  let cloudBase: GradebookSheet | null = null;
  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      cloudBase = docDataToSheet(snap.data() as Record<string, unknown>);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const merged = mergeExamScoresIntoSheet(cloudBase || fallbackBase, session, gradedResults);
  saveLocalGradebookSheet(localKey, merged);

  await saveGradebookSheet({
    teacherUid,
    className: session.className,
    subject: session.subject,
    semester: session.semester,
    sheet: merged,
  });

  return { count: gradedResults.length, syncedCloud: true };
}

/**
 * Menghasilkan narasi Capaian Kompetensi (Keterangan) rapor dalam 1 sel terpadu:
 * - Baris 1: "Mencapai Kompetensi dengan sangat baik dalam hal <TP tercapai>."
 * - Baris 2 (jika ada TP belum tercapai): "Perlu peningkatan dalam hal <TP belum tercapai>."
 */
export function buildUnifiedCompetencyDescription(
  studentName: string,
  subjectName: string,
  achieved: string[],
  unachieved: string[],
  fallbackText?: string
): string {
  const cleanAchieved = achieved
    .map((item) => item.trim().replace(/[.;]+$/, ''))
    .filter(Boolean);
  const cleanUnachieved = unachieved
    .map((item) => item.trim().replace(/[.;]+$/, ''))
    .filter(Boolean);

  const lines: string[] = [];
  if (cleanAchieved.length > 0) {
    lines.push(
      `Mencapai Kompetensi dengan sangat baik dalam hal ${cleanAchieved.join(', ')}.`
    );
  }
  if (cleanUnachieved.length > 0) {
    lines.push(
      `Perlu peningkatan dalam hal ${cleanUnachieved.join(', ')}.`
    );
  }
  if (lines.length === 0) {
    return (
      fallbackText ||
      `${studentName} sedang dalam proses mengikuti asesmen ${subjectName} pada semester ini.`
    );
  }
  return lines.join('\n');
}

/**
 * Memuat daftar nilai seluruh mata pelajaran pada 1 kelas & semester (gabungan Cloud + localStorage).
 */
export async function fetchClassSubjectGradebooks(params: {
  teacherUid: string | null;
  className: string;
  subjectNames: string[];
  semester: 'Ganjil' | 'Genap';
}): Promise<Record<string, GradebookSheet>> {
  const { teacherUid, className, subjectNames, semester } = params;
  const localStore = loadLocalGradebookStore();
  const result: Record<string, GradebookSheet> = {};

  subjectNames.forEach((subjectName) => {
    const localKey = makeLocalSheetKey(className, subjectName, semester);
    if (localStore[localKey]) {
      result[subjectName] = localStore[localKey];
    }
  });

  if (!teacherUid) {
    return result;
  }

  await Promise.all(
    subjectNames.map(async (subjectName) => {
      try {
        const docId = makeGradebookDocId(teacherUid, className, subjectName, semester);
        const snap = await getDoc(doc(db, 'gradebooks', docId));
        if (snap.exists()) {
          const sheet = docDataToSheet(snap.data() as Record<string, unknown>);
          result[subjectName] = sheet;
        }
      } catch {
        // Fallback silently to localStorage sheet if present
      }
    })
  );

  return result;
}

