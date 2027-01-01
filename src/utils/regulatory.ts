import {
  MODULE_REGULATION_MAPPINGS,
  REGULATION_STATUS_META,
} from '../data/regulatoryKnowledgeBase';
import {
  ModuleComplianceMapping,
  NavRoute,
  RegulationModuleKey,
  RegulationRecord,
} from '../types';

export function getModuleMappingByKey(
  moduleKey: RegulationModuleKey
): ModuleComplianceMapping {
  return (
    MODULE_REGULATION_MAPPINGS.find((m) => m.key === moduleKey) ||
    MODULE_REGULATION_MAPPINGS[0]
  );
}

export function getModuleMappingForRoute(
  route: NavRoute
): ModuleComplianceMapping | undefined {
  return MODULE_REGULATION_MAPPINGS.find((m) => m.routes.includes(route));
}

export function getRegulationsForModule(
  moduleKey: RegulationModuleKey,
  allRegulations: RegulationRecord[]
): RegulationRecord[] {
  const mapping = getModuleMappingByKey(moduleKey);
  const byId = new Map(allRegulations.map((r) => [r.id, r]));

  // Include both explicitly mapped IDs and any newly added regulation referencing affectedModules
  const matched = new Map<string, RegulationRecord>();
  mapping.regulationIds.forEach((id) => {
    const found = byId.get(id);
    if (found) matched.set(found.id, found);
  });
  allRegulations.forEach((reg) => {
    if (reg.affectedModules.includes(moduleKey)) {
      matched.set(reg.id, reg);
    }
  });

  const priorityOrder: Record<RegulationRecord['status'], number> = {
    berlaku: 0,
    diubah: 1,
    'belum-terverifikasi': 2,
    dicabut: 3,
  };

  return Array.from(matched.values()).sort(
    (a, b) =>
      priorityOrder[a.status] - priorityOrder[b.status] || b.year - a.year
  );
}

export interface AiRegulatoryGrounding {
  moduleLabel: string;
  documentType: string;
  jenjang: string;
  requirementBanner: string;
  isMandatoryFormat: boolean;
  hasUnverified: boolean;
  hasRevokedWarning: boolean;
  activeRegulations: Array<{
    id: string;
    label: string;
    title: string;
    sourceName: string;
    sourceUrl: string;
    statusLabel: string;
    status: RegulationRecord['status'];
  }>;
  transitionWarnings: string[];
  disclaimer: string;
}

const ROUTE_DOC_TYPES: Partial<Record<NavRoute, string>> = {
  'persiapan-mengajar': 'Persiapan Mengajar Harian (Jadwal, Tujuan, Media, dan Kegiatan)',
  'daftar-hadir': 'Daftar Hadir Harian Murid & Koreksi Kehadiran',
  'rekap-kehadiran': 'Rekapitulasi Kehadiran Murid',
  'perencanaan-pembelajaran': 'Perencanaan Pembelajaran (CP / TP / ATP / Rencana Mengajar SD)',
  'cp-tp-atp': 'Pemetaan CP, Tujuan Pembelajaran (TP), dan Alur (ATP)',
  'perangkat-ajar': 'Perangkat Ajar (Modul Ajar / Bahan Ajar / LKPD / Media / Instrumen / Rubrik)',
  'modul-ajar-rpp': 'Modul Ajar / RPP / Rencana Pembelajaran Mendalam',
  lkpd: 'Lembar Kerja Peserta Didik (LKPD)',
  'bahan-media': 'Bahan Ajar dan Media Pembelajaran',
  'instrumen-rubrik': 'Instrumen Asesmen dan Rubrik Penilaian',
  'jurnal-mengajar': 'Catatan Jurnal Mengajar & Refleksi Guru',
  'rekap-jurnal': 'Rekapitulasi Jurnal Mengajar Guru',
  asesmen: 'Instrumen, Rubrik & Rekap Asesmen (Awal / Formatif / Sumatif / Proyek)',
  'perkembangan-hasil': 'Perkembangan Hasil Belajar Murid (Formatif vs Sumatif)',
  'perkembangan-murid': 'BK dan Catatan Perilaku Murid (Data Pribadi Terbatas)',
  'tugas-guru': 'Catatan Tugas Tambahan, Kegiatan & Pengembangan Kompetensi Guru',
  'jadwal-mengajar': 'Jadwal Mengajar & Alokasi Jam Pelajaran',
  'data-guru': 'Administrasi Pendidik & Beban Kerja',
  'presensi-guru': 'Rekap Presensi Pendidik',
  kalender: 'Agenda & Penjadwalan Kalender Sekolah',
  todo: 'Daftar Tugas Operasional Guru/Sekolah',
  'agenda-sekolah': 'Agenda Kegiatan Resmi Sekolah',
  'surat-dokumen': 'Draf Naskah Dinas / Surat Resmi Sekolah',
  arsip: 'Katalog Pengelolaan Arsip Administrasi Guru & Sekolah',
  laporan: 'Laporan dan Evaluasi Pembelajaran Sekolah',
};

