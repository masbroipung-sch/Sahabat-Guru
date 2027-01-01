import {
  CheckCheck,
  CheckCircle2,
  FileClock,
  FileText,
  HeartPulse,
  Loader2,
  Printer,
  UserCheck,
  UserX,
} from './icons/SolarIconFamily';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AttendanceMark,
  ClassRoom,
  SchoolProfile,
  StudentAttendanceEntry,
  StudentAttendanceRecord,
  StudentRecord,
} from '../types';
import { formatShortDate, TODAY_ISO } from '../utils/date';
import { ExportDocumentPayload } from '../utils/exportDoc';
import { useDocumentPreview } from './DocumentExportPreviewModal';

interface DaftarHadirViewProps {
  profile: SchoolProfile;
  teacherName: string;
  teacherNip?: string;
  assignedClass?: string;
  classes: ClassRoom[];
  students: StudentRecord[];
  records: StudentAttendanceRecord[];
  initialMode?: 'harian' | 'rekap';
  onSaveRecord: (record: StudentAttendanceRecord, silent?: boolean) => void;
}

const MARKS: AttendanceMark[] = ['Hadir', 'Sakit', 'Izin', 'Alpa'];

const MARK_STYLE: Record<AttendanceMark, { active: string }> = {
  Hadir: {
    active: 'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:border-emerald-500',
  },
  Sakit: {
    active: 'bg-indigo-600 text-white border-indigo-600 dark:bg-indigo-500 dark:border-indigo-500',
  },
  Izin: {
    active: 'bg-cyan-600 text-white border-cyan-600 dark:bg-cyan-500 dark:border-cyan-500',
  },
  Alpa: {
    active: 'bg-rose-600 text-white border-rose-600 dark:bg-rose-500 dark:border-rose-500',
  },
};

