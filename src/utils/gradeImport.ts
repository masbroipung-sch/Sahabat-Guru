import * as XLSX from 'xlsx';
import { StudentRecord } from '../types';

export interface ParsedSheetTable {
  sheetName: string;
  headers: string[];
  rows: string[][];
}

export interface ParsedImportFile {
  fileName: string;
  sheets: ParsedSheetTable[];
}

export type ColumnRole =
  | 'ignore'
  | 'name'
  | 'nisn'
  | 'nis'
  | 'sh'
  | 'sas'
  | 'tpAchieved'
  | 'tpUnachieved';

export interface ColumnMapping {
  index: number;
  header: string;
  role: ColumnRole;
  shLabel?: string;
  tpLabel?: string;
}

export interface MatchedImportRow {
  rowIndex: number;
  rawName: string;
  rawNisn: string;
  student: StudentRecord | null;
  matchBy: 'nisn' | 'nis' | 'name' | 'fuzzy' | null;
  shValues: Record<number, string>; // columnIndex -> sanitized score string
  sasValue: string;
  tpAchieved: string;
  tpUnachieved: string;
}

export interface AppliedImportPayload {
  mode: 'merge' | 'replace';
  sourceLabel: string;
  shColumns: Array<{ colIndex: number; label: string; tpLabel: string }>;
  includeSasFound: boolean;
  rows: Array<{
    studentId: string;
    shScoresByColIndex: Record<number, string>;
    sasScore?: string;
    tpAchieved?: string;
    tpUnachieved?: string;
  }>;
}

function cellToString(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return '';
    return Number.isInteger(val) ? String(val) : String(Math.round(val));
  }
  if (typeof val === 'boolean') return val ? 'Ya' : 'Tidak';
  return String(val).replace(/\s+/g, ' ').trim();
}

export function normalizeScoreFromImport(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-' || trimmed === '—' || trimmed.toLowerCase() === 'n/a') {
    return '';
  }
  const normalized = trimmed.replace(',', '.').replace(/[^0-9.]/g, '');
  if (!normalized) return '';
  const num = Number(normalized);
  if (!Number.isFinite(num)) return '';
  const clamped = Math.max(0, Math.min(100, Math.round(num)));
  return String(clamped);
}

function normalizeName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeDigits(value: string): string {
  return value.replace(/[^0-9]/g, '').replace(/^0+/, '');
}

const HEADER_KEYWORDS = [
  'nama',
  'murid',
  'siswa',
  'peserta',
  'nisn',
  'nis',
  'nipd',
  'sumatif',
  'harian',
  'sh',
  'uh',
  'ph',
  'lm',
  'sas',
  'pas',
  'uas',
  'nilai',
  'rapor',
  'tp',
  'tujuan',
  'tercapai',
  'belum',
];

function extractHeaderAndBody(matrix: string[][]): { headers: string[]; rows: string[][] } {
  const nonEmptyRows = matrix.filter((r) => r.some((cell) => cell.trim() !== ''));
  if (nonEmptyRows.length === 0) return { headers: [], rows: [] };

  let bestIdx = 0;
  let bestScore = -1;
  const maxScan = Math.min(10, nonEmptyRows.length);

  for (let i = 0; i < maxScan; i++) {
    const row = nonEmptyRows[i];
    const filled = row.filter((c) => c.trim() !== '');
    if (filled.length < 2) continue;
    let kwHits = 0;
    for (const cell of filled) {
      const low = cell.toLowerCase();
      if (HEADER_KEYWORDS.some((kw) => low.includes(kw))) kwHits += 1;
    }
    const score = kwHits * 3 + Math.min(filled.length, 10);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  const rawHeaders = nonEmptyRows[bestIdx] || [];
  const maxCols = Math.max(
    rawHeaders.length,
    ...nonEmptyRows.slice(bestIdx + 1).map((r) => r.length),
    0
  );

  const headers = Array.from({ length: maxCols }, (_, idx) => {
    const h = (rawHeaders[idx] || '').trim();
    return h || `Kolom ${idx + 1}`;
  });

  const rows = nonEmptyRows
    .slice(bestIdx + 1)
    .map((r) => Array.from({ length: maxCols }, (_, idx) => (r[idx] || '').trim()))
    .filter((r) => r.some((c) => c !== ''));

  return { headers, rows };
}

function sheetToParsedTable(sheetName: string, ws: XLSX.WorkSheet): ParsedSheetTable {
  const rawMatrix = XLSX.utils.sheet_to_json<unknown[]>(ws, {
    header: 1,
    raw: false,
    defval: '',
  });
  const stringMatrix = rawMatrix.map((row) =>
    Array.isArray(row) ? row.map((cell) => cellToString(cell)) : []
  );
  const { headers, rows } = extractHeaderAndBody(stringMatrix);
  return { sheetName, headers, rows };
}

function extractArrayFromJson(parsed: unknown): Record<string, unknown>[] | null {
  if (Array.isArray(parsed)) {
    return parsed.filter(
      (item): item is Record<string, unknown> => !!item && typeof item === 'object' && !Array.isArray(item)
    );
  }
  if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    const preferredKeys = [
      'students',
      'siswa',
      'data',
      'grades',
      'nilai',
      'rows',
      'records',
      'items',
      'results',
      'hasil',
      'daftarNilai',
    ];
    for (const key of preferredKeys) {
      const candidate = obj[key];
      if (Array.isArray(candidate) && candidate.length > 0 && typeof candidate[0] === 'object') {
        return candidate.filter(
          (item): item is Record<string, unknown> =>
            !!item && typeof item === 'object' && !Array.isArray(item)
        );
      }
    }
    for (const val of Object.values(obj)) {
      if (Array.isArray(val) && val.length > 0 && typeof val[0] === 'object') {
        return val.filter(
          (item): item is Record<string, unknown> =>
            !!item && typeof item === 'object' && !Array.isArray(item)
        );
      }
    }
  }
  return null;
}

