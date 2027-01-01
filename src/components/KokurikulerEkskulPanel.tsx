import {
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Info,
  Plus,
  Printer,
  Save,
  Search,
  Trash2,
} from './icons/SolarIconFamily';
import { useEffect, useMemo, useState } from 'react';
import {
  saveReportNote,
  subscribeReportNotes,
} from '../services/gradeExtrasService';
import {
  SchoolProfile,
  StudentAttendanceRecord,
} from '../types';
import {
  AttitudeGrade,
  EkskulEntry,
  KokurikulerEntry,
  ReportNoteRecord,
} from '../types/exam';
import { aggregateClassAttendanceForSemester } from '../utils/attendanceSummary';
import {
  formatKokurikulerActivityLine,
  formatKokurikulerDimensionLine,
  KOKURIKULER_BENTUK_OPTIONS,
  KOKURIKULER_PREDIKAT_OPTIONS,
  KOKURIKULER_REGULATION_REF,
  KokurikulerPredikat,
  PROFIL_LULUSAN_DIMENSI,
} from '../utils/kokurikulerRegulasi';
import {
  DEFAULT_EKSKUL_TEMPLATE,
  DEFAULT_KOKURIKULER_TEMPLATE,
  EKSKUL_PRESETS,
  StudentComputedSummary,
} from './CatatanRaporPanel';
import {
  SHEET_FIELD_CLASS,
  SHEET_META_SELECT_CLASS,
} from './CleanSheet';
import { useDocumentPreview } from './DocumentExportPreviewModal';

interface KokurikulerEkskulPanelProps {
  sheetId: string | null;
  legacySheetId?: string | null;
  cloudUid: string | null;
  profile: SchoolProfile;
  userName: string;
  userNip?: string;
  classNameLabel: string;
  semesterLabel: 'Ganjil' | 'Genap';
  computedRows: StudentComputedSummary[];
  attendanceRecords?: StudentAttendanceRecord[];
}

interface LocalHomeroomCacheEntry {
  attitude: AttitudeGrade;
  characterNotes: string;
  teacherNote: string;
  attendanceSick: number;
  attendancePermit: number;
  attendanceAlpha: number;
}

interface LocalRaporExtrasEntry {
  kokurikulerItems: KokurikulerEntry[];
  ekskulItems: EkskulEntry[];
  parentResponse: string;
}

const LOCAL_HOMEROOM_NOTES_KEY = 'sahabat_guru_homeroom_notes_v1';
const RAPOR_EXTRAS_STORAGE_KEY = 'sahabat_guru_rapor_extras_v1';

function makeLocalHomeroomKey(className: string, semester: string, studentId: string): string {
  return `${className.trim().toLowerCase()}__${semester.trim().toLowerCase()}__${studentId}`;
}

function readLocalHomeroomStore(): Record<string, LocalHomeroomCacheEntry> {
  try {
    const raw = window.localStorage.getItem(LOCAL_HOMEROOM_NOTES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, LocalHomeroomCacheEntry>)
      : {};
  } catch {
    return {};
  }
}

function readLocalExtrasStore(): Record<string, LocalRaporExtrasEntry> {
  try {
    const raw = window.localStorage.getItem(RAPOR_EXTRAS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, LocalRaporExtrasEntry>)
      : {};
  } catch {
    return {};
  }
}

function saveLocalExtrasEntry(key: string, entry: LocalRaporExtrasEntry): void {
  try {
    const store = readLocalExtrasStore();
    store[key] = entry;
    window.localStorage.setItem(RAPOR_EXTRAS_STORAGE_KEY, JSON.stringify(store));
    window.dispatchEvent(new Event('sg-rapor-extras-updated'));
  } catch {
    // ignore storage quota errors
  }
}

