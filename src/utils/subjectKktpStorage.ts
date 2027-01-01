import { DEFAULT_SD_SUBJECTS } from '../data/guruDefaults';
import { SubjectMaster } from '../types';

const SUBJECT_KKTP_STORAGE_KEY = 'sahabat_guru_subject_kktp_v1';

function normalizeSubjectKey(subjectName: string): string {
  return subjectName.trim().toLowerCase().replace(/\s+/g, ' ');
}

function clampKktp(val: number): number {
  return Math.max(1, Math.min(100, Math.round(val)));
}

export function getAllSubjectKktpMap(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(SUBJECT_KKTP_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: Record<string, number> = {};
    Object.entries(parsed as Record<string, unknown>).forEach(([k, v]) => {
      const num = Number(v);
      if (Number.isFinite(num) && num >= 1 && num <= 100) {
        clean[normalizeSubjectKey(k)] = clampKktp(num);
      }
    });
    return clean;
  } catch {
    return {};
  }
}

export function getSubjectKktp(subjectName: string, subjects?: SubjectMaster[]): number {
  const key = normalizeSubjectKey(subjectName);
  const stored = getAllSubjectKktpMap();
  if (stored[key] !== undefined) {
    return stored[key];
  }
  const fromMaster = subjects?.find((s) => normalizeSubjectKey(s.name) === key);
  if (fromMaster && typeof fromMaster.kktp === 'number' && Number.isFinite(fromMaster.kktp)) {
    return clampKktp(fromMaster.kktp);
  }
  const fromDefaults = DEFAULT_SD_SUBJECTS.find(
    (s) => normalizeSubjectKey(s.name) === key || normalizeSubjectKey(s.code) === key
  );
  if (fromDefaults && typeof fromDefaults.kktp === 'number') {
    return clampKktp(fromDefaults.kktp);
  }
  return 75;
}

export function setSubjectKktp(subjectName: string, kktp: number): number {
  const clean = clampKktp(kktp);
  try {
    const map = getAllSubjectKktpMap();
    map[normalizeSubjectKey(subjectName)] = clean;
    window.localStorage.setItem(SUBJECT_KKTP_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
  return clean;
}
