import {
  ModuleComplianceMapping,
  RegulationDomain,
  RegulationLevel,
  RegulationModuleKey,
  RegulationRecord,
  RegulationStatus,
  RequirementLevel,
} from '../types';
import { KOTA_BATU_EXTRA_REGULATIONS } from './guruDefaults';

export const REGULATION_LEVEL_META: Record<
  RegulationLevel,
  { label: string; shortLabel: string; bgColor: string; textColor: string; borderColor: string }
> = {
  nasional: {
    label: 'Peraturan Nasional',
    shortLabel: 'Nasional',
    bgColor: 'rgba(5, 150, 105, 0.14)',
    textColor: 'var(--sg-cat-emerald)',
    borderColor: 'rgba(5, 150, 105, 0.28)',
  },
  'provinsi-jatim': {
    label: 'Provinsi Jawa Timur',
    shortLabel: 'Prov. Jatim',
    bgColor: 'rgba(15, 118, 130, 0.15)',
    textColor: 'var(--sg-cat-teal)',
    borderColor: 'rgba(15, 118, 130, 0.28)',
  },
  'kota-batu': {
    label: 'Kota Batu / Disdik Kota Batu',
    shortLabel: 'Kota Batu',
    bgColor: 'rgba(79, 70, 229, 0.15)',
    textColor: 'var(--sg-cat-indigo)',
    borderColor: 'rgba(79, 70, 229, 0.28)',
  },
  'satuan-pendidikan': {
    label: 'KSP / Kebijakan Sekolah',
    shortLabel: 'KSP Sekolah',
    bgColor: 'rgba(8, 145, 178, 0.16)',
    textColor: 'var(--sg-cat-cyan)',
    borderColor: 'rgba(8, 145, 178, 0.30)',
  },
};

export const REGULATION_DOMAIN_LABELS: Record<RegulationDomain, string> = {
  'dasar-hukum': 'Dasar Hukum',
  kurikulum: 'Kurikulum',
  pembelajaran: 'Standar Proses & Pembelajaran',
  penilaian: 'Penilaian & Asesmen',
  'guru-tendik': 'Guru & Beban Kerja',
  pengelolaan: 'Pengelolaan Sekolah',
  'persuratan-arsip': 'Tata Naskah & Kearsipan',
  'kalender-daerah': 'Kalender Daerah',
};

export const REGULATION_STATUS_META: Record<
  RegulationStatus,
  { label: string; dotColor: string; textColor: string; bgColor: string; borderColor: string }
> = {
  berlaku: {
    label: 'Berlaku',
    dotColor: '#059669',
    textColor: 'var(--sg-cat-emerald)',
    bgColor: 'rgba(5, 150, 105, 0.14)',
    borderColor: 'rgba(5, 150, 105, 0.28)',
  },
  diubah: {
    label: 'Berlaku (Diubah)',
    dotColor: '#0891B2',
    textColor: 'var(--sg-cat-cyan)',
    bgColor: 'rgba(8, 145, 178, 0.15)',
    borderColor: 'rgba(8, 145, 178, 0.28)',
  },
  dicabut: {
    label: 'Dicabut / Tidak Berlaku',
    dotColor: '#E11D48',
    textColor: 'var(--sg-cat-rose)',
    bgColor: 'rgba(225, 29, 72, 0.15)',
    borderColor: 'rgba(225, 29, 72, 0.28)',
  },
  'belum-terverifikasi': {
    label: 'Belum Terverifikasi',
    dotColor: '#4F46E5',
    textColor: 'var(--sg-cat-indigo)',
    bgColor: 'rgba(79, 70, 229, 0.15)',
    borderColor: 'rgba(79, 70, 229, 0.30)',
  },
};

export const REQUIREMENT_LEVEL_META: Record<
  RequirementLevel,
  { label: string; shortLabel: string; textColor: string; bgColor: string; borderColor: string }
> = {
  wajib: {
    label: 'Ketentuan Wajib Regulasi',
    shortLabel: 'Wajib Regulasi',
    textColor: 'var(--sg-cat-emerald)',
    bgColor: 'rgba(5, 150, 105, 0.14)',
    borderColor: 'rgba(5, 150, 105, 0.28)',
  },
  'praktik-baik': {
    label: 'Praktik Baik / Rekomendasi',
    shortLabel: 'Praktik Baik',
    textColor: 'var(--sg-cat-indigo)',
    bgColor: 'rgba(79, 70, 229, 0.15)',
    borderColor: 'rgba(79, 70, 229, 0.28)',
  },
  opsional: {
    label: 'Format Fleksibel / Opsional',
    shortLabel: 'Opsional / Fleksibel',
    textColor: 'var(--sg-cat-cyan)',
    bgColor: 'rgba(8, 145, 178, 0.15)',
    borderColor: 'rgba(8, 145, 178, 0.28)',
  },
  'belum-terverifikasi': {
    label: 'Belum Terverifikasi — Cek Sumber Resmi',
    shortLabel: 'Belum Terverifikasi',
    textColor: 'var(--sg-cat-indigo)',
    bgColor: 'rgba(79, 70, 229, 0.15)',
    borderColor: 'rgba(79, 70, 229, 0.30)',
  },
};

export const REGULATION_MODULE_LABELS: Record<RegulationModuleKey, string> = {
  'perencanaan-pembelajaran': 'Perencanaan Pembelajaran',
  'jurnal-mengajar': 'Jurnal Mengajar',
  'penilaian-asesmen': 'Penilaian dan Asesmen',
  'administrasi-guru': 'Administrasi Guru',
  'administrasi-kelas': 'Administrasi Kelas',
  'kalender-agenda': 'Kalender dan Agenda Sekolah',
  'administrasi-sekolah': 'Administrasi Sekolah',
  'surat-dokumen': 'Pembuatan Surat dan Dokumen',
  pelaporan: 'Pelaporan',
};