export function KokurikulerEkskulPanel({
  sheetId,
  legacySheetId,
  cloudUid,
  profile,
  userName,
  userNip,
  classNameLabel,
  semesterLabel,
  computedRows,
  attendanceRecords = [],
}: KokurikulerEkskulPanelProps) {
  const { openPreview } = useDocumentPreview();
  const [homeroomNotesMap, setHomeroomNotesMap] = useState<Record<string, ReportNoteRecord>>({});
  const [legacyNotesMap, setLegacyNotesMap] = useState<Record<string, ReportNoteRecord>>({});
  const [localStoreVersion, setLocalStoreVersion] = useState(0);

  const [selectedId, setSelectedId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'absen' | 'nama'>('absen');
  const [showRegulasiInfo, setShowRegulasiInfo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [applyingClass, setApplyingClass] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [kokurikulerItems, setKokurikulerItems] = useState<KokurikulerEntry[]>(
    DEFAULT_KOKURIKULER_TEMPLATE
  );
  const [ekskulItems, setEkskulItems] = useState<EkskulEntry[]>(DEFAULT_EKSKUL_TEMPLATE);
  const [parentResponse, setParentResponse] = useState('');

  // Quick builder for Kokurikuler 2025/2026
  const [kokuActivityInput, setKokuActivityInput] = useState(
    'Eksplorasi Warna Budaya & Proyek Lintas Disiplin Sekolah'
  );
  const [kokuDimensiId, setKokuDimensiId] = useState(PROFIL_LULUSAN_DIMENSI[3].id);
  const [kokuSubdimensi, setKokuSubdimensi] = useState(
    PROFIL_LULUSAN_DIMENSI[3].subdimensions[0]
  );
  const [kokuPredikat, setKokuPredikat] = useState<KokurikulerPredikat>('Cakap');

  const selectedDimensiObj = useMemo(
    () =>
      PROFIL_LULUSAN_DIMENSI.find((d) => d.id === kokuDimensiId) || PROFIL_LULUSAN_DIMENSI[0],
    [kokuDimensiId]
  );

  const notesMap = useMemo(
    () => ({ ...legacyNotesMap, ...homeroomNotesMap }),
    [legacyNotesMap, homeroomNotesMap]
  );

  const classAttendanceSummary = useMemo(
    () => aggregateClassAttendanceForSemester(attendanceRecords, classNameLabel, semesterLabel),
    [attendanceRecords, classNameLabel, semesterLabel]
  );

  useEffect(() => {
    if (!sheetId || !cloudUid) {
      setHomeroomNotesMap({});
      return;
    }
    return subscribeReportNotes(
      sheetId,
      cloudUid,
      (map) => setHomeroomNotesMap(map),
      () => {}
    );
  }, [sheetId, cloudUid]);

  useEffect(() => {
    if (!legacySheetId || !cloudUid || legacySheetId === sheetId) {
      setLegacyNotesMap({});
      return;
    }
    return subscribeReportNotes(
      legacySheetId,
      cloudUid,
      (map) => setLegacyNotesMap(map),
      () => {}
    );
  }, [legacySheetId, sheetId, cloudUid]);

  useEffect(() => {
    if (!selectedId && computedRows.length > 0) {
      setSelectedId(computedRows[0].student.id);
    } else if (
      selectedId &&
      computedRows.length > 0 &&
      !computedRows.some((r) => r.student.id === selectedId)
    ) {
      setSelectedId(computedRows[0].student.id);
    }
  }, [computedRows, selectedId]);

  const activeRow = useMemo(
    () => computedRows.find((r) => r.student.id === selectedId) || null,
    [computedRows, selectedId]
  );

  useEffect(() => {
    if (!activeRow) return;
    const saved = notesMap[activeRow.student.id];
    const localKey = makeLocalHomeroomKey(classNameLabel, semesterLabel, activeRow.student.id);
    const localExtras = readLocalExtrasStore()[localKey];

    if (saved?.kokurikulerItems && saved.kokurikulerItems.length > 0) {
      setKokurikulerItems(saved.kokurikulerItems);
    } else if (localExtras?.kokurikulerItems && localExtras.kokurikulerItems.length > 0) {
      setKokurikulerItems(localExtras.kokurikulerItems);
    } else {
      setKokurikulerItems(DEFAULT_KOKURIKULER_TEMPLATE);
    }

    if (saved?.ekskulItems && saved.ekskulItems.length > 0) {
      setEkskulItems(saved.ekskulItems);
    } else if (localExtras?.ekskulItems && localExtras.ekskulItems.length > 0) {
      setEkskulItems(localExtras.ekskulItems);
    } else {
      setEkskulItems(DEFAULT_EKSKUL_TEMPLATE);
    }

    setParentResponse(saved?.parentResponse ?? localExtras?.parentResponse ?? '');
  }, [activeRow?.student.id, notesMap, classNameLabel, semesterLabel]);

  const studentExtrasMeta = useMemo(() => {
    const localExtras = readLocalExtrasStore();
    const map: Record<string, { kokuCount: number; ekskulCount: number; customSaved: boolean }> = {};
    computedRows.forEach((row) => {
      const saved = notesMap[row.student.id];
      const local = localExtras[makeLocalHomeroomKey(classNameLabel, semesterLabel, row.student.id)];
      const kokuList =
        saved?.kokurikulerItems && saved.kokurikulerItems.length > 0
          ? saved.kokurikulerItems
          : local?.kokurikulerItems || DEFAULT_KOKURIKULER_TEMPLATE;
      const eksList =
        saved?.ekskulItems && saved.ekskulItems.length > 0
          ? saved.ekskulItems
          : local?.ekskulItems || DEFAULT_EKSKUL_TEMPLATE;
      map[row.student.id] = {
        kokuCount: kokuList.filter((k) => !k.hidden && k.text.trim()).length,
        ekskulCount: eksList.filter((e) => !e.hidden && e.name.trim()).length,
        customSaved: Boolean(
          (saved?.kokurikulerItems && saved.kokurikulerItems.length > 0) ||
            (saved?.ekskulItems && saved.ekskulItems.length > 0) ||
            local
        ),
      };
    });
    return map;
  }, [computedRows, notesMap, classNameLabel, semesterLabel, localStoreVersion]);

  const displayRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const indexed = computedRows.map((row, idx) => ({ row, absen: idx + 1 }));
    const filtered = indexed.filter(({ row, absen }) => {
      if (!q) return true;
      return (
        row.student.name.toLowerCase().includes(q) ||
        (row.student.nis || '').toLowerCase().includes(q) ||
        String(absen) === q
      );
    });
    if (sortBy === 'nama') {
      filtered.sort((a, b) => a.row.student.name.localeCompare(b.row.student.name, 'id'));
    }
    return filtered;
  }, [computedRows, searchQuery, sortBy]);

  const normalizedKokurikuler = () =>
    kokurikulerItems.slice(0, 10).map((k) => ({
      id: k.id,
      text: k.text.slice(0, 600),
      hidden: Boolean(k.hidden),
    }));

  const normalizedEkskul = () =>
    ekskulItems.slice(0, 15).map((e) => ({
      id: e.id,
      name: e.name.slice(0, 80),
      description: e.description.slice(0, 400),
      hidden: Boolean(e.hidden),
    }));

  const handleSave = async () => {
    if (!activeRow) return;
    setSaving(true);
    try {
      const localKey = makeLocalHomeroomKey(classNameLabel, semesterLabel, activeRow.student.id);
      const nextKoku = normalizedKokurikuler();
      const nextEks = normalizedEkskul();
      const nextParent = parentResponse.slice(0, 500);

      saveLocalExtrasEntry(localKey, {
        kokurikulerItems: nextKoku,
        ekskulItems: nextEks,
        parentResponse: nextParent,
      });
      setLocalStoreVersion((v) => v + 1);

      if (sheetId && cloudUid) {
        const existingSaved = notesMap[activeRow.student.id];
        const localHr = readLocalHomeroomStore()[localKey];
        const stuAtt = classAttendanceSummary.byStudentId[activeRow.student.id];
        const sickVal =
          classAttendanceSummary.sessionCount > 0
            ? stuAtt?.sakit ?? 0
            : existingSaved?.attendanceSick ?? localHr?.attendanceSick ?? 0;
        const permitVal =
          classAttendanceSummary.sessionCount > 0
            ? stuAtt?.izin ?? 0
            : existingSaved?.attendancePermit ?? localHr?.attendancePermit ?? 0;
        const alphaVal =
          classAttendanceSummary.sessionCount > 0
            ? stuAtt?.alpa ?? 0
            : existingSaved?.attendanceAlpha ?? localHr?.attendanceAlpha ?? 0;

        await saveReportNote({
          sheetId,
          teacherUid: cloudUid,
          studentId: activeRow.student.id,
          studentName: activeRow.student.name,
          attitude: existingSaved?.attitude || localHr?.attitude || 'Baik',
          characterNotes: existingSaved?.characterNotes || localHr?.characterNotes || '',
          teacherNote: existingSaved?.teacherNote || localHr?.teacherNote || '',
          customDescription: existingSaved?.customDescription || '',
          attendanceSick: sickVal,
          attendancePermit: permitVal,
          attendanceAlpha: alphaVal,
          kokurikulerItems: nextKoku,
          ekskulItems: nextEks,
          parentResponse: nextParent,
        });
        setNotice(
          `Kokurikuler & ekskul Ananda ${activeRow.student.name} tersimpan ke Cloud.`
        );
      } else {
        setNotice(
          `Kokurikuler & ekskul Ananda ${activeRow.student.name} tersimpan lokal.`
        );
      }
      window.setTimeout(() => setNotice(null), 3200);
    } finally {
      setSaving(false);
    }
  };

  const handleApplyToClass = async () => {
    if (computedRows.length === 0) return;
    setApplyingClass(true);
    try {
      const nextKoku = normalizedKokurikuler();
      const nextEks = normalizedEkskul();
      const localExtrasStore = readLocalExtrasStore();
      const localHomeroomStore = readLocalHomeroomStore();

      computedRows.forEach((row) => {
        const key = makeLocalHomeroomKey(classNameLabel, semesterLabel, row.student.id);
        const prevExtra = localExtrasStore[key];
        saveLocalExtrasEntry(key, {
          kokurikulerItems: nextKoku,
          ekskulItems: nextEks,
          parentResponse: prevExtra?.parentResponse || '',
        });
      });
      setLocalStoreVersion((v) => v + 1);

      if (sheetId && cloudUid) {
        await Promise.all(
          computedRows.map((row) => {
            const existing = notesMap[row.student.id];
            const localHr =
              localHomeroomStore[makeLocalHomeroomKey(classNameLabel, semesterLabel, row.student.id)];
            const stuAtt = classAttendanceSummary.byStudentId[row.student.id];
            const sickVal =
              classAttendanceSummary.sessionCount > 0
                ? stuAtt?.sakit ?? 0
                : existing?.attendanceSick ?? localHr?.attendanceSick ?? 0;
            const permitVal =
              classAttendanceSummary.sessionCount > 0
                ? stuAtt?.izin ?? 0
                : existing?.attendancePermit ?? localHr?.attendancePermit ?? 0;
            const alphaVal =
              classAttendanceSummary.sessionCount > 0
                ? stuAtt?.alpa ?? 0
                : existing?.attendanceAlpha ?? localHr?.attendanceAlpha ?? 0;

            return saveReportNote({
              sheetId,
              teacherUid: cloudUid,
              studentId: row.student.id,
              studentName: row.student.name,
              attitude: existing?.attitude || localHr?.attitude || 'Baik',
              characterNotes: existing?.characterNotes || localHr?.characterNotes || '',
              teacherNote: existing?.teacherNote || localHr?.teacherNote || '',
              customDescription: existing?.customDescription || '',
              attendanceSick: sickVal,
              attendancePermit: permitVal,
              attendanceAlpha: alphaVal,
              kokurikulerItems: nextKoku,
              ekskulItems: nextEks,
              parentResponse: existing?.parentResponse || '',
            });
          })
        );
      }

      setNotice(
        `Format kokurikuler & daftar ekskul diterapkan ke ${computedRows.length} murid ${classNameLabel}.`
      );
      window.setTimeout(() => setNotice(null), 3200);
    } finally {
      setApplyingClass(false);
    }
  };

  const handleSetKokurikulerActivityLine = () => {
    const line = formatKokurikulerActivityLine(kokuActivityInput);
    setKokurikulerItems((prev) => {
      const idx = prev.findIndex((item) =>
        item.text.toLowerCase().startsWith('pada semester ini, ananda')
      );
      if (idx >= 0) {
        return prev.map((item, i) => (i === idx ? { ...item, text: line, hidden: false } : item));
      }
      return [{ id: `koku-act-${Date.now()}`, text: line, hidden: false }, ...prev].slice(0, 10);
    });
  };

  const handleAddKokurikulerDimension = () => {
    if (kokurikulerItems.length >= 10) return;
    const line = formatKokurikulerDimensionLine(
      selectedDimensiObj.label,
      kokuSubdimensi,
      kokuPredikat
    );
    setKokurikulerItems((prev) => [
      ...prev,
      { id: `koku-${Date.now()}`, text: line, hidden: false },
    ]);
  };

  const handlePrintRekap = () => {
    const todayLabel = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const localExtras = readLocalExtrasStore();

    const rows = computedRows.map((row, idx) => {
      const saved = notesMap[row.student.id];
      const local = localExtras[makeLocalHomeroomKey(classNameLabel, semesterLabel, row.student.id)];
      const kokuList = (
        saved?.kokurikulerItems?.length
          ? saved.kokurikulerItems
          : local?.kokurikulerItems || DEFAULT_KOKURIKULER_TEMPLATE
      ).filter((k) => !k.hidden && k.text.trim());
      const eksList = (
        saved?.ekskulItems?.length
          ? saved.ekskulItems
          : local?.ekskulItems || DEFAULT_EKSKUL_TEMPLATE
      ).filter((e) => !e.hidden && e.name.trim());

      return [
        String(idx + 1),
        row.student.name,
        kokuList.map((k) => k.text).join('\n• ') || '—',
        eksList.map((e) => `${e.name}: ${e.description}`).join('\n') || '—',
      ];
    });

    openPreview(
      {
        filename: `Kokurikuler_Ekskul_${classNameLabel.replace(/\s+/g, '_')}_${semesterLabel}.pdf`,
        title: 'REKAP PENILAIAN KOKURIKULER & EKSTRAKURIKULER',
        subtitle: `${classNameLabel} · Semester ${semesterLabel} · TA ${profile.academicYear}`,
        orientation: 'landscape',
        kopTop: profile.kopHeaderTop,
        kopSub: profile.kopHeaderSub,
        logoLeftUrl: profile.cityLogoUrl,
        logoRightUrl: profile.schoolLogoUrl,
        schoolName: profile.name,
        schoolMeta: `${profile.address} · NPSN ${profile.npsn}`,
        author: userName,
        sections: [
          {
            heading: 'Acuan Penilaian',
            body: `${KOKURIKULER_REGULATION_REF}. Penilaian kokurikuler disajikan secara deskriptif kualitatif tanpa angka (Berkembang, Cakap, Mahir) dan terpisah dari catatan wali kelas.`,
          },
        ],
        tables: [
          {
            caption: `Kokurikuler & Ekskul ${classNameLabel} (${computedRows.length} murid)`,
            headers: ['No', 'Nama Murid', 'Kokurikuler (8 Dimensi Profil Lulusan)', 'Ekstrakurikuler'],
            rows,
          },
        ],
        signature: {
          leftRole: 'Kepala Sekolah',
          leftName: profile.principalName || 'Kepala Sekolah',
          leftNip: profile.principalNip,
          rightPlaceDate: `${profile.city || 'Batu'}, ${todayLabel}`,
          rightRole: `Wali ${classNameLabel}`,
          rightName: userName,
          rightNip: userNip,
        },
        regulationBasis: [
          KOKURIKULER_REGULATION_REF,
          'Permendikbudristek Nomor 21 Tahun 2022 tentang Standar Penilaian Pendidikan',
        ],
        requirementStatus: 'Wajib',
      },
      'pdf'
    );
  };

  if (computedRows.length === 0) {
    return (
      <section className="sg-glass rounded-[16px] px-6 py-12 text-center text-[13px] text-[#587078] dark:text-[#98AEB6]">
        Belum ada data murid pada {classNameLabel}. Tambahkan murid melalui menu Arsip → Siswa.
      </section>
    );
  }

  return (
    <div className="space-y-3">
      {notice && (
        <div className="flex items-center gap-2 rounded-[12px] border border-emerald-500/20 bg-emerald-500/10 px-4 py-2 text-[12.5px] font-semibold text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-500/15 dark:text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={2} />
          <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[316px_minmax(0,1fr)] lg:items-start">
        {/* LEFT PANE: Clean Student Card List */}
        <aside className="rounded-[20px] border border-[#DCE8EA] bg-white/90 p-3.5 dark:border-white/[0.09] dark:bg-[#0F1B20] lg:sticky lg:top-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B828A] dark:text-[#8CA3AB]"
              strokeWidth={1.75}
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama atau no. absen..."
              aria-label="Cari murid"
              className="sg-input h-10 w-full rounded-[12px] pl-9 pr-3 text-[12.5px]"
            />
          </div>

          <div className="mt-2.5 flex items-center justify-between gap-2 px-0.5 text-[12px] text-[#5E767E] dark:text-[#90A8B0]">
            <span className="tabular-nums">{displayRows.length} siswa ditampilkan</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'absen' | 'nama')}
              aria-label="Urutkan murid"
              className="sg-input h-8 rounded-[9px] px-2.5 text-[11.5px] font-medium"
            >
              <option value="absen">No. Absen</option>
              <option value="nama">Nama A–Z</option>
            </select>
          </div>

          <div className="mt-3 max-h-[340px] space-y-2 overflow-y-auto pr-1 lg:max-h-[600px]">
            {displayRows.length === 0 ? (
              <div className="rounded-[12px] border border-dashed border-[#D6E3E6] px-4 py-8 text-center text-[12.5px] text-[#6B828A] dark:border-white/[0.12] dark:text-[#8CA3AB]">
                Tidak ada murid yang cocok.
              </div>
            ) : (
              displayRows.map(({ row, absen }) => {
                const isSelected = row.student.id === selectedId;
                const meta = studentExtrasMeta[row.student.id];
                return (
                  <button
                    key={row.student.id}
                    type="button"
                    onClick={() => setSelectedId(row.student.id)}
                    className={`w-full rounded-[14px] border px-3.5 py-3 text-left transition-colors ${
                      isSelected
                        ? 'border-[#8FC0C7] bg-[#EAF4F5] dark:border-[#397D88] dark:bg-[#173238]'
                        : 'border-[#DCE8EA] bg-white hover:bg-[#F5FAFB] dark:border-white/[0.08] dark:bg-[#111F25] dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="truncate text-[13px] font-bold text-[#142328] dark:text-[#EEF4F6]">
                        {row.student.name}
                      </span>
                      <CheckCircle2
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          meta?.customSaved
                            ? 'text-[var(--acc)] dark:text-[#52C6D2]'
                            : 'text-[#C2D1D5] dark:text-white/25'
                        }`}
                        strokeWidth={1.85}
                      />
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-[#5E767E] dark:text-[#96AEB6]">
                      {classNameLabel} · Absen #{absen}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2 text-[11.5px] font-medium tabular-nums text-[#314D56] dark:text-[#C5D8DE]">
                      <span>Kokurikuler: {meta?.kokuCount ?? 0}</span>
                      <span>Ekskul: {meta?.ekskulCount ?? 0}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* RIGHT PANE: Dedicated Kokurikuler & Ekskul Workspace */}
        {activeRow && (
          <section className="space-y-5 rounded-[20px] border border-[#DCE8EA] bg-white p-5 dark:border-white/[0.09] dark:bg-[#0F1B20] sm:p-6">
            {/* Header & Primary Action Row */}
            <div className="space-y-3 border-b border-[#E5EEF0] pb-4 dark:border-white/[0.08]">
              <div>
                <h3 className="text-[16px] font-bold text-[#142328] dark:text-[#EEF4F6]">
                  Kokurikuler &amp; Ekstrakurikuler · {activeRow.student.name}
                </h3>
                <p className="mt-0.5 text-[12.5px] text-[#5C747C] dark:text-[#94ACB4]">
                  Kelola capaian kualitatif 8 Dimensi Profil Lulusan dan kegiatan ekstrakurikuler terpisah dari catatan wali kelas.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowRegulasiInfo((v) => !v)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-semibold whitespace-nowrap ${
                    showRegulasiInfo ? 'sg-btn-soft' : 'sg-btn-secondary'
                  }`}
                >
                  <Info className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Regulasi 2025/2026</span>
                </button>
                <button
                  type="button"
                  disabled={applyingClass}
                  onClick={() => void handleApplyToClass()}
                  className="sg-btn-soft inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-semibold whitespace-nowrap disabled:opacity-50"
                >
                  <Copy className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>{applyingClass ? 'Menerapkan...' : 'Terapkan ke Kelas'}</span>
                </button>
                <button
                  type="button"
                  onClick={handlePrintRekap}
                  className="sg-btn-secondary inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-semibold whitespace-nowrap"
                >
                  <Printer className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Cetak Rekap</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-white whitespace-nowrap disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>{saving ? 'Menyimpan...' : 'Simpan Data'}</span>
                </button>
              </div>
            </div>

            {showRegulasiInfo && (
              <div className="space-y-1.5 rounded-[14px] border border-[#CFE2E6] bg-[#F2F8F9] p-4 text-[12.5px] leading-relaxed text-[#2C4148] dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-[#CBE0E6]">
                <p className="font-bold text-[#0B5962] dark:text-[#8DE2EB]">
                  {KOKURIKULER_REGULATION_REF}
                </p>
                <ul className="list-disc space-y-0.5 pl-4">
                  <li>
                    <strong>8 Dimensi Profil Lulusan:</strong> Keimanan &amp; Ketakwaan terhadap Tuhan YME, Kewargaan, Penalaran Kritis, Kreativitas, Kolaborasi, Kemandirian, Kesehatan, dan Komunikasi.
                  </li>
                  <li>
                    <strong>Bentuk Pelaksanaan:</strong> {KOKURIKULER_BENTUK_OPTIONS.join(', ')}.
                  </li>
                  <li>
                    <strong>Sistem Penilaian:</strong> Deskripsi kualitatif tanpa nilai angka menggunakan capaian <strong>Berkembang</strong>, <strong>Cakap</strong>, atau <strong>Mahir</strong>.
                  </li>
                </ul>
              </div>
            )}

            {/* Kokurikuler Card */}
            <div className="space-y-3.5 rounded-[16px] border border-[#CFE0E3] bg-[#FBFDFE] p-4 dark:border-white/[0.09] dark:bg-[#111F25]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-[14px] font-bold text-[#142328] dark:text-[#EEF4F6]">
                    1. Penilaian Kokurikuler (8 Dimensi Profil Lulusan)
                  </h4>
                  <p className="text-[12px] text-[#5C747C] dark:text-[#94ACB4]">
                    {kokurikulerItems.filter((k) => !k.hidden && k.text.trim()).length}/{kokurikulerItems.length} baris tampil di rapor
                  </p>
                </div>
                <button
                  type="button"
                  disabled={kokurikulerItems.length >= 10}
                  onClick={() =>
                    setKokurikulerItems((prev) => [
                      ...prev,
                      {
                        id: `koku-${Date.now()}`,
                        text: formatKokurikulerDimensionLine(
                          selectedDimensiObj.label,
                          kokuSubdimensi,
                          kokuPredikat
                        ),
                        hidden: false,
                      },
                    ])
                  }
                  className="sg-btn-soft inline-flex h-8.5 items-center gap-1 rounded-full px-3 text-[12px] font-semibold whitespace-nowrap disabled:opacity-45"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Tambah Baris</span>
                </button>
              </div>

              {/* Quick Builder */}
              <div className="grid gap-2.5 rounded-[12px] border border-[#DFE8EA] bg-white p-3.5 dark:border-white/[0.08] dark:bg-[#0D181C] sm:grid-cols-12">
                <div className="flex flex-wrap items-end gap-2 sm:col-span-12">
                  <label className="min-w-[200px] flex-1 space-y-1">
                    <span className="block text-[11.5px] font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                      Nama / Tema Kegiatan Kokurikuler
                    </span>
                    <input
                      type="text"
                      value={kokuActivityInput}
                      onChange={(e) => setKokuActivityInput(e.target.value)}
                      placeholder='Contoh: Eksplorasi Warna Budaya "Inovasi Batik Jumputan"'
                      className={`${SHEET_META_SELECT_CLASS} w-full`}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handleSetKokurikulerActivityLine}
                    className="sg-btn-secondary h-9 shrink-0 rounded-full px-3.5 text-[12px] font-semibold whitespace-nowrap"
                  >
                    Terapkan Kalimat
                  </button>
                </div>

                <label className="space-y-1 sm:col-span-4">
                  <span className="block text-[11.5px] font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                    Dimensi Profil Lulusan
                  </span>
                  <select
                    value={kokuDimensiId}
                    onChange={(e) => {
                      const next =
                        PROFIL_LULUSAN_DIMENSI.find((d) => d.id === e.target.value) ||
                        PROFIL_LULUSAN_DIMENSI[0];
                      setKokuDimensiId(next.id);
                      setKokuSubdimensi(next.subdimensions[0]);
                    }}
                    className={`${SHEET_META_SELECT_CLASS} w-full`}
                  >
                    {PROFIL_LULUSAN_DIMENSI.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 sm:col-span-4">
                  <span className="block text-[11.5px] font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                    Subdimensi
                  </span>
                  <select
                    value={kokuSubdimensi}
                    onChange={(e) => setKokuSubdimensi(e.target.value)}
                    className={`${SHEET_META_SELECT_CLASS} w-full`}
                  >
                    {selectedDimensiObj.subdimensions.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex items-end gap-2 sm:col-span-4">
                  <label className="min-w-0 flex-1 space-y-1">
                    <span className="block text-[11.5px] font-semibold text-[#334A52] dark:text-[#C8DCE2]">
                      Capaian
                    </span>
                    <select
                      value={kokuPredikat}
                      onChange={(e) => setKokuPredikat(e.target.value as KokurikulerPredikat)}
                      className={`${SHEET_META_SELECT_CLASS} w-full font-semibold`}
                    >
                      {KOKURIKULER_PREDIKAT_OPTIONS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    type="button"
                    disabled={kokurikulerItems.length >= 10}
                    onClick={handleAddKokurikulerDimension}
                    className="sg-btn-soft h-9 shrink-0 rounded-full px-3 text-[12px] font-semibold whitespace-nowrap disabled:opacity-45"
                  >
                    + Capaian
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {kokurikulerItems.map((koku, idx) => (
                  <div
                    key={koku.id}
                    className={`flex items-start gap-2 rounded-[12px] border p-2.5 transition-opacity ${
                      koku.hidden
                        ? 'border-[#E2EBEF] bg-slate-50 opacity-60 dark:border-white/[0.06] dark:bg-white/[0.02]'
                        : 'border-[#DCE8EA] bg-white dark:border-white/[0.08] dark:bg-[#0D181C]'
                    }`}
                  >
                    <textarea
                      rows={2}
                      maxLength={600}
                      value={koku.text}
                      onChange={(e) => {
                        const val = e.target.value;
                        setKokurikulerItems((prev) =>
                          prev.map((item) =>
                            item.id === koku.id ? { ...item, text: val } : item
                          )
                        );
                      }}
                      placeholder={`Baris kokurikuler ${idx + 1}...`}
                      className="sg-bare-input min-w-0 flex-1 text-[12.5px] leading-snug"
                    />
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setKokurikulerItems((prev) =>
                            prev.map((item) =>
                              item.id === koku.id ? { ...item, hidden: !item.hidden } : item
                            )
                          )
                        }
                        title={koku.hidden ? 'Tampilkan di rapor' : 'Sembunyikan di rapor'}
                        className="sg-btn-secondary flex h-8 w-8 items-center justify-center rounded-lg"
                      >
                        {koku.hidden ? (
                          <EyeOff className="h-3.5 w-3.5" strokeWidth={1.75} />
                        ) : (
                          <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setKokurikulerItems((prev) =>
                            prev.filter((item) => item.id !== koku.id)
                          )
                        }
                        aria-label="Hapus baris kokurikuler"
                        className="sg-btn-danger flex h-8 w-8 items-center justify-center rounded-lg"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Ekstrakurikuler Card */}
            <div className="space-y-3.5 rounded-[16px] border border-[#CFE0E3] bg-[#FBFDFE] p-4 dark:border-white/[0.09] dark:bg-[#111F25]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-[14px] font-bold text-[#142328] dark:text-[#EEF4F6]">
                    2. Penilaian Ekstrakurikuler
                  </h4>
                  <p className="text-[12px] text-[#5C747C] dark:text-[#94ACB4]">
                    {ekskulItems.filter((e) => !e.hidden && e.name.trim()).length}/{ekskulItems.length} kegiatan tampil di rapor
                  </p>
                </div>
                <button
                  type="button"
                  disabled={ekskulItems.length >= 15}
                  onClick={() =>
                    setEkskulItems((prev) => [
                      ...prev,
                      {
                        id: `eks-${Date.now()}`,
                        name: '',
                        description: '',
                        hidden: false,
                      },
                    ])
                  }
                  className="sg-btn-soft inline-flex h-8.5 items-center gap-1 rounded-full px-3 text-[12px] font-semibold whitespace-nowrap disabled:opacity-45"
                >
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>Tambah Ekskul</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11.5px]">
                {EKSKUL_PRESETS.filter(
                  (p) => !ekskulItems.some((e) => e.name.toLowerCase() === p.name.toLowerCase())
                )
                  .slice(0, 8)
                  .map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      disabled={ekskulItems.length >= 15}
                      onClick={() =>
                        setEkskulItems((prev) => [
                          ...prev,
                          {
                            id: `eks-${Date.now()}-${preset.name.slice(0, 4)}`,
                            name: preset.name,
                            description: preset.description,
                            hidden: false,
                          },
                        ])
                      }
                      className="rounded-full border border-[#CBE0E3] bg-[#EAF4F5] px-3 py-1 font-medium text-[#0F5D66] transition-colors hover:bg-[#DBECEF] whitespace-nowrap dark:border-white/[0.1] dark:bg-white/[0.06] dark:text-[#C5DCE1] dark:hover:bg-white/10"
                    >
                      + {preset.name}
                    </button>
                  ))}
              </div>

              <div className="space-y-2">
                {ekskulItems.map((eks, idx) => (
                  <div
                    key={eks.id}
                    className={`grid gap-2 rounded-[12px] border p-2.5 sm:grid-cols-12 sm:items-center ${
                      eks.hidden
                        ? 'border-[#E2EBEF] bg-slate-50 opacity-60 dark:border-white/[0.06] dark:bg-white/[0.02]'
                        : 'border-[#DCE8EA] bg-white dark:border-white/[0.08] dark:bg-[#0D181C]'
                    }`}
                  >
                    <input
                      type="text"
                      maxLength={80}
                      value={eks.name}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEkskulItems((prev) =>
                          prev.map((item) =>
                            item.id === eks.id ? { ...item, name: val } : item
                          )
                        );
                      }}
                      placeholder={`Nama ekskul ${idx + 1}`}
                      className={`${SHEET_META_SELECT_CLASS} h-9 font-semibold sm:col-span-3`}
                    />
                    <input
                      type="text"
                      maxLength={400}
                      value={eks.description}
                      onChange={(e) => {
                        const val = e.target.value;
                        setEkskulItems((prev) =>
                          prev.map((item) =>
                            item.id === eks.id ? { ...item, description: val } : item
                          )
                        );
                      }}
                      placeholder="Keterangan capaian ekstrakurikuler..."
                      className={`${SHEET_META_SELECT_CLASS} h-9 sm:col-span-7`}
                    />
                    <div className="flex items-center justify-end gap-1 sm:col-span-2">
                      <button
                        type="button"
                        onClick={() =>
                          setEkskulItems((prev) =>
                            prev.map((item) =>
                              item.id === eks.id ? { ...item, hidden: !item.hidden } : item
                            )
                          )
                        }
                        title={eks.hidden ? 'Tampilkan' : 'Sembunyikan'}
                        className="sg-btn-secondary flex h-8 w-8 items-center justify-center rounded-lg"
                      >
                        {eks.hidden ? (
                          <EyeOff className="h-3.5 w-3.5" strokeWidth={1.75} />
                        ) : (
                          <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEkskulItems((prev) => prev.filter((item) => item.id !== eks.id))
                        }
                        aria-label="Hapus ekskul"
                        className="sg-btn-danger flex h-8 w-8 items-center justify-center rounded-lg"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Optional Parent Response */}
            <div className="rounded-[16px] border border-[#DCE8EA] bg-[#FBFDFE] p-4 dark:border-white/[0.09] dark:bg-[#111F25]">
              <label
                htmlFor="koku-parent-response"
                className="mb-1.5 block text-[13px] font-bold text-[#142328] dark:text-[#EEF4F6]"
              >
                Tanggapan Orang Tua / Wali Murid (Opsional)
              </label>
              <input
                id="koku-parent-response"
                type="text"
                maxLength={500}
                value={parentResponse}
                onChange={(e) => setParentResponse(e.target.value)}
                placeholder="Kosongkan agar tercetak kotak kosong siap tulis tangan oleh orang tua..."
                className={`${SHEET_FIELD_CLASS} py-2 text-[12.5px]`}
              />
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
