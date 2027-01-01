import {
  AlertTriangle,
  Briefcase,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Pencil,
  Plus,
  Printer,
  Trash2,
  X,
} from './icons/SolarIconFamily';
import { useState } from 'react';
import {
  SchoolProfile,
  SkPembagianTugasDoc,
  TeacherDutyCategory,
  TeacherDutyRecord,
} from '../types';
import { formatShortDate, TODAY_ISO } from '../utils/date';
import { ExportDocumentPayload } from '../utils/exportDoc';
import { useDocumentPreview } from './DocumentExportPreviewModal';
import { UnderlineTabs } from './ScheduleShared';

interface TugasGuruViewProps {
  profile: SchoolProfile;
  userName: string;
  duties: TeacherDutyRecord[];
  skDoc?: SkPembagianTugasDoc;
  onSaveDuty: (duty: TeacherDutyRecord, isNew: boolean) => void;
  onDeleteDuty: (id: string) => void;
  onOpenAi: () => void;
}

const INPUT_CLASS =
  'sg-input w-full rounded-[9px] px-3 py-2 text-[13px]';
const LABEL_CLASS = 'mb-1.5 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]';

const CATEGORIES: TeacherDutyCategory[] = [
  'Tugas Tambahan',
  'Intrakurikuler',
  'Kokurikuler',
  'Ekstrakurikuler',
  'Pengembangan Kompetensi',
];

type MainTab =
  | 'catatan'
  | 'lampiran1'
  | 'lampiran2'
  | 'lampiran3'
  | 'lampiran4'
  | 'lampiran5';

