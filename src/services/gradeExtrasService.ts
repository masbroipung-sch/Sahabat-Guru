import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AttitudeGrade,
  EkskulEntry,
  KokurikulerEntry,
  RemedialEntry,
  RemedialStatus,
  RemedialStrategy,
  ReportNoteRecord,
} from '../types/exam';

function safeId(raw: string, maxLen = 80): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, maxLen) || 'id';
}

export function makeRemedialDocId(studentId: string, columnId: string): string {
  return `rem_${safeId(studentId, 40)}_${safeId(columnId, 40)}`.slice(0, 120);
}

export function subscribeGradebookRemedials(
  sheetId: string,
  teacherUid: string,
  onData: (entries: Record<string, RemedialEntry>) => void,
  onError: (err: Error) => void
): () => void {
  const path = `gradebooks/${sheetId}/remedials`;
  const q = query(
    collection(db, 'gradebooks', sheetId, 'remedials'),
    where('teacherUid', '==', teacherUid),
    limit(200)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const map: Record<string, RemedialEntry> = {};
      snapshot.docs.forEach((d) => {
        const data = d.data() as RemedialEntry;
        map[data.remedialId] = data;
      });
      onData(map);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function saveRemedialEntry(params: {
  sheetId: string;
  teacherUid: string;
  studentId: string;
  studentName: string;
  columnId: string;
  columnLabel: string;
  originalScore: number;
  remedialScore: number;
  strategy: RemedialStrategy;
  status: RemedialStatus;
  scheduledDate: string;
  note: string;
}): Promise<RemedialEntry> {
  const remedialId = makeRemedialDocId(params.studentId, params.columnId);
  const path = `gradebooks/${params.sheetId}/remedials/${remedialId}`;
  const ref = doc(db, 'gradebooks', params.sheetId, 'remedials', remedialId);

  const cleanOrig = Math.max(0, Math.min(100, Math.round(params.originalScore)));
  const cleanRem = Math.max(0, Math.min(100, Math.round(params.remedialScore)));

  const mutable = {
    originalScore: cleanOrig,
    remedialScore: cleanRem,
    strategy: params.strategy,
    status: params.status,
    scheduledDate: params.scheduledDate.trim().slice(0, 20),
    note: params.note.trim().slice(0, 240),
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, mutable);
    } else {
      await setDoc(ref, {
        remedialId,
        sheetId: params.sheetId,
        teacherUid: params.teacherUid,
        studentId: params.studentId.slice(0, 80),
        studentName: params.studentName.trim().slice(0, 120) || 'Murid',
        columnId: params.columnId.slice(0, 80),
        columnLabel: params.columnLabel.trim().slice(0, 40) || 'SH',
        ...mutable,
        createdAt: serverTimestamp(),
      });
    }
    return {
      remedialId,
      sheetId: params.sheetId,
      teacherUid: params.teacherUid,
      studentId: params.studentId,
      studentName: params.studentName,
      columnId: params.columnId,
      columnLabel: params.columnLabel,
      originalScore: cleanOrig,
      remedialScore: cleanRem,
      strategy: params.strategy,
      status: params.status,
      scheduledDate: mutable.scheduledDate,
      note: mutable.note,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteRemedialEntry(sheetId: string, remedialId: string): Promise<void> {
  const path = `gradebooks/${sheetId}/remedials/${remedialId}`;
  try {
    await deleteDoc(doc(db, 'gradebooks', sheetId, 'remedials', remedialId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeReportNotes(
  sheetId: string,
  teacherUid: string,
  onData: (notes: Record<string, ReportNoteRecord>) => void,
  onError: (err: Error) => void
): () => void {
  const path = `gradebooks/${sheetId}/reportNotes`;
  const q = query(
    collection(db, 'gradebooks', sheetId, 'reportNotes'),
    where('teacherUid', '==', teacherUid),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const map: Record<string, ReportNoteRecord> = {};
      snapshot.docs.forEach((d) => {
        const data = d.data() as ReportNoteRecord;
        map[data.studentId] = data;
      });
      onData(map);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

function sanitizeKokurikuler(items: KokurikulerEntry[]): KokurikulerEntry[] {
  return items
    .slice(0, 10)
    .map((item, idx) => ({
      id: safeId(item.id || `koku_${idx + 1}`, 40),
      text: (item.text || '').trim().slice(0, 600),
      hidden: Boolean(item.hidden),
    }))
    .filter((item) => item.text.length > 0);
}

function sanitizeEkskul(items: EkskulEntry[]): EkskulEntry[] {
  return items
    .slice(0, 15)
    .map((item, idx) => ({
      id: safeId(item.id || `eks_${idx + 1}`, 40),
      name: (item.name || '').trim().slice(0, 80),
      description: (item.description || '').trim().slice(0, 400),
      hidden: Boolean(item.hidden),
    }))
    .filter((item) => item.name.length > 0);
}

export async function saveReportNote(params: {
  sheetId: string;
  teacherUid: string;
  studentId: string;
  studentName: string;
  attitude: AttitudeGrade;
  characterNotes: string;
  teacherNote: string;
  customDescription: string;
  attendanceSick: number;
  attendancePermit: number;
  attendanceAlpha: number;
  kokurikulerItems?: KokurikulerEntry[];
  ekskulItems?: EkskulEntry[];
  parentResponse?: string;
}): Promise<ReportNoteRecord> {
  const cleanStuId = safeId(params.studentId, 80);
  const path = `gradebooks/${params.sheetId}/reportNotes/${cleanStuId}`;
  const ref = doc(db, 'gradebooks', params.sheetId, 'reportNotes', cleanStuId);

  const mutable: Record<string, unknown> = {
    studentName: params.studentName.trim().slice(0, 120) || 'Murid',
    attitude: params.attitude,
    characterNotes: params.characterNotes.trim().slice(0, 800),
    teacherNote: params.teacherNote.trim().slice(0, 1500),
    customDescription: params.customDescription.trim().slice(0, 1000),
    attendanceSick: Math.max(0, Math.min(200, Math.round(params.attendanceSick || 0))),
    attendancePermit: Math.max(0, Math.min(200, Math.round(params.attendancePermit || 0))),
    attendanceAlpha: Math.max(0, Math.min(200, Math.round(params.attendanceAlpha || 0))),
    updatedAt: serverTimestamp(),
  };

  const cleanKokurikuler =
    params.kokurikulerItems !== undefined
      ? sanitizeKokurikuler(params.kokurikulerItems)
      : undefined;
  const cleanEkskul =
    params.ekskulItems !== undefined
      ? sanitizeEkskul(params.ekskulItems)
      : undefined;
  const cleanParentResp =
    params.parentResponse !== undefined
      ? params.parentResponse.trim().slice(0, 500)
      : undefined;

  if (cleanKokurikuler !== undefined) {
    mutable.kokurikulerItems = cleanKokurikuler;
  }
  if (cleanEkskul !== undefined) {
    mutable.ekskulItems = cleanEkskul;
  }
  if (cleanParentResp !== undefined) {
    mutable.parentResponse = cleanParentResp;
  }

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, mutable);
    } else {
      await setDoc(ref, {
        studentId: cleanStuId,
        sheetId: params.sheetId,
        teacherUid: params.teacherUid,
        ...mutable,
        createdAt: serverTimestamp(),
      });
    }
    return {
      studentId: cleanStuId,
      sheetId: params.sheetId,
      teacherUid: params.teacherUid,
      studentName: mutable.studentName as string,
      attitude: params.attitude,
      characterNotes: mutable.characterNotes as string,
      teacherNote: mutable.teacherNote as string,
      customDescription: mutable.customDescription as string,
      attendanceSick: mutable.attendanceSick as number,
      attendancePermit: mutable.attendancePermit as number,
      attendanceAlpha: mutable.attendanceAlpha as number,
      ...(cleanKokurikuler !== undefined ? { kokurikulerItems: cleanKokurikuler } : {}),
      ...(cleanEkskul !== undefined ? { ekskulItems: cleanEkskul } : {}),
      ...(cleanParentResp !== undefined ? { parentResponse: cleanParentResp } : {}),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function computeEffectiveRemedialScore(
  originalScore: number,
  remedialScore: number,
  strategy: RemedialStrategy,
  kktp: number
): number {
  const safeOrig = Math.max(0, Math.min(100, Math.round(originalScore)));
  const safeRem = Math.max(0, Math.min(100, Math.round(remedialScore)));
  if (strategy === 'remedial') return safeRem;
  if (strategy === 'kktp') return safeRem >= kktp ? Math.min(Math.max(safeRem, kktp), kktp) : Math.max(safeOrig, safeRem);
  return Math.max(safeOrig, safeRem);
}