export function getAiRegulatoryContext(
  route: NavRoute,
  schoolJenjang: string,
  allRegulations: RegulationRecord[]
): AiRegulatoryGrounding {
  const mapping = getModuleMappingForRoute(route);
  const documentType = ROUTE_DOC_TYPES[route] || 'Draf Rekomendasi Administrasi Pendidikan';

  if (!mapping) {
    return {
      moduleLabel: 'Umum / Lintas Modul',
      documentType,
      jenjang: schoolJenjang,
      requirementBanner: 'Format rekomendasi umum — belum terikat regulasi spesifik modul.',
      isMandatoryFormat: false,
      hasUnverified: true,
      hasRevokedWarning: false,
      activeRegulations: [],
      transitionWarnings: [],
      disclaimer:
        'Belum diperiksa kepatuhan penuh. Tinjau kembali terhadap regulasi yang berlaku sebelum digunakan.',
    };
  }

  const regs = getRegulationsForModule(mapping.key, allRegulations);
  const activeRegs = regs.filter((r) => r.status === 'berlaku' || r.status === 'diubah');
  const unverifiedRegs = regs.filter((r) => r.status === 'belum-terverifikasi');
  const revokedRegs = regs.filter((r) => r.status === 'dicabut');

  const transitionWarnings: string[] = [];
  revokedRegs.forEach((r) => {
    transitionWarnings.push(
      `${r.number} Tahun ${r.year} berstatus DICABUT${
        r.revokedBy ? ` — gunakan ${r.revokedBy}` : ''
      }.`
    );
  });
  activeRegs
    .filter((r) => r.status === 'diubah' && r.amendedBy)
    .forEach((r) => {
      transitionWarnings.push(
        `${r.number} Tahun ${r.year} telah diubah oleh ${r.amendedBy}; periksa ketentuan terbaru bersama naskah induk.`
      );
    });
  unverifiedRegs.forEach((r) => {
    transitionWarnings.push(
      `${r.title} masih berstatus Belum Terverifikasi — jangan jadikan dasar klaim kepatuhan sebelum dicek sumber resminya.`
    );
  });

  const isMandatoryFormat = false; // Templates/AI drafts are always recommended scaffolds requiring user review
  const requirementBanner =
    mapping.requirementType === 'praktik-baik'
      ? 'Format rekomendasi & praktik baik (bukan format wajib pemerintah).'
      : mapping.requirementType === 'belum-terverifikasi'
        ? 'Sebagian acuan masih belum terverifikasi — wajib konfirmasi SK resmi daerah.'
        : 'Substansi mengacu regulasi wajib; format/kerangka draf AI bersifat rekomendasi (bukan format baku wajib pemerintah).';

  return {
    moduleLabel: mapping.label,
    documentType,
    jenjang: schoolJenjang,
    requirementBanner,
    isMandatoryFormat,
    hasUnverified: unverifiedRegs.length > 0,
    hasRevokedWarning: revokedRegs.length > 0,
    activeRegulations: activeRegs.map((r) => ({
      id: r.id,
      label: `${r.number} Tahun ${r.year}`,
      title: r.title,
      sourceName: r.sourceName,
      sourceUrl: r.sourceUrl,
      statusLabel: REGULATION_STATUS_META[r.status].label,
      status: r.status,
    })),
    transitionWarnings,
    disclaimer:
      'Draf AI belum dinyatakan patuh regulasi secara otomatis. Wajib diperiksa dan disetujui pengguna sebelum disimpan atau diedarkan.',
  };
}

export function formatIsoDateId(iso?: string): string {
  if (!iso) return 'Belum tercatat';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (Number.isNaN(year) || Number.isNaN(monthIdx) || Number.isNaN(day)) return iso;
  return `${day} ${months[monthIdx] || parts[1]} ${year}`;
}