export function TugasGuruView({
  profile,
  userName,
  duties,
  skDoc,
  onSaveDuty,
  onDeleteDuty,
  onOpenAi,
}: TugasGuruViewProps) {
  const { openPreview } = useDocumentPreview();
  const [activeTab, setActiveTab] = useState<MainTab>(skDoc ? 'lampiran1' : 'catatan');
  const [catFilter, setCatFilter] = useState<'Semua' | TeacherDutyCategory>('Semua');
  const [showNotes, setShowNotes] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TeacherDutyRecord | null>(null);

  const [fTitle, setFTitle] = useState('');
  const [fCategory, setFCategory] = useState<TeacherDutyCategory>('Tugas Tambahan');
  const [fBasis, setFBasis] = useState('');
  const [fDate, setFDate] = useState(TODAY_ISO);
  const [fDueDate, setFDueDate] = useState('');
  const [fStatus, setFStatus] = useState<TeacherDutyRecord['status']>('Direncanakan');
  const [fDoc, setFDoc] = useState('');
  const [fAssigned, setFAssigned] = useState(true);

  const filtered = duties.filter((d) => catFilter === 'Semua' || d.category === catFilter);
  const totalMentees = skDoc
    ? skDoc.lampiran2GuruWali.reduce((acc, row) => acc + (row.menteeCount || 0), 0)
    : 0;

  const schoolMeta = `${profile.address}, ${profile.city}, ${profile.province}${
    profile.postalCode ? ` ${profile.postalCode}` : ''
  } · Telp. ${profile.phone} · ${profile.website} · ${profile.email}`;

  const openCreate = () => {
    setEditing(null);
    setFTitle('');
    setFCategory('Tugas Tambahan');
    setFBasis(skDoc ? `SK Kepala Sekolah No. ${skDoc.skNumber}` : '');
    setFDate(TODAY_ISO);
    setFDueDate('');
    setFStatus('Direncanakan');
    setFDoc('');
    setFAssigned(true);
    setFormOpen(true);
  };

  const openEdit = (d: TeacherDutyRecord) => {
    setEditing(d);
    setFTitle(d.title);
    setFCategory(d.category);
    setFBasis(d.assignmentBasis);
    setFDate(d.date);
    setFDueDate(d.dueDate || '');
    setFStatus(d.status);
    setFDoc(d.documentationNote);
    setFAssigned(d.isAssignedBySchool);
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fTitle.trim()) return;
    onSaveDuty(
      {
        id: editing ? editing.id : `tdy-${Date.now()}`,
        title: fTitle.trim(),
        category: fCategory,
        assignmentBasis:
          fBasis.trim() || 'Sesuai kebutuhan/penugasan internal (belum dirinci nomor SK).',
        date: fDate,
        dueDate: fDueDate.trim() || undefined,
        status: fStatus,
        documentationNote: fDoc.trim(),
        isAssignedBySchool: fAssigned,
        owner: editing ? editing.owner : userName,
      },
      !editing
    );
    setFormOpen(false);
  };

  const handleExportDuty = (d: TeacherDutyRecord) => {
    openPreview(
      {
        filename: `kegiatan-guru-${d.date}`,
        title: d.title,
        subtitle: `${d.category} · Status: ${d.status}`,
        kopTop: profile.kopHeaderTop,
        kopSub: profile.kopHeaderSub,
        schoolName: profile.name,
        schoolMeta,
        author: d.owner,
        sections: [
          { heading: 'Dasar Penugasan', body: d.assignmentBasis },
          {
            heading: 'Tanggal / Tenggat',
            body: `${formatShortDate(d.date)}${
              d.dueDate ? ` · Tenggat: ${formatShortDate(d.dueDate)}` : ''
            }`,
          },
          { heading: 'Dokumentasi Kegiatan', body: d.documentationNote || 'Belum diisi.' },
        ],
        signature: {
          leftRole: `Kepala ${profile.name}`,
          leftName: profile.principalName,
          leftNip: profile.principalNip,
          rightPlaceDate: `Batu, ${formatShortDate(TODAY_ISO)}`,
          rightRole: 'Guru / Pelaksana',
          rightName: d.owner,
        },
        regulationBasis: [
          'Permendikdasmen Nomor 11 Tahun 2025 (Pemenuhan Beban Kerja Guru — termasuk Guru Wali = 2 JP).',
        ],
        requirementStatus: d.isAssignedBySchool
          ? 'Berdasarkan penugasan sekolah/SK terkait (bukan kewajiban otomatis seluruh guru).'
          : 'Kegiatan sukarela / pengembangan kompetensi sesuai kebutuhan.',
      },
      'pdf'
    );
  };

  const buildSkSummaryPayload = (): ExportDocumentPayload | null => {
    if (!skDoc) return null;
    return {
      filename: `rekap-sk-pembagian-tugas-${profile.shortName.toLowerCase().replace(/\s+/g, '-')}`,
      title: 'Rekapitulasi SK Pembagian Tugas Guru & Tenaga Kependidikan',
      subtitle: `Nomor Induk SK: ${skDoc.skNumber} · ${skDoc.semesterLabel}`,
      orientation: 'landscape',
      kopTop: profile.kopHeaderTop,
      kopSub: profile.kopHeaderSub,
      schoolName: profile.name,
      schoolMeta,
      author: skDoc.principalName,
      sections: [
        {
          heading: 'Catatan Audit & Verifikasi Redaksional',
          body: skDoc.discrepancyNotes.map((n, i) => `${i + 1}. ${n}`).join('\n'),
        },
      ],
      tables: [
        {
          caption: 'Lampiran 1 — Pembagian Tugas dalam PBM & Ekuivalensi JP',
          headers: ['No', 'Nama / NIP', 'Gol', 'TMT', 'Jabatan / Pokok (JP)', 'Tugas Tambahan', 'Total JP'],
          rows: skDoc.lampiran1Pbm.map((r, i) => [
            String(i + 1),
            `${r.name}\nNIP ${r.nip}`,
            r.golRuang,
            r.tmt,
            `${r.mainRole} (${r.mainJp} JP)`,
            r.additionalDuties,
            `${r.totalJp} JP`,
          ]),
        },
        {
          caption: `Lampiran 2 — Pembagian Tugas Guru Wali (Total Murid Asuhan: ${totalMentees})`,
          headers: ['No', 'Nama / NIP', 'Gol', 'Tugas Mengajar', 'Murid Asuhan'],
          rows: skDoc.lampiran2GuruWali.map((r, i) => [
            String(i + 1),
            `${r.name}\nNIP ${r.nip}`,
            r.golRuang,
            r.teachingRole,
            r.menteeCount === null ? '—' : String(r.menteeCount),
          ]),
        },
        {
          caption: 'Lampiran 3 — Pembina Kegiatan Ekstrakurikuler',
          headers: ['No', 'Nama Guru / NIP', 'Jabatan / Ekskul', 'Nama Pelatih', 'Waktu', 'Kelas'],
          rows: skDoc.lampiran3Ekskul.map((r, i) => [
            String(i + 1),
            `${r.name}\nNIP ${r.nip}`,
            r.roleInActivity,
            r.coachName,
            r.scheduleTime,
            r.gradeRange,
          ]),
        },
        {
          caption: 'Lampiran 4 — Pembagian Tugas Tambahan',
          headers: ['No', 'Nama Guru & Tendik', 'Gol', 'Jabatan', 'Tugas Tambahan'],
          rows: skDoc.lampiran4TugasTambahan.map((r, i) => [
            String(i + 1),
            `${r.name}\nNIP ${r.nip}`,
            r.golRuang,
            r.position,
            r.additionalDuty,
          ]),
        },
        {
          caption: 'Lampiran 5 — Pembimbing TPQ Metode Tilawati',
          headers: ['No', 'Nama Pembimbing', 'Jabatan / Tugas Pembimbingan'],
          rows: skDoc.lampiran5Tpq.map((r, i) => [String(i + 1), r.name, r.roleLabel]),
        },
      ],
      signature: {
        leftRole: 'Pengawas Pembina',
        leftName: skDoc.supervisorName,
        leftNip: skDoc.supervisorNip,
        rightPlaceDate: `Ditetapkan di Batu, ${formatShortDate(skDoc.dateIssued)}`,
        rightRole: `Kepala ${profile.name}`,
        rightName: skDoc.principalName,
        rightNip: skDoc.principalNip,
      },
      regulationBasis: [
        'Permendikdasmen Nomor 11 Tahun 2025 (Pemenuhan Beban Kerja Guru — Guru Wali 2 JP, 24–40 JP tatap muka).',
        'Permendikdasmen Nomor 7 Tahun 2025 (Penugasan Guru sebagai Kepala Sekolah).',
        'Permendikdasmen Nomor 13 Tahun 2025 (Kurikulum).',
        'Permendikdasmen Nomor 6 Tahun 2026 (Budaya Sekolah Aman dan Nyaman).',
      ],
      requirementStatus:
        'Struktur 5 Lampiran mengikuti SK Pembagian Tugas asli sekolah. Catatan redaksional disertakan untuk verifikasi TU.',
    };
  };

  const handleExportSkWord = () => {
    const p = buildSkSummaryPayload();
    if (p) openPreview(p, 'word');
  };

  const handleExportSkPdf = () => {
    const p = buildSkSummaryPayload();
    if (p) openPreview(p, 'pdf');
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-[17px] font-semibold tracking-[-0.015em] text-[#1B2B31] dark:text-[#EAF2F4] sm:text-[18px]">
            Tugas &amp; Kegiatan Guru
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {skDoc && (
            <>
              <button
                type="button"
                onClick={handleExportSkWord}
                className="sg-btn-secondary inline-flex h-9 items-center gap-1.5 px-3.5 text-[12.5px] font-semibold"
              >
                <FileText className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300" strokeWidth={1.7} />
                Word
              </button>
              <button
                type="button"
                onClick={handleExportSkPdf}
                className="sg-btn-secondary inline-flex h-9 items-center gap-1.5 px-3.5 text-[12.5px] font-semibold"
              >
                <Printer className="h-3.5 w-3.5 text-[var(--acc)] dark:text-[#52C6D2]" strokeWidth={1.7} />
                PDF
              </button>
            </>
          )}
          <button
            type="button"
            onClick={openCreate}
            className="sg-glass-teal inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-white"
          >
            <Plus className="h-4 w-4" strokeWidth={1.75} />
            Catat Tugas
          </button>
        </div>
      </div>

      {/* Collapsible Discrepancy Verification Card for SK */}
      {skDoc && skDoc.discrepancyNotes.length > 0 && (
        <div className="sg-glass-colored overflow-hidden rounded-[13px] bg-indigo-500/14 text-[12.5px] text-indigo-900 dark:bg-indigo-400/15 dark:text-indigo-200">
          <button
            type="button"
            onClick={() => setShowNotes((prev) => !prev)}
            aria-expanded={showNotes}
            className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left font-semibold"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-300" strokeWidth={1.65} />
              Catatan verifikasi SK ({skDoc.discrepancyNotes.length} poin)
            </span>
            {showNotes ? (
              <ChevronUp className="h-4 w-4 shrink-0" strokeWidth={1.65} />
            ) : (
              <ChevronDown className="h-4 w-4 shrink-0" strokeWidth={1.65} />
            )}
          </button>
          {showNotes && (
            <ul className="ml-8 list-disc space-y-1 border-t border-white/60 px-3.5 py-2.5 pr-4 text-[12px] leading-relaxed dark:border-white/10">
              {skDoc.discrepancyNotes.map((note, idx) => (
                <li key={idx}>{note}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Main Underline Tabs: 5 SK Annexes + Personal Activity Log */}
      <UnderlineTabs
        activeId={activeTab}
        onChange={setActiveTab}
        tabs={[
          ...(skDoc
            ? [
                { id: 'lampiran1' as MainTab, label: 'L1: PBM & JP' },
                { id: 'lampiran2' as MainTab, label: 'L2: Guru Wali', count: totalMentees },
                { id: 'lampiran3' as MainTab, label: 'L3: Ekstrakurikuler' },
                { id: 'lampiran4' as MainTab, label: 'L4: Tugas Tambahan' },
                { id: 'lampiran5' as MainTab, label: 'L5: TPQ Tilawati' },
              ]
            : []),
          { id: 'catatan' as MainTab, label: 'Catatan Guru', count: duties.length },
        ]}
      />

      {/* SK Header Metadata */}
      {skDoc && activeTab !== 'catatan' && (
        <div className="sg-glass-card flex flex-wrap items-center justify-between gap-2 rounded-[12px] px-4 py-3 text-[12px] text-[#2B3D4E] dark:text-[#C8DCE2]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">
              <FileText className="h-3.5 w-3.5 text-[var(--acc)] dark:text-[var(--acc-dark)]" strokeWidth={1.65} />
              SK Induk: {skDoc.skNumber}
            </span>
            <span className="opacity-45">|</span>
            <span>Header Lampiran: {skDoc.annexHeaderNumber}</span>
            <span className="opacity-45">|</span>
            <span>Ditetapkan: {formatShortDate(skDoc.dateIssued)}</span>
          </div>
          <span className="text-[11.5px] text-[#587078] dark:text-[#98AEB6]">
            {skDoc.semesterLabel}
          </span>
        </div>
      )}

      {/* Lampiran 1: PBM & JP */}
      {skDoc && activeTab === 'lampiran1' && (
        <div className="sg-glass overflow-hidden rounded-[16px]">
          <div className="overflow-x-auto">
            <table className="sg-table-grid w-full min-w-[780px] text-left text-[12.5px]">
              <thead className="bg-white/45 text-[11.5px] font-semibold text-[#587078] dark:bg-white/[0.04] dark:text-[#98AEB6]">
                <tr>
                  <th className="px-4 py-3">No</th>
                  <th className="px-4 py-3">Nama Guru / NIP</th>
                  <th className="px-3 py-3">Gol.</th>
                  <th className="px-3 py-3">TMT</th>
                  <th className="px-4 py-3">Jabatan / Tugas Mengajar (JP)</th>
                  <th className="px-4 py-3">Tugas Tambahan & Ekuivalensi</th>
                  <th className="px-4 py-3 text-right">Total JP</th>
                </tr>
              </thead>
              <tbody>
                {skDoc.lampiran1Pbm.map((r, i) => (
                  <tr key={r.id} className="transition-colors hover:bg-white/45 dark:hover:bg-white/[0.04]">
                    <td className="px-4 py-3 tabular-nums text-[#587078] dark:text-[#98AEB6]">{i + 1}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">{r.name}</p>
                      <p className="text-[11px] tabular-nums text-[#587078] dark:text-[#98AEB6]">NIP {r.nip}</p>
                    </td>
                    <td className="px-3 py-3 text-[#2B3D4E] dark:text-[#C8DCE2]">{r.golRuang}</td>
                    <td className="px-3 py-3 tabular-nums text-[#587078] dark:text-[#98AEB6]">{r.tmt}</td>
                    <td className="px-4 py-3 text-[#1B2B31] dark:text-[#EAF2F4]">
                      {r.mainRole}{' '}
                      <span className="tabular-nums text-[#587078] dark:text-[#98AEB6]">
                        {r.mainJp > 0 ? `(${r.mainJp} JP)` : ''}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#2B3D4E] dark:text-[#C8DCE2]">{r.additionalDuties}</td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-[var(--acc)] dark:text-[#52C6D2]">
                      {r.totalJp} JP
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Lampiran 2: Guru Wali */}
      {skDoc && activeTab === 'lampiran2' && (
        <div className="sg-glass overflow-hidden rounded-[16px]">
          <div className="overflow-x-auto">
            <table className="sg-table-grid w-full min-w-[620px] text-left text-[12.5px]">
              <thead className="bg-white/45 text-[11.5px] font-semibold text-[#587078] dark:bg-white/[0.04] dark:text-[#98AEB6]">
                <tr>
                  <th className="px-4 py-3">No</th>
                  <th className="px-4 py-3">Nama Guru / NIP</th>
                  <th className="px-4 py-3">Gol. Ruang</th>
                  <th className="px-4 py-3">Tugas Mengajar</th>
                  <th className="px-4 py-3 text-right">Jumlah Murid Asuhan</th>
                </tr>
              </thead>
              <tbody>
                {skDoc.lampiran2GuruWali.map((r, i) => (
                  <tr key={r.id} className="transition-colors hover:bg-white/45 dark:hover:bg-white/[0.04]">
                    <td className="px-4 py-3 tabular-nums text-[#587078] dark:text-[#98AEB6]">{i + 1}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">{r.name}</p>
                      <p className="text-[11px] tabular-nums text-[#587078] dark:text-[#98AEB6]">NIP {r.nip}</p>
                    </td>
                    <td className="px-4 py-3 text-[#2B3D4E] dark:text-[#C8DCE2]">{r.golRuang}</td>
                    <td className="px-4 py-3 text-[#2B3D4E] dark:text-[#C8DCE2]">{r.teachingRole}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-[#1B2B31] dark:text-[#EAF2F4]">
                      {r.menteeCount === null ? '—' : r.menteeCount}
                    </td>
                  </tr>
                ))}
                <tr className="bg-[var(--acc)]/14 font-bold text-[var(--acc)] backdrop-blur-sm dark:bg-[var(--acc-dark)]/18 dark:text-[#52C6D2]">
                  <td colSpan={4} className="px-4 py-3 text-right">
                    TOTAL JUMLAH MURID ASUHAN
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{totalMentees}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Lampiran 3: Pembina Ekstrakurikuler */}
      {skDoc && activeTab === 'lampiran3' && (
        <div className="sg-glass overflow-hidden rounded-[16px]">
          <div className="overflow-x-auto">
            <table className="sg-table-grid w-full min-w-[760px] text-left text-[12.5px]">
              <thead className="bg-white/45 text-[11.5px] font-semibold text-[#587078] dark:bg-white/[0.04] dark:text-[#98AEB6]">
                <tr>
                  <th className="px-4 py-3">No</th>
                  <th className="px-4 py-3">Nama Guru / NIP</th>
                  <th className="px-4 py-3">Jabatan dalam Ekstrakurikuler</th>
                  <th className="px-4 py-3">Nama Pelatih</th>
                  <th className="px-4 py-3">Waktu Pelaksanaan</th>
                  <th className="px-4 py-3">Kelas</th>
                </tr>
              </thead>
              <tbody>
                {skDoc.lampiran3Ekskul.map((r, i) => (
                  <tr key={r.id} className="transition-colors hover:bg-white/45 dark:hover:bg-white/[0.04]">
                    <td className="px-4 py-3 tabular-nums text-[#587078] dark:text-[#98AEB6]">{i + 1}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">{r.name}</p>
                      <p className="text-[11px] tabular-nums text-[#587078] dark:text-[#98AEB6]">NIP {r.nip}</p>
                    </td>
                    <td className="px-4 py-3 font-medium text-[#1B2B31] dark:text-[#EAF2F4]">{r.roleInActivity}</td>
                    <td className="px-4 py-3 text-[#2B3D4E] dark:text-[#C8DCE2]">{r.coachName}</td>
                    <td className="px-4 py-3 text-[#587078] dark:text-[#98AEB6]">{r.scheduleTime}</td>
                    <td className="px-4 py-3 font-medium text-[var(--acc)] dark:text-[#52C6D2]">{r.gradeRange}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Lampiran 4: Tugas Tambahan */}
      {skDoc && activeTab === 'lampiran4' && (
        <div className="sg-glass overflow-hidden rounded-[16px]">
          <div className="overflow-x-auto">
            <table className="sg-table-grid w-full min-w-[680px] text-left text-[12.5px]">
              <thead className="bg-white/45 text-[11.5px] font-semibold text-[#587078] dark:bg-white/[0.04] dark:text-[#98AEB6]">
                <tr>
                  <th className="px-4 py-3">No</th>
                  <th className="px-4 py-3">Nama Guru & Tendik</th>
                  <th className="px-4 py-3">Gol. Ruang</th>
                  <th className="px-4 py-3">Jabatan</th>
                  <th className="px-4 py-3">Tugas Tambahan</th>
                </tr>
              </thead>
              <tbody>
                {skDoc.lampiran4TugasTambahan.map((r, i) => (
                  <tr key={r.id} className="transition-colors hover:bg-white/45 dark:hover:bg-white/[0.04]">
                    <td className="px-4 py-3 tabular-nums text-[#587078] dark:text-[#98AEB6]">{i + 1}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">{r.name}</p>
                      <p className="text-[11px] tabular-nums text-[#587078] dark:text-[#98AEB6]">NIP {r.nip}</p>
                    </td>
                    <td className="px-4 py-3 text-[#2B3D4E] dark:text-[#C8DCE2]">{r.golRuang}</td>
                    <td className="px-4 py-3 text-[#2B3D4E] dark:text-[#C8DCE2]">{r.position}</td>
                    <td className="px-4 py-3 text-[#1B2B31] dark:text-[#EAF2F4]">{r.additionalDuty}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Lampiran 5: TPQ Tilawati */}
      {skDoc && activeTab === 'lampiran5' && (
        <div className="sg-glass overflow-hidden rounded-[16px]">
          <div className="overflow-x-auto">
            <table className="sg-table-grid w-full min-w-[460px] text-left text-[12.5px]">
              <thead className="bg-white/45 text-[11.5px] font-semibold text-[#587078] dark:bg-white/[0.04] dark:text-[#98AEB6]">
                <tr>
                  <th className="px-4 py-3">No</th>
                  <th className="px-4 py-3">Nama Pembimbing</th>
                  <th className="px-4 py-3">Jabatan / Tugas Pembimbingan</th>
                </tr>
              </thead>
              <tbody>
                {skDoc.lampiran5Tpq.map((r, i) => (
                  <tr key={r.id} className="transition-colors hover:bg-white/45 dark:hover:bg-white/[0.04]">
                    <td className="px-4 py-3 tabular-nums text-[#587078] dark:text-[#98AEB6]">{i + 1}</td>
                    <td className="px-4 py-3 font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">{r.name}</td>
                    <td className="px-4 py-3 text-[#2B3D4E] dark:text-[#C8DCE2]">{r.roleLabel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Personal Activity / Duty Log */}
      {activeTab === 'catatan' && (
        <div className="space-y-4">
          <UnderlineTabs
            activeId={catFilter}
            onChange={setCatFilter}
            tabs={(['Semua', ...CATEGORIES] as const).map((cat) => ({
              id: cat,
              label: cat,
            }))}
          />

          {filtered.length === 0 ? (
            <div className="sg-glass overflow-hidden rounded-[16px] px-5 py-12 text-center text-[13px] text-[#587078] dark:text-[#98AEB6]">
              Belum ada catatan tugas atau kegiatan pada kategori ini.
            </div>
          ) : (
            <div className="sg-glass overflow-hidden rounded-[16px]">
              <div className="overflow-x-auto">
                <table className="sg-table-grid w-full min-w-[780px] text-left text-[12.5px]">
                  <thead className="bg-white/45 text-[11.5px] font-semibold text-[#587078] dark:bg-white/[0.04] dark:text-[#98AEB6]">
                    <tr>
                      <th className="px-4 py-3">Tanggal</th>
                      <th className="px-4 py-3">Tugas / Kegiatan</th>
                      <th className="px-4 py-3">Kategori</th>
                      <th className="px-4 py-3">Dasar Penugasan</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((d) => (
                      <tr key={d.id} className="align-top transition-colors hover:bg-white/45 dark:hover:bg-white/[0.04]">
                        <td className="px-4 py-3 whitespace-nowrap tabular-nums text-[#587078] dark:text-[#98AEB6]">
                          <p>{formatShortDate(d.date)}</p>
                          {d.dueDate && (
                            <p className="mt-0.5 text-[11px]">Tenggat {formatShortDate(d.dueDate)}</p>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#1B2B31] dark:text-[#EAF2F4]">{d.title}</p>
                          {d.documentationNote && (
                            <p className="mt-1 text-[12px] leading-relaxed text-[#587078] dark:text-[#98AEB6]">
                              {d.documentationNote}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <p className="font-medium text-emerald-800 dark:text-emerald-300">{d.category}</p>
                          <p className="mt-0.5 text-[11px] text-[#587078] dark:text-[#98AEB6]">
                            {d.isAssignedBySchool ? 'Penugasan Resmi' : 'Sukarela / Pengembangan'}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-[#2B3D4E] dark:text-[#C8DCE2]">
                          {d.assignmentBasis}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-[6px] border px-2 py-0.5 text-[11.5px] font-semibold ${
                              d.status === 'Selesai'
                                ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-500/15 dark:text-emerald-300'
                                : d.status === 'Berjalan'
                                  ? 'border-cyan-200/80 bg-cyan-50 text-[#0B5E68] dark:border-[var(--acc-dark)]/25 dark:bg-[var(--acc-dark)]/16 dark:text-[#7CE0EA]'
                                  : 'border-slate-200/80 bg-slate-50 text-[#587078] dark:border-white/10 dark:bg-white/[0.06] dark:text-[#98AEB6]'
                            }`}
                          >
                            {d.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleExportDuty(d)}
                              aria-label="Ekspor"
                              className="flex h-8 w-8 items-center justify-center rounded-full text-[#587078] transition-all hover:bg-white/85 hover:text-[var(--acc)] dark:text-[#98AEB6] dark:hover:bg-white/10 dark:hover:text-[var(--acc-ink-dark)]"
                            >
                              <Download className="h-3.5 w-3.5" strokeWidth={1.65} />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(d)}
                              aria-label="Edit"
                              className="flex h-8 w-8 items-center justify-center rounded-full text-[#587078] transition-all hover:bg-white/85 hover:text-[var(--acc)] dark:text-[#98AEB6] dark:hover:bg-white/10 dark:hover:text-[var(--acc-ink-dark)]"
                            >
                              <Pencil className="h-3.5 w-3.5" strokeWidth={1.65} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteDuty(d.id)}
                              aria-label="Hapus"
                              className="flex h-8 w-8 items-center justify-center rounded-full text-[#587078] transition-all hover:bg-rose-500/12 hover:text-rose-600 dark:text-[#98AEB6] dark:hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.65} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4">
          <div
            className="sg-modal-backdrop absolute inset-0"
            onClick={() => setFormOpen(false)}
          />
          <form
            onSubmit={handleSubmit}
            className="sg-glass-modal relative z-10 max-h-[calc(100dvh-1.5rem)] w-full max-w-lg overflow-y-auto rounded-[16px] p-5"
          >
            <div className="mb-4 flex items-center justify-between border-b border-white/50 pb-3 dark:border-white/10">
              <h3 className="text-[16px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">
                {editing ? 'Edit Tugas / Kegiatan' : 'Catat Tugas / Kegiatan Guru'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup modal"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#587078] transition-all hover:bg-white/80 hover:text-[var(--acc)] dark:text-[#98AEB6] dark:hover:bg-white/10 dark:hover:text-[var(--acc-ink-dark)]"
              >
                <X className="h-4 w-4" strokeWidth={1.65} />
              </button>
            </div>
            <div className="space-y-3.5">
              <div>
                <label className={LABEL_CLASS}>Nama Tugas / Kegiatan *</label>
                <input
                  required
                  value={fTitle}
                  onChange={(e) => setFTitle(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLASS}>Kategori</label>
                  <select
                    value={fCategory}
                    onChange={(e) => setFCategory(e.target.value as TeacherDutyCategory)}
                    className={INPUT_CLASS}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={LABEL_CLASS}>Status</label>
                  <select
                    value={fStatus}
                    onChange={(e) =>
                      setFStatus(e.target.value as TeacherDutyRecord['status'])
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="Direncanakan">Direncanakan</option>
                    <option value="Berjalan">Berjalan</option>
                    <option value="Selesai">Selesai</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLASS}>Tanggal Mulai</label>
                  <input
                    type="date"
                    value={fDate}
                    onChange={(e) => setFDate(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>Tenggat Administrasi (opsional)</label>
                  <input
                    type="date"
                    value={fDueDate}
                    onChange={(e) => setFDueDate(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
              <div>
                <label className={LABEL_CLASS}>Dasar Penugasan / Nomor SK (bila ada)</label>
                <input
                  value={fBasis}
                  onChange={(e) => setFBasis(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Dokumentasi / Bukti Dukung</label>
                <textarea
                  rows={2}
                  value={fDoc}
                  onChange={(e) => setFDoc(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <label className="flex items-center gap-2 text-[12px] text-[#2B3D4E] dark:text-[#C8DCE2]">
                <input
                  type="checkbox"
                  checked={fAssigned}
                  onChange={(e) => setFAssigned(e.target.checked)}
                  className="h-4 w-4 accent-[var(--acc)] dark:accent-[var(--acc-dark)]"
                />
                Merupakan penugasan resmi sekolah (bukan otomatis berlaku bagi semua guru)
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="sg-btn-secondary h-9 px-4 text-[12.5px] font-semibold"
              >
                Batal
              </button>
              <button
                type="submit"
                className="sg-glass-teal h-9 rounded-full px-4.5 text-[12.5px] font-semibold text-white"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
