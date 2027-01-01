import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flag,
  KeyRound,
  Send,
  UserCheck,
} from './icons/SolarIconFamily';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchActiveExamByToken,
  reportStudentLiveProgress,
  sanitizeToken,
  submitStudentExamAnswers,
} from '../services/examService';
import { ExamSessionDoc } from '../types/exam';
import { AppIcon } from './AppIcon';

type Stage = 'join' | 'exam' | 'done';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function StudentExamPortal() {
  const initialToken = useMemo(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return sanitizeToken(params.get('token') || '');
    } catch {
      return '';
    }
  }, []);

  const [stage, setStage] = useState<Stage>('join');
  const [tokenInput, setTokenInput] = useState<string>(initialToken);
  const [loadingToken, setLoadingToken] = useState<boolean>(false);
  const [session, setSession] = useState<ExamSessionDoc | null>(null);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [flagged, setFlagged] = useState<number[]>([]);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [confirmOpen, setConfirmOpen] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [submittedAtText, setSubmittedAtText] = useState<string>('');
  const autoSubmittedRef = useRef<boolean>(false);

  // Auto-load session if QR link already included a valid token
  useEffect(() => {
    if (initialToken.length >= 4) {
      void handleLookupToken(initialToken);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Countdown timer during exam (local display only)
  useEffect(() => {
    if (stage !== 'exam' || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [stage, secondsLeft]);

  const handleLookupToken = async (overrideToken?: string) => {
    const clean = sanitizeToken(overrideToken ?? tokenInput);
    setTokenInput(clean);
    if (clean.length < 4) {
      setErrorMsg('Masukkan token ujian minimal 4 huruf atau angka.');
      return;
    }

    setLoadingToken(true);
    setErrorMsg(null);
    try {
      const loaded = await fetchActiveExamByToken(clean);
      setSession(loaded);
      setSelectedStudentId('');
    } catch (err) {
      setSession(null);
      setErrorMsg(
        err instanceof Error ? err.message : 'Token tidak ditemukan atau belum aktif.'
      );
    } finally {
      setLoadingToken(false);
    }
  };

  const selectedStudent = useMemo(() => {
    if (!session || !selectedStudentId) return null;
    return session.roster.find((r) => r.id === selectedStudentId) || null;
  }, [session, selectedStudentId]);

  const handleStartExam = () => {
    if (!session) return;
    if (!selectedStudent) {
      setErrorMsg('Silakan pilih nama kamu terlebih dahulu.');
      return;
    }
    setErrorMsg(null);
    setAnswers(new Array(session.questions.length).fill(-1));
    setFlagged([]);
    autoSubmittedRef.current = false;
    setCurrentIdx(0);
    setSecondsLeft(session.durationMinutes * 60);
    setStage('exam');
    void reportStudentLiveProgress({
      token: session.token,
      studentId: selectedStudent.id,
      studentName: selectedStudent.name,
      answeredCount: 0,
      flaggedCount: 0,
      totalQuestions: session.questions.length,
      currentIndex: 0,
      status: 'in_progress',
    });
  };

  const answeredCount = useMemo(
    () => answers.filter((a) => a >= 0 && a <= 3).length,
    [answers]
  );

  // Debounced live progress ping to teacher monitoring dashboard
  useEffect(() => {
    if (stage !== 'exam' || !session || !selectedStudent) return;
    const timer = window.setTimeout(() => {
      void reportStudentLiveProgress({
        token: session.token,
        studentId: selectedStudent.id,
        studentName: selectedStudent.name,
        answeredCount,
        flaggedCount: flagged.length,
        totalQuestions: session.questions.length,
        currentIndex: currentIdx,
        status: 'in_progress',
      });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [stage, session, selectedStudent, answeredCount, flagged.length, currentIdx]);

  // Auto-submit when timer hits zero
  useEffect(() => {
    if (stage === 'exam' && secondsLeft === 0 && session && selectedStudent && !submitting && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      void handleSubmitExam();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, secondsLeft]);

  const handleSelectOption = (optionIdx: number) => {
    setAnswers((prev) => {
      const next = [...prev];
      next[currentIdx] = optionIdx;
      return next;
    });
  };

  const handleToggleFlag = () => {
    setFlagged((prev) =>
      prev.includes(currentIdx)
        ? prev.filter((i) => i !== currentIdx)
        : [...prev, currentIdx]
    );
  };

  const handleSubmitExam = async () => {
    if (!session || !selectedStudent || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await submitStudentExamAnswers({
        token: session.token,
        studentId: selectedStudent.id,
        studentName: selectedStudent.name,
        answers,
      });
      void reportStudentLiveProgress({
        token: session.token,
        studentId: selectedStudent.id,
        studentName: selectedStudent.name,
        answeredCount,
        flaggedCount: flagged.length,
        totalQuestions: session.questions.length,
        currentIndex: currentIdx,
        status: 'submitted',
      });
      setSubmittedAtText(
        new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        })
      );
      setConfirmOpen(false);
      setStage('done');
    } catch (err) {
      setConfirmOpen(false);
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal mengirim jawaban. Coba lagi.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const currentQuestion = session?.questions[currentIdx];

  return (
    <div className="sg-ambient-bg min-h-dvh px-4 py-6 sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-2xl space-y-5">
        {/* Clean Minimal Student Header */}
        <header className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <AppIcon size="md" />
            <div>
              <p className="text-[14px] font-bold tracking-[-0.01em] text-[#1B2B31] dark:text-[#EAF2F4]">
                Ruang Ujian Siswa
              </p>
              <p className="text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
                Sahabat Guru · Asesmen Sumatif Online
              </p>
            </div>
          </div>

          {stage === 'exam' && session && (
            <div
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-[13px] font-bold shadow-sm ${
                secondsLeft <= 120
                  ? 'bg-rose-600 text-white'
                  : 'bg-white text-[#0B5962] border border-[var(--acc)]/20 dark:bg-[#172830] dark:text-[#7CE0EA] dark:border-white/15'
              }`}
            >
              <Clock className="h-3.5 w-3.5" strokeWidth={2} />
              <span>{formatClock(secondsLeft)}</span>
            </div>
          )}
        </header>

        {/* STAGE 1: TOKEN & NAME PICKER */}
        {stage === 'join' && (
          <main className="sg-glass-card rounded-[24px] p-5 sm:p-7">
            <div className="space-y-1">
              <h1 className="text-[20px] font-bold tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
                Masuk Sesi Ujian
              </h1>
              <p className="text-[13px] text-[#587078] dark:text-[#98AEB6]">
                Masukkan token ujian dari gurumu, lalu pilih namamu untuk mulai mengerjakan.
              </p>
            </div>

            <div className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="student-token-input"
                  className="block text-[12.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]"
                >
                  Token Ujian
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <KeyRound
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--acc)] dark:text-[var(--acc-ink-dark)]"
                      strokeWidth={1.85}
                    />
                    <input
                      id="student-token-input"
                      type="text"
                      value={tokenInput}
                      onChange={(e) => {
                        setTokenInput(sanitizeToken(e.target.value));
                        setErrorMsg(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handleLookupToken();
                      }}
                      placeholder="Contoh: MTK5A"
                      autoComplete="off"
                      className="sg-input h-12 w-full rounded-[13px] pl-10 pr-4 font-mono text-[16px] font-bold tracking-[0.12em] uppercase"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={loadingToken}
                    onClick={() => void handleLookupToken()}
                    className="sg-glass-teal h-12 shrink-0 rounded-full px-5 text-[13.5px] font-semibold text-white disabled:opacity-55"
                  >
                    {loadingToken ? 'Mencari...' : 'Cek Token'}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <div className="flex items-start gap-2 rounded-[12px] border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:text-rose-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.85} />
                  <span>{errorMsg}</span>
                </div>
              )}

              {session && (
                <div className="space-y-4 rounded-[18px] border border-[var(--acc)]/20 bg-sky-50/90 p-4 dark:border-[var(--acc-dark)]/30 dark:bg-[#162B34]">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-[var(--acc)] px-2 py-0.5 text-[11px] font-bold text-white">
                        {session.kind === 'SAS' ? 'SAS' : session.shLabel || 'SH'}
                      </span>
                      <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-[#334A52] dark:bg-white/10 dark:text-[#C8DCE2]">
                        {session.className}
                      </span>
                      <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-[#334A52] dark:bg-white/10 dark:text-[#C8DCE2]">
                        {session.subject}
                      </span>
                    </div>
                    <h2 className="pt-1 text-[16px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                      {session.title}
                    </h2>
                    <p className="text-[12px] text-[#4B636B] dark:text-[#A4B9C1]">
                      {session.questions.length} soal pilihan ganda · Durasi {session.durationMinutes} menit
                      {session.tpLabel ? ` · ${session.tpLabel}` : ''}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="student-name-select"
                      className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]"
                    >
                      <UserCheck className="h-4 w-4 text-[var(--acc)] dark:text-[var(--acc-ink-dark)]" strokeWidth={1.8} />
                      <span>Pilih Namamu</span>
                    </label>
                    <select
                      id="student-name-select"
                      value={selectedStudentId}
                      onChange={(e) => {
                        setSelectedStudentId(e.target.value);
                        setErrorMsg(null);
                      }}
                      className="sg-input h-12 w-full rounded-[12px] px-3.5 text-[14px] font-semibold"
                    >
                      <option value="">— Pilih nama murid —</option>
                      {[...session.roster]
                        .sort((a, b) => a.name.localeCompare(b.name, 'id'))
                        .map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.name}
                          </option>
                        ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    disabled={!selectedStudentId}
                    onClick={handleStartExam}
                    className="sg-glass-teal flex h-12 w-full items-center justify-center gap-2 rounded-full text-[14px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <span>Mulai Mengerjakan</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={2} />
                  </button>
                </div>
              )}
            </div>
          </main>
        )}

        {/* STAGE 2: TAKING EXAM */}
        {stage === 'exam' && session && currentQuestion && (
          <main className="space-y-4">
            {/* Progress & Student Strip */}
            <div className="sg-glass-card rounded-[18px] px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                <span className="font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                  {selectedStudent?.name} · {session.className}
                </span>
                <span className="font-mono font-bold text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">
                  Terjawab {answeredCount}/{session.questions.length}
                </span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-[var(--acc)] transition-all duration-300 dark:bg-[#4FD5F4]"
                  style={{
                    width: `${Math.round((answeredCount / session.questions.length) * 100)}%`,
                  }}
                />
              </div>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2 rounded-[12px] border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-[12.5px] font-medium text-rose-700 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.85} />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Question Card */}
            <div className="sg-glass-card rounded-[22px] p-5 sm:p-6">
              <p className="text-[12px] font-bold uppercase tracking-[0.06em] text-[var(--acc)] dark:text-[var(--acc-ink-dark)]">
                Soal {currentIdx + 1} dari {session.questions.length}
              </p>
              <h2 className="mt-2 text-[17px] font-semibold leading-relaxed text-[#1B2B31] dark:text-[#EAF2F4] sm:text-[18px]">
                {currentQuestion.prompt}
              </h2>

              <div className="mt-5 space-y-2.5">
                {currentQuestion.options.map((optText, optIdx) => {
                  const isSelected = answers[currentIdx] === optIdx;
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() => handleSelectOption(optIdx)}
                      className={`flex w-full items-center gap-3.5 rounded-[14px] border px-4 py-3.5 text-left transition-all ${
                        isSelected
                          ? 'border-[var(--acc)] bg-[var(--acc)] text-white shadow-sm dark:border-[#4FD5F4] dark:bg-[#1E6A85]'
                          : 'border-slate-200 bg-white text-[#1B2B31] hover:border-[var(--acc)]/45 hover:bg-sky-50/60 dark:border-white/12 dark:bg-[#1A2A32] dark:text-[#EAF2F4] dark:hover:border-[#4FD5F4]/45'
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-[13px] font-bold ${
                          isSelected
                            ? 'bg-white/20 text-white'
                            : 'bg-slate-100 text-[#0B5962] dark:bg-white/10 dark:text-[#7CE0EA]'
                        }`}
                      >
                        {OPTION_LETTERS[optIdx]}
                      </span>
                      <span className="text-[14.5px] font-medium leading-snug">{optText}</span>
                    </button>
                  );
                })}
              </div>

              {/* Navigation Buttons */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--acc)]/10 pt-4 dark:border-white/10">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="sg-btn-secondary inline-flex h-10 items-center gap-1.5 px-4 text-[13px] font-semibold disabled:opacity-40"
                >
                  <ArrowLeft className="h-4 w-4" strokeWidth={1.85} />
                  <span>Sebelumnya</span>
                </button>

                <button
                  type="button"
                  onClick={handleToggleFlag}
                  className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-4 text-[12.5px] font-semibold transition-colors ${
                    flagged.includes(currentIdx)
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-indigo-500/35 bg-indigo-50 text-indigo-800 hover:bg-indigo-100 dark:border-indigo-400/35 dark:bg-indigo-500/18 dark:text-indigo-200'
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" strokeWidth={2} />
                  <span>{flagged.includes(currentIdx) ? 'Ditandai Ragu' : 'Ragu-ragu'}</span>
                </button>

                {currentIdx < session.questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setCurrentIdx((i) => Math.min(session.questions.length - 1, i + 1))
                    }
                    className="sg-glass-teal inline-flex h-10 items-center gap-1.5 rounded-full px-5 text-[13px] font-semibold text-white"
                  >
                    <span>Berikutnya</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={1.85} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmOpen(true)}
                    className="inline-flex h-10 items-center gap-1.5 rounded-full bg-emerald-600 px-5 text-[13px] font-bold text-white transition-colors hover:bg-emerald-700"
                  >
                    <Send className="h-4 w-4" strokeWidth={1.85} />
                    <span>Kirim Jawaban</span>
                  </button>
                )}
              </div>
            </div>

            {/* Question Number Navigator */}
            <div className="sg-glass-card rounded-[18px] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11.5px] font-semibold text-[#587078] dark:text-[#98AEB6]">
                  Navigasi Nomor Soal
                </p>
                <div className="flex flex-wrap items-center gap-3 text-[10.5px] text-[#587078] dark:text-[#98AEB6]">
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" /> Dijawab
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-indigo-600" /> Ragu ({flagged.length})
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-2.5 w-2.5 rounded-sm bg-slate-300 dark:bg-white/20" /> Belum
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {session.questions.map((q, idx) => {
                  const isAnswered = answers[idx] >= 0;
                  const isFlagged = flagged.includes(idx);
                  const isCurrent = idx === currentIdx;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={`h-9 w-9 rounded-[10px] font-mono text-[12.5px] font-bold transition-all tabular-nums ${
                        isCurrent
                          ? 'bg-[var(--acc)] text-white ring-2 ring-[var(--acc)]/35 dark:bg-[#4FD5F4] dark:text-[#0E1619]'
                          : isFlagged
                            ? 'bg-indigo-600 text-white'
                            : isAnswered
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-200 text-[#334A52] hover:bg-slate-300 dark:bg-white/10 dark:text-[#C8DCE2]'
                      }`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
              {answeredCount === session.questions.length && (
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-emerald-600 text-[13.5px] font-bold text-white transition-colors hover:bg-emerald-700"
                >
                  <Send className="h-4 w-4" strokeWidth={1.85} />
                  <span>Semua Soal Terjawab — Kirim Sekarang</span>
                </button>
              )}
            </div>
          </main>
        )}

        {/* STAGE 3: SUBMITTED */}
        {stage === 'done' && session && selectedStudent && (
          <main className="sg-glass-card rounded-[24px] p-6 text-center sm:p-8">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/16 text-emerald-600 dark:bg-emerald-400/20 dark:text-emerald-300">
              <CheckCircle2 className="h-9 w-9" strokeWidth={1.85} />
            </div>
            <h1 className="mt-4 text-[21px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
              Jawaban Berhasil Terkirim!
            </h1>
            <p className="mt-1.5 text-[13.5px] text-[#587078] dark:text-[#98AEB6]">
              Terima kasih, <strong className="text-[#1B2B31] dark:text-[#EAF2F4]">{selectedStudent.name}</strong>.
              Jawabanmu untuk <strong className="text-[#1B2B31] dark:text-[#EAF2F4]">{session.title}</strong> sudah diterima secara langsung oleh gurumu.
            </p>
            <div className="mx-auto mt-5 grid max-w-sm grid-cols-2 gap-3 rounded-[16px] bg-slate-100 p-4 text-left dark:bg-white/[0.06]">
              <div>
                <p className="text-[11px] font-medium text-[#587078] dark:text-[#98AEB6]">
                  Soal Terjawab
                </p>
                <p className="font-mono text-[16px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  {answeredCount} / {session.questions.length}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#587078] dark:text-[#98AEB6]">
                  Waktu Kirim
                </p>
                <p className="font-mono text-[16px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  {submittedAtText || 'Baru saja'}
                </p>
              </div>
            </div>
            <p className="mt-4 text-[12px] text-[#587078] dark:text-[#98AEB6]">
              Kamu boleh menutup halaman ini sekarang. Nilai akan diumumkan oleh guru.
            </p>
          </main>
        )}
      </div>

      {/* Confirm Submit Popup */}
      {confirmOpen && session && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="sg-modal-backdrop absolute inset-0"
            onClick={() => !submitting && setConfirmOpen(false)}
          />
          <div className="sg-glass-modal relative z-10 w-full max-w-sm rounded-[22px] p-5">
            <h3 className="text-[16px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
              Kirim Jawaban Sekarang?
            </h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-[#587078] dark:text-[#98AEB6]">
              Kamu sudah menjawab{' '}
              <strong className="text-[#1B2B31] dark:text-[#EAF2F4]">
                {answeredCount} dari {session.questions.length} soal
              </strong>
              . Setelah dikirim, jawaban tidak dapat diubah lagi.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setConfirmOpen(false)}
                className="sg-btn-secondary h-9 px-4 text-[12.5px] font-semibold"
              >
                Periksa Lagi
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmitExam()}
                className="h-9 rounded-full bg-emerald-600 px-5 text-[12.5px] font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
              >
                {submitting ? 'Mengirim...' : 'Ya, Kirim'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