function flattenJsonRecord(record: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  Object.entries(record).forEach(([key, val]) => {
    if (Array.isArray(val)) {
      out[key] = val.map((v) => cellToString(v)).filter(Boolean).join(', ');
    } else if (val && typeof val === 'object') {
      Object.entries(val as Record<string, unknown>).forEach(([subKey, subVal]) => {
        if (Array.isArray(subVal)) {
          out[subKey] = subVal.map((v) => cellToString(v)).filter(Boolean).join(', ');
        } else {
          out[subKey] = cellToString(subVal);
        }
      });
    } else {
      out[key] = cellToString(val);
    }
  });
  return out;
}

export async function parseGradeImportFile(file: File): Promise<ParsedImportFile> {
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.json')) {
    const text = await file.text();
    let jsonData: unknown;
    try {
      jsonData = JSON.parse(text);
    } catch {
      throw new Error('Format JSON tidak valid. Pastikan file tidak rusak.');
    }
    const items = extractArrayFromJson(jsonData);
    if (!items || items.length === 0) {
      throw new Error('Tidak ditemukan daftar nilai siswa di dalam file JSON.');
    }
    const flatItems = items.map(flattenJsonRecord);
    const headerSet: string[] = [];
    flatItems.forEach((item) => {
      Object.keys(item).forEach((k) => {
        if (!headerSet.includes(k)) headerSet.push(k);
      });
    });
    const rows = flatItems.map((item) => headerSet.map((h) => item[h] || ''));
    return {
      fileName: file.name,
      sheets: [{ sheetName: 'JSON', headers: headerSet, rows }],
    };
  }

  if (lowerName.endsWith('.csv') || lowerName.endsWith('.tsv') || lowerName.endsWith('.txt')) {
    const text = await file.text();
    const parsed = parsePastedGradeText(text, file.name);
    if (parsed.headers.length === 0 || parsed.rows.length === 0) {
      throw new Error('File teks/CSV kosong atau format kolom belum terbaca.');
    }
    return {
      fileName: file.name,
      sheets: [parsed],
    };
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheets = workbook.SheetNames.map((name) =>
    sheetToParsedTable(name, workbook.Sheets[name])
  ).filter((s) => s.headers.length > 0 && s.rows.length > 0);

  if (sheets.length === 0) {
    throw new Error('Tidak ditemukan tabel nilai yang terbaca di dalam file spreadsheet.');
  }

  return { fileName: file.name, sheets };
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parsePastedGradeText(rawText: string, label = 'Data Tempel'): ParsedSheetTable {
  const cleanText = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!cleanText) return { sheetName: label, headers: [], rows: [] };

  const lines = cleanText.split('\n').filter((l) => l.trim().length > 0);
  const sample = lines.slice(0, 5).join('\n');

  const tabCount = (sample.match(/\t/g) || []).length;
  const semiCount = (sample.match(/;/g) || []).length;
  const commaCount = (sample.match(/,/g) || []).length;

  let delimiter = '\t';
  if (tabCount > 0) delimiter = '\t';
  else if (semiCount >= commaCount && semiCount > 0) delimiter = ';';
  else if (commaCount > 0) delimiter = ',';

  const matrix = lines.map((line) => splitDelimitedLine(line, delimiter));
  const { headers, rows } = extractHeaderAndBody(matrix);

  return { sheetName: label, headers, rows };
}

