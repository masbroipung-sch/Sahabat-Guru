import {
  BookOpenCheck,
  Briefcase,
  Building2,
  Calendar,
  CalendarCheck2,
  CheckSquare,
  ClipboardCheck,
  Compass,
  FileBarChart2,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  HeartHandshake,
  LayoutDashboard,
  Layers,
  ListChecks,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from '../components/icons/SolarIconFamily';
import type { LucideIcon } from '../components/icons/SolarIconFamily';
import { CategoryMeta, EventCategory, ModuleKey, NavRoute, Role } from '../types';

export const EVENT_CATEGORIES: Record<EventCategory, CategoryMeta> = {
  'agenda-sekolah': {
    id: 'agenda-sekolah',
    label: 'Agenda Sekolah',
    color: '#059669',
    softBg: 'rgba(5, 150, 105, 0.15)',
    textColor: 'var(--sg-cat-emerald)',
  },
  'jadwal-mengajar': {
    id: 'jadwal-mengajar',
    label: 'Jadwal Mengajar',
    color: '#0F7682',
    softBg: 'rgba(15, 118, 130, 0.15)',
    textColor: 'var(--sg-cat-teal)',
  },
  'tugas-pribadi': {
    id: 'tugas-pribadi',
    label: 'Tugas Pribadi',
    color: '#6366F1',
    softBg: 'rgba(99, 102, 241, 0.16)',
    textColor: 'var(--sg-cat-indigo)',
  },
  'tenggat-administrasi': {
    id: 'tenggat-administrasi',
    label: 'Tenggat Administrasi',
    color: '#0891B2',
    softBg: 'rgba(8, 145, 178, 0.16)',
    textColor: 'var(--sg-cat-cyan)',
  },
  'hari-libur': {
    id: 'hari-libur',
    label: 'Hari Libur',
    color: '#E11D48',
    softBg: 'rgba(225, 29, 72, 0.15)',
    textColor: 'var(--sg-cat-rose)',
  },
  'kegiatan-khusus': {
    id: 'kegiatan-khusus',
    label: 'Kegiatan Khusus',
    color: '#4F46E5',
    softBg: 'rgba(79, 70, 229, 0.15)',
    textColor: 'var(--sg-cat-indigo)',
  },
};

export const CATEGORY_LIST: CategoryMeta[] = Object.values(EVENT_CATEGORIES);

export interface NavItemConfig {
  id: NavRoute;
  label: string;
  icon: LucideIcon;
  roles: Role[];
  moduleKey?: ModuleKey;
  aliases?: NavRoute[];
}

export interface NavGroupConfig {
  id: string;
  title: string;
  items: NavItemConfig[];
}

export const NAV_GROUPS: NavGroupConfig[] = [
  {
    id: 'utama',
    title: 'Utama',
    items: [
      {
        id: 'dashboard',
        label: 'Hari ini',
        icon: LayoutDashboard,
        roles: ['guru'],
      },
      {
        id: 'persiapan-mengajar',
        label: 'Persiapan',
        icon: CalendarCheck2,
        roles: ['guru'],
        moduleKey: 'akademik',
        aliases: ['jadwal-mengajar'],
      },
      {
        id: 'daftar-hadir',
        label: 'Kehadiran',
        icon: ListChecks,
        roles: ['guru'],
        moduleKey: 'kesiswaan',
        aliases: ['rekap-kehadiran', 'perkembangan-murid'],
      },
      {
        id: 'jurnal-mengajar',
        label: 'Jurnal',
        icon: BookOpenCheck,
        roles: ['guru'],
        moduleKey: 'akademik',
        aliases: [
          'rekap-jurnal',
          'perencanaan-pembelajaran',
          'cp-tp-atp',
          'perangkat-ajar',
          'modul-ajar-rpp',
          'lkpd',
          'bahan-media',
          'instrumen-rubrik',
        ],
      },
      {
        id: 'asesmen',
        label: 'Penilaian',
        icon: ClipboardCheck,
        roles: ['guru'],
        moduleKey: 'akademik',
        aliases: ['ujian-online', 'bank-soal', 'akses-ujian'],
      },
      {
        id: 'daftar-nilai',
        label: 'Nilai & Hasil',
        icon: FileSpreadsheet,
        roles: ['guru'],
        moduleKey: 'akademik',
        aliases: [
          'nilai-remidial',
          'nilai-rekap-tp',
          'nilai-catatan-rapor',
          'nilai-kokurikuler',
          'nilai-rapor-murid',
          'perkembangan-hasil',
        ],
      },
      {
        id: 'kalender',
        label: 'Kalender',
        icon: Calendar,
        roles: ['guru'],
        moduleKey: 'kegiatan',
        aliases: ['agenda-sekolah', 'todo', 'catatan-tempel'],
      },
      {
        id: 'laporan',
        label: 'Arsip',
        icon: FolderOpen,
        roles: ['guru'],
        moduleKey: 'administrasi',
        aliases: ['administrasi-kelas', 'data-siswa', 'tugas-guru', 'arsip', 'pusat-regulasi'],
      },
      {
        id: 'profil-sekolah',
        label: 'Pengaturan',
        icon: SlidersHorizontal,
        roles: ['guru'],
      },
    ],
  },
];

export interface HeaderSubTab {
  id: NavRoute;
  label: string;
  matches?: NavRoute[];
}

export interface HeaderMenuContext {
  sectionLabel: string;
  subTabs: HeaderSubTab[];
}

export const HEADER_SUB_MENUS: Array<{
  sectionLabel: string;
  routes: NavRoute[];
  subTabs: HeaderSubTab[];
}> = [
  {
    sectionLabel: 'Beranda',
    routes: ['dashboard'],
    subTabs: [],
  },
  {
    sectionLabel: 'Persiapan',
    routes: ['persiapan-mengajar', 'jadwal-mengajar'],
    subTabs: [
      { id: 'persiapan-mengajar', label: 'Persiapan Mengajar' },
      { id: 'jadwal-mengajar', label: 'Jadwal Mingguan' },
    ],
  },
  {
    sectionLabel: 'Kehadiran',
    routes: ['daftar-hadir', 'rekap-kehadiran', 'perkembangan-murid'],
    subTabs: [
      { id: 'daftar-hadir', label: 'Daftar Harian' },
      { id: 'rekap-kehadiran', label: 'Rekap & Riwayat' },
      { id: 'perkembangan-murid', label: 'BK & Perilaku' },
    ],
  },
  {
    sectionLabel: 'Jurnal',
    routes: [
      'jurnal-mengajar',
      'rekap-jurnal',
      'perencanaan-pembelajaran',
      'cp-tp-atp',
      'perangkat-ajar',
      'modul-ajar-rpp',
      'lkpd',
      'bahan-media',
      'instrumen-rubrik',
    ],
    subTabs: [
      { id: 'jurnal-mengajar', label: 'Jurnal Harian' },
      { id: 'rekap-jurnal', label: 'Rekap Jurnal' },
      {
        id: 'perencanaan-pembelajaran',
        label: 'Perencanaan',
        matches: ['perencanaan-pembelajaran', 'cp-tp-atp'],
      },
      {
        id: 'perangkat-ajar',
        label: 'Perangkat & RPM',
        matches: [
          'perangkat-ajar',
          'modul-ajar-rpp',
          'lkpd',
          'bahan-media',
          'instrumen-rubrik',
        ],
      },
    ],
  },
  {
    sectionLabel: 'Penilaian',
    routes: ['asesmen', 'ujian-online', 'bank-soal', 'akses-ujian'],
    subTabs: [
      { id: 'asesmen', label: 'Asesmen Kelas' },
      { id: 'ujian-online', label: 'Ujian CBT' },
      { id: 'bank-soal', label: 'Bank Soal & PDF' },
      { id: 'akses-ujian', label: 'Akses Siswa' },
      { id: 'daftar-nilai', label: 'Nilai & Rapor →' },
    ],
  },
  {
    sectionLabel: 'Penilaian',
    routes: [
      'daftar-nilai',
      'nilai-remidial',
      'nilai-rekap-tp',
      'nilai-catatan-rapor',
      'nilai-kokurikuler',
      'nilai-rapor-murid',
      'perkembangan-hasil',
    ],
    subTabs: [
      { id: 'asesmen', label: '← Asesmen' },
      { id: 'daftar-nilai', label: 'Leger Nilai', matches: ['daftar-nilai', 'perkembangan-hasil'] },
      { id: 'nilai-remidial', label: 'Remidial' },
      { id: 'nilai-rekap-tp', label: 'Capaian TP' },
      { id: 'nilai-catatan-rapor', label: 'Catatan Wali' },
      { id: 'nilai-kokurikuler', label: 'Kokurikuler & Ekskul' },
      { id: 'nilai-rapor-murid', label: 'Cetak Rapor' },
    ],
  },
  {
    sectionLabel: 'Kalender',
    routes: ['kalender', 'agenda-sekolah', 'todo', 'catatan-tempel'],
    subTabs: [
      { id: 'kalender', label: 'Kalender & Agenda', matches: ['kalender', 'agenda-sekolah'] },
      { id: 'todo', label: 'To-do & Pengingat' },
      { id: 'catatan-tempel', label: 'Catatan Tempel' },
    ],
  },
  {
    sectionLabel: 'Arsip',
    routes: [
      'laporan',
      'arsip',
      'administrasi-kelas',
      'data-siswa',
      'tugas-guru',
      'pusat-regulasi',
    ],
    subTabs: [
      { id: 'laporan', label: 'Laporan & Arsip', matches: ['laporan', 'arsip'] },
      { id: 'administrasi-kelas', label: 'Kelas' },
      { id: 'data-siswa', label: 'Siswa' },
      { id: 'tugas-guru', label: 'Tugas Guru' },
      { id: 'pusat-regulasi', label: 'Regulasi' },
    ],
  },
  {
    sectionLabel: 'Pengaturan',
    routes: ['profil-sekolah'],
    subTabs: [],
  },
];

export function getHeaderContext(route: NavRoute): HeaderMenuContext {
  const matched = HEADER_SUB_MENUS.find((entry) => entry.routes.includes(route));
  if (matched) {
    return {
      sectionLabel: matched.sectionLabel,
      subTabs: matched.subTabs,
    };
  }
  return {
    sectionLabel: ROUTE_TITLES[route]?.title ?? 'Beranda',
    subTabs: [],
  };
}

export const ROLE_LABELS: Record<Role, string> = {
  guru: 'Guru Kelas',
  kepsek: 'Kepala Sekolah',
  operator: 'Operator Sekolah',
};

export const ROUTE_TITLES: Record<NavRoute, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Aktivitas mengajar hari ini dan akses cepat 3 tingkat modul guru',
  },
  'persiapan-mengajar': {
    title: 'Persiapan Mengajar',
    subtitle: 'Jadwal hari ini, tujuan pembelajaran, kesiapan media, dan panduan kegiatan',
  },
  'daftar-hadir': {
    title: 'Daftar Hadir',
    subtitle: 'Pencatatan kehadiran harian murid, koreksi, dan ekspor per kelas',
  },
  'rekap-kehadiran': {
    title: 'Rekap Kehadiran',
    subtitle: 'Riwayat dan persentase kehadiran murid per kelas',
  },
  'jadwal-mengajar': {
    title: 'Jadwal Mengajar',
    subtitle: 'Jadwal tatap muka per hari dan rombongan belajar',
  },
  'jurnal-mengajar': {
    title: 'Jurnal Mengajar',
    subtitle: 'Catatan kegiatan belajar harian, presensi, dan refleksi guru',
  },
  'rekap-jurnal': {
    title: 'Rekap Jurnal Mengajar',
    subtitle: 'Ringkasan keterlaksanaan jurnal harian, JP, dan ekspor laporan',
  },
  'perangkat-ajar': {
    title: 'Perangkat Ajar',
    subtitle: 'Modul ajar, RPM, bahan ajar, LKPD, media, instrumen, dan rubrik',
  },
  'cp-tp-atp': {
    title: 'CP, TP, dan ATP',
    subtitle: 'Pemetaan Capaian Pembelajaran, Tujuan Pembelajaran, dan Alur Tujuan',
  },
  'modul-ajar-rpp': {
    title: 'Modul Ajar / RPP',
    subtitle: 'Penyusunan dan pengelolaan Modul Ajar, RPP, dan RPM',
  },
  lkpd: {
    title: 'LKPD',
    subtitle: 'Lembar Kerja Peserta Didik siap pakai dan dapat diedit',
  },
  'bahan-media': {
    title: 'Bahan & Media Pembelajaran',
    subtitle: 'Materi ajar ringkas dan panduan media belajar kelas',
  },
  'instrumen-rubrik': {
    title: 'Instrumen & Rubrik Asesmen',
    subtitle: 'Instrumen penilaian, lembar observasi, rubrik skor, dan bank soal',
  },
  asesmen: {
    title: 'Asesmen Kelas',
    subtitle: 'Penilaian diagnostik awal, formatif proses, dan sumatif akhir',
  },
  'ujian-online': {
    title: 'Ujian Online (CBT & Koreksi Poin)',
    subtitle: 'Sesi asesmen realtime bertoken, pantau langsung, koreksi poin, dan sahkan ke Daftar Nilai',
  },
  'bank-soal': {
    title: 'Bank Soal & Impor PDF',
    subtitle: 'Kelola butir soal per TP, impor dari PDF, dan gunakan langsung ke sesi ujian',
  },
  'akses-ujian': {
    title: 'Akses Peran & Pintu Siswa',
    subtitle: 'Tautan pintu CBT siswa, pembagian peran guru, murid, dan admin sekolah',
  },
  'daftar-nilai': {
    title: 'Leger Nilai & Olahan Rapor',
    subtitle: 'Rekap sumatif harian, sumatif akhir semester, dan perhitungan nilai rapor',
  },
  'nilai-remidial': {
    title: 'Remidial Murid',
    subtitle: 'Tindak lanjut murid di bawah KKTP dan pembaruan nilai tuntas ke leger',
  },
  'nilai-rekap-tp': {
    title: 'Rekap Ketercapaian TP',
    subtitle: 'Pemetaan tujuan pembelajaran yang sudah tercapai dan perlu penguatan per murid',
  },
  'nilai-catatan-rapor': {
    title: 'Catatan Wali Kelas',
    subtitle: 'Pengamatan 5 aspek perkembangan, sikap, ketidakhadiran otomatis, dan catatan rapor',
  },
  'nilai-kokurikuler': {
    title: 'Kokurikuler & Ekstrakurikuler',
    subtitle: 'Penilaian kualitatif 8 Dimensi Profil Lulusan dan kegiatan ekstrakurikuler',
  },
  'nilai-rapor-murid': {
    title: 'Pratinjau & Cetak Rapor',
    subtitle: 'Pengaturan tampilan rapor dan unduh PDF resmi A4',
  },
  'perkembangan-hasil': {
    title: 'Perkembangan Hasil Belajar',
    subtitle: 'Ringkasan capaian belajar murid lintas asesmen formatif, sumatif, dan kehadiran',
  },
  kalender: {
    title: 'Kalender',
    subtitle: 'Hybrid calendar terintegrasi dengan jadwal dan tenggat tugas',
  },
  todo: {
    title: 'To-do & Reminder',
    subtitle: 'Pengelolaan pekerjaan harian yang terhubung ke kalender',
  },
  'catatan-tempel': {
    title: 'Catatan Tempel',
    subtitle: 'Papan catatan cepat, ide mengajar, dan pengingat singkat guru',
  },
  'agenda-sekolah': {
    title: 'Agenda Sekolah',
    subtitle: 'Daftar kegiatan resmi, rapat, dan acara bersama',
  },
  'data-siswa': {
    title: 'Data Siswa',
    subtitle: 'Direktori siswa aktif per rombongan belajar',
  },
  'administrasi-kelas': {
    title: 'Administrasi Kelas',
    subtitle: 'Inventaris, struktur kelas, dan kelengkapan buku administrasi',
  },
  'data-guru': {
    title: 'Data Guru',
    subtitle: 'Daftar pendidik, tugas tambahan, dan jam mengajar',
  },
  'presensi-guru': {
    title: 'Presensi Guru',
    subtitle: 'Rekap kehadiran harian tenaga pendidik dan kependidikan',
  },
  'surat-dokumen': {
    title: 'Surat dan Dokumen',
    subtitle: 'Tata persuratan, disposisi, dan persetujuan dokumen',
  },
  arsip: {
    title: 'Arsip Dokumen Administrasi',
    subtitle: 'Penyimpanan terindeks dokumen guru dan administrasi sekolah',
  },
  laporan: {
    title: 'Laporan & Evaluasi Pembelajaran',
    subtitle: 'Rekapitulasi dan evaluasi pembelajaran terpadu lintas modul',
  },
  'pengguna-akses': {
    title: 'Pengguna dan Hak Akses',
    subtitle: 'Kontrol akun dan peran pengguna pada sekolah ini',
  },
  'profil-sekolah': {
    title: 'Profil Sekolah',
    subtitle: 'Identitas satuan pendidikan, logo, tahun ajaran, dan ukuran huruf',
  },
  'pengaturan-modul': {
    title: 'Pengaturan Modul',
    subtitle: 'Aktifkan atau nonaktifkan modul sesuai kebutuhan sekolah',
  },
  'pusat-regulasi': {
    title: 'Pusat Regulasi',
    subtitle: 'Basis regulasi pendidikan Indonesia, Jawa Timur, dan Kota Batu',
  },
  'perencanaan-pembelajaran': {
    title: 'Perencanaan Pembelajaran',
    subtitle: 'Mapel, fase SD (A/B/C), CP, TP, ATP, dan keterhubungan asesmen',
  },
  'perkembangan-murid': {
    title: 'BK dan Catatan Perilaku Murid',
    subtitle: 'Observasi faktual, catatan kejadian, bimbingan individual, dan tindak lanjut berakses terbatas',
  },
  'tugas-guru': {
    title: 'Tugas & Kegiatan Guru',
    subtitle: 'Tugas tambahan, intrakurikuler, kokurikuler, ekstrakurikuler, & pengembangan diri',
  },
};

