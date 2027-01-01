import { onAuthStateChanged, User } from 'firebase/auth';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Copy,
  ExternalLink,
  Eye,
  FileUp,
  KeyRound,
  LogIn,
  LogOut,
  Play,
  Plus,
  QrCode,
  Radio,
  RotateCcw,
  Scale,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  Wand2,
  X,
} from './icons/SolarIconFamily';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { auth, signInTeacherWithGoogle, signOutTeacher } from '../lib/firebase';
import {
  buildStudentExamUrl,
  computeGradeFromKey,
  createOrUpdateExamSession,
  deleteExamSession,
  fetchAnswerKey,
  generateExamToken,
  getQuestionPointWeight,
  gradeSubmissionAsTeacher,
  resetStudentAttempt,
  sanitizeToken,
  subscribeSessionLiveProgress,
  subscribeSessionSubmissions,
  subscribeTeacherSessions,
  toggleExamSessionActive,
} from '../services/examService';
import { syncExamScoresToGradebookCloud } from '../services/gradebookService';
import { subscribeQuestionBank } from '../services/questionBankService';
import { getSubjectKktp } from '../utils/subjectKktpStorage';
import {
  AssessmentRecord,
  ClassRoom,
  NavRoute,
  SchoolProfile,
  StudentRecord,
  SubjectMaster,
} from '../types';
import {
  ExamKind,
  ExamLiveProgressDoc,
  ExamQuestionDraft,
  ExamSessionDoc,
  ExamSubmissionDoc,
  QuestionBankItem,
  SubmissionApprovalStatus,
} from '../types/exam';
import { BankSoalPanel } from './BankSoalPanel';
import {
  balancePointsTo100,
  ImportedQuestionItem,
  PdfQuestionImportModal,
} from './PdfQuestionImportModal';
import { saveTpCatalog, summarizeTpForExam } from '../utils/tpCatalogStorage';

export type CbtTab = 'sesi' | 'bank-soal' | 'akses-role';

interface UjianOnlineViewProps {
  profile: SchoolProfile;
  classes: ClassRoom[];
  students: StudentRecord[];
  subjects: SubjectMaster[];
  assessments?: AssessmentRecord[];
  section?: CbtTab;
  onNavigate: (route: NavRoute) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function makeSampleQuestions(subject: string): ExamQuestionDraft[] {
  const isMath = /matematika|mtk/i.test(subject);
  if (isMath) {
    return [
      {
        id: 'q1',
        prompt: 'Hasil dari 3/4 + 1/4 adalah ...',
        options: ['1/2', '1', '3/8', '4/8'],
        correctIndex: 1,
        points: 30,
      },
      {
        id: 'q2',
        prompt: 'Pecahan yang senilai dengan 2/5 adalah ...',
        options: ['4/10', '3/10', '4/15', '6/10'],
        correctIndex: 0,
        points: 30,
      },
      {
        id: 'q3',
        prompt: 'Keliling persegi dengan panjang sisi 9 cm adalah ...',
        options: ['18 cm', '27 cm', '36 cm', '81 cm'],
        correctIndex: 2,
        points: 40,
      },
    ];
  }
  return [
    {
      id: 'q1',
      prompt: 'Makhluk hidup yang berperan sebagai produsen dalam rantai makanan adalah ...',
      options: ['Tumbuhan hijau', 'Belalang', 'Katak', 'Elang'],
      correctIndex: 0,
      points: 30,
    },
    {
      id: 'q2',
      prompt: 'Contoh komponen abiotik di lingkungan sekolah adalah ...',
      options: ['Pohon mangga', 'Kupu-kupu', 'Sinar matahari', 'Rumput'],
      correctIndex: 2,
      points: 30,
    },
    {
      id: 'q3',
      prompt: 'Perubahan wujud benda dari cair menjadi gas disebut ...',
      options: ['Mencair', 'Membeku', 'Mengembun', 'Menguap'],
      correctIndex: 3,
      points: 40,
    },
  ];
}

export function UjianOnlineView({
  profile,
  classes,
  students,
  subjects,
  assessments = [],
  section = 'sesi',
  onNavigate,
}: UjianOnlineViewProps) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const activeTab: CbtTab = section;
  const [sessions, setSessions] = useState<ExamSessionDoc[]>([]);
  const [bankQuestions, setBankQuestions] = useState<QuestionBankItem[]>([]);
  const [showAssessmentsCatalog, setShowAssessmentsCatalog] = useState(true);
  const [assessmentClassFilter, setAssessmentClassFilter] = useState<string>('Semua');
  const [selectedToken, setSelectedToken] = useState<string | null>(null);
  const [deletingToken, setDeletingToken] = useState<string | null>(null);
  const [submissions, setSubmissions] = useState<ExamSubmissionDoc[]>([]);
  const [liveProgressList, setLiveProgressList] = useState<ExamLiveProgressDoc[]>([]);
  const [answerKey, setAnswerKey] = useState<number[] | null>(null);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(true);
  const [onlySyncApproved, setOnlySyncApproved] = useState(true);
  const [syncingGrades, setSyncingGrades] = useState(false);
  const [autoSyncStatus, setAutoSyncStatus] = useState<string | null>(null);
  const [reviewSubmission, setReviewSubmission] = useState<ExamSubmissionDoc | null>(null);
  const [draftQuestionPoints, setDraftQuestionPoints] = useState<number[]>([]);
  const [draftTeacherNote, setDraftTeacherNote] = useState<string>('');
  const [savingCorrection, setSavingCorrection] = useState<boolean>(false);
  const lastSyncedSigRef = useRef<Record<string, string>>({});

  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [qrModalSession, setQrModalSession] = useState<ExamSessionDoc | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [pdfImportOpen, setPdfImportOpen] = useState(false);
  const [savingExam, setSavingExam] = useState(false);
  const [gradingBusy, setGradingBusy] = useState(false);

  // Create form state
  const defaultClass = classes.find((c) => c.name === 'Kelas V')?.name || classes[0]?.name || 'Kelas V';
  const defaultSubject = subjects[0]?.name || 'Matematika';
  const defaultSemester: 'Ganjil' | 'Genap' = /genap/i.test(profile.semester) ? 'Genap' : 'Ganjil';

  const [formTitle, setFormTitle] = useState('Sumatif Harian 1 — Pecahan');
  const [formClass, setFormClass] = useState(defaultClass);
  const [formSubject, setFormSubject] = useState(defaultSubject);
  const [formSemester, setFormSemester] = useState<'Ganjil' | 'Genap'>(defaultSemester);
  const [formKind, setFormKind] = useState<ExamKind>('SH');
  const [formShLabel, setFormShLabel] = useState('SH 1');
  const [formTpLabel, setFormTpLabel] = useState('TP 1');
  const [formKktp, setFormKktp] = useState(() => getSubjectKktp(defaultSubject, subjects));
  const [formDuration, setFormDuration] = useState(30);
  const [formToken, setFormToken] = useState(() => generateExamToken(defaultSubject, defaultClass));
  const [formQuestions, setFormQuestions] = useState<ExamQuestionDraft[]>(() =>
    makeSampleQuestions(defaultSubject)
  );

  useEffect(() => {
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
  }, []);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setErrorMsg(null);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const uid = user && user.emailVerified ? user.uid : undefined;

  useEffect(() => {
    if (!authReady || !uid) {
      setSessions([]);
      setBankQuestions([]);
      return;
    }
    const unsub = subscribeTeacherSessions(
      uid,
      (list) => {
        setSessions(list);
        setSelectedToken((prev) => {
          if (prev && list.some((s) => s.token === prev && s.token !== deletingToken)) {
            return prev;
          }
          return list.find((s) => s.token !== deletingToken)?.token || null;
        });
      },
      (err) => {
        setErrorMsg(`Gagal memuat sesi ujian: ${err.message}`);
      }
    );
    const unsubBank = subscribeQuestionBank(
      uid,
      (items) => setBankQuestions(items),
      () => {}
    );
    return () => {
      unsub();
      unsubBank();
    };
  }, [authReady, uid, deletingToken]);

  const activeSession = useMemo(
    () =>
      sessions.find(
        (s) => s.token === selectedToken && s.teacherUid === uid && s.token !== deletingToken
      ) || null,
    [sessions, selectedToken, uid, deletingToken]
  );

  const activeSessionToken = activeSession?.token || null;