export function DaftarHadirView({
  profile,
  teacherName,
  teacherNip,
  assignedClass,
  classes,
  students,
  records,
  initialMode = 'harian',
  onSaveRecord,
}: DaftarHadirViewProps) {
  const { openPreview } = useDocumentPreview();
  const [mode, setMode] = useState<'harian' | 'rekap'>(initialMode);
  const defaultClass =
    assignedClass && classes.some((c) => c.name === assignedClass)
      ? assignedClass
      : classes.find((c) => c.name.includes('V'))?.name || classes[0]?.name || 'Kelas V';

  const [selectedClass, setSelectedClass] = useState(defaultClass);
  const [selectedDate, setSelectedDate] = useState(TODAY_ISO);
  const [rekapClassFilter, setRekapClassFilter] = useState<string>('Semua');

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const classStudents = useMemo(
    () => students.filter((s) => s.className === selectedClass),
    [students, selectedClass]
  );

  const existingRecord = useMemo(
    () => records.find((r) => r.date === selectedDate && r.className === selectedClass),
    [records, selectedDate, selectedClass]
  );

  const buildEntriesFromState = (): StudentAttendanceEntry[] => {
    const mapExisting = new Map(existingRecord?.entries.map((e) => [e.studentId, e]) || []);
    return classStudents.map((stu) => {
      const prev = mapExisting.get(stu.id);
      return (
        prev || {
          studentId: stu.id,
          studentName: stu.name,
          nis: stu.nis,
          status: 'Hadir',
          note: '',
        }
      );
    });
  };

  const [draftEntries, setDraftEntries] = useState<StudentAttendanceEntry[]>(buildEntriesFromState);
  const [autosaveState, setAutosaveState] = useState<'idle' | 'saving' | 'saved'>(() =>
    existingRecord ? 'saved' : 'idle'
  );

  const serializeEntries = useCallback(
    (cls: string, dt: string, entries: StudentAttendanceEntry[]) =>
      `${cls}__${dt}__${entries.map((e) => `${e.studentId}:${e.status}:${e.note || ''}`).join('|')}`,
    []
  );

  const lastSavedSigRef = useRef<string>(
    serializeEntries(selectedClass, selectedDate, buildEntriesFromState())
  );

  useEffect(() => {
    const next = buildEntriesFromState();
    lastSavedSigRef.current = serializeEntries(selectedClass, selectedDate, next);
    setDraftEntries(next);
    setAutosaveState(existingRecord ? 'saved' : 'idle');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClass, selectedDate, existingRecord?.id, classStudents.length]);

  const persistEntries = useCallback(
    (entriesToSave: StudentAttendanceEntry[]) => {
      if (entriesToSave.length === 0) return;
      const sig = serializeEntries(selectedClass, selectedDate, entriesToSave);
      lastSavedSigRef.current = sig;
      onSaveRecord(
        {
          id:
            existingRecord?.id ||
            `att-${selectedDate}-${selectedClass.replace(/\s+/g, '-').toLowerCase()}`,
          date: selectedDate,
          className: selectedClass,
          teacherName,
          entries: entriesToSave,
          updatedAt: TODAY_ISO,
        },
        true
      );
      setAutosaveState('saved');
    },
    [existingRecord?.id, onSaveRecord, selectedClass, selectedDate, serializeEntries, teacherName]
  );

  useEffect(() => {
    if (draftEntries.length === 0) return;
    const currentSig = serializeEntries(selectedClass, selectedDate, draftEntries);
    if (currentSig === lastSavedSigRef.current) return;

    setAutosaveState('saving');
    const timer = window.setTimeout(() => {
      persistEntries(draftEntries);
    }, 450);

    return () => window.clearTimeout(timer);
  }, [draftEntries, persistEntries, selectedClass, selectedDate, serializeEntries]);

  const handleMarkChange = (studentId: string, status: AttendanceMark) => {
    setDraftEntries((prev) =>
      prev.map((e) => (e.studentId === studentId ? { ...e, status } : e))
    );
  };

  const handleNoteChange = (studentId: string, note: string) => {
    setDraftEntries((prev) =>
      prev.map((e) => (e.studentId === studentId ? { ...e, note } : e))
    );
  };

  const handleMarkAllPresent = () => {
    const next = draftEntries.map((e) => ({ ...e, status: 'Hadir' as AttendanceMark, note: '' }));
    setDraftEntries(next);
    persistEntries(next);
  };

  const dailyCounts = useMemo(() => {
    return {
      hadir: draftEntries.filter((e) => e.status === 'Hadir').length,
      sakit: draftEntries.filter((e) => e.status === 'Sakit').length,
      izin: draftEntries.filter((e) => e.status === 'Izin').length,
      alpa: draftEntries.filter((e) => e.status === 'Alpa').length,
    };
  }, [draftEntries]);

  const filteredHistory = useMemo(
    () =>
      records
        .filter((r) => (rekapClassFilter === 'Semua' ? true : r.className === rekapClassFilter))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [records, rekapClassFilter]
  );

  // Per-student cumulative summary across filteredHistory
  const studentSummary = useMemo(() => {
    const map = new Map<
      string,
      { name: string; nis: string; className: string; hadir: number; sakit: number; izin: number; alpa: number; total: number }
    >();
    filteredHistory.forEach((rec) => {
      rec.entries.forEach((e) => {
        const current = map.get(e.studentId) || {
          name: e.studentName,
          nis: e.nis,
          className: rec.className,
          hadir: 0,
          sakit: 0,
          izin: 0,
          alpa: 0,
          total: 0,
        };
        if (e.status === 'Hadir') current.hadir += 1;
        else if (e.status === 'Sakit') current.sakit += 1;
        else if (e.status === 'Izin') current.izin += 1;
        else current.alpa += 1;
        current.total += 1;
        map.set(e.studentId, current);
      });
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [filteredHistory]);

  const buildDailyExportPayload = (): ExportDocumentPayload => ({
    filename: `daftar-hadir-${selectedClass.toLowerCase().replace(/\s+/g, '-')}-${selectedDate}`,
    title: 'DAFTAR HADIR HARIAN PESERTA DIDIK',
    subtitle: `${selectedClass} · Tanggal: ${formatShortDate(selectedDate)} · Semester ${profile.semester} TA ${profile.academicYear}`,
    kopTop: profile.kopHeaderTop,
    kopSub: profile.kopHeaderSub,
    schoolName: profile.name,
    schoolMeta: `${profile.address}, ${profile.city}, ${profile.province} · Telp. ${profile.phone}`,
    author: teacherName,
    sections: [
      {
        heading: 'Ringkasan Kehadiran Harian',
        body: `Hadir: ${dailyCounts.hadir} · Sakit: ${dailyCounts.sakit} · Izin: ${dailyCounts.izin} · Alpa: ${dailyCounts.alpa} (Total tercatat: ${draftEntries.length} murid)`,
      },
    ],
    tables: [
      {
        headers: ['No', 'NIS', 'Nama Peserta Didik', 'Status Kehadiran', 'Keterangan'],
        rows: draftEntries.map((e, idx) => [
          String(idx + 1),
          e.nis,
          e.studentName,
          e.status,
          e.note?.trim() || '—',
        ]),
      },
    ],
    signature: {
      leftRole: `Kepala ${profile.shortName}`,
      leftName: profile.principalName,
      leftNip: profile.principalNip,
      rightPlaceDate: `${profile.city}, ${formatShortDate(selectedDate)}`,
      rightRole: `Guru ${selectedClass}`,
      rightName: teacherName,
      rightNip: teacherNip,
    },
    regulationBasis: [
      'Permendikbudristek Nomor 47 Tahun 2023 (Standar Pengelolaan satuan pendidikan yang tertib).',
    ],
    requirementStatus:
      'Format daftar hadir merupakan instrumen operasional sekolah (dapat disesuaikan dengan kebutuhan kelas).',
  });

  const buildRekapExportPayload = (): ExportDocumentPayload => ({
    filename: `rekap-kehadiran-${rekapClassFilter.toLowerCase().replace(/\s+/g, '-')}-${TODAY_ISO}`,
    title: 'REKAPITULASI KEHADIRAN PESERTA DIDIK',
    subtitle: `${rekapClassFilter === 'Semua' ? 'Seluruh Kelas' : rekapClassFilter} · Semester ${profile.semester} TA ${profile.academicYear}`,
    kopTop: profile.kopHeaderTop,
    kopSub: profile.kopHeaderSub,
    schoolName: profile.name,
    schoolMeta: `${profile.address}, ${profile.city}, ${profile.province} · Telp. ${profile.phone}`,
    author: teacherName,
    sections: [],
    tables: [
      {
        caption: `Rekap per Murid (${filteredHistory.length} hari tercatat)`,
        headers: ['No', 'NIS', 'Nama Murid', 'Kelas', 'Hadir', 'Sakit', 'Izin', 'Alpa', '% Hadir'],
        rows: studentSummary.map((s, idx) => [
          String(idx + 1),
          s.nis,
          s.name,
          s.className,
          String(s.hadir),
          String(s.sakit),
          String(s.izin),
          String(s.alpa),
          `${s.total > 0 ? Math.round((s.hadir / s.total) * 100) : 0}%`,
        ]),
      },
    ],
    signature: {
      leftRole: `Kepala ${profile.shortName}`,
      leftName: profile.principalName,
      leftNip: profile.principalNip,
      rightPlaceDate: `${profile.city}, ${formatShortDate(TODAY_ISO)}`,
      rightRole: 'Guru Kelas/Mapel',
      rightName: teacherName,
      rightNip: teacherNip,
    },
    regulationBasis: [
      'Permendikbudristek Nomor 47 Tahun 2023 (Standar Pengelolaan).',
    ],
    requirementStatus: 'Rekap otomatis terhubung dengan pencatatan Daftar Hadir dan Jurnal Mengajar.',
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[17px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4] sm:text-[18px]">
            {mode === 'harian' ? 'Daftar Hadir Murid' : 'Rekap & Riwayat Kehadiran'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              openPreview(
                mode === 'harian' ? buildDailyExportPayload() : buildRekapExportPayload(),
                'word'
              )
            }
            className="sg-btn-secondary inline-flex h-9 items-center gap-1.5 px-3.5 text-[12.5px] font-semibold"
          >
            <FileText className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300" strokeWidth={1.7} />
            Word
          </button>
          <button
            type="button"
            onClick={() =>
              openPreview(
                mode === 'harian' ? buildDailyExportPayload() : buildRekapExportPayload(),
                'pdf'
              )
            }
            className="sg-btn-secondary inline-flex h-9 items-center gap-1.5 px-3.5 text-[12.5px] font-semibold"
          >
            <Printer className="h-3.5 w-3.5 text-[var(--acc)] dark:text-[#52C6D2]" strokeWidth={1.7} />
            PDF
          </button>
        </div>
      </div>

      {mode === 'harian' ? (
        <>
          {/* Class & Date Selector + Quick Actions */}
          <div className="sg-glass-card flex flex-col justify-between gap-3 rounded-[16px] p-4 sm:flex-row sm:items-center">
            <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:items-end">
              <div className="min-w-0">
                <label className="mb-1 block text-[11px] font-semibold text-[#587078] dark:text-[#98AEB6]">
                  Pilih Kelas
                </label>
                <select
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                  className="sg-input h-9 w-full max-w-full rounded-[9px] px-3 text-[13px] font-semibold sm:w-auto"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name} ({c.homeroomTeacher})
                    </option>
                  ))}
                </select>
              </div>
              <div className="min-w-0">
                <label className="mb-1 block text-[11px] font-semibold text-[#587078] dark:text-[#98AEB6]">
                  Tanggal
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="sg-input h-9 w-full rounded-[9px] px-3 text-[13px] font-semibold tabular-nums sm:w-auto"
                />
              </div>
              {existingRecord && (
                <span className="inline-flex h-8 w-fit items-center rounded-full bg-emerald-500/15 px-3 text-[11.5px] font-semibold text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-200 sm:mb-0.5">
                  Tersimpan
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-2.5 sm:justify-end">
              {autosaveState === 'saving' ? (
                <span className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--acc)]/20 bg-[var(--acc)]/10 px-3 text-[11.5px] font-semibold text-[var(--acc)] dark:border-[var(--acc-dark)]/30 dark:bg-[var(--acc-dark)]/15 dark:text-[var(--acc-ink-dark)]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.85} />
                  Menyimpan...
                </span>
              ) : autosaveState === 'saved' || existingRecord ? (
                <span className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-500/25 bg-emerald-500/12 px-3 text-[11.5px] font-semibold text-emerald-800 dark:border-emerald-400/25 dark:bg-emerald-400/15 dark:text-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.85} />
                  Tersimpan otomatis
                </span>
              ) : (
                <button type="button" className="sg-act font-semibold" disabled={draftEntries.length === 0} onClick={() => persistEntries(draftEntries)}>
                  Belum tersimpan. Simpan presensi
                </button>
              )}
              <button
                type="button"
                onClick={handleMarkAllPresent}
                disabled={draftEntries.length === 0}
                className="sg-btn-success inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap px-3.5 text-[12.5px] font-semibold disabled:opacity-50"
              >
                <CheckCheck className="h-4 w-4" strokeWidth={1.75} />
                Hadir Semua
              </button>
            </div>
          </div>

          {/* Daily Counts Strip (Simple Beranda KPI Style) */}
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
            <div className="sg-glass-card flex items-center gap-3.5 rounded-[16px] p-4">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100/80 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                <UserCheck className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <p className="text-[11.5px] font-medium leading-snug text-[#587078] dark:text-[#98AEB6]">
                  Hadir
                </p>
                <p className="mt-1 text-[20px] font-bold leading-none tabular-nums tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
                  {dailyCounts.hadir}
                </p>
              </div>
            </div>

            <div className="sg-glass-card flex items-center gap-3.5 rounded-[16px] p-4">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100/80 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                <HeartPulse className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <p className="text-[11.5px] font-medium leading-snug text-[#587078] dark:text-[#98AEB6]">
                  Sakit
                </p>
                <p className="mt-1 text-[20px] font-bold leading-none tabular-nums tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
                  {dailyCounts.sakit}
                </p>
              </div>
            </div>

            <div className="sg-glass-card flex items-center gap-3.5 rounded-[16px] p-4">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-100/80 text-[var(--acc)] dark:bg-[var(--acc-dark)]/20 dark:text-[var(--acc-ink-dark)]">
                <FileClock className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <p className="text-[11.5px] font-medium leading-snug text-[#587078] dark:text-[#98AEB6]">
                  Izin
                </p>
                <p className="mt-1 text-[20px] font-bold leading-none tabular-nums tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
                  {dailyCounts.izin}
                </p>
              </div>
            </div>

            <div className="sg-glass-card flex items-center gap-3.5 rounded-[16px] p-4">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100/80 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                <UserX className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <div className="min-w-0">
                <p className="text-[11.5px] font-medium leading-snug text-[#587078] dark:text-[#98AEB6]">
                  Alpa
                </p>
                <p className="mt-1 text-[20px] font-bold leading-none tabular-nums tracking-[-0.02em] text-[#1B2B31] dark:text-[#EAF2F4]">
                  {dailyCounts.alpa}
                </p>
              </div>
            </div>
          </div>

          {/* Student Attendance Roster */}
          <div className="sg-glass overflow-hidden rounded-[20px]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 px-5 py-3.5 dark:border-white/[0.08]">
              <div>
                <h2 className="text-[14.5px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Daftar Murid · {selectedClass}
                </h2>
                <p className="text-[12px] text-[#587078] dark:text-[#98AEB6]">
                  {draftEntries.length} murid terdaftar pada rombel ini
                </p>
              </div>
            </div>
            {draftEntries.length === 0 ? (
              <div className="px-5 py-10 text-center text-[13px] text-[#587078] dark:text-[#98AEB6]">
                Belum ada daftar nama murid tercatat untuk {selectedClass} di Data Siswa.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="sg-table-grid sg-attendance w-full sm:min-w-[680px] text-left text-[13px]">
                  <thead>
                    <tr>
                      <th className="w-12 px-4 py-2.5">No</th>
                      <th className="px-4 py-2.5">Nama Murid &amp; NIS</th>
                      <th className="px-4 py-2.5">Status Kehadiran</th>
                      <th className="px-4 py-2.5">Keterangan (Opsional)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {draftEntries.map((entry, idx) => (
                      <tr key={entry.studentId} className="transition-colors hover:bg-white/45 dark:hover:bg-white/[0.04]">
                        <td className="px-4 py-3 tabular-nums text-[#587078] dark:text-[#98AEB6]">{idx + 1}</td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">{entry.studentName}</p>
                          <p className="text-[11.5px] tabular-nums text-[#587078] dark:text-[#98AEB6]">
                            NIS {entry.nis}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="inline-flex flex-nowrap gap-1.5">
                            {MARKS.map((mark) => {
                              const active = entry.status === mark;
                              return (
                                <button
                                  key={mark}
                                  type="button"
                                  onClick={() => handleMarkChange(entry.studentId, mark)}
                                  className={`rounded-full border px-3 py-1 text-[12px] font-semibold transition-all duration-150 ${
                                    active
                                      ? MARK_STYLE[mark].active
                                      : 'border-white/80 bg-white/75 text-[#587078] hover:bg-white hover:text-[#1B2B31] dark:border-white/10 dark:bg-white/[0.06] dark:text-[#98AEB6] dark:hover:bg-white/12 dark:hover:text-[#EAF2F4]'
                                  }`}
                                >
                                  {mark}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="text"
                            value={entry.note || ''}
                            onChange={(e) => handleNoteChange(entry.studentId, e.target.value)}
                            placeholder={
                              entry.status === 'Hadir' ? 'Catatan (opsional)' : 'Alasan sakit/izin/alpa...'
                            }
                            className="sg-input h-8 w-full rounded-[8px] px-2.5 text-[12px]"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        /* REKAP & RIWAYAT */
        <div className="space-y-4">
          {/* Daily History Table */}
          <div className="sg-glass overflow-hidden rounded-[20px]">
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200/70 px-5 py-4 dark:border-white/[0.08]">
              <div>
                <h2 className="text-[15px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Riwayat Pencatatan Harian
                </h2>
                <p className="mt-0.5 text-[12px] text-[#587078] dark:text-[#98AEB6]">
                  {filteredHistory.length} sesi tercatat
                </p>
              </div>
              <select
                value={rekapClassFilter}
                onChange={(e) => setRekapClassFilter(e.target.value)}
                aria-label="Filter kelas rekap kehadiran"
                className="sg-input h-9 rounded-[10px] px-3 text-[12.5px] font-medium"
              >
                <option value="Semua">Semua Kelas</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            {filteredHistory.length === 0 ? (
              <p className="px-5 py-8 text-center text-[13px] text-[#587078] dark:text-[#98AEB6]">
                Belum ada riwayat daftar hadir untuk filter kelas ini.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="sg-table-grid w-full min-w-[620px] text-left text-[12.5px]">
                  <thead>
                    <tr>
                      <th className="px-5 py-3">Tanggal</th>
                      <th className="px-4 py-3">Kelas</th>
                      <th className="px-3 py-3 text-right">Hadir</th>
                      <th className="px-3 py-3 text-right">Sakit</th>
                      <th className="px-3 py-3 text-right">Izin</th>
                      <th className="px-3 py-3 text-right">Alpa</th>
                      <th className="px-3 py-3 text-right">Total</th>
                      <th className="px-5 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredHistory.map((rec) => {
                      const h = rec.entries.filter((e) => e.status === 'Hadir').length;
                      const s = rec.entries.filter((e) => e.status === 'Sakit').length;
                      const i = rec.entries.filter((e) => e.status === 'Izin').length;
                      const a = rec.entries.filter((e) => e.status === 'Alpa').length;
                      return (
                        <tr key={rec.id} className="transition-colors hover:bg-white/45 dark:hover:bg-white/[0.04]">
                          <td className="px-5 py-3 whitespace-nowrap tabular-nums text-[#587078] dark:text-[#98AEB6]">
                            {formatShortDate(rec.date)}
                          </td>
                          <td className="px-4 py-3 font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                            {rec.className}
                          </td>
                          <td className="px-3 py-3 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                            {h}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-sky-700 dark:text-sky-300">
                            {s}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-indigo-700 dark:text-indigo-300">
                            {i}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-rose-700 dark:text-rose-300">
                            {a}
                          </td>
                          <td className="px-3 py-3 text-right font-medium tabular-nums text-[#1B2B31] dark:text-[#EAF2F4]">
                            {rec.entries.length}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedClass(rec.className);
                                setSelectedDate(rec.date);
                                setMode('harian');
                              }}
                              className="sg-btn-soft px-3.5 py-1 text-[12px] font-semibold"
                            >
                              Koreksi
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Per-Student Summary Table */}
          <div className="sg-glass overflow-hidden rounded-[20px]">
            <div className="border-b border-slate-200/70 px-5 py-3.5 dark:border-white/[0.08]">
              <h2 className="text-[15px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">Rekap Persentase per Murid</h2>
            </div>
            {studentSummary.length === 0 ? (
              <p className="px-5 py-8 text-center text-[13px] text-[#587078] dark:text-[#98AEB6]">
                Belum ada data rekap murid.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="sg-table-grid w-full min-w-[620px] text-left text-[12.5px]">
                  <thead>
                    <tr>
                      <th className="px-4 py-3">Nama Murid</th>
                      <th className="px-4 py-3">Kelas</th>
                      <th className="px-3 py-3 text-right">Hadir</th>
                      <th className="px-3 py-3 text-right">Sakit</th>
                      <th className="px-3 py-3 text-right">Izin</th>
                      <th className="px-3 py-3 text-right">Alpa</th>
                      <th className="px-4 py-3 text-right">% Hadir</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentSummary.map((row) => {
                      const pct = row.total > 0 ? Math.round((row.hadir / row.total) * 100) : 0;
                      return (
                        <tr key={`${row.nis}-${row.name}`} className="hover:bg-white/45 dark:hover:bg-white/[0.04]">
                          <td className="px-4 py-3 font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">{row.name}</td>
                          <td className="px-4 py-3 text-[#587078] dark:text-[#98AEB6]">{row.className}</td>
                          <td className="px-3 py-3 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                            {row.hadir}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-indigo-700 dark:text-indigo-300">
                            {row.sakit}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-cyan-700 dark:text-cyan-300">
                            {row.izin}
                          </td>
                          <td className="px-3 py-3 text-right tabular-nums text-rose-700 dark:text-rose-300">
                            {row.alpa}
                          </td>
                          <td className="px-4 py-3 text-right font-bold tabular-nums text-[#1B2B31] dark:text-[#EAF2F4]">
                            {pct}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