export const INITIAL_REGULATIONS: RegulationRecord[] = [
  {
    id: 'reg-uu-20-2003',
    title: 'Sistem Pendidikan Nasional',
    number: 'UU Nomor 20',
    year: 2003,
    issuingBody: 'Pemerintah Republik Indonesia / DPR RI',
    enactedDate: '2003-07-08',
    effectiveDate: '2003-07-08',
    status: 'berlaku',
    sourceName: 'JDIH BPK RI',
    sourceUrl: 'https://peraturan.bpk.go.id',
    officialDocumentRef: 'LN RI Tahun 2003 Nomor 78; TLN RI Nomor 4301',
    domain: 'dasar-hukum',
    jenjangScope: 'Seluruh jenjang dan jalur pendidikan',
    kurikulumScope: 'Payung hukum nasional lintas kurikulum',
    articlesAndAnnexes: [
      'Ketentuan umum dan prinsip penyelenggaraan pendidikan',
      'Ketentuan Standar Nasional Pendidikan, pendidik, dan tenaga kependidikan',
    ],
    substanceSummary:
      'Undang-undang payung yang mengatur sistem pendidikan nasional, hak dan kewajiban peserta didik, peran pendidik, pengelolaan satuan pendidikan, kurikulum, serta evaluasi dan penjaminan mutu pendidikan.',
    requirementLevel: 'wajib',
    complianceNote:
      'Rujukan dasar tingkat undang-undang. Ketentuan teknis operasional merujuk pada peraturan pemerintah dan peraturan menteri turunan yang masih berlaku.',
    affectedModules: ['administrasi-sekolah', 'pelaporan', 'administrasi-guru'],
    lastVerifiedAt: '2026-12-24',
    verificationNote:
      'Nomor, tanggal penetapan/pengundangan, dan referensi Lembaran Negara telah dicek melalui indeks JDIH BPK.',
    history: [
      {
        date: '2026-12-24',
        summary: 'Pencatatan awal fondasi hukum Sistem Pendidikan Nasional.',
        verifiedBy: 'Verifikasi Awal Sistem',
        statusAfter: 'berlaku',
      },
    ],
  },
  {
    id: 'reg-pp-57-2021',
    title: 'Standar Nasional Pendidikan',
    number: 'PP Nomor 57',
    year: 2021,
    issuingBody: 'Pemerintah Republik Indonesia',
    enactedDate: '2021-03-30',
    effectiveDate: '2021-03-31',
    status: 'diubah',
    amendedBy: 'PP Nomor 4 Tahun 2022',
    revokes: 'PP Nomor 19 Tahun 2005 beserta perubahannya (termasuk PP Nomor 13 Tahun 2015)',
    sourceName: 'JDIH BPK RI',
    sourceUrl: 'https://peraturan.bpk.go.id',
    officialDocumentRef: 'LN RI Tahun 2021 (diundangkan 31 Maret 2021)',
    domain: 'dasar-hukum',
    jenjangScope: 'PAUD, Pendidikan Dasar, dan Pendidikan Menengah (serta ketentuan umum terkait)',
    kurikulumScope: 'Kerangka Standar Nasional Pendidikan (8 SNP)',
    articlesAndAnnexes: [
      'Lingkup 8 Standar Nasional Pendidikan',
      'Pengembangan, pemantauan, dan pelaporan SNP',
      'Evaluasi hasil belajar peserta didik dan evaluasi sistem pendidikan',
    ],
    substanceSummary:
      'Mengatur lingkup Standar Nasional Pendidikan sebagai kriteria minimal sistem pendidikan di Indonesia, mencakup standar kompetensi lulusan, isi, proses, penilaian, tenaga kependidikan, sarana prasarana, pengelolaan, dan pembiayaan.',
    transitionalNotes:
      'Sebagian ketentuan diubah melalui PP Nomor 4 Tahun 2022. Selalu baca bersama perubahan terbarunya.',
    requirementLevel: 'wajib',
    complianceNote:
      'Kepatuhan operasional satuan pendidikan diturunkan melalui Permendikbudristek/Permendikdasmen per standar.',
    affectedModules: [
      'perencanaan-pembelajaran',
      'penilaian-asesmen',
      'administrasi-sekolah',
      'pelaporan',
    ],
    lastVerifiedAt: '2026-12-24',
    verificationNote:
      'Status perubahan oleh PP Nomor 4 Tahun 2022 dan pencabutan PP 19/2005 diverifikasi melalui indeks JDIH BPK.',
    history: [
      {
        date: '2026-12-24',
        summary: 'Dicatat dengan status Berlaku (Diubah oleh PP Nomor 4 Tahun 2022).',
        verifiedBy: 'Verifikasi Awal Sistem',
        statusAfter: 'diubah',
      },
    ],
  },
  {
    id: 'reg-pp-4-2022',
    title: 'Perubahan atas PP Nomor 57 Tahun 2021 tentang Standar Nasional Pendidikan',
    number: 'PP Nomor 4',
    year: 2022,
    issuingBody: 'Pemerintah Republik Indonesia',
    enactedDate: '2022-01-12',
    effectiveDate: '2022-01-12',
    status: 'berlaku',
    sourceName: 'JDIH BPK RI',
    sourceUrl: 'https://peraturan.bpk.go.id',
    officialDocumentRef: 'LN RI Tahun 2022 Nomor 14',
    domain: 'dasar-hukum',
    jenjangScope: 'PAUD, Pendidikan Dasar, Pendidikan Menengah, dan Pendidikan Tinggi',
    kurikulumScope: 'Penyesuaian substansi Standar Nasional Pendidikan',
    articlesAndAnnexes: [
      'Ketentuan perubahan atas PP Nomor 57 Tahun 2021',
      'Penyesuaian rumusan standar dan sistem evaluasi pendidikan',
    ],
    substanceSummary:
      'Menyempurnakan beberapa ketentuan dalam PP Nomor 57 Tahun 2021 tentang Standar Nasional Pendidikan agar selaras dengan peraturan perundang-undangan terkait.',
    requirementLevel: 'wajib',
    complianceNote:
      'Digunakan bersama naskah induk PP Nomor 57 Tahun 2021 untuk menilai kesesuaian prinsip SNP.',
    affectedModules: ['administrasi-sekolah', 'pelaporan', 'penilaian-asesmen'],
    lastVerifiedAt: '2026-12-24',
    verificationNote: 'Tanggal penetapan/pengundangan dan LN RI 2022 No. 14 diverifikasi dari JDIH BPK.',
    history: [
      {
        date: '2026-12-24',
        summary: 'Pencatatan awal perubahan Standar Nasional Pendidikan.',
        verifiedBy: 'Verifikasi Awal Sistem',
        statusAfter: 'berlaku',
      },
    ],
  },
  {
    id: 'reg-permendikbudristek-16-2022',
    title: 'Standar Proses pada PAUD, Jenjang Pendidikan Dasar, dan Jenjang Pendidikan Menengah',
    number: 'Permendikbudristek Nomor 16',
    year: 2022,
    issuingBody: 'Kemendikbudristek RI',
    enactedDate: '2022-04-05',
    effectiveDate: '2022-04-06',
    status: 'berlaku',
    sourceName: 'JDIH BPK RI',
    sourceUrl: 'https://peraturan.bpk.go.id',
    officialDocumentRef: 'Diundangkan 6 April 2022',
    domain: 'pembelajaran',
    jenjangScope: 'PAUD, SD/MI, SMP/MTs, SMA/MA, SMK/MAK (dan sederajat)',
    kurikulumScope: 'Kurikulum Nasional / Kurikulum Merdeka',
    articlesAndAnnexes: [
      'Pasal 3: Perencanaan pembelajaran bersifat fleksibel, jelas, dan sederhana',
      'Pasal 4: Dokumen perencanaan paling sedikit memuat 3 komponen (tujuan pembelajaran, langkah/kegiatan, penilaian/asesmen)',
      'Pasal 5: Capaian pembelajaran selaras dengan Kurikulum Satuan Pendidikan',
    ],
    substanceSummary:
      'Mengatur standar perencanaan, pelaksanaan, dan penilaian proses pembelajaran. Menekankan penyederhanaan dokumen perencanaan guru tanpa format kaku nasional.',
    requirementLevel: 'wajib',
    complianceNote:
      'Wajib memenuhi 3 komponen minimal pada dokumen perencanaan pembelajaran. Template Modul Ajar/RPP/LKPD dan Jurnal Mengajar harian berformat khusus TIDAK diwajibkan kaku oleh regulasi ini.',
    affectedModules: ['perencanaan-pembelajaran', 'jurnal-mengajar', 'administrasi-guru'],
    lastVerifiedAt: '2026-12-24',
    verificationNote:
      'Substansi Pasal 3–5 dan tanggal penetapan/pengundangan diverifikasi dari indeks JDIH BPK dan naskah pasal.',
    history: [
      {
        date: '2026-12-24',
        summary: 'Pencatatan awal Standar Proses beserta pembedaan 3 komponen wajib vs format fleksibel.',
        verifiedBy: 'Verifikasi Awal Sistem',
        statusAfter: 'berlaku',
      },
    ],
  },
  {
    id: 'reg-permendikbudristek-21-2022',
    title:
      'Standar Penilaian Pendidikan pada PAUD, Jenjang Pendidikan Dasar, dan Jenjang Pendidikan Menengah',
    number: 'Permendikbudristek Nomor 21',
    year: 2022,
    issuingBody: 'Kemendikbudristek RI',
    enactedDate: '2022-04-26',
    effectiveDate: '2022-04-28',
    status: 'berlaku',
    sourceName: 'JDIH BPK RI',
    sourceUrl: 'https://peraturan.bpk.go.id',
    officialDocumentRef: 'Diundangkan 28 April 2022',
    domain: 'penilaian',
    jenjangScope: 'PAUD, SD/MI, SMP/MTs, SMA/MA, SMK/MAK (dan sederajat)',
    kurikulumScope: 'Kurikulum Nasional / Kurikulum Merdeka',
    articlesAndAnnexes: [
      'Pasal 9: Bentuk penilaian terdiri atas penilaian formatif dan penilaian sumatif',
      'Pasal 10 ayat (1): Penentuan kenaikan kelas mempertimbangkan laporan kemajuan belajar seluruh mata pelajaran, ekstrakurikuler, dan prestasi lain selama 1 tahun ajaran',
    ],
    substanceSummary:
      'Menetapkan prinsip, prosedur, dan bentuk penilaian hasil belajar peserta didik. Membedakan peran penilaian formatif (perbaikan proses & deteksi dini kesulitan belajar) dan sumatif (penentuan kenaikan kelas & kelulusan).',
    requirementLevel: 'wajib',
    complianceNote:
      'Wajib menerapkan prinsip penilaian yang berkeadilan, objektif, dan edukatif. Bentuk instrumen/rubrik/tampilan tabel nilai di aplikasi merupakan alat bantu opsional.',
    affectedModules: ['penilaian-asesmen', 'pelaporan'],
    lastVerifiedAt: '2026-12-24',
    verificationNote: 'Tanggal penetapan/pengundangan serta isi pokok Pasal 9 & Pasal 10 ayat (1) terverifikasi.',
    history: [
      {
        date: '2026-12-24',
        summary: 'Pencatatan awal Standar Penilaian Pendidikan (formatif dan sumatif).',
        verifiedBy: 'Verifikasi Awal Sistem',
        statusAfter: 'berlaku',
      },
    ],
  },
  {
    id: 'reg-permendikbudristek-47-2023',
    title: 'Standar Pengelolaan pada PAUD, Jenjang Pendidikan Dasar, dan Jenjang Pendidikan Menengah',
    number: 'Permendikbudristek Nomor 47',
    year: 2023,
    issuingBody: 'Kemendikbudristek RI',
    enactedDate: '2023-08-03',
    effectiveDate: '2023-08-04',
    status: 'berlaku',
    sourceName: 'JDIH BPK RI',
    sourceUrl: 'https://peraturan.bpk.go.id',
    officialDocumentRef: 'Diundangkan dan berlaku 4 Agustus 2023',
    domain: 'pengelolaan',
    jenjangScope: 'PAUD, SD/MI, SMP/MTs, SMA/MA, SMK/MAK (dan sederajat)',
    kurikulumScope: 'Tata kelola satuan pendidikan lintas kurikulum',
    articlesAndAnnexes: [
      'Kriteria minimal perencanaan kegiatan pendidikan satuan pendidikan',
      'Pelaksanaan dan pengawasan kegiatan pendidikan',
    ],
    substanceSummary:
      'Mengatur standar minimal perencanaan, pelaksanaan, dan pengawasan kegiatan pendidikan pada satuan pendidikan untuk memastikan tata kelola yang efektif, efisien, dan akuntabel.',
    requirementLevel: 'wajib',
    complianceNote:
      'Menjadi acuan umum tata kelola sekolah, pengorganisasian kelas, agenda sekolah, dan pelaporan internal. Pastikan kebijakan teknis tambahan merujuk aturan daerah/internal.',
    affectedModules: [
      'administrasi-sekolah',
      'administrasi-kelas',
      'kalender-agenda',
      'pelaporan',
    ],
    lastVerifiedAt: '2026-12-24',
    verificationNote: 'Tanggal penetapan, pengundangan, dan pemberlakuan terverifikasi dari JDIH BPK.',
    history: [
      {
        date: '2026-12-24',
        summary: 'Pencatatan awal Standar Pengelolaan.',
        verifiedBy: 'Verifikasi Awal Sistem',
        statusAfter: 'berlaku',
      },
    ],
  },
  {
    id: 'reg-permendikbudristek-12-2024',
    title: 'Kurikulum pada PAUD, Jenjang Pendidikan Dasar, dan Jenjang Pendidikan Menengah',
    number: 'Permendikbudristek Nomor 12',
    year: 2024,
    issuingBody: 'Kemendikbudristek RI',
    enactedDate: '2024-03-25',
    effectiveDate: '2024-03-26',
    status: 'diubah',
    amendedBy: 'Permendikdasmen Nomor 13 Tahun 2025',
    sourceName: 'JDIH BPK RI / Peraturan.go.id',
    sourceUrl: 'https://peraturan.bpk.go.id',
    officialDocumentRef: 'BN RI Tahun 2024 Nomor 172',
    domain: 'kurikulum',
    jenjangScope: 'PAUD, SD/MI, SMP/MTs, SMA/MA, SMK/MAK (dan sederajat)',
    kurikulumScope: 'Kurikulum Merdeka (naskah induk)',
    articlesAndAnnexes: [
      'Kerangka dasar dan struktur Kurikulum Merdeka nasional',
      'Ketentuan Kurikulum Satuan Pendidikan (KSP) dan lampiran struktur per jenjang',
    ],
    substanceSummary:
      'Naskah induk yang menetapkan kerangka dasar dan struktur Kurikulum Merdeka secara nasional untuk PAUD, pendidikan dasar, dan pendidikan menengah.',
    transitionalNotes:
      'Telah mengalami perubahan melalui Permendikdasmen Nomor 13 Tahun 2025 (berlaku 15 Juli 2025). Gunakan bersama perubahan terbarunya.',
    requirementLevel: 'wajib',
    complianceNote:
      'Untuk struktur kurikulum terbaru tahun ajaran 2025/2026 ke atas, periksa penyesuaian dalam Permendikdasmen Nomor 13 Tahun 2025.',
    affectedModules: ['perencanaan-pembelajaran', 'administrasi-sekolah'],
    lastVerifiedAt: '2026-12-24',
    verificationNote: 'Status diubah oleh Permendikdasmen 13/2025 dan data BN RI 2024 No. 172 terverifikasi.',
    history: [
      {
        date: '2026-12-24',
        summary: 'Dicatat sebagai naskah induk kurikulum yang diubah oleh Permendikdasmen 13/2025.',
        verifiedBy: 'Verifikasi Awal Sistem',
        statusAfter: 'diubah',
      },
    ],
  },
  {
    id: 'reg-permendikdasmen-13-2025',
    title:
      'Perubahan atas Permendikbudristek Nomor 12 Tahun 2024 tentang Kurikulum pada PAUD, Jenjang Pendidikan Dasar, dan Jenjang Pendidikan Menengah',
    number: 'Permendikdasmen Nomor 13',
    year: 2025,
    issuingBody: 'Kemendikdasmen RI',
    enactedDate: '2025-07-11',
    effectiveDate: '2025-07-15',
    status: 'berlaku',
    sourceName: 'JDIH BPK RI / Peraturan.go.id',
    sourceUrl: 'https://peraturan.bpk.go.id',
    officialDocumentRef: 'BN RI Tahun 2025 Nomor 503',
    domain: 'kurikulum',
    jenjangScope: 'PAUD, SD/MI, SMP/MTs, SMA/MA, SMK/MAK (dan sederajat)',
    kurikulumScope: 'Kurikulum Nasional (perubahan terbaru 2025)',
    articlesAndAnnexes: [
      'Perubahan dan penyesuaian atas ketentuan Permendikbudristek Nomor 12 Tahun 2024',
      'Penambahan unsur pendekatan pembelajaran mendalam (deep learning) dan penyesuaian struktur kurikulum',
    ],
    substanceSummary:
      'Menetapkan penyesuaian dan penyempurnaan struktur kurikulum serta penguatan pendekatan pembelajaran mendalam di atas kerangka Permendikbudristek Nomor 12 Tahun 2024.',
    transitionalNotes:
      'Berlaku sejak tanggal diundangkan (15 Juli 2025). Periksa lampiran resmi sesuai jenjang satuan pendidikan untuk alokasi jam pelajaran spesifik.',
    requirementLevel: 'wajib',
    complianceNote:
      'Gunakan regulasi ini sebagai acuan kurikulum aktif paling mutakhir sebelum merujuk ke ketentuan lama di Permendikbudristek 12/2024.',
    affectedModules: ['perencanaan-pembelajaran', 'administrasi-guru', 'administrasi-sekolah'],
    lastVerifiedAt: '2026-12-24',
    verificationNote: 'Tanggal penetapan (11 Juli 2025), pengundangan (15 Juli 2025), dan BN RI 2025 No. 503 terverifikasi.',
    history: [
      {
        date: '2026-12-24',
        summary: 'Pencatatan awal perubahan kurikulum terbaru Kemendikdasmen 2025.',
        verifiedBy: 'Verifikasi Awal Sistem',
        statusAfter: 'berlaku',
      },
    ],
  },
  {
    id: 'reg-permendikdasmen-11-2025',
    title: 'Pemenuhan Beban Kerja Guru',
    number: 'Permendikdasmen Nomor 11',
    year: 2025,
    issuingBody: 'Kemendikdasmen RI',
    enactedDate: '2025-06-26',
    effectiveDate: '2025-07-01',
    status: 'berlaku',
    revokes: 'Permendikbud Nomor 15 Tahun 2018 & Permendikbudristek Nomor 25 Tahun 2024',
    sourceName: 'Peraturan.go.id / JDIH BPK RI',
    sourceUrl: 'https://peraturan.go.id',
    officialDocumentRef: 'Ditetapkan 26 Juni 2025; berlaku 1 Juli 2025',
    domain: 'guru-tendik',
    jenjangScope: 'Pendidikan Dasar dan Menengah (satuan pendidikan formal)',
    kurikulumScope: 'Pengaturan beban kerja guru tahun ajaran 2025/2026 ke atas',
    articlesAndAnnexes: [
      'Cakupan kegiatan pokok dan pemenuhan beban kerja 37 jam 30 menit per minggu di luar jam istirahat',
      'Ketentuan pembelajaran tatap muka (24–40 JP/minggu), tugas tambahan, dan pendampingan murid',
      'Ketentuan pencabutan Permendikbud Nomor 15 Tahun 2018 beserta perubahannya',
    ],
    substanceSummary:
      'Mengatur ulang pemenuhan beban kerja guru secara menyeluruh termasuk pengakuan tugas tambahan dan pendampingan murid, sekaligus mencabut Permendikbud 15/2018 dan Permendikbudristek 25/2024.',
    transitionalNotes:
      'Mulai diterapkan sejak tahun ajaran 2025/2026 (1 Juli 2025). Jangan gunakan lagi ketentuan lama Permendikbud 15/2018 sebagai dasar hukum aktif.',
    requirementLevel: 'wajib',
    complianceNote:
      'Periksa kesesuaian alokasi jam mengajar (JP) pada Data Guru dan Jadwal Mengajar dengan ketentuan aktif ini.',
    affectedModules: ['administrasi-guru', 'administrasi-sekolah', 'pelaporan'],
    lastVerifiedAt: '2026-12-24',
    verificationNote: 'Status pencabutan regulasi lama dan tanggal berlaku (1 Juli 2025) diverifikasi dari indeks peraturan resmi.',
    history: [
      {
        date: '2026-12-24',
        summary: 'Pencatatan awal Permendikdasmen 11/2025 menggantikan Permendikbud 15/2018.',
        verifiedBy: 'Verifikasi Awal Sistem',
        statusAfter: 'berlaku',
      },
    ],
  },
  {
    id: 'reg-permendikbud-15-2018',
    title: 'Pemenuhan Beban Kerja Guru, Kepala Sekolah, dan Pengawas Sekolah',
    number: 'Permendikbud Nomor 15',
    year: 2018,
    issuingBody: 'Kemendikbud RI',
    status: 'dicabut',
    revokedBy: 'Permendikdasmen Nomor 11 Tahun 2025',
    sourceName: 'JDIH BPK RI',
    sourceUrl: 'https://peraturan.bpk.go.id',
    officialDocumentRef: 'Dicabut per 1 Juli 2025 (disimpan untuk arsip historis)',
    domain: 'guru-tendik',
    jenjangScope: 'Arsip historis sebelum tahun ajaran 2025/2026',
    kurikulumScope: 'Regulasi lama — sudah tidak berlaku',
    articlesAndAnnexes: ['Diarsipkan hanya untuk penelusuran riwayat regulasi dan dokumen lama'],
    substanceSummary:
      'Regulasi terdahulu mengenai beban kerja guru, kepala sekolah, dan pengawas sekolah. Dipertahankan dalam basis pengetahuan agar riwayat perubahan regulasi tetap transparan dan pengguna tidak salah merujuk aturan lama.',
    transitionalNotes:
      'SUDAH DICABUT oleh Permendikdasmen Nomor 11 Tahun 2025. Jangan digunakan sebagai landasan hukum untuk dokumen atau perhitungan beban kerja tahun ajaran 2025/2026 ke atas.',
    requirementLevel: 'belum-terverifikasi',
    complianceNote: 'Tidak boleh dijadikan dasar kepatuhan baru; rujuk Permendikdasmen Nomor 11 Tahun 2025.',
    affectedModules: ['administrasi-guru'],
    lastVerifiedAt: '2026-12-24',
    verificationNote: 'Status dicabut diverifikasi terhadap Permendikdasmen Nomor 11 Tahun 2025.',
    history: [
      {
        date: '2026-12-24',
        summary: 'Ditandai Tidak Berlaku / Dicabut setelah penerbitan Permendikdasmen Nomor 11 Tahun 2025.',
        verifiedBy: 'Verifikasi Awal Sistem',
        statusAfter: 'dicabut',
      },
    ],
  },
  {
    id: 'reg-permendikdasmen-2-2026',
    title: 'Tata Naskah Dinas di Lingkungan Kementerian Pendidikan Dasar dan Menengah',
    number: 'Permendikdasmen Nomor 2',
    year: 2026,
    issuingBody: 'Kemendikdasmen RI',
    enactedDate: '2026-01-05',
    effectiveDate: '2026-01-07',
    status: 'berlaku',
    sourceName: 'JDIH Kemendikdasmen / Peraturan.go.id',
    sourceUrl: 'https://peraturan.go.id',
    officialDocumentRef: 'Ditetapkan 5 Januari 2026; diundangkan 7 Januari 2026',
    domain: 'persuratan-arsip',
    jenjangScope: 'Lingkungan Kemendikdasmen (periksa keselarasan dengan tata naskah Pemda untuk sekolah negeri daerah)',
    kurikulumScope: 'Administrasi persuratan dan naskah dinas',
    articlesAndAnnexes: [
      'Jenis, bentuk, dan keseragaman format naskah dinas',
      'Pedoman penggunaan Tanda Tangan Elektronik (TTE)',
    ],
    substanceSummary:
      'Pedoman resmi jenis, bentuk, susunan, dan tata cara persuratan serta penggunaan tanda tangan elektronik di lingkungan Kemendikdasmen, menggantikan aturan masa transisi sebelumnya.',
    transitionalNotes:
      'Untuk SD/SMP negeri di bawah Pemerintah Daerah (Kabupaten/Kota) atau SMA/SMK di bawah Provinsi, periksa pula Peraturan Kepala Daerah (Perbup/Perwali/Pergub) tentang Tata Naskah Dinas setempat.',
    requirementLevel: 'wajib',
    complianceNote:
      'Gunakan sebagai acuan kementerian; draf surat yang dibuat AI tetap berstatus format rekomendasi sebelum diverifikasi sesuai tata naskah daerah masing-masing sekolah.',
    affectedModules: ['surat-dokumen', 'administrasi-sekolah'],
    lastVerifiedAt: '2026-12-24',
    verificationNote: 'Tanggal penetapan (5 Jan 2026) dan pengundangan (7 Jan 2026) diverifikasi dari indeks resmi.',
    history: [
      {
        date: '2026-12-24',
        summary: 'Pencatatan awal pedoman Tata Naskah Dinas Kemendikdasmen 2026.',
        verifiedBy: 'Verifikasi Awal Sistem',
        statusAfter: 'berlaku',
      },
    ],
  },
  {
    id: 'reg-permendikdasmen-7-2026',
    title: 'Penyelenggaraan Kearsipan Kementerian Pendidikan Dasar dan Menengah',
    number: 'Permendikdasmen Nomor 7',
    year: 2026,
    issuingBody: 'Kemendikdasmen RI',
    enactedDate: '2026-01-30',
    effectiveDate: '2026-02-04',
    status: 'berlaku',
    sourceName: 'JDIH BPK RI / Peraturan.go.id',
    sourceUrl: 'https://peraturan.bpk.go.id',
    officialDocumentRef: 'BN RI Tahun 2026 Nomor 79',
    domain: 'persuratan-arsip',
    jenjangScope: 'Lingkungan Kemendikdasmen (rujukan praktik pengelolaan arsip)',
    kurikulumScope: 'Tata kelola arsip dinamis dan statis',
    articlesAndAnnexes: [
      'Ketentuan penyelenggaraan dan pengelolaan kearsipan di lingkungan Kemendikdasmen',
    ],
    substanceSummary:
      'Mengatur standar penyelenggaraan kearsipan di lingkungan Kemendikdasmen. Pada tingkat satuan pendidikan daerah, tetap disandingkan dengan kebijakan kearsipan pemerintah daerah terkait.',
    requirementLevel: 'opsional',
    complianceNote:
      'Rujukan utama kearsipan kementerian; pengkodean internal arsip sekolah di aplikasi bersifat fleksibel kecuali ditetapkan khusus oleh dinas/Pemda setempat.',
    affectedModules: ['surat-dokumen', 'pelaporan', 'administrasi-sekolah'],
    lastVerifiedAt: '2026-12-24',
    verificationNote: 'Tanggal penetapan (30 Jan 2026), pengundangan (4 Feb 2026), dan BN RI 2026 No. 79 terverifikasi.',
    history: [
      {
        date: '2026-12-24',
        summary: 'Pencatatan awal pedoman kearsipan Kemendikdasmen 2026.',
        verifiedBy: 'Verifikasi Awal Sistem',
        statusAfter: 'berlaku',
      },
    ],
  },
  {
    id: 'reg-daerah-kalender-pendidikan',
    title: 'Keputusan Kalender Pendidikan Dinas Pendidikan Provinsi / Kab / Kota Setempat',
    number: 'SK Kepala Dinas (Sesuai Daerah)',
    year: 2026,
    issuingBody: 'Dinas Pendidikan Provinsi / Kota / Kabupaten',
    status: 'belum-terverifikasi',
    sourceName: 'Perlu diunggah / ditautkan oleh Operator Sekolah',
    sourceUrl: '',
    officialDocumentRef: 'Belum ada nomor SK daerah yang diinput pada profil sekolah',
    domain: 'kalender-daerah',
    jenjangScope: 'Sesuai wilayah kewenangan Dinas Pendidikan masing-masing satuan pendidikan',
    kurikulumScope: 'Penetapan hari efektif belajar, libur semester, dan agenda dinas tahunan',
    articlesAndAnnexes: ['Belum diverifikasi — masukkan tautan SK Kalender Pendidikan tahun ajaran aktif'],
    substanceSummary:
      'Penetapan tanggal mulai tahun ajaran, libur semester, minggu efektif, serta jadwal penilaian daerah ditetapkan setiap tahun melalui Keputusan Kepala Dinas Pendidikan setempat. Sistem tidak mengklaim angka hari efektif atau tanggal libur resmi sebelum Operator memverifikasi SK daerah.',
    requirementLevel: 'belum-terverifikasi',
    complianceNote:
      'BELUM TERVERIFIKASI: Jangan menyatakan jadwal libur/efektif pada aplikasi sudah pasti sesuai regulasi daerah sebelum Operator memasukkan nomor dan tautan SK resmi daerah.',
    affectedModules: ['kalender-agenda', 'perencanaan-pembelajaran'],
    verificationNote:
      'Menunggu input dan verifikasi SK Kalender Pendidikan daerah oleh Operator atau Kepala Sekolah.',
    history: [
      {
        date: '2026-12-24',
        summary: 'Placeholder regulasi daerah ditandai Belum Terverifikasi (tidak dibuat nomor fiktif).',
        verifiedBy: 'Prinsip Akurasi Sistem',
        statusAfter: 'belum-terverifikasi',
      },
    ],
  },
  ...KOTA_BATU_EXTRA_REGULATIONS,
];

