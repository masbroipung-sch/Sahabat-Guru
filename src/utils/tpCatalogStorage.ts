const TP_CATALOG_STORAGE_KEY = 'sahabat_guru_tp_catalog_v1';

type TpCatalogMap = Record<string, string[]>;

function buildKey(className: string, subject: string): string {
  return `${className.trim().toLowerCase()}__${subject.trim().toLowerCase()}`;
}

export function parseTpLines(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const cleaned = line
      .replace(/^\s*(?:TP\s*\d+\s*[:.)-]|\d+[.)]|[-•*])\s*/i, '')
      .trim()
      .slice(0, 160);
    if (!cleaned) continue;
    const norm = cleaned.toLowerCase();
    if (seen.has(norm)) continue;
    seen.add(norm);
    out.push(cleaned);
    if (out.length >= 40) break;
  }
  return out;
}

function readStore(): TpCatalogMap {
  try {
    const raw = localStorage.getItem(TP_CATALOG_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as TpCatalogMap) : {};
  } catch {
    return {};
  }
}

export function loadTpCatalog(className: string, subject: string): string[] {
  if (!className || !subject) return [];
  const store = readStore();
  const list = store[buildKey(className, subject)];
  return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string' && x.trim().length > 0) : [];
}

export function saveTpCatalog(className: string, subject: string, items: string[]): void {
  if (!className || !subject) return;
  try {
    const store = readStore();
    const cleaned = Array.from(
      new Set(items.map((x) => x.trim().slice(0, 160)).filter(Boolean))
    ).slice(0, 40);
    store[buildKey(className, subject)] = cleaned;
    localStorage.setItem(TP_CATALOG_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota issues cleanly
  }
}

export function summarizeTpForExam(items: Array<{ tpLabel?: string }>): string {
  const seen = new Set<string>();
  const labels: string[] = [];
  for (const item of items) {
    const label = (item.tpLabel || '').trim();
    if (!label) continue;
    const norm = label.toLowerCase();
    if (seen.has(norm)) continue;
    seen.add(norm);
    labels.push(label);
  }
  if (labels.length === 0) return 'TP 1';
  const joined = labels.join('; ');
  return joined.length <= 160 ? joined : `${joined.slice(0, 157)}...`;
}
