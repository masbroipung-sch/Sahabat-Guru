import { parseIsoDate, toIsoDate } from '../utils/date';

export type EducationEntryType = 'nasional' | 'cuti' | 'libur-sekolah' | 'akademik';

export interface EducationCalendarEntry {
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD inclusive (defaults to startDate)
  label: string;
  shortLabel?: string;
  type: EducationEntryType;
}

export interface DayHolidayInfo {
  iso: string;
  isSunday: boolean;
  isRedDate: boolean; // Sunday or Hari Libur Nasional
  isHoliday: boolean; // nasional, cuti, or libur-sekolah
  isSchoolBreak: boolean;
  entries: EducationCalendarEntry[];
  primaryEntry?: EducationCalendarEntry;
}

/**
 * Resmi SKB 3 Menteri (2026 & 2027) serta Kalender Pendidikan Umum Tahun Ajaran 2026/2027.
 * Catatan: Libur sekolah/kegiatan akademik dapat menyesuaikan kebijakan Dinas Pendidikan daerah.
 */
export const EDUCATION_CALENDAR_ENTRIES: EducationCalendarEntry[] = [
  // ======================== 2026 — HARI LIBUR NASIONAL ========================
  { startDate: '2026-01-01', label: 'Tahun Baru 2026 Masehi', shortLabel: 'Tahun Baru', type: 'nasional' },
  { startDate: '2026-01-16', label: 'Isra Mikraj Nabi Muhammad SAW', shortLabel: 'Isra Mikraj', type: 'nasional' },
  { startDate: '2026-02-17', label: 'Tahun Baru Imlek 2577 Kongzili', shortLabel: 'Imlek 2577', type: 'nasional' },
  { startDate: '2026-03-19', label: 'Hari Suci Nyepi (Tahun Baru Saka 1948)', shortLabel: 'Nyepi', type: 'nasional' },
  { startDate: '2026-03-21', endDate: '2026-03-22', label: 'Hari Raya Idulfitri 1447 H', shortLabel: 'Idulfitri', type: 'nasional' },
  { startDate: '2026-04-03', label: 'Wafat Yesus Kristus', shortLabel: 'Wafat Kristus', type: 'nasional' },
  { startDate: '2026-04-05', label: 'Kebangkitan Yesus Kristus (Paskah)', shortLabel: 'Paskah', type: 'nasional' },
  { startDate: '2026-05-01', label: 'Hari Buruh Internasional', shortLabel: 'Hari Buruh', type: 'nasional' },
  { startDate: '2026-05-14', label: 'Kenaikan Yesus Kristus', shortLabel: 'Kenaikan', type: 'nasional' },
  { startDate: '2026-05-27', label: 'Hari Raya Idul Adha 1447 H', shortLabel: 'Idul Adha', type: 'nasional' },
  { startDate: '2026-05-31', label: 'Hari Raya Waisak 2570 BE', shortLabel: 'Waisak', type: 'nasional' },
  { startDate: '2026-06-01', label: 'Hari Lahir Pancasila', shortLabel: 'Pancasila', type: 'nasional' },
  { startDate: '2026-06-16', label: 'Tahun Baru Islam 1448 H', shortLabel: '1 Muharam', type: 'nasional' },
  { startDate: '2026-08-17', label: 'Hari Proklamasi Kemerdekaan RI', shortLabel: 'HUT RI', type: 'nasional' },
  { startDate: '2026-08-25', label: 'Maulid Nabi Muhammad SAW', shortLabel: 'Maulid Nabi', type: 'nasional' },
  { startDate: '2026-12-25', label: 'Hari Raya Natal', shortLabel: 'Natal', type: 'nasional' },

  // ======================== 2026 — CUTI BERSAMA ========================
  { startDate: '2026-02-16', label: 'Cuti Bersama Tahun Baru Imlek', shortLabel: 'Cuti Imlek', type: 'cuti' },
  { startDate: '2026-03-18', label: 'Cuti Bersama Hari Suci Nyepi', shortLabel: 'Cuti Nyepi', type: 'cuti' },
  { startDate: '2026-03-20', label: 'Cuti Bersama Idulfitri 1447 H', shortLabel: 'Cuti Lebaran', type: 'cuti' },
  { startDate: '2026-03-23', endDate: '2026-03-24', label: 'Cuti Bersama Idulfitri 1447 H', shortLabel: 'Cuti Lebaran', type: 'cuti' },
  { startDate: '2026-05-15', label: 'Cuti Bersama Kenaikan Yesus Kristus', shortLabel: 'Cuti Bersama', type: 'cuti' },
  { startDate: '2026-05-28', label: 'Cuti Bersama Idul Adha 1447 H', shortLabel: 'Cuti Idul Adha', type: 'cuti' },
  { startDate: '2026-12-24', label: 'Cuti Bersama Hari Raya Natal', shortLabel: 'Cuti Natal', type: 'cuti' },

  // ======================== 2026 — KALENDER PENDIDIKAN ========================
  { startDate: '2026-07-01', endDate: '2026-07-12', label: 'Libur Kenaikan Kelas / Akhir Tahun Ajaran', shortLabel: 'Libur Sekolah', type: 'libur-sekolah' },
  { startDate: '2026-07-13', label: 'Hari Pertama Masuk Sekolah (TA 2026/2027)', shortLabel: 'Masuk Sekolah', type: 'akademik' },
  { startDate: '2026-07-13', endDate: '2026-07-17', label: 'MPLS (Masa Pengenalan Lingkungan Sekolah)', shortLabel: 'MPLS', type: 'akademik' },
  { startDate: '2026-12-18', label: 'Penyerahan Rapor Semester Ganjil', shortLabel: 'Rapor Smt 1', type: 'akademik' },
  { startDate: '2026-12-21', endDate: '2026-12-31', label: 'Libur Semester Ganjil TA 2026/2027', shortLabel: 'Libur Smt 1', type: 'libur-sekolah' },

  // ======================== 2027 — HARI LIBUR NASIONAL ========================
  { startDate: '2027-01-01', label: 'Tahun Baru 2027 Masehi', shortLabel: 'Tahun Baru', type: 'nasional' },
  { startDate: '2027-01-05', label: 'Isra Mikraj Nabi Muhammad SAW 1448 H', shortLabel: 'Isra Mikraj', type: 'nasional' },
  { startDate: '2027-02-06', label: 'Tahun Baru Imlek 2578 Kongzili', shortLabel: 'Imlek 2578', type: 'nasional' },
  { startDate: '2027-03-08', label: 'Hari Suci Nyepi (Tahun Baru Saka 1949)', shortLabel: 'Nyepi', type: 'nasional' },
  { startDate: '2027-03-10', endDate: '2027-03-11', label: 'Hari Raya Idulfitri 1448 H', shortLabel: 'Idulfitri', type: 'nasional' },
  { startDate: '2027-03-26', label: 'Wafat Yesus Kristus', shortLabel: 'Wafat Kristus', type: 'nasional' },
  { startDate: '2027-03-28', label: 'Kebangkitan Yesus Kristus (Paskah)', shortLabel: 'Paskah', type: 'nasional' },
  { startDate: '2027-05-01', label: 'Hari Buruh Internasional', shortLabel: 'Hari Buruh', type: 'nasional' },
  { startDate: '2027-05-06', label: 'Kenaikan Yesus Kristus', shortLabel: 'Kenaikan', type: 'nasional' },
  { startDate: '2027-05-17', label: 'Hari Raya Idul Adha 1448 H', shortLabel: 'Idul Adha', type: 'nasional' },
  { startDate: '2027-05-20', label: 'Hari Raya Waisak 2571 BE', shortLabel: 'Waisak', type: 'nasional' },
  { startDate: '2027-06-01', label: 'Hari Lahir Pancasila', shortLabel: 'Pancasila', type: 'nasional' },
  { startDate: '2027-06-06', label: 'Tahun Baru Islam 1449 H', shortLabel: '1 Muharam', type: 'nasional' },
  { startDate: '2027-08-15', label: 'Maulid Nabi Muhammad SAW 1449 H', shortLabel: 'Maulid Nabi', type: 'nasional' },
  { startDate: '2027-08-17', label: 'Hari Proklamasi Kemerdekaan RI', shortLabel: 'HUT RI', type: 'nasional' },
  { startDate: '2027-12-25', label: 'Hari Raya Natal', shortLabel: 'Natal', type: 'nasional' },
  { startDate: '2027-12-26', label: 'Isra Mikraj Nabi Muhammad SAW 1449 H', shortLabel: 'Isra Mikraj', type: 'nasional' },

  // ======================== 2027 — CUTI BERSAMA ========================
  { startDate: '2027-02-05', label: 'Cuti Bersama Tahun Baru Imlek', shortLabel: 'Cuti Imlek', type: 'cuti' },
  { startDate: '2027-03-09', label: 'Cuti Bersama Idulfitri 1448 H', shortLabel: 'Cuti Lebaran', type: 'cuti' },
  { startDate: '2027-03-12', label: 'Cuti Bersama Idulfitri 1448 H', shortLabel: 'Cuti Lebaran', type: 'cuti' },
  { startDate: '2027-03-15', label: 'Cuti Bersama Idulfitri 1448 H', shortLabel: 'Cuti Lebaran', type: 'cuti' },
  { startDate: '2027-03-25', label: 'Cuti Bersama Wafat Yesus Kristus', shortLabel: 'Cuti Bersama', type: 'cuti' },
  { startDate: '2027-05-18', label: 'Cuti Bersama Idul Adha 1448 H', shortLabel: 'Cuti Idul Adha', type: 'cuti' },
  { startDate: '2027-05-19', label: 'Cuti Bersama Hari Raya Waisak', shortLabel: 'Cuti Waisak', type: 'cuti' },
  { startDate: '2027-12-24', label: 'Cuti Bersama Hari Raya Natal', shortLabel: 'Cuti Natal', type: 'cuti' },

  // ======================== 2027 — KALENDER PENDIDIKAN ========================
  { startDate: '2027-01-02', endDate: '2027-01-03', label: 'Libur Semester Ganjil TA 2026/2027', shortLabel: 'Libur Smt 1', type: 'libur-sekolah' },
  { startDate: '2027-01-04', label: 'Hari Pertama Masuk Semester Genap', shortLabel: 'Masuk Smt 2', type: 'akademik' },
  { startDate: '2027-06-18', label: 'Penyerahan Rapor Kenaikan Kelas', shortLabel: 'Rapor Kenaikan', type: 'akademik' },
  { startDate: '2027-06-21', endDate: '2027-07-11', label: 'Libur Semester Genap / Kenaikan Kelas', shortLabel: 'Libur Kenaikan', type: 'libur-sekolah' },
];

