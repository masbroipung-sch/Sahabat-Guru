// Tanggal perangkat (zona waktu lokal), dibaca saat aplikasi dimuat.
const now = new Date();
export const TODAY_ISO = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

export const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const INDONESIAN_DAYS_FULL = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

export const INDONESIAN_DAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
export const INDONESIAN_DAYS_MON_FIRST = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatLongDate(iso: string): string {
  const dt = parseIsoDate(iso);
  return `${INDONESIAN_DAYS_FULL[dt.getDay()]}, ${dt.getDate()} ${INDONESIAN_MONTHS[dt.getMonth()]} ${dt.getFullYear()}`;
}

export function formatShortDate(iso: string): string {
  const dt = parseIsoDate(iso);
  return `${dt.getDate()} ${INDONESIAN_MONTHS[dt.getMonth()].slice(0, 3)} ${dt.getFullYear()}`;
}

export function formatDayMonth(iso: string): string {
  const dt = parseIsoDate(iso);
  return `${dt.getDate()} ${INDONESIAN_MONTHS[dt.getMonth()].slice(0, 3)}`;
}

export function getMonthGridDays(year: number, monthIndex: number): {
  date: Date;
  iso: string;
  inCurrentMonth: boolean;
}[] {
  const firstDay = new Date(year, monthIndex, 1);
  // Convert Sun=0..Sat=6 to Mon=0..Sun=6
  const startOffset = (firstDay.getDay() + 6) % 7;
  const startDate = new Date(year, monthIndex, 1 - startOffset);

  const days: { date: Date; iso: string; inCurrentMonth: boolean }[] = [];
  for (let i = 0; i < 42; i++) {
    const dt = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
    days.push({
      date: dt,
      iso: toIsoDate(dt),
      inCurrentMonth: dt.getMonth() === monthIndex,
    });
  }
  return days;
}

export function getWeekDays(anchorIso: string): { date: Date; iso: string }[] {
  const anchor = parseIsoDate(anchorIso);
  const offset = (anchor.getDay() + 6) % 7;
  const monday = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - offset);
  return Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    return { date: dt, iso: toIsoDate(dt) };
  });
}

export function shiftDate(iso: string, deltaDays: number): string {
  const dt = parseIsoDate(iso);
  dt.setDate(dt.getDate() + deltaDays);
  return toIsoDate(dt);
}

export function shiftMonth(year: number, monthIndex: number, delta: number): { year: number; month: number } {
  const dt = new Date(year, monthIndex + delta, 1);
  return { year: dt.getFullYear(), month: dt.getMonth() };
}

export function daysUntil(targetIso: string, fromIso: string = TODAY_ISO): number {
  const a = parseIsoDate(targetIso).getTime();
  const b = parseIsoDate(fromIso).getTime();
  return Math.round((a - b) / (1000 * 60 * 60 * 24));
}

export function formatRelativeDue(targetIso: string): string {
  const diff = daysUntil(targetIso);
  if (diff === 0) return 'Hari ini';
  if (diff === 1) return 'Besok';
  if (diff === -1) return 'Terlambat 1 hari';
  if (diff < -1) return `Terlambat ${Math.abs(diff)} hari`;
  if (diff <= 7) return `${diff} hari lagi`;
  return formatShortDate(targetIso);
}