  useEffect(() => {
    if (!authReady || !uid || !activeSessionToken) {
      setSubmissions([]);
      setLiveProgressList([]);
      setAnswerKey(null);
      return;
    }

    let cancelled = false;
    void fetchAnswerKey(activeSessionToken)
      .then((key) => {
        if (!cancelled) setAnswerKey(key);
      })
      .catch(() => {
        if (!cancelled) setAnswerKey(null);
      });

    const unsubSubs = subscribeSessionSubmissions(
      activeSessionToken,
      (rows) => {
        if (!cancelled) setSubmissions(rows);
      },
      (err) => {
        if (!cancelled) setErrorMsg(`Gagal memuat jawaban live: ${err.message}`);
      }
    );

    const unsubProg = subscribeSessionLiveProgress(
      activeSessionToken,
      (rows) => {
        if (!cancelled) setLiveProgressList(rows);
      },
      () => {
        // non-fatal
      }
    );

    return () => {
      cancelled = true;
      unsubSubs();
      unsubProg();
    };
  }, [authReady, uid, activeSessionToken]);

  const maxSessionPoints = useMemo(() => {
    if (!activeSession) return 0;
    return activeSession.questions.reduce(
      (sum, q) => sum + getQuestionPointWeight(q),
      0
    );
  }, [activeSession]);

  const computedSubmissions = useMemo(() => {
    return submissions.map((sub) => {
      const liveCalc =
        answerKey && answerKey.length > 0 && activeSession
          ? computeGradeFromKey(sub.answers, answerKey, activeSession.questions)
          : null;
      const maxPoints =
        sub.status === 'graded' && typeof sub.maxPoints === 'number'
          ? sub.maxPoints
          : liveCalc?.maxPoints ?? Math.max(1, maxSessionPoints);
      const earnedPoints =
        sub.status === 'graded' && typeof sub.earnedPoints === 'number'
          ? sub.earnedPoints
          : liveCalc?.earnedPoints ?? null;
      const score =
        sub.status === 'graded' && typeof sub.score === 'number'
          ? sub.score
          : liveCalc?.score ?? null;
      const correctCount =
        sub.status === 'graded' && typeof sub.correctCount === 'number'
          ? sub.correctCount
          : liveCalc?.correctCount ?? null;
      const totalQuestions =
        sub.status === 'graded' && typeof sub.totalQuestions === 'number'
          ? sub.totalQuestions
          : liveCalc?.totalQuestions ?? activeSession?.questions.length ?? 0;
      const approvalStatus: SubmissionApprovalStatus =
        sub.approvalStatus ||
        (sub.status === 'graded' ? 'approved' : 'pending');
      const passed = score !== null && activeSession ? score >= activeSession.kktp : false;
      return {
        sub,
        score,
        earnedPoints,
        maxPoints,
        questionPoints: sub.questionPoints || liveCalc?.questionPoints || [],
        correctCount,
        totalQuestions,
        approvalStatus,
        passed,
      };
    });
  }, [submissions, answerKey, activeSession, maxSessionPoints]);

  const rosterMonitorRows = useMemo(() => {
    if (!activeSession) return [];
    const subById = new Map(computedSubmissions.map((c) => [c.sub.studentId, c]));
    const progById = new Map(liveProgressList.map((p) => [p.studentId, p]));

    const sortedRoster = [...activeSession.roster].sort((a, b) =>
      a.name.localeCompare(b.name, 'id')
    );

    return sortedRoster.map((student) => {
      const comp = subById.get(student.id) || null;
      const prog = progById.get(student.id) || null;
      const state: 'graded' | 'submitted' | 'in_progress' | 'idle' = comp
        ? comp.sub.status === 'graded'
          ? 'graded'
          : 'submitted'
        : prog && prog.status === 'in_progress'
          ? 'in_progress'
          : 'idle';
      return { student, comp, prog, state };
    });
  }, [activeSession, computedSubmissions, liveProgressList]);

  const monitorStats = useMemo(() => {
    let inProgress = 0;
    let submitted = 0;
    let approved = 0;
    const scores: number[] = [];
    rosterMonitorRows.forEach((r) => {
      if (r.state === 'in_progress') inProgress += 1;
      if (r.state === 'submitted' || r.state === 'graded') submitted += 1;
      if (r.comp?.approvalStatus === 'approved') approved += 1;
      if (r.comp?.score !== null && r.comp?.score !== undefined) scores.push(r.comp.score);
    });
    const avg =
      scores.length > 0
        ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
        : null;
    return {
      total: rosterMonitorRows.length,
      inProgress,
      submitted,
      approved,
      avg,
    };
  }, [rosterMonitorRows]);