const ENTRY_PRIORITY: Record<EducationEntryType, number> = {
  nasional: 4,
  cuti: 3,
  'libur-sekolah': 2,
  akademik: 1,
};

const HOLIDAY_MAP_CACHE = new Map<string, EducationCalendarEntry[]>();

function getEntriesByDateMap() {
  if (HOLIDAY_MAP_CACHE.size > 0) return HOLIDAY_MAP_CACHE;
  for (const entry of EDUCATION_CALENDAR_ENTRIES) {
    const start = parseIsoDate(entry.startDate);
    const end = parseIsoDate(entry.endDate || entry.startDate);
    const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    while (cursor <= end) {
      const iso = toIsoDate(cursor);
      const list = HOLIDAY_MAP_CACHE.get(iso);
      if (list) list.push(entry);
      else HOLIDAY_MAP_CACHE.set(iso, [entry]);
      cursor.setDate(cursor.getDate() + 1);
    }
  }
  for (const [iso, list] of HOLIDAY_MAP_CACHE.entries()) {
    HOLIDAY_MAP_CACHE.set(
      iso,
      [...list].sort((a, b) => ENTRY_PRIORITY[b.type] - ENTRY_PRIORITY[a.type])
    );
  }
  return HOLIDAY_MAP_CACHE;
}

