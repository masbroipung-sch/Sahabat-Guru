import { StudentAttendanceRecord } from '../types';

export interface StudentAttendanceCounts {
  hadir: number;
  sakit: number;
  izin: number;
  alpa: number;
  total: number;
}

/**
 * Menentukan semester akademik Indonesia dari tanggal ISO (YYYY-MM-DD).
 * - Ganjil (Semester 1): Juli (07) – Desember (12)
 * - Genap (Semester 2): Januari (01) – Juni (06)
 */
export function getSemesterFromIsoDate(dateStr: string): 'Ganjil' | 'Genap' | null {
  const parts = dateStr.split('-');
  if (parts.length < 2) return null;
  const month = Number(parts[1]);
  if (!Number.isFinite(month) || month < 1 || month > 12) return null;
  return month >= 7 ? 'Ganjil' : 'Genap';
}

/**
 * Mengagregasi data presensi kelas dari menu Daftar Hadir untuk semester aktif.
 */
export function aggregateClassAttendanceForSemester(
  records: StudentAttendanceRecord[],
  className: string,
  semester: 'Ganjil' | 'Genap'
): {
  byStudentId: Record<string, StudentAttendanceCounts>;
  sessionCount: number;
} {
  const normalizedClass = className.trim().toLowerCase();
  const byStudentId: Record<string, StudentAttendanceCounts> = {};
  let sessionCount = 0;

  for (const rec of records) {
    if ((rec.className || '').trim().toLowerCase() !== normalizedClass) continue;
    const recSemester = getSemesterFromIsoDate(rec.date || '');
    if (recSemester && recSemester !== semester) continue;

    sessionCount += 1;
    for (const entry of rec.entries || []) {
      const sid = entry.studentId;
      if (!sid) continue;
      if (!byStudentId[sid]) {
        byStudentId[sid] = { hadir: 0, sakit: 0, izin: 0, alpa: 0, total: 0 };
      }
      const bucket = byStudentId[sid];
      bucket.total += 1;
      if (entry.status === 'Hadir') bucket.hadir += 1;
      else if (entry.status === 'Sakit') bucket.sakit += 1;
      else if (entry.status === 'Izin') bucket.izin += 1;
      else if (entry.status === 'Alpa') bucket.alpa += 1;
    }
  }

  return { byStudentId, sessionCount };
}