export const MODULE_REGULATION_MAPPINGS: ModuleComplianceMapping[] = [
  {
    key: 'perencanaan-pembelajaran',
    label: 'Perencanaan Pembelajaran',
    routes: [
      'perencanaan-pembelajaran',
      'perangkat-ajar',
      'persiapan-mengajar',
      'cp-tp-atp',
      'modul-ajar-rpp',
      'lkpd',
      'bahan-media',
      'instrumen-rubrik',
    ],
    description: 'CP, TP, ATP, Modul Ajar, Bahan Ajar, LKPD, media, instrumen, dan rubrik.',
    requirementType: 'campuran',
    mandatoryScope:
      'Wajib memuat minimal 3 komponen (tujuan pembelajaran, langkah/kegiatan, dan penilaian/asesmen) selaras dengan kurikulum aktif serta kebijakan Kota Batu yang berlaku.',
    optionalScope:
      'Bentuk Modul Ajar, ATP, LKPD, dan tata letak dokumen bersifat fleksibel, jelas, dan sederhana (tidak terikat satu template kaku nasional).',
    operationalGuidance:
      'Pastikan penyesuaian terbaru pada Permendikdasmen 13/2025, Perwali Kota Batu 55/2019 (integrasi karakter), dan KSP sekolah telah diperiksa.',
    regulationIds: [
      'reg-permendikbudristek-16-2022',
      'reg-permendikdasmen-13-2025',
      'reg-permendikbudristek-12-2024',
      'reg-pergub-jatim-19-2014',
      'reg-perwali-batu-55-2019',
      'reg-daerah-mulok-tata-naskah-batu',
      'reg-pp-57-2021',
    ],
  },
  {
    key: 'jurnal-mengajar',
    label: 'Jurnal Mengajar',
    routes: ['jurnal-mengajar', 'rekap-jurnal'],
    description: 'Catatan harian keterlaksanaan KBM, presensi siswa, dan refleksi guru.',
    requirementType: 'praktik-baik',
    mandatoryScope:
      'Regulasi nasional tidak menetapkan format baku wajib bernama "Jurnal Mengajar" harian; yang ditekankan adalah perencanaan dan refleksi proses pembelajaran.',
    optionalScope:
      'Jurnal Mengajar harian di SAHABAT GURU adalah instrumen praktik baik dan dapat menjadi kewajiban operasional bila ditetapkan oleh kebijakan internal sekolah/dinas.',
    operationalGuidance:
      'Gunakan kolom refleksi untuk mendokumentasikan tindak lanjut kesulitan belajar peserta didik secara ringkas.',
    regulationIds: ['reg-permendikbudristek-16-2022'],
  },
  {
    key: 'penilaian-asesmen',
    label: 'Penilaian dan Asesmen',
    routes: ['asesmen', 'perkembangan-hasil'],
    description: 'Pencatatan penilaian formatif, sumatif, dan proyek peserta didik.',
    requirementType: 'campuran',
    mandatoryScope:
      'Bentuk penilaian terdiri atas formatif (perbaikan proses) dan sumatif (dasar kenaikan kelas & kelulusan dengan mempertimbangkan laporan kemajuan belajar).',
    optionalScope:
      'Bentuk rubrik, pembobotan nilai internal, dan tampilan rekap tabel nilai merupakan alat bantu fleksibel sesuai kebijakan satuan pendidikan.',
    operationalGuidance:
      'Bedakan catatan diagnostik/formatif agar tidak langsung dicampur sebagai nilai penentu akhir tanpa pertimbangan profesional pendidik.',
    regulationIds: [
      'reg-permendikbudristek-21-2022',
      'reg-pp-4-2022',
      'reg-pp-57-2021',
    ],
  },
  {
    key: 'administrasi-guru',
    label: 'Administrasi Guru',
    routes: ['jadwal-mengajar', 'tugas-guru', 'data-guru', 'presensi-guru'],
    description: 'Jadwal tatap muka, tugas tambahan/kegiatan guru, jam mengajar, dan presensi.',
    requirementType: 'campuran',
    mandatoryScope:
      'Pemenuhan beban kerja guru mengikuti Permendikdasmen Nomor 11 Tahun 2025 (menggantikan Permendikbud Nomor 15 Tahun 2018 yang sudah dicabut). Kewenangan SD Negeri berada di Pemerintah Kota Batu (UU 23/2014).',
    optionalScope:
      'Pencatatan kegiatan pengembangan kompetensi dan format daftar tugas tambahan merupakan alat bantu operasional; tidak semua kegiatan menjadi kewajiban setiap guru.',
    operationalGuidance:
      'Periksa status regulasi: jangan gunakan Permendikbud 15/2018 untuk perhitungan beban kerja mulai tahun ajaran 2025/2026.',
    regulationIds: [
      'reg-permendikdasmen-11-2025',
      'reg-uu-23-2014',
      'reg-permendikbud-15-2018',
      'reg-permendikbudristek-16-2022',
      'reg-uu-20-2003',
    ],
  },
  {
    key: 'administrasi-kelas',
    label: 'Administrasi Kelas',
    routes: ['data-siswa', 'daftar-hadir', 'rekap-kehadiran', 'perkembangan-murid', 'administrasi-kelas'],
    description: 'Direktori siswa, daftar hadir harian, catatan BK/perilaku, rombel, wali kelas, dan inventaris.',
    requirementType: 'praktik-baik',
    mandatoryScope:
      'Mengacu prinsip perencanaan dan pengelolaan satuan pendidikan yang tertib serta perlindungan data pribadi peserta didik (pembatasan akses sesuai peran dan kelas).',
    optionalScope:
      'Format buku inventaris kelas dan catatan perkembangan murid adalah praktik baik operasional (bukan format baku kementerian).',
    operationalGuidance:
      'Pastikan catatan perkembangan murid hanya diakses oleh pihak berwenang sesuai tanggung jawab kelas dan tidak disalin ke luar sistem tanpa izin.',
    regulationIds: ['reg-permendikbudristek-47-2023', 'reg-permendikbudristek-21-2022'],
  },
  {
    key: 'kalender-agenda',
    label: 'Kalender dan Agenda Sekolah',
    routes: ['kalender', 'todo', 'agenda-sekolah'],
    description: 'Hybrid calendar, jadwal sekolah, libur akademik, dan tenggat kerja.',
    requirementType: 'belum-terverifikasi',
    mandatoryScope:
      'Tanggal hari efektif, libur semester, dan agenda resmi wajib merujuk Keputusan Kepala Dinas Pendidikan setempat yang masih berlaku.',
    optionalScope:
      'To-do pribadi, pengingat, dan kategori warna kustom adalah fitur produktivitas opsional.',
    operationalGuidance:
      'Status SK Kalender Pendidikan Daerah masih Belum Terverifikasi. Operator perlu menginput nomor dan tautan resmi sebelum dijadikan klaim kepatuhan jadwal.',
    regulationIds: ['reg-daerah-kalender-pendidikan', 'reg-permendikbudristek-47-2023'],
  },
  {
    key: 'administrasi-sekolah',
    label: 'Administrasi Sekolah',
    routes: ['profil-sekolah', 'pengaturan-modul', 'pengguna-akses'],
    description: 'Identitas sekolah, tata kelola modular, hak akses, dan dasar operasional.',
    requirementType: 'wajib',
    mandatoryScope:
      'Pengelolaan satuan pendidikan harus berlandaskan Sistem Pendidikan Nasional, Standar Nasional Pendidikan, dan Standar Pengelolaan.',
    optionalScope:
      'Aktivasi modul digital internal sekolah bersifat fleksibel menyesuaikan kebutuhan operasional masing-masing satuan pendidikan.',
    operationalGuidance:
      'Lengkapi jenjang, tahun ajaran aktif, dan referensi SK daerah di Profil Sekolah agar rekomendasi AI tepat sasaran.',
    regulationIds: [
      'reg-uu-20-2003',
      'reg-pp-57-2021',
      'reg-pp-4-2022',
      'reg-permendikbudristek-47-2023',
      'reg-permendikdasmen-13-2025',
    ],
  },
  {
    key: 'surat-dokumen',
    label: 'Pembuatan Surat dan Dokumen',
    routes: ['surat-dokumen', 'arsip'],
    description: 'Tata persuratan, disposisi, persetujuan kepala sekolah, dan kearsipan.',
    requirementType: 'campuran',
    mandatoryScope:
      'Mengacu pedoman tata naskah dinas dan kearsipan yang berlaku di lingkungan Kemendikdasmen (serta Perbup/Perwali/Pergub setempat untuk sekolah negeri daerah).',
    optionalScope:
      'Kerangka draf surat yang dihasilkan AI selalu bersifat format rekomendasi dan wajib diperiksa nomor surat, kop resmi, serta tanda tangannya.',
    operationalGuidance:
      'Cocokkan kode klasifikasi surat dan penomoran dengan aturan tata naskah Pemerintah Daerah sebelum pengiriman resmi.',
    regulationIds: ['reg-permendikdasmen-2-2026', 'reg-permendikdasmen-7-2026'],
  },
  {
    key: 'pelaporan',
    label: 'Pelaporan',
    routes: ['laporan'],
    description: 'Rekapitulasi data terpadu lintas modul untuk pemantauan dan evaluasi.',
    requirementType: 'campuran',
    mandatoryScope:
      'Laporan kemajuan belajar peserta didik, pemantauan SNP, dan tata kelola akuntabilitas merujuk regulasi evaluasi dan pengelolaan.',
    optionalScope:
      'Tata letak kartu ringkasan dan narasi pengantar eksekutif di aplikasi adalah format bantu opsional.',
    operationalGuidance:
      'Periksa kesesuaian angka aktual dan pastikan laporan tidak memuat klaim kepatuhan sebelum seluruh sumber regulasi terkait diverifikasi.',
    regulationIds: [
      'reg-permendikbudristek-47-2023',
      'reg-permendikbudristek-21-2022',
      'reg-pp-4-2022',
      'reg-permendikdasmen-7-2026',
    ],
  },
];