  // Automatic debounced sync of live CBT scores into Cloud Daftar Nilai
  useEffect(() => {
    if (!autoSyncEnabled || !activeSession || !uid) return;
    const ready = computedSubmissions
      .filter((item): item is typeof item & { score: number } => {
        if (item.score === null) return false;
        if (onlySyncApproved && item.approvalStatus !== 'approved') return false;
        return true;
      })
      .map((item) => ({ studentId: item.sub.studentId, score: item.score }))
      .sort((a, b) => a.studentId.localeCompare(b.studentId));

    if (ready.length === 0) return;

    const sig = ready.map((r) => `${r.studentId}:${Math.round(r.score)}`).join('|');
    if (lastSyncedSigRef.current[activeSession.token] === sig) return;

    const timer = window.setTimeout(() => {
      setSyncingGrades(true);
      void syncExamScoresToGradebookCloud({
        teacherUid: uid,
        session: activeSession,
        gradedResults: ready,
      })
        .then(({ count }) => {
          lastSyncedSigRef.current[activeSession.token] = sig;
          setAutoSyncStatus(`${count} nilai disahkan tersinkron otomatis ke Cloud`);
        })
        .catch(() => {
          setAutoSyncStatus('Gagal auto-sinkron ke Cloud');
        })
        .finally(() => {
          setSyncingGrades(false);
        });
    }, 700);

    return () => window.clearTimeout(timer);
  }, [autoSyncEnabled, onlySyncApproved, activeSession, uid, computedSubmissions]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setErrorMsg(null);
    try {
      await signInTeacherWithGoogle();
      flashNotice('Berhasil masuk. Fitur token ujian realtime aktif.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal masuk dengan Google. Coba lagi.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
    } catch {
      // Fallback ignored cleanly
    }
  };

  const filteredCatalogAssessments = useMemo(() => {
    const list =
      assessmentClassFilter === 'Semua'
        ? assessments
        : assessments.filter((a) => a.className === assessmentClassFilter);
    return [...list].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [assessments, assessmentClassFilter]);

  const findMatchingSessionForAssessment = (a: AssessmentRecord): ExamSessionDoc | undefined => {
    const targetTitle = a.title.trim().toLowerCase();
    const targetTp = (a.tpReference || a.scopeMaterial || '').trim().toLowerCase();
    return sessions.find((s) => {
      if (s.className !== a.className || s.subject !== a.subject) return false;
      const sTitle = s.title.trim().toLowerCase();
      const sTp = (s.tpLabel || '').trim().toLowerCase();
      return (
        sTitle === targetTitle ||
        sTitle.includes(targetTitle) ||
        (Boolean(targetTp) && Boolean(sTp) && (sTp.includes(targetTp) || targetTp.includes(sTp)))
      );
    });
  };

  const handleLaunchAssessmentAsExam = (a: AssessmentRecord) => {
    const isSas = /akhir semester|sas|pas|uts|pts/i.test(a.title);
    const tpText = (a.tpReference || a.scopeMaterial || a.title).trim();
    const shMatch = a.title.match(/\b(?:sh|uh|sumatif(?:\s+harian)?)\s*(\d+)/i);
    const shLabel = shMatch ? `SH ${shMatch[1]}` : 'SH 1';

    const subjectBank = bankQuestions.filter(
      (q) => q.subject === a.subject && q.className === a.className
    );
    const tpMatchedBank = subjectBank.filter(
      (q) =>
        tpText &&
        (q.tpLabel.toLowerCase().includes(tpText.toLowerCase()) ||
          tpText.toLowerCase().includes(q.tpLabel.toLowerCase()))
    );
    const chosenBank = (tpMatchedBank.length > 0 ? tpMatchedBank : subjectBank).slice(0, 25);

    let nextDrafts: ExamQuestionDraft[];
    if (chosenBank.length > 0) {
      const balanced = balancePointsTo100(chosenBank.length);
      nextDrafts = chosenBank.map((q, idx) => ({
        id: `bank-${q.itemId}-${idx}`,
        prompt: q.prompt,
        options: [...q.options] as [string, string, string, string],
        correctIndex: q.correctIndex,
        points: q.points || balanced[idx] || 10,
      }));
    } else {
      nextDrafts = makeSampleQuestions(a.subject);
    }

    setFormTitle(a.title);
    setFormClass(a.className);
    setFormSubject(a.subject);
    setFormKind(isSas ? 'SAS' : 'SH');
    setFormShLabel(shLabel);
    setFormTpLabel(tpText);
    setFormKktp(getSubjectKktp(a.subject, subjects));
    setFormToken(generateExamToken(a.subject, a.className));
    setFormQuestions(nextDrafts);
    setErrorMsg(null);
    setCreateOpen(true);

    if (chosenBank.length > 0) {
      flashNotice(
        `Asesmen "${a.title}" dimuat dengan ${chosenBank.length} soal dari Bank Soal.`
      );
    }
  };

  const openCreateModal = () => {
    const nextToken = generateExamToken(formSubject, formClass);
    setFormToken(nextToken);
    setErrorMsg(null);
    setCreateOpen(true);
  };

  const handleCreateExam = async () => {
    if (!uid) return;
    const cleanToken = sanitizeToken(formToken);
    if (cleanToken.length < 4) {
      setErrorMsg('Token ujian minimal 4 huruf/angka.');
      return;
    }
    if (sessions.some((s) => s.token === cleanToken)) {
      setErrorMsg(`Token ${cleanToken} sudah digunakan. Silakan ganti token lain.`);
      return;
    }

    const classRoster = students
      .filter((s) => s.className === formClass)
      .sort((a, b) => a.name.localeCompare(b.name, 'id'))
      .map((s) => ({ id: s.id, name: s.name }));

    if (classRoster.length === 0) {
      setErrorMsg(`Belum ada data murid di ${formClass}.`);
      return;
    }

    const invalidQ = formQuestions.some(
      (q) => !q.prompt.trim() || q.options.some((o) => !o.trim())
    );
    if (invalidQ) {
      setErrorMsg('Pastikan semua teks soal dan pilihan A–D sudah terisi.');
      return;
    }

    setSavingExam(true);
    setErrorMsg(null);
    try {
      await createOrUpdateExamSession(
        {
          token: cleanToken,
          teacherUid: uid,
          title: formTitle.trim() || `${formKind} ${formSubject}`,
          subject: formSubject,
          className: formClass,
          semester: formSemester,
          kind: formKind,
          shLabel: formKind === 'SH' ? formShLabel.trim() || 'SH 1' : 'SAS',
          tpLabel: formTpLabel.trim() || formTitle.trim() || 'TP 1',
          kktp: formKktp,
          durationMinutes: formDuration,
          isActive: true,
          questions: formQuestions,
          roster: classRoster,
        },
        true
      );
      setCreateOpen(false);
      setSelectedToken(cleanToken);
      flashNotice(`Sesi ujian ${cleanToken} aktif! Bagikan tautan atau kode QR ke siswa.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membuat sesi ujian.');
    } finally {
      setSavingExam(false);
    }
  };

  const handleToggleActive = async (session: ExamSessionDoc) => {
    try {
      await toggleExamSessionActive(session.token, !session.isActive);
      flashNotice(
        !session.isActive
          ? `Token ${session.token} dibuka untuk siswa.`
          : `Token ${session.token} ditutup.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah status sesi.');
    }
  };

  const handleDeleteSession = async (session: ExamSessionDoc) => {
    setDeletingToken(session.token);
    if (selectedToken === session.token) {
      const next = sessions.find((s) => s.token !== session.token)?.token || null;
      setSelectedToken(next);
    }
    try {
      // Allow React unmount cleanup to detach subcollection listeners before deleting parent doc
      await new Promise((resolve) => window.setTimeout(resolve, 120));
      await deleteExamSession(session.token);
      flashNotice(`Sesi ujian ${session.token} dihapus.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus sesi.');
    } finally {
      setDeletingToken(null);
    }
  };

  const handleGradeAll = async () => {
    if (!activeSession || !answerKey) return;
    const targets = computedSubmissions.filter((item) => item.approvalStatus !== 'approved');
    if (targets.length === 0) {
      flashNotice('Semua jawaban sudah dikoreksi dan disahkan.');
      return;
    }
    setGradingBusy(true);
    try {
      for (const item of targets) {
        const res = computeGradeFromKey(
          item.sub.answers,
          answerKey,
          activeSession.questions
        );
        const existingPts =
          item.sub.questionPoints && item.sub.questionPoints.length === activeSession.questions.length
            ? item.sub.questionPoints
            : res.questionPoints;
        const earned = existingPts.reduce((sum, p) => sum + (Number(p) || 0), 0);
        const score = Math.max(0, Math.min(100, Math.round((earned / res.maxPoints) * 100)));
        await gradeSubmissionAsTeacher(activeSession.token, item.sub.studentId, {
          score,
          correctCount: res.correctCount,
          totalQuestions: res.totalQuestions,
          earnedPoints: earned,
          maxPoints: res.maxPoints,
          questionPoints: existingPts,
          approvalStatus: 'approved',
          teacherNote: item.sub.teacherNote || '',
        });
      }
      flashNotice(`${targets.length} jawaban siswa berhasil dihitung poinnya dan disahkan.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menilai dan mengesahkan jawaban.');
    } finally {
      setGradingBusy(false);
    }
  };

  const openCorrectionModal = (sub: ExamSubmissionDoc) => {
    if (!activeSession) return;
    const fallback =
      answerKey && answerKey.length > 0
        ? computeGradeFromKey(sub.answers, answerKey, activeSession.questions).questionPoints
        : activeSession.questions.map(() => 0);
    const initialPts =
      Array.isArray(sub.questionPoints) &&
      sub.questionPoints.length === activeSession.questions.length
        ? [...sub.questionPoints]
        : fallback;
    setDraftQuestionPoints(initialPts);
    setDraftTeacherNote(sub.teacherNote || '');
    setReviewSubmission(sub);
  };

  const handleSaveCorrection = async (approval: SubmissionApprovalStatus) => {
    if (!activeSession || !reviewSubmission) return;
    const totalQuestions = activeSession.questions.length || 1;
    const maxPts = Math.max(
      1,
      activeSession.questions.reduce((sum, q) => sum + getQuestionPointWeight(q), 0)
    );
    const cleanedPts = activeSession.questions.map((q, idx) => {
      const cap = Math.max(100, getQuestionPointWeight(q));
      const val = Number(draftQuestionPoints[idx] ?? 0);
      return Math.max(0, Math.min(cap, Math.round(Number.isFinite(val) ? val : 0)));
    });
    const earnedPts = cleanedPts.reduce((sum, p) => sum + p, 0);
    const finalScore = Math.max(0, Math.min(100, Math.round((earnedPts / maxPts) * 100)));
    const correctCount = answerKey
      ? reviewSubmission.answers.filter((a, i) => a === answerKey[i]).length
      : cleanedPts.filter((p) => p > 0).length;

    setSavingCorrection(true);
    setErrorMsg(null);
    try {
      await gradeSubmissionAsTeacher(activeSession.token, reviewSubmission.studentId, {
        score: finalScore,
        correctCount,
        totalQuestions,
        earnedPoints: earnedPts,
        maxPoints: maxPts,
        questionPoints: cleanedPts,
        approvalStatus: approval,
        teacherNote: draftTeacherNote,
      });
      setReviewSubmission(null);
      flashNotice(
        approval === 'approved'
          ? `Nilai ${reviewSubmission.studentName} (${finalScore}) resmi disahkan.`
          : `Draf koreksi ${reviewSubmission.studentName} (${finalScore}) disimpan sebelum pengesahan.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan koreksi guru.');
    } finally {
      setSavingCorrection(false);
    }
  };

  const handleSyncToDaftarNilai = async () => {
    if (!activeSession || !uid) return;
    const ready = computedSubmissions
      .filter((item): item is typeof item & { score: number } => {
        if (item.score === null) return false;
        if (onlySyncApproved && item.approvalStatus !== 'approved') return false;
        return true;
      })
      .map((item) => ({ studentId: item.sub.studentId, score: item.score }));

    if (ready.length === 0) {
      setErrorMsg(
        onlySyncApproved
          ? 'Belum ada nilai yang Disahkan Guru. Klik "Koreksi" lalu "Sahkan Nilai", atau klik "Hitung & Sahkan Semua".'
          : 'Belum ada jawaban yang bisa dikirim ke Daftar Nilai.'
      );
      return;
    }

    setSyncingGrades(true);
    setErrorMsg(null);
    try {
      const { count } = await syncExamScoresToGradebookCloud({
        teacherUid: uid,
        session: activeSession,
        gradedResults: ready,
      });
      const sig = [...ready]
        .sort((a, b) => a.studentId.localeCompare(b.studentId))
        .map((r) => `${r.studentId}:${Math.round(r.score)}`)
        .join('|');
      lastSyncedSigRef.current[activeSession.token] = sig;
      setAutoSyncStatus(`${count} nilai disahkan tersinkron ke Cloud`);
      flashNotice(`${count} nilai dari token ${activeSession.token} tersimpan realtime di Daftar Nilai Cloud.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyinkronkan nilai ke Cloud.');
    } finally {
      setSyncingGrades(false);
    }
  };

  const addQuestion = () => {
    if (formQuestions.length >= 40) return;
    setFormQuestions((prev) => [
      ...prev,
      {
        id: `q-${Date.now()}-${prev.length + 1}`,
        prompt: '',
        options: ['', '', '', ''],
        correctIndex: 0,
        points: 10,
      },
    ]);
  };

  const handleBalanceFormPoints = () => {
    const weights = balancePointsTo100(formQuestions.length);
    setFormQuestions((prev) =>
      prev.map((q, idx) => ({ ...q, points: weights[idx] ?? q.points ?? 10 }))
    );
  };

  const handleApplyPdfQuestionsToExam = (
    imported: ImportedQuestionItem[],
    meta: { className: string; subject: string; tpCatalog?: string[] }
  ) => {
    if (meta.tpCatalog && meta.tpCatalog.length > 0) {
      saveTpCatalog(meta.className, meta.subject, meta.tpCatalog);
    }
    setFormClass(meta.className);
    setFormSubject(meta.subject);
    setFormTpLabel(summarizeTpForExam(imported));
    setFormQuestions(
      imported.map((q, idx) => ({
        id: `pdf-${Date.now()}-${idx}`,
        prompt: q.prompt,
        options: q.options,
        correctIndex: q.correctIndex,
        points: q.points,
      }))
    );
    flashNotice(`${imported.length} soal dan Daftar TP dari PDF dimasukkan ke editor ujian.`);
  };

  const formTotalPoints = useMemo(
    () => formQuestions.reduce((sum, q) => sum + getQuestionPointWeight(q), 0),
    [formQuestions]
  );

  const sectionTitle =
    activeTab === 'bank-soal'
      ? 'Bank Soal & Impor PDF'
      : activeTab === 'akses-role'
        ? 'Akses Peran & Pintu Siswa'
        : 'Ujian Online (CBT & Koreksi Poin)';

  const sectionDesc =
    activeTab === 'bank-soal'
      ? 'Kelola bank soal per TP, impor soal dari PDF, lalu gunakan ke sesi ujian bertoken.'
      : activeTab === 'akses-role'
        ? 'Tautan pintu CBT siswa tanpa login Google serta pembagian peran guru, siswa, dan admin.'
        : 'Buat sesi bertoken, koreksi poin, lalu sahkan nilai ke Daftar Nilai.';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4] sm:text-[18px]">
            {sectionTitle}
          </h2>
          <p className="mt-0.5 text-[12.5px] text-[#587078] dark:text-[#98AEB6]">
            {sectionDesc}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={buildStudentExamUrl(activeSession?.token)}
            target="_blank"
            rel="noopener noreferrer"
            className="sg-btn-soft inline-flex h-9 items-center gap-1.5 px-3.5 text-[12.5px] font-semibold"
          >
            <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.8} />
            <span>Pratinjau Pintu Siswa</span>
          </a>

          {user && (
            <>
              <button
                type="button"
                onClick={openCreateModal}
                className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2} />
                <span>Buat Ujian Baru</span>
              </button>
              <button
                type="button"
                onClick={() => void signOutTeacher()}
                title={`Keluar (${user.email || 'Akun Guru'})`}
                className="sg-btn-secondary inline-flex h-9 items-center gap-1.5 px-3.5 text-[12px] font-semibold"
              >
                <LogOut className="h-3.5 w-3.5" strokeWidth={1.8} />
                <span className="hidden sm:inline">Keluar</span>
              </button>
            </>
          )}
        </div>
      </div>

      {notice && (
        <div className="rounded-[12px] border border-emerald-600/25 bg-emerald-50 px-4 py-2.5 text-[12.5px] font-semibold text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/16 dark:text-emerald-200">
          {notice}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-[12px] border border-rose-500/25 bg-rose-50 px-4 py-2.5 text-[12.5px] font-semibold text-rose-700 dark:border-rose-400/30 dark:bg-rose-500/16 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Auth Gate for Teacher Cloud Sync */}
      {!authReady ? (
        <div className="sg-glass-card rounded-[18px] p-8 text-center text-[13px] text-[#587078] dark:text-[#98AEB6]">
          Menyiapkan koneksi Firebase...
        </div>
      ) : !user ? (
        <div className="sg-glass-card flex flex-col items-center rounded-[22px] px-6 py-10 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--acc)]/14 text-[var(--acc)] dark:bg-[var(--acc-dark)]/20 dark:text-[var(--acc-ink-dark)]">
            <Radio className="h-7 w-7" strokeWidth={1.8} />
          </div>
          <h3 className="mt-4 text-[17px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
            Aktifkan Sinkronisasi Realtime Guru
          </h3>
          <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-[#587078] dark:text-[#98AEB6]">
            Masuk dengan akun Google Anda agar sesi ujian dan token yang dibuat dapat diakses anak-anak dari HP/laptop mereka, lalu jawabannya otomatis mengalir masuk ke sini. Siswa tidak perlu login Google.
          </p>
          <button
            type="button"
            disabled={authBusy}
            onClick={() => void handleGoogleSignIn()}
            className="sg-glass-teal mt-5 inline-flex h-11 items-center gap-2 rounded-full px-6 text-[13.5px] font-bold text-white disabled:opacity-55"
          >
            <LogIn className="h-4 w-4" strokeWidth={1.9} />
            <span>{authBusy ? 'Membuka login...' : 'Masuk dengan Google'}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {activeTab === 'bank-soal' && (
            <BankSoalPanel
              teacherUid={user.uid}
              classes={classes}
              subjects={subjects}
              defaultClass={formClass}
              defaultSubject={formSubject}
              onUseSelectedForExam={(drafts, meta) => {
                setFormClass(meta.className);
                setFormSubject(meta.subject);
                setFormTpLabel(meta.tpLabel);
                setFormTitle(`Sumatif — ${meta.tpLabel || meta.subject}`);
                setFormToken(generateExamToken(meta.subject, meta.className));
                setFormQuestions(drafts);
                setCreateOpen(true);
                onNavigate('ujian-online');
              }}
            />
          )}

          {activeTab === 'akses-role' && (
            <div className="grid gap-4 md:grid-cols-3">
              <div className="sg-glass-card rounded-[18px] p-5 space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--acc)]/14 text-[var(--acc)] dark:bg-[var(--acc-dark)]/20 dark:text-[var(--acc-ink-dark)]">
                  <UserCheck className="h-5 w-5" strokeWidth={1.85} />
                </div>
                <div>
                  <h3 className="text-[15px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">Role Guru</h3>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[#587078] dark:text-[#98AEB6]">
                    Masuk dengan akun Google terverifikasi untuk mengelola Bank Soal, membuka/menutup token CBT, memantau progres siswa *realtime*, mengoreksi jawaban, serta menyinkronkan nilai ke Daftar Nilai Cloud.
                  </p>
                </div>
                <p className="text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                  Aktif saat ini: {user.email}
                </p>
              </div>

              <div className="sg-glass-card rounded-[18px] p-5 space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500/14 text-sky-700 dark:bg-sky-400/20 dark:text-sky-300">
                  <Users className="h-5 w-5" strokeWidth={1.85} />
                </div>
                <div>
                  <h3 className="text-[15px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">Role Siswa (CBT)</h3>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[#587078] dark:text-[#98AEB6]">
                    Tanpa perlu akun Google: siswa membuka tautan atau pindai QR, memasukkan Token Ujian aktif, lalu memilih nama dari daftar kelas untuk langsung mengerjakan soal CBT. Kunci jawaban tetap terisolasi.
                  </p>
                </div>
                <a
                  href={buildStudentExamUrl(activeSession?.token)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[var(--acc)] hover:underline dark:text-[var(--acc-ink-dark)]"
                >
                  <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.85} />
                  <span>Buka Pintu Ujian Siswa</span>
                </a>
              </div>

              <div className="sg-glass-card rounded-[18px] p-5 space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/14 text-indigo-700 dark:bg-indigo-400/20 dark:text-indigo-300">
                  <ShieldCheck className="h-5 w-5" strokeWidth={1.85} />
                </div>
                <div>
                  <h3 className="text-[15px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">Role Admin Sekolah</h3>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-[#587078] dark:text-[#98AEB6]">
                    Terintegrasi dengan peran Kepala Sekolah &amp; Admin pada profil sekolah Sahabat Guru untuk mengelola data kelas, daftar siswa, mata pelajaran, serta memantau rekap cetak nilai rapor resmi.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('daftar-nilai')}
                  className="text-[12px] font-semibold text-[var(--acc)] hover:underline dark:text-[var(--acc-ink-dark)]"
                >
                  Buka Daftar Nilai &amp; Rapor →
                </button>
              </div>
            </div>
          )}

          {activeTab === 'sesi' && (
          <div className="space-y-4">
          {/* Daftar Asesmen Tersedia untuk Diujikan Online */}
          <section className="sg-glass-card rounded-[16px] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowAssessmentsCatalog((v) => !v)}
                className="flex items-center gap-2 text-left"
              >
                <ClipboardList
                  className="h-4 w-4 shrink-0 text-[var(--acc)] dark:text-[var(--acc-ink-dark)]"
                  strokeWidth={1.75}
                />
                <span className="text-[13.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Asesmen Tersedia — Siap Diujikan Online ({filteredCatalogAssessments.length})
                </span>
                {showAssessmentsCatalog ? (
                  <ChevronUp className="h-4 w-4 text-[#587078]" strokeWidth={1.75} />
                ) : (
                  <ChevronDown className="h-4 w-4 text-[#587078]" strokeWidth={1.75} />
                )}
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter kelas asesmen tersedia"
                  value={assessmentClassFilter}
                  onChange={(e) => setAssessmentClassFilter(e.target.value)}
                  className="sg-input h-8 rounded-[9px] px-2.5 text-[12px] font-semibold"
                >
                  <option value="Semua">Semua Kelas</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onNavigate('asesmen')}
                  className="sg-btn-secondary h-8 px-3 text-[11.5px] font-semibold whitespace-nowrap shrink-0"
                >
                  Kelola Asesmen
                </button>
              </div>
            </div>

            {showAssessmentsCatalog && (
              filteredCatalogAssessments.length === 0 ? (
                <div className="rounded-[12px] border border-dashed border-[var(--acc)]/20 px-4 py-4 text-center text-[12.5px] text-[#587078] dark:border-white/15 dark:text-[#98AEB6]">
                  Belum ada asesmen tersimpan untuk filter ini. Buat asesmen di menu{' '}
                  <button
                    type="button"
                    onClick={() => onNavigate('asesmen')}
                    className="font-semibold text-[var(--acc)] underline dark:text-[var(--acc-ink-dark)]"
                  >
                    Asesmen
                  </button>{' '}
                  atau klik &ldquo;Buat Ujian Baru&rdquo;.
                </div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {filteredCatalogAssessments.map((item) => {
                    const linkedSession = findMatchingSessionForAssessment(item);
                    const matchingBankCount = bankQuestions.filter(
                      (q) => q.subject === item.subject && q.className === item.className
                    ).length;

                    return (
                      <div
                        key={item.id}
                        className="flex flex-col justify-between gap-2.5 rounded-[12px] border border-[var(--acc)]/14 bg-white/75 p-3 dark:border-white/10 dark:bg-white/[0.04]"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                            <span className="text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">
                              {item.className} · {item.subject}
                            </span>
                            <span className="font-mono tabular-nums text-[#587078] dark:text-[#98AEB6]">
                              {item.type}
                            </span>
                          </div>
                          <p className="line-clamp-1 text-[13px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                            {item.title}
                          </p>
                          <p className="line-clamp-1 text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
                            {item.tpReference || item.scopeMaterial || item.date}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-[var(--acc)]/10 pt-2 dark:border-white/10">
                          <span className="truncate text-[11px] font-medium text-[#587078] dark:text-[#98AEB6]">
                            {linkedSession ? (
                              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                                Token {linkedSession.token}
                              </span>
                            ) : matchingBankCount > 0 ? (
                              `${matchingBankCount} soal di Bank`
                            ) : (
                              'Template siap pakai'
                            )}
                          </span>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {linkedSession && (
                              <button
                                type="button"
                                onClick={() => setSelectedToken(linkedSession.token)}
                                className="sg-btn-secondary h-7 px-2.5 text-[11px] font-semibold whitespace-nowrap"
                              >
                                Lihat Sesi
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleLaunchAssessmentAsExam(item)}
                              className="sg-glass-teal inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11px] font-semibold text-white whitespace-nowrap"
                            >
                              <Play className="h-3 w-3" strokeWidth={2} />
                              <span>{linkedSession ? 'Ujikan Lagi' : 'Ujikan Online'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            )}
          </section>

          <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
          {/* Session List Sidebar */}
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <p className="text-[12.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                Daftar Sesi Ujian ({sessions.length})
              </p>
              <span className="truncate max-w-[160px] text-[11px] text-[#587078] dark:text-[#98AEB6]">
                {user.email}
              </span>
            </div>

            {sessions.length === 0 ? (
              <div className="sg-glass-card rounded-[16px] p-5 text-center">
                <p className="text-[13px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Belum ada sesi ujian
                </p>
                <p className="mt-1 text-[12px] text-[#587078] dark:text-[#98AEB6]">
                  Klik &ldquo;Buat Ujian Baru&rdquo; untuk membuat token pertama dan mencoba pintu siswa.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {sessions.map((s) => {
                  const selected = s.token === selectedToken;
                  return (
                    <div
                      key={s.token}
                      onClick={() => setSelectedToken(s.token)}
                      className={`cursor-pointer rounded-[16px] border p-3.5 transition-all ${
                        selected
                          ? 'border-[var(--acc)] bg-white shadow-md dark:border-[#4FD5F4] dark:bg-[#1A2F38]'
                          : 'border-slate-200/90 bg-white/95 hover:border-[var(--acc)]/40 dark:border-white/10 dark:bg-[#16242C]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded-md bg-[var(--acc)]/14 px-2 py-0.5 font-mono text-[12px] font-bold text-[#0B5962] dark:bg-[var(--acc-dark)]/20 dark:text-[#7CE0EA]">
                              <KeyRound className="h-3 w-3" strokeWidth={2} />
                              {s.token}
                            </span>
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold ${
                                s.isActive
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300'
                                  : 'bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                              }`}
                            >
                              {s.isActive ? 'Dibuka' : 'Ditutup'}
                            </span>
                          </div>
                          <p className="mt-1.5 truncate text-[13.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                            {s.title}
                          </p>
                          <p className="text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
                            {s.className} · {s.subject} · {s.questions.length} soal
                          </p>
                        </div>
                      </div>

                      <div
                        className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-200/80 pt-2.5 dark:border-white/10"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => setQrModalSession(s)}
                          className="sg-btn-soft inline-flex h-7 items-center gap-1 px-2.5 text-[11px] font-semibold"
                        >
                          <QrCode className="h-3 w-3" strokeWidth={1.9} />
                          <span>QR &amp; Tautan</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleActive(s)}
                          className="sg-btn-secondary h-7 px-2.5 text-[11px] font-semibold"
                        >
                          {s.isActive ? 'Tutup' : 'Buka'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteSession(s)}
                          aria-label={`Hapus sesi ${s.token}`}
                          className="ml-auto inline-flex h-7 w-7 items-center justify-center rounded-full text-rose-600 transition-all hover:bg-rose-500/12 dark:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={1.8} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Live Submissions Panel */}
          <section className="sg-glass overflow-hidden rounded-[20px]">
            {!activeSession ? (
              <div className="flex h-full min-h-[280px] flex-col items-center justify-center p-8 text-center">
                <Users className="h-8 w-8 text-[#94A8B0]" strokeWidth={1.6} />
                <p className="mt-2 text-[13.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Pilih atau buat sesi ujian untuk memantau jawaban siswa secara realtime
                </p>
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--acc)]/12 px-5 py-4 dark:border-white/10">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-[15px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                        {activeSession.title}
                      </h3>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/14 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700 dark:bg-emerald-400/20 dark:text-emerald-300">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Live
                      </span>
                    </div>
                    <p className="mt-0.5 text-[12px] text-[#587078] dark:text-[#98AEB6]">
                      Token <strong className="font-mono text-[#0B5962] dark:text-[#7CE0EA]">{activeSession.token}</strong> ·{' '}
                      {submissions.length} dari {activeSession.roster.length} murid sudah mengumpulkan · KKTP {activeSession.kktp}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setOnlySyncApproved((prev) => !prev)}
                      className="sg-btn-secondary inline-flex h-8 items-center gap-1.5 px-3 text-[11.5px] font-semibold"
                    >
                      <span>
                        {onlySyncApproved ? 'Kirim: Nilai Disahkan' : 'Kirim: Semua Skor'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAutoSyncEnabled((prev) => !prev)}
                      className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[11.5px] font-semibold transition-colors ${
                        autoSyncEnabled
                          ? 'sg-btn-soft'
                          : 'sg-btn-secondary opacity-80'
                      }`}
                    >
                      <span>{autoSyncEnabled ? 'Auto-sinkron: Aktif' : 'Auto-sinkron: Nonaktif'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={
                        gradingBusy ||
                        computedSubmissions.length === 0 ||
                        computedSubmissions.every((s) => s.approvalStatus === 'approved')
                      }
                      onClick={() => void handleGradeAll()}
                      className="sg-btn-success inline-flex h-8 items-center gap-1.5 px-3 text-[11.5px] font-semibold disabled:opacity-45"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.9} />
                      <span>{gradingBusy ? 'Mengesahkan...' : 'Hitung & Sahkan Semua'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={syncingGrades || computedSubmissions.length === 0}
                      onClick={() => void handleSyncToDaftarNilai()}
                      className="sg-glass-teal inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[11.5px] font-semibold text-white disabled:opacity-45"
                    >
                      <span>{syncingGrades ? 'Menyinkronkan...' : 'Sinkron ke Daftar Nilai'}</span>
                    </button>
                  </div>
                </div>

                {/* Live Monitoring KPI Strip */}
                <div className="grid grid-cols-2 gap-3 border-b border-[var(--acc)]/10 px-5 py-3.5 sm:grid-cols-4 dark:border-white/10">
                  <div>
                    <p className="text-[11px] font-medium text-[#587078] dark:text-[#98AEB6]">Peserta</p>
                    <p className="font-mono text-[17px] font-bold text-[#1B2B31] dark:text-[#EAF2F4] tabular-nums">
                      {monitorStats.total}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-[#587078] dark:text-[#98AEB6]">Sedang Mengerjakan</p>
                    <p className="font-mono text-[17px] font-bold text-indigo-700 dark:text-indigo-300 tabular-nums">
                      {monitorStats.inProgress}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-[#587078] dark:text-[#98AEB6]">Kumpul / Disahkan</p>
                    <p className="font-mono text-[17px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                      {monitorStats.submitted} / {monitorStats.approved}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-[#587078] dark:text-[#98AEB6]">Rata-rata · Maks Poin</p>
                    <p className="font-mono text-[17px] font-bold text-[#0B5962] dark:text-[#7CE0EA] tabular-nums">
                      {monitorStats.avg !== null ? monitorStats.avg : '—'} · {maxSessionPoints}p
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="sg-table-grid w-full min-w-[760px] text-[12.5px]">
                    <thead>
                      <tr>
                        <th className="w-12 px-2.5 py-2.5 text-center">No</th>
                        <th className="px-3.5 py-2.5 text-left">Nama Murid</th>
                        <th className="w-40 px-2.5 py-2.5 text-left">Progres Live</th>
                        <th className="w-24 px-2 py-2.5 text-center">Poin</th>
                        <th className="w-20 px-2 py-2.5 text-center">Nilai</th>
                        <th className="w-32 px-2 py-2.5 text-center">Pengesahan</th>
                        <th className="w-44 px-2.5 py-2.5 text-center">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rosterMonitorRows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="px-6 py-10 text-center text-[13px] text-[#587078] dark:text-[#98AEB6]"
                          >
                            Belum ada peserta pada kelas ini.
                          </td>
                        </tr>
                      ) : (
                        rosterMonitorRows.map((row, idx) => {
                          const totalQ = activeSession.questions.length || 1;
                          const pct = row.comp
                            ? 100
                            : row.prog
                              ? Math.round((row.prog.answeredCount / Math.max(1, row.prog.totalQuestions)) * 100)
                              : 0;
                          const appStatus = row.comp?.approvalStatus;
                          return (
                            <tr key={row.student.id}>
                              <td className="px-2.5 py-2 text-center font-mono text-[12px] text-[#587078] dark:text-[#98AEB6] tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="px-3.5 py-2 font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                                {row.student.name}
                              </td>
                              <td className="px-2.5 py-2">
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between text-[11px]">
                                    <span
                                      className={`font-semibold ${
                                        row.state === 'graded' || row.state === 'submitted'
                                          ? 'text-emerald-700 dark:text-emerald-300'
                                          : row.state === 'in_progress'
                                            ? 'text-indigo-700 dark:text-indigo-300'
                                            : 'text-[#6B838B] dark:text-[#8DA4AC]'
                                      }`}
                                    >
                                      {row.state === 'graded'
                                        ? 'Dinilai'
                                        : row.state === 'submitted'
                                          ? 'Terkirim'
                                          : row.state === 'in_progress'
                                            ? 'Mengerjakan'
                                            : 'Belum masuk'}
                                    </span>
                                    <span className="font-mono text-[#587078] dark:text-[#98AEB6] tabular-nums">
                                      {row.comp
                                        ? `${totalQ}/${totalQ}`
                                        : row.prog
                                          ? `${row.prog.answeredCount}/${row.prog.totalQuestions}`
                                          : `0/${totalQ}`}
                                    </span>
                                  </div>
                                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                                    <div
                                      className={`h-full rounded-full transition-all ${
                                        row.state === 'graded' || row.state === 'submitted'
                                          ? 'bg-emerald-500'
                                          : row.state === 'in_progress'
                                            ? 'bg-indigo-500'
                                            : 'bg-transparent'
                                      }`}
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                </div>
                              </td>
                              <td className="px-2 py-2 text-center font-mono text-[12px] tabular-nums">
                                {row.comp?.earnedPoints !== null && row.comp?.earnedPoints !== undefined
                                  ? `${row.comp.earnedPoints}/${row.comp.maxPoints}`
                                  : '—'}
                              </td>
                              <td className="px-2 py-2 text-center">
                                <span
                                  className={`font-mono text-[13px] font-bold tabular-nums ${
                                    row.comp?.score === null || row.comp?.score === undefined
                                      ? 'text-[#7A9098]'
                                      : row.comp.passed
                                        ? 'text-[#0B5962] dark:text-[#7CE0EA]'
                                        : 'text-rose-700 dark:text-rose-300'
                                  }`}
                                >
                                  {row.comp?.score !== null && row.comp?.score !== undefined
                                    ? row.comp.score
                                    : '—'}
                                </span>
                              </td>
                              <td className="px-2 py-2 text-center">
                                {!row.comp ? (
                                  <span className="text-[11.5px] text-[#587078]">—</span>
                                ) : appStatus === 'approved' ? (
                                  <span className="text-[11.5px] font-bold text-emerald-700 dark:text-emerald-300">
                                    Disahkan
                                  </span>
                                ) : appStatus === 'reviewed' ? (
                                  <span className="text-[11.5px] font-semibold text-sky-700 dark:text-sky-300">
                                    Draf Koreksi
                                  </span>
                                ) : (
                                  <span className="text-[11.5px] font-semibold text-indigo-700 dark:text-indigo-300">
                                    Perlu Koreksi
                                  </span>
                                )}
                              </td>
                              <td className="px-2.5 py-2 text-center">
                                {row.comp ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => openCorrectionModal(row.comp!.sub)}
                                      className="sg-btn-soft inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0"
                                    >
                                      <Eye className="h-3 w-3" strokeWidth={1.85} />
                                      <span>
                                        {appStatus === 'approved' ? 'Tinjau' : 'Koreksi & Sahkan'}
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      title="Reset percobaan siswa"
                                      onClick={() =>
                                        void resetStudentAttempt(
                                          activeSession.token,
                                          row.student.id
                                        ).then(() =>
                                          flashNotice(
                                            `Percobaan ${row.student.name} direset agar bisa mengulang.`
                                          )
                                        )
                                      }
                                      className="sg-btn-danger inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0"
                                    >
                                      <RotateCcw className="h-3 w-3" strokeWidth={1.85} />
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-[11px] text-[#8DA4AC]">Menunggu</span>
                                )}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                {computedSubmissions.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--acc)]/10 px-5 py-3 text-[12px] text-[#587078] dark:border-white/10 dark:text-[#98AEB6]">
                    <span>
                      {autoSyncStatus ? (
                        <strong className="font-semibold text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">
                          {autoSyncStatus}.{' '}
                        </strong>
                      ) : null}
                      Nilai yang disahkan masuk ke kolom <strong>{activeSession.kind === 'SAS' ? 'SAS' : activeSession.shLabel}</strong> pada {activeSession.className} · {activeSession.subject}.
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate('daftar-nilai')}
                      className="font-semibold text-[var(--acc)] hover:underline dark:text-[var(--acc-ink-dark)]"
                    >
                      Buka Daftar Nilai →
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
          </div>
          </div>
          )}
        </div>
      )}

      {/* Point-Based Teacher Correction & Ratification Modal */}
      {reviewSubmission && activeSession && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5">
          <div
            className="sg-modal-backdrop absolute inset-0"
            onClick={() => !savingCorrection && setReviewSubmission(null)}
          />
          <div className="sg-glass-modal relative z-10 flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-[22px]">
            <div className="flex items-center justify-between border-b border-[var(--acc)]/12 px-5 py-4 dark:border-white/10">
              <div>
                <h3 className="text-[15.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Koreksi Poin &amp; Pengesahan Guru — {reviewSubmission.studentName}
                </h3>
                <p className="text-[12px] text-[#587078] dark:text-[#98AEB6]">
                  {activeSession.title} · Token {activeSession.token} · Anda dapat menyesuaikan poin per soal sebelum mengesahkan nilai.
                </p>
              </div>
              <button
                type="button"
                disabled={savingCorrection}
                onClick={() => setReviewSubmission(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-[#587078] dark:border-white/12 dark:bg-white/10 dark:text-[#EAF2F4]"
              >
                <X className="h-4 w-4" strokeWidth={1.85} />
              </button>
            </div>

            {(() => {
              const liveTotalPts = draftQuestionPoints.reduce(
                (sum, p) => sum + (Number(p) || 0),
                0
              );
              const safeMaxPts = Math.max(1, maxSessionPoints);
              const liveFinalScore = Math.max(
                0,
                Math.min(100, Math.round((liveTotalPts / safeMaxPts) * 100))
              );
              return (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--acc)]/10 bg-[var(--acc)]/[0.07] px-5 py-2.5 text-[12px] dark:border-white/10 dark:bg-[var(--acc-dark)]/12">
                    <div className="flex items-center gap-3 tabular-nums">
                      <span>
                        Total Poin:{' '}
                        <strong className="font-mono text-[#0B5962] dark:text-[#7CE0EA]">
                          {liveTotalPts} / {safeMaxPts}
                        </strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Nilai Akhir:{' '}
                        <strong
                          className={`font-mono text-[14px] ${
                            liveFinalScore >= activeSession.kktp
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {liveFinalScore}
                        </strong>{' '}
                        (KKTP {activeSession.kktp})
                      </span>
                    </div>
                    <span className="font-semibold text-[#456069] dark:text-[#A4B9C1]">
                      Status:{' '}
                      {reviewSubmission.approvalStatus === 'approved'
                        ? 'Sudah Disahkan'
                        : reviewSubmission.approvalStatus === 'reviewed'
                          ? 'Draf Koreksi'
                          : 'Belum Disahkan'}
                    </span>
                  </div>

                  <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
                    {activeSession.questions.map((q, idx) => {
                      const chosen = reviewSubmission.answers[idx] ?? -1;
                      const key = answerKey ? answerKey[idx] : undefined;
                      const correct = key !== undefined && chosen === key;
                      const maxWeight = getQuestionPointWeight(q);
                      const givenPts = draftQuestionPoints[idx] ?? 0;

                      return (
                        <div
                          key={q.id}
                          className={`rounded-[14px] border p-3.5 ${
                            key === undefined
                              ? 'border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.04]'
                              : correct
                                ? 'border-emerald-500/35 bg-emerald-50/70 dark:border-emerald-400/30 dark:bg-emerald-500/10'
                                : 'border-rose-500/35 bg-rose-50/70 dark:border-rose-400/30 dark:bg-rose-500/10'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <p className="flex-1 text-[13px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                              {idx + 1}. {q.prompt}
                            </p>
                            <div className="flex shrink-0 items-center gap-2">
                              <span
                                className={`text-[11px] font-bold ${
                                  correct
                                    ? 'text-emerald-700 dark:text-emerald-300'
                                    : 'text-rose-700 dark:text-rose-300'
                                }`}
                              >
                                {correct ? 'Benar' : 'Salah'}
                              </span>
                              <label className="flex items-center gap-1 rounded-lg border border-slate-300/80 bg-white px-2 py-0.5 text-[11px] font-semibold text-[#1B2B31] dark:border-white/15 dark:bg-[#162730] dark:text-[#EAF2F4]">
                                <span>Poin:</span>
                                <input
                                  type="number"
                                  min={0}
                                  max={Math.max(100, maxWeight)}
                                  value={givenPts}
                                  onChange={(e) => {
                                    const val = Math.max(
                                      0,
                                      Math.min(Math.max(100, maxWeight), Number(e.target.value) || 0)
                                    );
                                    setDraftQuestionPoints((prev) => {
                                      const next = [...prev];
                                      next[idx] = val;
                                      return next;
                                    });
                                  }}
                                  className="w-12 bg-transparent text-center font-mono text-[12px] font-bold focus:outline-none"
                                />
                                <span className="text-[#6B838B]">/{maxWeight}</span>
                              </label>
                            </div>
                          </div>
                          <div className="mt-2 grid gap-1 text-[12px] text-[#456069] dark:text-[#B4C8CE]">
                            <p>
                              Jawaban siswa:{' '}
                              <strong className="text-[#1B2B31] dark:text-[#EAF2F4]">
                                {chosen >= 0 && chosen <= 3
                                  ? `${OPTION_LETTERS[chosen]}. ${q.options[chosen]}`
                                  : 'Tidak dijawab'}
                              </strong>
                            </p>
                            {key !== undefined && (
                              <p>
                                Kunci benar:{' '}
                                <strong className="text-emerald-700 dark:text-emerald-300">
                                  {OPTION_LETTERS[key]}. {q.options[key]}
                                </strong>
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    <div className="space-y-1 pt-1">
                      <label className="text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                        Catatan Koreksi Guru (Opsional)
                      </label>
                      <input
                        type="text"
                        value={draftTeacherNote}
                        onChange={(e) => setDraftTeacherNote(e.target.value)}
                        placeholder="Contoh: Tambahan poin pertimbangan soal no. 3 atau catatan pembinaan."
                        className="sg-input h-9 w-full rounded-[10px] px-3 text-[12.5px]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--acc)]/12 px-5 py-3 dark:border-white/10">
                    <button
                      type="button"
                      disabled={savingCorrection}
                      onClick={() => setReviewSubmission(null)}
                      className="sg-btn-secondary h-9 px-4 text-[12.5px] font-semibold"
                    >
                      Batal
                    </button>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={savingCorrection}
                        onClick={() => void handleSaveCorrection('reviewed')}
                        className="sg-btn-soft h-9 px-4 text-[12.5px] font-semibold disabled:opacity-50"
                      >
                        Simpan Koreksi (Draf)
                      </button>
                      <button
                        type="button"
                        disabled={savingCorrection}
                        onClick={() => void handleSaveCorrection('approved')}
                        className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-5 text-[12.5px] font-bold text-white disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} />
                        <span>{savingCorrection ? 'Menyimpan...' : 'Sahkan Nilai'}</span>
                      </button>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* QR & Share Modal */}
      {qrModalSession && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div
            className="sg-modal-backdrop absolute inset-0"
            onClick={() => setQrModalSession(null)}
          />
          <div className="sg-glass-modal relative z-10 w-full max-w-md rounded-[24px] p-5 text-center sm:p-6">
            <button
              type="button"
              onClick={() => setQrModalSession(null)}
              aria-label="Tutup"
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-[#587078] dark:border-white/12 dark:bg-white/10 dark:text-[#EAF2F4]"
            >
              <X className="h-4 w-4" strokeWidth={1.85} />
            </button>

            <h3 className="text-[16px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
              Tautan &amp; Kode QR Siswa
            </h3>
            <p className="mt-1 text-[12px] text-[#587078] dark:text-[#98AEB6]">
              {qrModalSession.title} · {qrModalSession.className}
            </p>

            <div className="mx-auto mt-4 inline-flex rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <QRCodeSVG
                value={buildStudentExamUrl(qrModalSession.token)}
                size={180}
                fgColor="#0B5962"
              />
            </div>

            <div className="mt-4 rounded-xl bg-sky-50 px-4 py-2.5 dark:bg-[#162B34]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#587078] dark:text-[#98AEB6]">
                Token Ujian
              </p>
              <p className="font-mono text-[24px] font-extrabold tracking-[0.16em] text-[#0B5962] dark:text-[#7CE0EA]">
                {qrModalSession.token}
              </p>
            </div>

            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopy('token', qrModalSession.token)}
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--acc)]/25 bg-white px-4 text-[12.5px] font-semibold text-[#0B5962] hover:bg-slate-50 dark:border-white/14 dark:bg-white/10 dark:text-[#EAF2F4]"
              >
                <Copy className="h-3.5 w-3.5" strokeWidth={1.85} />
                <span>{copiedKey === 'token' ? 'Token Disalin' : 'Salin Token'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  void handleCopy('url', buildStudentExamUrl(qrModalSession.token))
                }
                className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-white"
              >
                <Copy className="h-3.5 w-3.5" strokeWidth={1.85} />
                <span>{copiedKey === 'url' ? 'Tautan Disalin' : 'Salin Tautan Siswa'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Exam Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5">
          <div
            className="sg-modal-backdrop absolute inset-0"
            onClick={() => !savingExam && setCreateOpen(false)}
          />
          <div className="sg-glass-modal relative z-10 flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-[22px]">
            <div className="flex items-center justify-between border-b border-[var(--acc)]/12 px-5 py-4 dark:border-white/10">
              <div>
                <h3 className="text-[16px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Buat Sesi Ujian Online Baru
                </h3>
                <p className="text-[12px] text-[#587078] dark:text-[#98AEB6]">
                  Daftar nama murid dari kelas terpilih otomatis dipasang ke pintu siswa.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-[#587078] dark:border-white/12 dark:bg-white/10 dark:text-[#EAF2F4]"
              >
                <X className="h-4 w-4" strokeWidth={1.85} />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Judul Ujian
                  </label>
                  <input
                    type="text"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    className="sg-input h-9 w-full rounded-[10px] px-3 text-[13px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                    Token Ujian (4–12 huruf/angka)
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={formToken}
                      onChange={(e) => setFormToken(sanitizeToken(e.target.value))}
                      className="sg-input h-9 flex-1 rounded-[10px] px-3 font-mono text-[13px] font-bold uppercase"
                    />
                    <button
                      type="button"
                      onClick={() => setFormToken(generateExamToken(formSubject, formClass))}
                      className="sg-btn-soft h-9 px-3.5 text-[11.5px] font-semibold"
                    >
                      Acak
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold">Kelas</label>
                  <select
                    value={formClass}
                    onChange={(e) => setFormClass(e.target.value)}
                    className="sg-input h-9 w-full rounded-[10px] px-2.5 text-[12.5px]"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold">Mata Pelajaran</label>
                  <select
                    value={formSubject}
                    onChange={(e) => {
                      const nextSub = e.target.value;
                      setFormSubject(nextSub);
                      setFormKktp(getSubjectKktp(nextSub, subjects));
                    }}
                    className="sg-input h-9 w-full rounded-[10px] px-2.5 text-[12.5px]"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.name}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold">Semester</label>
                  <select
                    value={formSemester}
                    onChange={(e) => setFormSemester(e.target.value as 'Ganjil' | 'Genap')}
                    className="sg-input h-9 w-full rounded-[10px] px-2.5 text-[12.5px]"
                  >
                    <option value="Ganjil">Ganjil</option>
                    <option value="Genap">Genap</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold">Jenis</label>
                  <select
                    value={formKind}
                    onChange={(e) => setFormKind(e.target.value as ExamKind)}
                    className="sg-input h-9 w-full rounded-[10px] px-2.5 text-[12.5px]"
                  >
                    <option value="SH">Sumatif Harian</option>
                    <option value="SAS">SAS</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                {formKind === 'SH' && (
                  <div className="space-y-1">
                    <label className="text-[12px] font-semibold">Kolom Daftar Nilai</label>
                    <input
                      type="text"
                      value={formShLabel}
                      onChange={(e) => setFormShLabel(e.target.value)}
                      placeholder="SH 1"
                      className="sg-input h-9 w-full rounded-[10px] px-3 text-[12.5px]"
                    />
                  </div>
                )}
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold">Label TP</label>
                  <input
                    type="text"
                    value={formTpLabel}
                    onChange={(e) => setFormTpLabel(e.target.value)}
                    placeholder="TP 1"
                    className="sg-input h-9 w-full rounded-[10px] px-3 text-[12.5px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold">KKTP ({formSubject})</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={formKktp}
                    onChange={(e) => setFormKktp(Number(e.target.value) || 75)}
                    className="sg-input h-9 w-full rounded-[10px] px-3 font-mono text-[12.5px]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[12px] font-semibold">Durasi (menit)</label>
                  <input
                    type="number"
                    min={5}
                    max={180}
                    value={formDuration}
                    onChange={(e) => setFormDuration(Number(e.target.value) || 30)}
                    className="sg-input h-9 w-full rounded-[10px] px-3 font-mono text-[12.5px]"
                  />
                </div>
              </div>

              {/* Questions Builder */}
              <div className="space-y-3 border-t border-[var(--acc)]/12 pt-4 dark:border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-[13px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                      Soal Pilihan Ganda ({formQuestions.length}) · Total {formTotalPoints} Poin
                    </p>
                    <p className="text-[11px] text-[#587078] dark:text-[#98AEB6]">
                      Nilai murid dihitung otomatis dari poin per butir lalu diskalakan ke 0–100.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPdfImportOpen(true)}
                      className="sg-btn-import inline-flex h-8 items-center gap-1 px-3 text-[11.5px] font-semibold"
                    >
                      <FileUp className="h-3 w-3" strokeWidth={1.85} />
                      <span>Impor PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleBalanceFormPoints}
                      className="sg-btn-soft inline-flex h-8 items-center gap-1 px-3 text-[11.5px] font-semibold"
                    >
                      <Scale className="h-3 w-3" strokeWidth={1.85} />
                      <span>Seimbangkan 100 Poin</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormQuestions(makeSampleQuestions(formSubject))}
                      className="sg-btn-soft inline-flex h-8 items-center gap-1 px-3 text-[11.5px] font-semibold"
                    >
                      <Wand2 className="h-3 w-3" />
                      <span>Isi 3 Contoh Soal</span>
                    </button>
                    <button
                      type="button"
                      onClick={addQuestion}
                      className="sg-btn-soft inline-flex h-8 items-center gap-1 px-3 text-[11.5px] font-semibold"
                    >
                      <Plus className="h-3 w-3" strokeWidth={2} />
                      <span>Tambah Soal</span>
                    </button>
                  </div>
                </div>

                {formQuestions.map((q, qIdx) => (
                  <div
                    key={q.id}
                    className="space-y-2.5 rounded-[14px] border border-slate-200 bg-slate-50/90 p-3.5 dark:border-white/10 dark:bg-[#172830]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-bold text-[#0B5962] dark:text-[#7CE0EA]">
                        Soal {qIdx + 1}
                      </span>
                      <div className="flex items-center gap-2">
                        <label className="flex items-center gap-1 text-[11.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                          <span>Poin:</span>
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={getQuestionPointWeight(q)}
                            onChange={(e) => {
                              const pts = Math.max(1, Math.min(100, Number(e.target.value) || 1));
                              setFormQuestions((prev) =>
                                prev.map((item) =>
                                  item.id === q.id ? { ...item, points: pts } : item
                                )
                              );
                            }}
                            className="sg-input h-7 w-14 rounded-md px-1.5 text-center font-mono text-[11.5px] font-bold"
                          />
                        </label>
                        {formQuestions.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setFormQuestions((prev) => prev.filter((item) => item.id !== q.id))
                            }
                            className="text-[11px] font-semibold text-rose-600 hover:underline dark:text-rose-300"
                          >
                            Hapus
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={q.prompt}
                      onChange={(e) =>
                        setFormQuestions((prev) =>
                          prev.map((item) =>
                            item.id === q.id ? { ...item, prompt: e.target.value } : item
                          )
                        )
                      }
                      placeholder="Tuliskan pertanyaan di sini..."
                      className="sg-input h-9 w-full rounded-[9px] px-3 text-[12.5px]"
                    />
                    <div className="grid gap-2 sm:grid-cols-2">
                      {q.options.map((opt, oIdx) => (
                        <label
                          key={oIdx}
                          className={`flex items-center gap-2 rounded-[9px] border px-2.5 py-1.5 ${
                            q.correctIndex === oIdx
                              ? 'border-emerald-500 bg-emerald-50 dark:border-emerald-400/60 dark:bg-emerald-500/14'
                              : 'border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.04]'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`key-${q.id}`}
                            checked={q.correctIndex === oIdx}
                            onChange={() =>
                              setFormQuestions((prev) =>
                                prev.map((item) =>
                                  item.id === q.id
                                    ? { ...item, correctIndex: oIdx }
                                    : item
                                )
                              )
                            }
                            className="accent-emerald-600"
                          />
                          <span className="font-mono text-[11.5px] font-bold">
                            {OPTION_LETTERS[oIdx]}
                          </span>
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) =>
                              setFormQuestions((prev) =>
                                prev.map((item) => {
                                  if (item.id !== q.id) return item;
                                  const nextOpts = [...item.options] as [
                                    string,
                                    string,
                                    string,
                                    string,
                                  ];
                                  nextOpts[oIdx] = e.target.value;
                                  return { ...item, options: nextOpts };
                                })
                              )
                            }
                            placeholder={`Pilihan ${OPTION_LETTERS[oIdx]}`}
                            className="sg-bare-input h-7 flex-1 bg-transparent text-[12px]"
                          />
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--acc)]/12 px-5 py-3.5 dark:border-white/10">
              <p className="text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
                Pilih lingkaran hijau pada opsi untuk menentukan kunci jawaban (disimpan privat).
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={savingExam}
                  onClick={() => setCreateOpen(false)}
                  className="sg-btn-secondary h-9 px-4 text-[12.5px] font-semibold"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={savingExam}
                  onClick={() => void handleCreateExam()}
                  className="sg-glass-teal h-9 rounded-full px-5 text-[12.5px] font-bold text-white disabled:opacity-50"
                >
                  {savingExam ? 'Menyimpan...' : 'Aktifkan Token Ujian'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* PDF Question Import directly inside Create Exam */}
      <PdfQuestionImportModal
        open={pdfImportOpen}
        onClose={() => setPdfImportOpen(false)}
        classes={classes}
        subjects={subjects}
        defaultClass={formClass}
        defaultSubject={formSubject}
        primaryActionLabel="Masukkan ke Ujian CBT"
        onConfirmPrimary={handleApplyPdfQuestionsToExam}
      />
    </div>
  );
}