export function getDayHolidayInfo(iso: string): DayHolidayInfo {
  const dt = parseIsoDate(iso);
  const isSunday = dt.getDay() === 0;
  const entries = getEntriesByDateMap().get(iso) ?? [];
  const hasNational = entries.some((e) => e.type === 'nasional');
  const hasCuti = entries.some((e) => e.type === 'cuti');
  const isSchoolBreak = entries.some((e) => e.type === 'libur-sekolah');

  return {
    iso,
    isSunday,
    isRedDate: isSunday || hasNational,
    isHoliday: hasNational || hasCuti || isSchoolBreak,
    isSchoolBreak,
    entries,
    primaryEntry: entries[0],
  };
}

export function getMonthEducationEntries(
  year: number,
  monthIndex: number
): EducationCalendarEntry[] {
  const monthStart = toIsoDate(new Date(year, monthIndex, 1));
  const monthEnd = toIsoDate(new Date(year, monthIndex + 1, 0));
  return EDUCATION_CALENDAR_ENTRIES.filter((entry) => {
    const end = entry.endDate || entry.startDate;
    return entry.startDate <= monthEnd && end >= monthStart;
  }).sort((a, b) => a.startDate.localeCompare(b.startDate));
}

export function formatEntryDateRange(entry: EducationCalendarEntry, months: string[]): string {
  const s = parseIsoDate(entry.startDate);
  const sLabel = `${s.getDate()} ${months[s.getMonth()].slice(0, 3)}`;
  if (!entry.endDate || entry.endDate === entry.startDate) {
    return sLabel;
  }
  const e = parseIsoDate(entry.endDate);
  if (s.getMonth() === e.getMonth()) {
    return `${s.getDate()}–${e.getDate()} ${months[e.getMonth()].slice(0, 3)}`;
  }
  return `${sLabel} – ${e.getDate()} ${months[e.getMonth()].slice(0, 3)}`;
}

export const ENTRY_TYPE_LABEL: Record<EducationEntryType, string> = {
  nasional: 'Libur Nasional',
  cuti: 'Cuti Bersama',
  'libur-sekolah': 'Libur Sekolah',
  akademik: 'Kalender Pendidikan',
};