export interface AiPromptSuggestion {
  label: string;
  prompt: string;
  draftTitle: string;
  draftBody: string;
  applyHint: string;
}

export const AI_CONTEXT_PROMPTS: Partial<Record<NavRoute, AiPromptSuggestion[]>> = {
  'persiapan-mengajar': [
    {
      label: 'Siapkan alur belajar hari ini',
      prompt: 'Bantu susun langkah persiapan mengajar ringkas selama 2 JP agar kelas siap dan aktif.',
      draftTitle: 'Panduan Persiapan Mengajar Singkat',
      draftBody:
        '1. Cek kesiapan alat & media belajar 10 menit sebelum masuk kelas.\n2. Siapkan 1 pertanyaan pemantik kontekstual lingkungan Kota Batu.\n3. Bagi alokasi waktu: Pendahuluan (10 mnt) → Eksplorasi & Praktik (45 mnt) → Refleksi Singkat (15 mnt).',
      applyHint: 'Sesuaikan dengan mata pelajaran dan perangkat ajar yang sudah tertaut.',
    },
    {
      label: 'Ide ice breaking 3 menit',
      prompt: 'Berikan ide ice breaking singkat untuk mengembalikan fokus siswa SD.',
      draftTitle: 'Ide Ice Breaking — Tepuk Fokus Kelas',
      draftBody:
        '• "Tepuk Semangat Batu": Siswa menepuk irama 1-2-3 sambil menyebutkan 1 kata kunci materi kemarin.\n• Durasi maksimal 3 menit agar waktu inti tetap terjaga.',
      applyHint: 'Gunakan di awal pembelajaran atau saat pergantian sesi.',
    },
  ],
  'daftar-hadir': [
    {
      label: 'Ringkas catatan ketidakhadiran',
      prompt: 'Susun format ringkas keterangan izin/sakit siswa untuk arsip wali kelas.',
      draftTitle: 'Format Keterangan Ketidakhadiran',
      draftBody:
        '• Tanggal & Kelas: [Sesuai daftar hadir]\n• Status: Sakit / Izin (sertakan konfirmasi orang tua/wali)\n• Tindak lanjut materi: [Berikan ringkasan materi saat siswa kembali hadir].',
      applyHint: 'Pastikan data kehadiran dicatat sesuai kondisi aktual di kelas.',
    },
  ],
  'jurnal-mengajar': [
    {
      label: 'Susun kegiatan pembelajaran',
      prompt: 'Buatkan alur kegiatan inti pembelajaran Matematika kelas 5 materi pecahan senilai selama 2 JP.',
      draftTitle: 'Draf Kegiatan Pembelajaran — Pecahan Senilai',
      draftBody:
        '1. Pendahuluan (10 menit): Guru mengulas konsep bagian dari keseluruhan menggunakan ilustrasi potongan kue.\n2. Kegiatan Inti (50 menit): Siswa berkelompok membandingkan kartu pecahan dengan kertas lipat, lalu mempresentasikan 2 pasangan pecahan senilai.\n3. Penutup (10 menit): Refleksi singkat dan latihan 3 soal penguatan mandiri.',
      applyHint: 'Anda dapat meninjau lalu menyalin draf ke kolom kegiatan pada formulir Jurnal Mengajar.',
    },
    {
      label: 'Buat refleksi guru',
      prompt: 'Susun kalimat refleksi guru yang ringkas untuk pertemuan dengan ketercapaian 85%.',
      draftTitle: 'Draf Refleksi Guru',
      draftBody:
        'Sebagian besar siswa (85%) mampu mengidentifikasi pecahan senilai melalui media kertas lipat. Empat siswa masih memerlukan pendampingan visual pada penyederhanaan pecahan. Pada pertemuan berikutnya akan disediakan latihan berjenjang 5 menit di awal sesi.',
      applyHint: 'Salin ke bagian Refleksi Guru dan sesuaikan jumlah siswa sesuai kondisi kelas.',
    },
    {
      label: 'Rangkum catatan siswa',
      prompt: 'Rapikan catatan observasi siswa aktif dan siswa yang perlu bimbingan.',
      draftTitle: 'Draf Catatan Siswa',
      draftBody:
        'Siswa yang menunjukkan partisipasi aktif: Nabila, Rafi, dan Kirana saat memandu diskusi kelompok. Siswa yang memerlukan penguatan tambahan: Dimas dan Bagas (pemahaman perkalian pembilang-penyebut).',
      applyHint: 'Pastikan nama siswa sesuai dengan pengamatan aktual sebelum menyimpan.',
    },
  ],
  'perangkat-ajar': [
    {
      label: 'Susun Tujuan Pembelajaran (TP)',
      prompt: 'Buatkan 3 rumusan Tujuan Pembelajaran IPAS Kelas 5 tentang ekosistem dan jaring makanan.',
      draftTitle: 'Draf Tujuan Pembelajaran (TP) — IPAS Kelas 5',
      draftBody:
        '1. Peserta didik mampu mengidentifikasi komponen biotik dan abiotik di lingkungan sekitar sekolah.\n2. Peserta didik dapat menggambarkan hubungan rantai makanan sederhana menjadi jaring makanan.\n3. Peserta didik mampu menjelaskan dampak perubahan satu komponen ekosistem terhadap keseimbangan lingkungan.',
      applyHint: 'Tinjau keselarasan dengan CP sekolah Anda sebelum dimasukkan ke Modul Ajar.',
    },
    {
      label: 'Buat kerangka LKPD',
      prompt: 'Susun kerangka LKPD observasi halaman sekolah untuk kelompok 4 siswa.',
      draftTitle: 'Kerangka LKPD — Observasi Ekosistem Halaman',
      draftBody:
        'Judul: Menjelajahi Ekosistem Sekitar Kita\nAlat: Kertas pengamatan, pensil warna, kaca pembesar.\nLangkah Kerja:\n- Amati area taman selama 15 menit.\n- Catat 5 komponen biotik dan 4 abiotik.\n- Gambar satu rantai makanan yang kalian temukan.\nPertanyaan Diskusi: Apa yang terjadi bila populasi serangga menurun?',
      applyHint: 'Gunakan sebagai dasar pembuatan LKPD cetak atau digital.',
    },
    {
      label: 'Susun asesmen formatif',
      prompt: 'Buatkan 3 contoh soal formatif singkat untuk cek pemahaman akhir sesi.',
      draftTitle: 'Draf Asesmen Formatif',
      draftBody:
        '1. Sebutkan 2 contoh interaksi antara komponen biotik dan abiotik di kebun sekolah.\n2. Urutkan komponen berikut menjadi rantai makanan: ular, padi, elang, tikus.\n3. Mengapa tumbuhan berperan sebagai produsen dalam ekosistem?',
      applyHint: 'Sesuaikan tingkat kesukaran dengan kemampuan awal peserta didik.',
    },
  ],
  kalender: [
    {
      label: 'Susun agenda rapat akhir semester',
      prompt: 'Buatkan susunan acara rapat evaluasi akhir semester berdurasi 90 menit.',
      draftTitle: 'Susunan Agenda — Rapat Evaluasi Semester Ganjil',
      draftBody:
        '08.30–08.40 · Pembukaan dan arahan Kepala Sekolah\n08.40–09.10 · Rekap capaian pembelajaran per jenjang kelas\n09.10–09.35 · Pembahasan jadwal pembagian rapor dan tindak lanjut siswa\n09.35–09.50 · Penjadwalan libur semester & kesiapan semester genap\n09.50–10.00 · Penutup dan notula tindak lanjut.',
      applyHint: 'Dapat ditambahkan langsung ke deskripsi kegiatan pada halaman Kalender.',
    },
    {
      label: 'Ringkas kegiatan minggu ini',
      prompt: 'Buatkan ringkasan jadwal kegiatan sekolah untuk informasi guru.',
      draftTitle: 'Ringkasan Kegiatan Minggu Ini',
      draftBody:
        'Fokus utama pekan ini adalah finalisasi input nilai rapor, peninjauan jurnal mengajar bulan Desember, serta rapat koordinasi pembagian rapor bersama wali kelas. Pastikan seluruh perangkat ajar arsip semester ganjil telah diunggah.',
      applyHint: 'Tinjau sebelum dibagikan ke grup komunikasi internal guru.',
    },
  ],
  todo: [
    {
      label: 'Pecah persiapan rapor',
      prompt: 'Pecah pekerjaan "Finalisasi Rapor Kelas 5A" menjadi beberapa tugas kecil yang realistis.',
      draftTitle: 'Rincian Tugas — Finalisasi Rapor',
      draftBody:
        '• Rekap nilai sumatif akhir semester seluruh mata pelajaran\n• Periksa kelengkapan catatan kehadiran dan sikap siswa\n• Susun deskripsi capaian kompetensi per siswa\n• Lakukan pengecekan ulang ejaan nama dan NISN\n• Serahkan draf rapor ke Kepala Sekolah untuk ditinjau.',
      applyHint: 'Klik "Tambahkan ke To-do" untuk memecah daftar menjadi item terpisah secara otomatis.',
    },
    {
      label: 'Prioritaskan tugas minggu ini',
      prompt: 'Bantu urutkan pekerjaan administrasi berdasarkan urgensi tenggat waktu.',
      draftTitle: 'Rekomendasi Urutan Prioritas',
      draftBody:
        '1. Dahulukan tugas berkategori Tenggat Administrasi yang jatuh tempo dalam 2 hari ke depan.\n2. Kerjakan jurnal mengajar yang masih berstatus Draf di sela jam kosong.\n3. Jadwalkan persiapan materi semester genap pada slot waktu senggang pekan depan.',
      applyHint: 'Urutan bersifat rekomendasi. Anda bebas menyesuaikan prioritas sesuai kebutuhan.',
    },
  ],
  'surat-dokumen': [
    {
      label: 'Buat draf surat undangan',
      prompt: 'Buatkan kerangka surat undangan rapat orang tua/wali murid terkait pembagian rapor.',
      draftTitle: 'Draf Surat Undangan Pembagian Rapor',
      draftBody:
        'Perihal: Undangan Pengambilan Laporan Hasil Belajar\n\nDengan hormat,\nSehubungan dengan berakhirnya kegiatan belajar mengajar Semester Ganjil Tahun Ajaran 2026/2027, kami mengundang Bapak/Ibu Orang Tua/Wali Siswa untuk hadir pada acara pengambilan rapor yang dilaksanakan pada waktu terlampir.\n\nAtas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.',
      applyHint: 'Lengkapi nomor surat, tanggal, dan tanda tangan resmi sebelum dicetak.',
    },
    {
      label: 'Rangkum dokumen masuk',
      prompt: 'Buatkan ringkasan poin tindak lanjut dari surat edaran dinas.',
      draftTitle: 'Ringkasan Poin Tindak Lanjut',
      draftBody:
        'Poin inti surat edaran mencakup batas akhir unggah rekap presensi semester, penyesuaian kalender libur akhir tahun, dan kewajiban dokumentasi laporan BOS tahap akhir. Disarankan menugaskan Operator dan Bendahara untuk verifikasi data.',
      applyHint: 'Gunakan sebagai catatan disposisi untuk Kepala Sekolah.',
    },
  ],
  laporan: [
    {
      label: 'Buat ringkasan eksekutif',
      prompt: 'Susun paragraf pengantar laporan kinerja administrasi sekolah bulan Desember.',
      draftTitle: 'Draf Ringkasan Eksekutif Laporan',
      draftBody:
        'Secara umum pelaksanaan pembelajaran dan administrasi akademik pada bulan Desember berjalan tertib. Pastikan seluruh angka aktual diverifikasi dari rekap laporan sebelum diekspor.',
      applyHint: 'Sesuaikan angka aktual dari tabel rekap laporan sebelum diekspor.',
    },
  ],
  'perencanaan-pembelajaran': [
    {
      label: 'Kerangka 3 komponen Standar Proses',
      prompt: 'Bantu susun kerangka perencanaan pembelajaran SD yang memenuhi komponen minimal Standar Proses.',
      draftTitle: 'Kerangka Perencanaan (Pasal 4 Permendikbudristek 16/2022)',
      draftBody:
        '1. Tujuan Pembelajaran: [Isi sesuai CP resmi & fase A/B/C yang sedang diajarkan]\n2. Langkah / Kegiatan Pembelajaran: [Pendahuluan kontekstual Kota Batu, aktivitas inti aktif, penutup refleksi]\n3. Asesmen: [Asesmen awal/formatif/sumatif yang selaras dengan TP]\n\nCatatan: Format dokumen bersifat fleksibel dan tidak wajib mengikuti satu template kaku.',
      applyHint: 'Lengkapi CP resmi dan sesuaikan dengan karakteristik murid kelas Anda sebelum disimpan.',
    },
    {
      label: 'Integrasi nilai antikorupsi (Kota Batu)',
      prompt: 'Bagaimana mengintegrasikan nilai Perwali Kota Batu 55/2019 ke pembelajaran SD?',
      draftTitle: 'Rekomendasi Integrasi Karakter (Perwali Kota Batu 55/2019)',
      draftBody:
        'Contoh pembiasaan & kegiatan kelas:\n• Kejujuran: refleksi mandiri tanpa menyontek saat latihan.\n• Tanggung jawab: piket belajar dan ketepatan pengumpulan tugas.\n• Kepedulian: kerja sama kelompok yang adil.\n\nSelaraskan rincian pelaksanaannya dengan KSP sekolah Anda.',
      applyHint: 'Bersifat rekomendasi integrasi pada mata pelajaran/pembiasaan kelas.',
    },
  ],
  'perkembangan-murid': [
    {
      label: 'Format catatan observasi & bimbingan',
      prompt: 'Buatkan struktur catatan observasi perilaku dan bimbingan individual yang objektif dan non-diskriminatif.',
      draftTitle: 'Kerangka Catatan BK & Perilaku Faktual',
      draftBody:
        'Observasi Faktual (tanpa label negatif): [Apa yang terlihat/terjadi beserta konteks waktunya]\nPendekatan Bimbingan Individual: [Percakapan reflektif/penguatan bersama murid]\nRencana Tindak Lanjut & Koordinasi: [Langkah kelas atau komunikasi orang tua/wali]\n\nPerhatian: AI tidak boleh mengisi nama atau kejadian murid secara otomatis.',
      applyHint: 'Wajib diisi dengan pengamatan faktual guru dan jaga kerahasiaan data pribadi murid.',
    },
  ],
  'tugas-guru': [
    {
      label: 'Kerangka dokumentasi kegiatan',
      prompt: 'Susun format ringkas dokumentasi kegiatan kokurikuler atau pengembangan kompetensi guru.',
      draftTitle: 'Kerangka Dokumentasi Kegiatan Guru',
      draftBody:
        '• Nama Kegiatan & Kategori: [Sesuai SK/penugasan]\n• Waktu & Tempat: [Isi tanggal & lokasi aktual]\n• Peran Guru: [Peserta / Panitia / Wali Kelas / Pembina]\n• Hasil / Bukti Dukung: [Notula / daftar hadir / produk belajar]\n• Catatan Tindak Lanjut: [Jika ada]\n\nCatatan: Tidak semua kegiatan merupakan kewajiban setiap guru; sesuaikan dengan penugasan sah.',
      applyHint: 'Salin dan lengkapi dengan bukti nyata kegiatan.',
    },
  ],
};