function parseShLabelAndTp(header: string, fallbackIndex: number): { shLabel: string; tpLabel: string } {
  const parenMatch = header.match(/^([^(]+?)\s*\(([^)]+)\)\s*$/);
  if (parenMatch) {
    return {
      shLabel: parenMatch[1].trim(),
      tpLabel: parenMatch[2].trim(),
    };
  }
  const dashMatch = header.match(/^((?:sh|uh|ph|lm)\s*\d+)\s*[-–:]\s*(.+)$/i);
  if (dashMatch) {
    return {
      shLabel: dashMatch[1].trim().toUpperCase(),
      tpLabel: dashMatch[2].trim(),
    };
  }
  const clean = header.trim();
  if (/^(sh|uh|ph|lm)\s*\d+$/i.test(clean)) {
    const num = clean.match(/\d+/)?.[0] || String(fallbackIndex);
    return {
      shLabel: clean.toUpperCase().replace(/\s+/g, ' '),
      tpLabel: `TP ${num}`,
    };
  }
  return {
    shLabel: `SH ${fallbackIndex}`,
    tpLabel: clean,
  };
}

export function detectColumnMappings(headers: string[]): ColumnMapping[] {
  let shCounter = 1;
  let foundName = false;
  let foundNisn = false;
  let foundNis = false;
  let foundSas = false;
  let foundTpAch = false;
  let foundTpUnach = false;

  return headers.map((rawHeader, index) => {
    const h = rawHeader.toLowerCase().trim();

    // Exact ignores first (summary columns computed automatically)
    if (/^(no|nomor|no\.|urut|#)$/i.test(rawHeader.trim())) {
      return { index, header: rawHeader, role: 'ignore' };
    }
    if (/(rata[-\s]?rata|rerata|avg|average|jumlah|total|peringkat|rank|rapor|nilai akhir|^na$)/i.test(h)) {
      return { index, header: rawHeader, role: 'ignore' };
    }
    if (/(kelas|rombel|gender|jk|jenis kelamin|keterangan|status|ket\.?|catatan|tuntas)/i.test(h)) {
      return { index, header: rawHeader, role: 'ignore' };
    }

    // TP Unachieved before Achieved (because "belum tercapai" contains "tercapai")
    if (
      !foundTpUnach &&
      /(belum\s*(tercapai|tuntas)|tidak\s*(tercapai|tuntas)|perlu\s*(bimbingan|pendampingan)|tp\s*belum|unachieved)/i.test(h)
    ) {
      foundTpUnach = true;
      return { index, header: rawHeader, role: 'tpUnachieved' };
    }

    if (
      !foundTpAch &&
      /(tp\s*tercapai|sudah\s*tercapai|ketercapaian|capaian\s*tp|achieved|\btercapai\b)/i.test(h)
    ) {
      foundTpAch = true;
      return { index, header: rawHeader, role: 'tpAchieved' };
    }

    // Identifiers
    if (!foundNisn && /\bnisn\b/i.test(h)) {
      foundNisn = true;
      return { index, header: rawHeader, role: 'nisn' };
    }

    if (!foundNis && /\b(nis|nipd|no\s*induk)\b/i.test(h)) {
      foundNis = true;
      return { index, header: rawHeader, role: 'nis' };
    }

    if (!foundName && /(nama|murid|siswa|peserta\s*didik|student)/i.test(h)) {
      foundName = true;
      return { index, header: rawHeader, role: 'name' };
    }

    // SAS / PAS / Sumatif Akhir Semester
    if (
      !foundSas &&
      /(\bsas\b|\bpas\b|\buas\b|akhir\s*semester|sumatif\s*semester|asesmen\s*akhir|penilaian\s*akhir)/i.test(h)
    ) {
      foundSas = true;
      return { index, header: rawHeader, role: 'sas' };
    }

    // Sumatif Harian / PH / UH / LM / TP score columns
    if (
      /(\bsh\s*\d*\b|\buh\s*\d*\b|\bph\s*\d*\b|\blm\s*\d*\b|sumatif|harian|lingkup\s*materi|ulangan|\btp\s*\d+\b)/i.test(
        h
      )
    ) {
      const { shLabel, tpLabel } = parseShLabelAndTp(rawHeader, shCounter);
      shCounter += 1;
      return { index, header: rawHeader, role: 'sh', shLabel, tpLabel };
    }

    return { index, header: rawHeader, role: 'ignore' };
  });
}

function matchStudent(
  rawName: string,
  rawNisn: string,
  rawNis: string,
  students: StudentRecord[]
): { student: StudentRecord | null; matchBy: 'nisn' | 'nis' | 'name' | 'fuzzy' | null } {
  const cleanNisn = normalizeDigits(rawNisn);
  if (cleanNisn.length >= 6) {
    const found = students.find((s) => normalizeDigits(s.nisn) === cleanNisn);
    if (found) return { student: found, matchBy: 'nisn' };
  }

  const cleanNis = normalizeDigits(rawNis);
  if (cleanNis.length >= 3) {
    const found = students.find((s) => normalizeDigits(s.nis) === cleanNis);
    if (found) return { student: found, matchBy: 'nis' };
  }

  const normName = normalizeName(rawName);
  if (!normName) return { student: null, matchBy: null };

  const exact = students.find((s) => normalizeName(s.name) === normName);
  if (exact) return { student: exact, matchBy: 'name' };

  const queryTokens = normName.split(' ').filter((t) => t.length >= 2);
  if (queryTokens.length === 0) return { student: null, matchBy: null };

  let bestStudent: StudentRecord | null = null;
  let bestScore = 0;

  for (const s of students) {
    const sNorm = normalizeName(s.name);
    if (sNorm.includes(normName) || normName.includes(sNorm)) {
      const ratio =
        Math.min(normName.length, sNorm.length) / Math.max(normName.length, sNorm.length);
      if (ratio >= 0.55 && ratio > bestScore) {
        bestScore = ratio;
        bestStudent = s;
      }
      continue;
    }

    const sTokens = sNorm.split(' ').filter((t) => t.length >= 2);
    const hits = queryTokens.filter((t) => sTokens.includes(t)).length;
    const score = hits / Math.max(queryTokens.length, Math.min(sTokens.length, queryTokens.length + 1));
    if (hits >= 2 && score >= 0.65 && score > bestScore) {
      bestScore = score;
      bestStudent = s;
    }
  }

  if (bestStudent) return { student: bestStudent, matchBy: 'fuzzy' };
  return { student: null, matchBy: null };
}

export function buildMatchedRows(
  rows: string[][],
  mappings: ColumnMapping[],
  students: StudentRecord[]
): MatchedImportRow[] {
  const nameIdx = mappings.find((m) => m.role === 'name')?.index ?? -1;
  const nisnIdx = mappings.find((m) => m.role === 'nisn')?.index ?? -1;
  const nisIdx = mappings.find((m) => m.role === 'nis')?.index ?? -1;
  const sasIdx = mappings.find((m) => m.role === 'sas')?.index ?? -1;
  const tpAchIdx = mappings.find((m) => m.role === 'tpAchieved')?.index ?? -1;
  const tpUnachIdx = mappings.find((m) => m.role === 'tpUnachieved')?.index ?? -1;
  const shCols = mappings.filter((m) => m.role === 'sh');

  return rows.map((row, rowIndex) => {
    const rawName = nameIdx >= 0 ? (row[nameIdx] || '').trim() : '';
    const rawNisn = nisnIdx >= 0 ? (row[nisnIdx] || '').trim() : '';
    const rawNis = nisIdx >= 0 ? (row[nisIdx] || '').trim() : '';
    const { student, matchBy } = matchStudent(rawName, rawNisn, rawNis, students);

    const shValues: Record<number, string> = {};
    shCols.forEach((col) => {
      shValues[col.index] = normalizeScoreFromImport(row[col.index] || '');
    });

    const sasValue = sasIdx >= 0 ? normalizeScoreFromImport(row[sasIdx] || '') : '';
    const tpAchieved = tpAchIdx >= 0 ? (row[tpAchIdx] || '').trim() : '';
    const tpUnachieved = tpUnachIdx >= 0 ? (row[tpUnachIdx] || '').trim() : '';

    return {
      rowIndex,
      rawName,
      rawNisn,
      student,
      matchBy,
      shValues,
      sasValue,
      tpAchieved,
      tpUnachieved,
    };
  });
}

export function downloadGradeTemplateXlsx(params: {
  className: string;
  subject: string;
  semester: string;
  students: StudentRecord[];
}) {
  const { className, subject, semester, students } = params;
  const headers = [
    'No',
    'NISN',
    'Nama Murid',
    'SH 1 (TP 1)',
    'SH 2 (TP 2)',
    'SH 3 (TP 3)',
    'SAS',
    'TP Tercapai',
    'TP Belum Tercapai',
  ];

  const body = students.map((stu, idx) => [
    idx + 1,
    stu.nisn || '',
    stu.name,
    '',
    '',
    '',
    '',
    '',
    '',
  ]);

  const ws = XLSX.utils.aoa_to_sheet([headers, ...body]);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 14 },
    { wch: 32 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 10 },
    { wch: 28 },
    { wch: 28 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Daftar Nilai');
  const safeClass = className.replace(/\s+/g, '_');
  const safeSubject = subject.replace(/\s+/g, '_');
  XLSX.writeFile(wb, `Template_Nilai_${safeClass}_${safeSubject}_${semester}.xlsx`);
}
