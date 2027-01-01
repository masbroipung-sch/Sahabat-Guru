import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  CreateExamSessionInput,
  ExamLiveProgressDoc,
  ExamQuestionPublic,
  ExamSessionDoc,
  ExamSubmissionDoc,
  SubmissionApprovalStatus,
} from '../types/exam';

export const DAFTAR_NILAI_STORAGE_KEY = 'sahabat_guru_daftar_nilai_v2';

export function sanitizeToken(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 12);
}

export function generateExamToken(subject: string, className: string): string {
  const subj = subject
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 3) || 'UJ';
  const grade = className.replace(/[^0-9A-Z]/gi, '').toUpperCase().slice(-2) || '5';
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let rand = '';
  for (let i = 0; i < 2; i++) {
    rand += chars[Math.floor(Math.random() * chars.length)];
  }
  return sanitizeToken(`${subj}${grade}${rand}`);
}

export function buildStudentExamUrl(token?: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const params = new URLSearchParams();
  params.set('mode', 'ujian');
  if (token) params.set('token', sanitizeToken(token));
  return `${cleanBase}?${params.toString()}`;
}

export function getQuestionPointWeight(q?: ExamQuestionPublic | { points?: number }): number {
  const raw = q?.points;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 1) {
    return Math.min(100, Math.round(raw));
  }
  return 10;
}

export function computeGradeFromKey(
  answers: number[],
  correctIndexes: number[],
  questions?: Array<{ points?: number }>
): {
  correctCount: number;
  totalQuestions: number;
  score: number;
  earnedPoints: number;
  maxPoints: number;
  questionPoints: number[];
} {
  const totalQuestions = Math.max(1, correctIndexes.length);
  let correctCount = 0;
  let earnedPoints = 0;
  let maxPoints = 0;
  const questionPoints: number[] = [];

  for (let i = 0; i < correctIndexes.length; i++) {
    const weight = getQuestionPointWeight(questions?.[i]);
    maxPoints += weight;
    if (answers[i] === correctIndexes[i]) {
      correctCount += 1;
      earnedPoints += weight;
      questionPoints.push(weight);
    } else {
      questionPoints.push(0);
    }
  }

  const safeMax = Math.max(1, maxPoints);
  const score = Math.round((earnedPoints / safeMax) * 100);
  return {
    correctCount,
    totalQuestions,
    score: Math.max(0, Math.min(100, score)),
    earnedPoints,
    maxPoints: safeMax,
    questionPoints,
  };
}

