import { ClipboardCheck, HeartHandshake, Printer, TrendingUp } from './icons/SolarIconFamily';
import { useMemo, useState } from 'react';
import {
  AssessmentRecord,
  ClassRoom,
  NavRoute,
  SchoolProfile,
  StudentAttendanceRecord,
  StudentProgressNote,
  StudentRecord,
  SubjectMaster,
} from '../types';
import { formatShortDate } from '../utils/date';

interface PerkembanganHasilViewProps {
  profile: SchoolProfile;
  classes: ClassRoom[];
  students: StudentRecord[];
  assessments: AssessmentRecord[];
  notes: StudentProgressNote[];
  attendanceRecords: StudentAttendanceRecord[];
  subjects: SubjectMaster[];
  onNavigate: (route: NavRoute) => void;
}

export function PerkembanganHasilView({
  profile,
  classes,
  students,
  assessments,
  notes,
  attendanceRecords,
  subjects,
  onNavigate,
}: PerkembanganHasilViewProps) {
  const [classFilter, setClassFilter] = useState<string>('Kelas V');
  const [subjectFilter, setSubjectFilter] = useState<string>('Semua');

  const filteredAssessments = useMemo(
    () =>
      assessments.filter((a) => {
        if (classFilter !== 'Semua' && a.className !== classFilter) return false;
        if (subjectFilter !== 'Semua' && a.subject !== subjectFilter) return false;
        return true;
      }),
    [assessments, classFilter, subjectFilter]
  );

  const formativeList = filteredAssessments.filter(
    (a) => a.assessmentGroup === 'formatif' || a.type === 'Asesmen Awal' || a.type === 'Formatif'
  );
  const summativeList = filteredAssessments.filter(
    (a) => a.assessmentGroup === 'sumatif' || a.type === 'Sumatif' || a.type === 'Proyek'
  );

  const filteredStudents = useMemo(
    () =>
      students.filter((s) => (classFilter === 'Semua' ? true : s.className === classFilter)),
    [students, classFilter]
  );

  const getStudentAttendanceRate = (stu: StudentRecord) => {
    let total = 0;
    let present = 0;
    attendanceRecords.forEach((rec) => {
      if (rec.className !== stu.className) return;
      const found = rec.entries.find((e) => e.studentId === stu.id);
      if (found) {
        total += 1;
        if (found.status === 'Hadir') present += 1;
      }
    });
    return total > 0 ? Math.round((present / total) * 100) : stu.attendanceRate;
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[17px] font-bold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4] sm:text-[18px]">
            Perkembangan Hasil Belajar Murid
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('asesmen')}
            className="sg-btn-soft inline-flex h-9 items-center gap-1.5 px-3.5 text-[12.5px] font-semibold"
          >
            <ClipboardCheck className="h-3.5 w-3.5" strokeWidth={1.65} />
            Kelola Asesmen
          </button>
          <button
            type="button"
            onClick={() => onNavigate('nilai-rapor-murid')}
            className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-semibold text-white"
          >
            <Printer className="h-3.5 w-3.5" strokeWidth={1.65} />
            Cetak Rapor
          </button>
          <button
            type="button"
            onClick={() => onNavigate('perkembangan-murid')}
            className="sg-btn-secondary inline-flex h-9 items-center gap-1.5 px-3.5 text-[12.5px] font-semibold"
          >
            <HeartHandshake className="h-3.5 w-3.5" strokeWidth={1.65} />
            BK &amp; Perilaku
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          aria-label="Filter kelas hasil belajar"
          className="sg-input h-9 rounded-[9px] px-3 text-[12.5px] font-semibold"
        >
          <option value="Semua">Semua Kelas</option>
          {classes.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          aria-label="Filter mata pelajaran hasil belajar"
          className="sg-input h-9 rounded-[9px] px-3 text-[12.5px] font-semibold"
        >
          <option value="Semua">Semua Mata Pelajaran</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.name}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {/* Separation of Formative vs Summative Cards (Simple Beranda Style) */}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="sg-glass-card rounded-[18px] p-4 sm:p-5">
          <div className="mb-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-100/80 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                <ClipboardCheck className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <div>
                <h2 className="text-[14px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Asesmen Formatif (Non-Rapor)
                </h2>
                <p className="text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
                  {formativeList.length} catatan aktif
                </p>
              </div>
            </div>
          </div>

          {formativeList.length === 0 ? (
            <p className="py-6 text-center text-[12.5px] text-[#587078] dark:text-[#98AEB6]">
              Belum ada asesmen formatif untuk filter ini.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--acc)]/[0.08] dark:divide-white/[0.08]">
              {formativeList.map((a) => (
                <li key={a.id} className="py-3 first:pt-1 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-[11.5px]">
                    <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                      {a.assessmentSubType || a.type} · {a.subject}
                    </span>
                    <span className="tabular-nums text-[#587078] dark:text-[#98AEB6]">{formatShortDate(a.date)}</span>
                  </div>
                  <p className="mt-1 text-[13px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">{a.title}</p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-[#587078] dark:text-[#98AEB6]">
                    {a.qualitativeDescription || a.feedback || a.followUpPlan || 'Umpan balik proses pembelajaran.'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="sg-glass-card rounded-[18px] p-4 sm:p-5">
          <div className="mb-3.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100/80 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300">
                <TrendingUp className="h-4 w-4" strokeWidth={1.75} />
              </span>
              <div>
                <h2 className="text-[14px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                  Asesmen Sumatif (Rapor)
                </h2>
                <p className="text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
                  {summativeList.length} catatan aktif
                </p>
              </div>
            </div>
          </div>

          {summativeList.length === 0 ? (
            <p className="py-6 text-center text-[12.5px] text-[#587078] dark:text-[#98AEB6]">
              Belum ada asesmen sumatif untuk filter ini.
            </p>
          ) : (
            <ul className="divide-y divide-[var(--acc)]/[0.08] dark:divide-white/[0.08]">
              {summativeList.map((a) => (
                <li key={a.id} className="py-3 first:pt-1 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-[11.5px]">
                    <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                      {a.assessmentSubType || a.type} · {a.subject}
                    </span>
                    <span className="font-bold tabular-nums text-[#1B2B31] dark:text-[#EAF2F4]">
                      Rata-rata {a.averageScore} ({a.submittedCount}/{a.totalStudents})
                    </span>
                  </div>
                  <p className="mt-1 text-[13px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">{a.title}</p>
                  <p className="mt-0.5 text-[12px] leading-relaxed text-[#587078] dark:text-[#98AEB6]">
                    {a.qualitativeDescription || a.achievementSummary || 'Rekap ketercapaian tujuan pembelajaran.'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Per-Student Integrated Progress Table */}
      <section className="sg-glass overflow-hidden rounded-[20px]">
        <div className="flex items-center justify-between border-b border-slate-200/70 px-5 py-3.5 dark:border-white/[0.08]">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[var(--acc)] dark:text-[var(--acc-dark)]" strokeWidth={1.65} />
            <h2 className="text-[15px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
              Ringkasan Perkembangan per Murid ({filteredStudents.length})
            </h2>
          </div>
        </div>

        {filteredStudents.length === 0 ? (
          <p className="px-5 py-8 text-center text-[13px] text-[#587078] dark:text-[#98AEB6]">
            Belum ada murid pada kelas yang dipilih.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="sg-table-grid w-full min-w-[660px] text-left text-[12.5px]">
              <thead>
                <tr>
                  <th className="px-4 py-3">Nama Murid</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3 text-right">Kehadiran</th>
                  <th className="px-4 py-3">Catatan Belajar / BK Terakhir</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((stu) => {
                  const stuNotes = notes
                    .filter((n) => n.studentId === stu.id)
                    .sort((a, b) => b.date.localeCompare(a.date));
                  const latestNote = stuNotes[0];
                  const rate = getStudentAttendanceRate(stu);

                  return (
                    <tr key={stu.id} className="align-top hover:bg-white/45 dark:hover:bg-white/[0.04]">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">{stu.name}</p>
                        <p className="text-[11px] tabular-nums text-[#587078] dark:text-[#98AEB6]">NIS {stu.nis}</p>
                      </td>
                      <td className="px-4 py-3 text-[#587078] dark:text-[#98AEB6]">{stu.className}</td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                        {rate !== null ? `${rate}%` : '—'}
                      </td>
                      <td className="px-4 py-3 text-[#2B3D4E] dark:text-[#C8DCE2]">
                        {latestNote ? (
                          <div>
                            <span className="font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
                              [{latestNote.category}]
                            </span>{' '}
                            {latestNote.note}
                          </div>
                        ) : (
                          <span className="text-[#587078] dark:text-[#98AEB6]">Belum ada catatan khusus.</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