export const DEFAULT_AI_PROMPTS: AiPromptSuggestion[] = [
  {
    label: 'Ringkas aktivitas hari ini',
    prompt: 'Bantu buat ringkasan prioritas harian untuk memulai pekerjaan.',
    draftTitle: 'Ringkasan Prioritas Hari Ini',
    draftBody:
      'Mulailah dengan memeriksa Persiapan Mengajar hari ini, catat Daftar Hadir kelas, lengkapi Jurnal Mengajar yang masih berstatus Draf, lalu cek catatan pendampingan murid.',
    applyHint: 'Gunakan ringkasan ini sebagai panduan fokus harian Anda.',
  },
  {
    label: 'Ide pengurangan beban administrasi',
    prompt: 'Bagaimana cara menyatukan data agar tidak input berulang?',
    draftTitle: 'Alur Kerja Terintegrasi SAHABAT GURU',
    draftBody:
      '• Kehadiran dari Daftar Hadir otomatis mengisi jumlah murid hadir di Jurnal Mengajar.\n• Perencanaan & perangkat ajar tertaut langsung di Persiapan Mengajar.\n• Data Asesmen otomatis terangkum di Perkembangan Hasil Belajar & Laporan.',
    applyHint: 'Manfaatkan keterkaitan antar modul untuk menghemat waktu kerja.',
  },
];

export const LINKED_MODULES = [
  'Persiapan Mengajar',
  'Daftar Hadir',
  'Jurnal Mengajar',
  'Perangkat Ajar',
  'Asesmen',
  'Kalender',
  'Administrasi Kelas',
  'Laporan',
  'Umum',
];

export { FileSpreadsheet };
