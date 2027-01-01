export type ExamKind = 'SH' | 'SAS';

export interface ExamQuestionPublic {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  points?: number; // bobot poin per soal (default 10)
}

export interface ExamQuestionDraft extends ExamQuestionPublic {
  correctIndex: number; // 0..3 (kept in private/answerKey only)
}

export interface ExamRosterItem {
  id: string;
  name: string;
}

export interface ExamSessionDoc {
  token: string;
  teacherUid: string;
  title: string;
  subject: string;
  className: string;
  semester: 'Ganjil' | 'Genap';
  kind: ExamKind;
  shLabel: string;
  tpLabel: string;
  kktp: number;
  durationMinutes: number;
  isActive: boolean;
  questions: ExamQuestionPublic[];
  roster: ExamRosterItem[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type SubmissionApprovalStatus = 'pending' | 'reviewed' | 'approved';

export interface ExamSubmissionDoc {
  studentId: string;
  studentName: string;
  answers: number[];
  status: 'submitted' | 'graded';
  score?: number;
  correctCount?: number;
  totalQuestions?: number;
  earnedPoints?: number;
  maxPoints?: number;
  questionPoints?: number[];
  approvalStatus?: SubmissionApprovalStatus;
  teacherNote?: string;
  submittedAt?: unknown;
  gradedAt?: unknown;
  approvedAt?: unknown;
}

export interface CreateExamSessionInput {
  token: string;
  teacherUid: string;
  title: string;
  subject: string;
  className: string;
  semester: 'Ganjil' | 'Genap';
  kind: ExamKind;
  shLabel: string;
  tpLabel: string;
  kktp: number;
  durationMinutes: number;
  isActive: boolean;
  questions: ExamQuestionDraft[];
  roster: ExamRosterItem[];
}

export type QuestionDifficulty = 'Mudah' | 'Sedang' | 'Sukar';

export interface QuestionBankItem {
  itemId: string;
  teacherUid: string;
  subject: string;
  className: string;
  tpLabel: string;
  difficulty: QuestionDifficulty;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number; // 0..3
  points?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExamLiveProgressDoc {
  studentId: string;
  studentName: string;
  answeredCount: number;
  flaggedCount: number;
  totalQuestions: number;
  currentIndex: number;
  status: 'in_progress' | 'submitted';
  updatedAt?: unknown;
}

export type RemedialStrategy = 'best' | 'kktp' | 'remedial';
export type RemedialStatus = 'belum' | 'terjadwal' | 'tuntas';

export interface RemedialEntry {
  remedialId: string;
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
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AttitudeGrade = 'Sangat Baik' | 'Baik' | 'Cukup' | 'Perlu Bimbingan';

export interface KokurikulerEntry {
  id: string;
  text: string;
  hidden?: boolean;
}

export interface EkskulEntry {
  id: string;
  name: string;
  description: string;
  hidden?: boolean;
}

export interface ReportNoteRecord {
  studentId: string;
  sheetId: string;
  teacherUid: string;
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
  createdAt?: unknown;
  updatedAt?: unknown;
}