export async function createOrUpdateExamSession(
  input: CreateExamSessionInput,
  isNew: boolean
): Promise<void> {
  const token = sanitizeToken(input.token);
  if (token.length < 4 || token.length > 12) {
    throw new Error('Token harus terdiri dari 4–12 huruf kapital atau angka.');
  }
  if (input.questions.length === 0 || input.questions.length > 40) {
    throw new Error('Jumlah soal harus antara 1 sampai 40.');
  }
  if (input.roster.length === 0 || input.roster.length > 60) {
    throw new Error('Daftar murid harus antara 1 sampai 60 peserta.');
  }

  const publicQuestions: ExamQuestionPublic[] = input.questions.map((q) => ({
    id: q.id.slice(0, 40),
    prompt: q.prompt.trim().slice(0, 400),
    options: [
      q.options[0].trim().slice(0, 180),
      q.options[1].trim().slice(0, 180),
      q.options[2].trim().slice(0, 180),
      q.options[3].trim().slice(0, 180),
    ],
    points: getQuestionPointWeight(q),
  }));

  const correctIndexes = input.questions.map((q) =>
    Math.max(0, Math.min(3, Math.trunc(q.correctIndex)))
  );

  const boundedRoster = input.roster.slice(0, 60).map((r) => ({
    id: r.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80) || 'stu',
    name: r.name.trim().slice(0, 120),
  }));

  const sessionPath = `examSessions/${token}`;
  const keyPath = `examSessions/${token}/private/answerKey`;

  try {
    const batch = writeBatch(db);
    const sessionRef = doc(db, 'examSessions', token);
    const keyRef = doc(db, 'examSessions', token, 'private', 'answerKey');

    const basePayload = {
      token,
      teacherUid: input.teacherUid,
      title: input.title.trim().slice(0, 120),
      subject: input.subject.trim().slice(0, 80),
      className: input.className.trim().slice(0, 40),
      semester: input.semester,
      kind: input.kind,
      shLabel: input.shLabel.trim().slice(0, 30),
      tpLabel: input.tpLabel.trim().slice(0, 160),
      kktp: Math.max(1, Math.min(100, Math.trunc(input.kktp))),
      durationMinutes: Math.max(5, Math.min(180, Math.trunc(input.durationMinutes))),
      isActive: Boolean(input.isActive),
      questions: publicQuestions,
      roster: boundedRoster,
      updatedAt: serverTimestamp(),
    };

    if (isNew) {
      batch.set(sessionRef, {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
      batch.set(keyRef, {
        teacherUid: input.teacherUid,
        correctIndexes,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(sessionRef, basePayload);
      batch.update(keyRef, {
        correctIndexes,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${sessionPath} & ${keyPath}`);
  }
}

export async function toggleExamSessionActive(
  token: string,
  isActive: boolean
): Promise<void> {
  const clean = sanitizeToken(token);
  const path = `examSessions/${clean}`;
  try {
    await updateDoc(doc(db, 'examSessions', clean), {
      isActive,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteExamSession(token: string): Promise<void> {
  const clean = sanitizeToken(token);
  const path = `examSessions/${clean}`;
  try {
    await deleteDoc(doc(db, 'examSessions', clean, 'private', 'answerKey')).catch(() => {});
    await deleteDoc(doc(db, 'examSessions', clean));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAnswerKey(token: string): Promise<number[] | null> {
  const clean = sanitizeToken(token);
  const path = `examSessions/${clean}/private/answerKey`;
  try {
    const snap = await getDoc(doc(db, 'examSessions', clean, 'private', 'answerKey'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return Array.isArray(data.correctIndexes) ? (data.correctIndexes as number[]) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function gradeSubmissionAsTeacher(
  token: string,
  studentId: string,
  result: {
    score: number;
    correctCount: number;
    totalQuestions: number;
    earnedPoints?: number;
    maxPoints?: number;
    questionPoints?: number[];
    approvalStatus?: SubmissionApprovalStatus;
    teacherNote?: string;
  }
): Promise<void> {
  const clean = sanitizeToken(token);
  const path = `examSessions/${clean}/submissions/${studentId}`;
  const approval: SubmissionApprovalStatus = result.approvalStatus || 'approved';
  const payload: Record<string, unknown> = {
    status: 'graded',
    score: Math.max(0, Math.min(100, Math.round(result.score))),
    correctCount: Math.max(0, Math.min(40, Math.trunc(result.correctCount))),
    totalQuestions: Math.max(1, Math.min(40, Math.trunc(result.totalQuestions))),
    approvalStatus: approval,
    gradedAt: serverTimestamp(),
  };

  if (typeof result.earnedPoints === 'number') {
    payload.earnedPoints = Math.max(0, Math.min(4000, Math.round(result.earnedPoints)));
  }
  if (typeof result.maxPoints === 'number') {
    payload.maxPoints = Math.max(1, Math.min(4000, Math.round(result.maxPoints)));
  }
  if (Array.isArray(result.questionPoints)) {
    payload.questionPoints = result.questionPoints
      .slice(0, 40)
      .map((p) => Math.max(0, Math.min(100, Math.round(Number(p) || 0))));
  }
  if (typeof result.teacherNote === 'string') {
    payload.teacherNote = result.teacherNote.trim().slice(0, 300);
  }
  if (approval === 'approved') {
    payload.approvedAt = serverTimestamp();
  }

  try {
    await updateDoc(doc(db, 'examSessions', clean, 'submissions', studentId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resetStudentAttempt(
  token: string,
  studentId: string
): Promise<void> {
  const clean = sanitizeToken(token);
  const path = `examSessions/${clean}/submissions/${studentId}`;
  try {
    await deleteDoc(doc(db, 'examSessions', clean, 'submissions', studentId)).catch(() => {});
    await deleteDoc(doc(db, 'examSessions', clean, 'liveProgress', studentId)).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeSessionLiveProgress(
  token: string,
  onData: (progress: ExamLiveProgressDoc[]) => void,
  onError: (err: Error) => void
): () => void {
  const clean = sanitizeToken(token);
  const path = `examSessions/${clean}/liveProgress`;
  const q = query(collection(db, 'examSessions', clean, 'liveProgress'), limit(80));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((d) => d.data() as ExamLiveProgressDoc);
      onData(rows);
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

export async function reportStudentLiveProgress(params: {
  token: string;
  studentId: string;
  studentName: string;
  answeredCount: number;
  flaggedCount: number;
  totalQuestions: number;
  currentIndex: number;
  status: 'in_progress' | 'submitted';
}): Promise<void> {
  const cleanToken = sanitizeToken(params.token);
  const cleanStudentId = params.studentId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!cleanToken || !cleanStudentId) return;

  const ref = doc(db, 'examSessions', cleanToken, 'liveProgress', cleanStudentId);
  try {
    await setDoc(ref, {
      studentId: cleanStudentId,
      studentName: params.studentName.trim().slice(0, 120) || 'Murid',
      answeredCount: Math.max(0, Math.min(40, Math.trunc(params.answeredCount))),
      flaggedCount: Math.max(0, Math.min(40, Math.trunc(params.flaggedCount))),
      totalQuestions: Math.max(1, Math.min(40, Math.trunc(params.totalQuestions))),
      currentIndex: Math.max(0, Math.min(39, Math.trunc(params.currentIndex))),
      status: params.status,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal telemetry: never interrupt a student's active exam if progress ping fails
  }
}

export function subscribeTeacherSessions(
  teacherUid: string,
  onData: (sessions: ExamSessionDoc[]) => void,
  onError: (err: Error) => void
): () => void {
  const path = 'examSessions';
  const q = query(
    collection(db, path),
    where('teacherUid', '==', teacherUid),
    limit(30)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as ExamSessionDoc);
      onData(list);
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

export function subscribeSessionSubmissions(
  token: string,
  onData: (submissions: ExamSubmissionDoc[]) => void,
  onError: (err: Error) => void
): () => void {
  const clean = sanitizeToken(token);
  const path = `examSessions/${clean}/submissions`;
  const q = query(collection(db, 'examSessions', clean, 'submissions'), limit(80));
  return onSnapshot(
    q,
    (snapshot) => {
      const rows = snapshot.docs.map((d) => d.data() as ExamSubmissionDoc);
      rows.sort((a, b) => a.studentName.localeCompare(b.studentName, 'id'));
      onData(rows);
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

// --- PUBLIC STUDENT FUNCTIONS (used on /?mode=ujian) ---

export async function fetchActiveExamByToken(token: string): Promise<ExamSessionDoc> {
  const clean = sanitizeToken(token);
  if (clean.length < 4) {
    throw new Error('Token minimal 4 huruf atau angka.');
  }
  try {
    const snap = await getDoc(doc(db, 'examSessions', clean));
    if (!snap.exists()) {
      throw new Error('Token tidak ditemukan atau sedang ditutup oleh guru.');
    }
    const data = snap.data() as ExamSessionDoc;
    if (!data.isActive) {
      throw new Error('Sesi ujian ini sedang ditutup oleh guru.');
    }
    return data;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
      throw new Error('Token tidak ditemukan atau belum dibuka oleh guru.');
    }
    throw err;
  }
}

export async function submitStudentExamAnswers(params: {
  token: string;
  studentId: string;
  studentName: string;
  answers: number[];
}): Promise<void> {
  const cleanToken = sanitizeToken(params.token);
  const cleanStudentId = params.studentId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!cleanStudentId) {
    throw new Error('Identitas murid belum valid.');
  }
  const cleanAnswers = params.answers
    .slice(0, 40)
    .map((n) => (Number.isInteger(n) && n >= -1 && n <= 3 ? n : -1));

  try {
    await setDoc(doc(db, 'examSessions', cleanToken, 'submissions', cleanStudentId), {
      studentId: cleanStudentId,
      studentName: params.studentName.trim().slice(0, 120),
      answers: cleanAnswers,
      status: 'submitted',
      submittedAt: serverTimestamp(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
      throw new Error(
        'Jawaban tidak bisa dikirim. Mungkin kamu sudah pernah mengumpulkan ujian ini atau sesi sudah ditutup guru.'
      );
    }
    throw err;
  }
}

// --- SYNC LIVE SCORES STRAIGHT INTO DAFTAR NILAI ---

interface StoredShCol {
  id: string;
  label: string;
  tpLabel: string;
  sourceAssessmentId?: string;
}

interface StoredGradeRow {
  shScores: Record<string, string>;
  sasScore: string;
  importedTpAchieved?: string;
  importedTpUnachieved?: string;
}

interface StoredGradeSheet {
  shColumns: StoredShCol[];
  includeSas: boolean;
  shWeight: number;
  kktp: number;
  rows: Record<string, StoredGradeRow>;
  importedSourceLabel?: string;
}

export function syncExamScoresToDaftarNilaiStorage(params: {
  session: ExamSessionDoc;
  gradedResults: Array<{ studentId: string; score: number }>;
}): number {
  const { session, gradedResults } = params;
  if (gradedResults.length === 0) return 0;

  let store: Record<string, StoredGradeSheet> = {};
  try {
    const raw = window.localStorage.getItem(DAFTAR_NILAI_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        store = parsed as Record<string, StoredGradeSheet>;
      }
    }
  } catch {
    store = {};
  }

  const sheetKey = `${session.className}__${session.subject}__${session.semester}`;
  const current: StoredGradeSheet = store[sheetKey] || {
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

  const nextCols = [...current.shColumns];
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

  const nextRows: Record<string, StoredGradeRow> = { ...current.rows };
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

  store[sheetKey] = {
    ...current,
    shColumns: nextCols,
    includeSas: session.kind === 'SAS' ? true : current.includeSas,
    kktp: session.kktp || current.kktp,
    rows: nextRows,
    importedSourceLabel: `Ujian Online (${session.token})`,
  };

  window.localStorage.setItem(DAFTAR_NILAI_STORAGE_KEY, JSON.stringify(store));
  return gradedResults.length;
}
