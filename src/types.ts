export type Role = 'guru' | 'kepsek' | 'operator';

export type NavRoute =
  | 'dashboard'
  | 'persiapan-mengajar'
  | 'daftar-hadir'
  | 'jadwal-mengajar'
  | 'jurnal-mengajar'
  | 'rekap-kehadiran'
  | 'rekap-jurnal'
  | 'perangkat-ajar'
  | 'cp-tp-atp'
  | 'modul-ajar-rpp'
  | 'lkpd'
  | 'bahan-media'
  | 'instrumen-rubrik'
  | 'asesmen'
  | 'ujian-online'
  | 'bank-soal'
  | 'akses-ujian'
  | 'daftar-nilai'
  | 'nilai-remidial'
  | 'nilai-rekap-tp'
  | 'nilai-catatan-rapor'
  | 'nilai-kokurikuler'
  | 'nilai-rapor-murid'
  | 'perkembangan-hasil'
  | 'kalender'
  | 'todo'
  | 'catatan-tempel'
  | 'agenda-sekolah'
  | 'data-siswa'
  | 'administrasi-kelas'
  | 'data-guru'
  | 'presensi-guru'
  | 'surat-dokumen'
  | 'arsip'
  | 'laporan'
  | 'pengguna-akses'
  | 'profil-sekolah'
  | 'pengaturan-modul'
  | 'pusat-regulasi'
  | 'perencanaan-pembelajaran'
  | 'perkembangan-murid'
  | 'tugas-guru';

export type ModuleKey =
  | 'akademik'
  | 'kegiatan'
  | 'kesiswaan'
  | 'kepegawaian'
  | 'administrasi'
  | 'ai_assistant';

export type EventCategory =
  | 'agenda-sekolah'
  | 'jadwal-mengajar'
  | 'tugas-pribadi'
  | 'tenggat-administrasi'
  | 'hari-libur'
  | 'kegiatan-khusus';

export type TodoPriority = 'rendah' | 'sedang' | 'tinggi';

export interface CategoryMeta {
  id: EventCategory;
  label: string;
  color: string;
  softBg: string;
  textColor: string;
}

export interface UserProfile {
  id: string;
  role: Role;
  name: string;
  shortName: string;
  title: string;
  nip: string;
  email: string;
  avatarUrl: string;
  assignedClass?: string;
  status: 'aktif' | 'nonaktif';
}

export interface ModuleConfig {
  key: ModuleKey;
  name: string;
  description: string;
  enabled: boolean;
  core?: boolean;
}

export interface ClassRoom {
  id: string;
  name: string;
  grade: number;
  homeroomTeacher: string;
  studentCount: number;
  room: string;
}

export interface SchoolProfile {
  id: string;
  name: string;
  shortName: string;
  initials: string;
  npsn: string;
  jenjang: string;
  status: string;
  address: string;
  postalCode?: string;
  city: string;
  province: string;
  phone: string;
  email: string;
  website: string;
  principalName: string;
  principalNip?: string;
  supervisorName?: string;
  supervisorNip?: string;
  kopHeaderTop?: string;
  kopHeaderSub?: string;
  schoolLogoUrl?: string;
  cityLogoUrl?: string;
  otherLogoUrl?: string;
  otherLogoLabel?: string;
  academicYear: string;
  academicYearOptions?: string[];
  semester: string;
  activeCurriculum?: string;
  regionalAuthority?: string;
  accentColor: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  category: EventCategory;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  location?: string;
  description: string;
  reminder: string;
  owner: string;
  status: 'Terjadwal' | 'Berlangsung' | 'Selesai' | 'Dibatalkan';
  linkedTodoId?: string;
}

export interface TodoSubtask {
  id: string;
  title: string;
  done: boolean;
}

export interface TodoItem {
  id: string;
  title: string;
  notes?: string;
  subtodos?: TodoSubtask[];
  dueDate: string; // YYYY-MM-DD
  dueTime?: string; // HH:mm
  priority: TodoPriority;
  category: 'tugas-pribadi' | 'tenggat-administrasi';
  linkedModule: string;
  reminder: string;
  completed: boolean;
  createdByRole: Role;
}

export interface TeachingScheduleItem {
  id: string;
  day: 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat' | 'Sabtu';
  startTime: string;
  endTime: string;
  subject: string;
  className: string;
  room: string;
  teacherName: string;
  hours: number;
}

export interface TeachingJournal {
  id: string;
  date: string; // YYYY-MM-DD
  className: string;
  subject: string;
  timeSlot: string;
  topic: string;
  learningGoal?: string;
  learningActivities: string;
  attendanceSummary: string;
  presentCount: number;
  totalStudents: number;
  studentNotes: string;
  reflection: string;
  followUp?: string;
  linkedPrepId?: string;
  status: 'Selesai' | 'Draf';
  teacherName: string;
}

export type TeachingMaterialType =
  | 'RPM'
  | 'Modul Ajar'
  | 'ATP'
  | 'Bahan Ajar'
  | 'LKPD'
  | 'Media Pembelajaran'
  | 'Instrumen Asesmen'
  | 'Rubrik Penilaian'
  | 'Bank Soal';

export type SdPhase = 'Fase A' | 'Fase B' | 'Fase C';

export interface RpmRubricRow {
  aspect: string;
  level1: string;
  level2: string;
  level3: string;
  level4: string;
}

export interface RpmRubricTable {
  id: string;
  title: string;
  maxScorePerAspect: number;
  rows: RpmRubricRow[];
}

export interface RpmStructure {
  allocation: string;
  identifikasi: {
    pesertaDidik: string;
    materiPelajaran: string;
    pengetahuanEsensial: string;
    pengetahuanAplikatif: string;
    pengetahuanNilaiKarakter: string;
    dimensiProfilLulusan: string;
  };
  desain: {
    capaianPembelajaran: string;
    lintasDisiplin: string;
    tujuanPembelajaran: string;
    praktikPedagogis: string;
    budayaBelajar: string;
    ruangFisikVirtual: string;
    pemanfaatanDigital: string;
    kemitraan: string;
  };
  pengalaman: {
    prinsip: string;
    kegiatanAwal: string;
    memahami: string;
    mengaplikasi: string;
    merefleksi: string;
    kegiatanPenutup: string;
  };
  asesmen: {
    awalTeknik: string;
    awalInstrumen: string;
    prosesTeknik: string;
    prosesInstrumen: string;
    akhirTeknik: string;
    akhirInstrumen: string;
  };
  lampiran: {
    bahanAjar: string;
    lkpd: string;
    rubrikTables: RpmRubricTable[];
    literasiNumerasi: string;
  };
}

export interface TeachingMaterial {
  id: string;
  title: string;
  type: TeachingMaterialType;
  subject: string;
  className: string;
  phase?: SdPhase;
  semester: string;
  objective: string;
  summary: string;
  contentBody?: string;
  studentCharacteristics?: string;
  schoolContext?: string;
  regulationRefs?: string[];
  rpm?: RpmStructure;
  updatedAt: string;
  status: 'Disetujui' | 'Menunggu Tinjauan' | 'Draf';
  author: string;
}

export type AssessmentGroup = 'formatif' | 'sumatif';

export interface AssessmentAuditEntry {
  date: string;
  by: string;
  summary: string;
}

export interface AssessmentRecord {
  id: string;
  title: string;
  subject: string;
  className: string;
  type: 'Asesmen Awal' | 'Formatif' | 'Sumatif' | 'Proyek';
  assessmentGroup?: AssessmentGroup;
  assessmentSubType?:
    | 'Asesmen Awal (Diagnostik)'
    | 'Formatif (AfL)'
    | 'Formatif (AaL)'
    | 'Sumatif (AoL)'
    | 'Proyek Sumatif';
  scopeMaterial?: string;
  date: string;
  averageScore: number;
  submittedCount: number;
  totalStudents: number;
  status: 'Selesai' | 'Proses Penilaian' | 'Terjadwal';
  tpReference?: string;
  rubricCriteria?: string;
  instrumentNotes?: string;
  achievementSummary?: string;
  qualitativeDescription?: string;
  feedback?: string;
  followUpPlan?: string;
  passingPolicyNote?: string;
  includeInReport?: boolean;
  auditLog?: AssessmentAuditEntry[];
}

export interface StudentRecord {
  id: string;
  nis: string;
  nisn: string;
  name: string;
  className: string;
  gender: 'L' | 'P' | '—';
  parentName: string;
  attendanceRate: number | null;
  status: 'Aktif' | 'Pindahan';
}

export interface TeacherRecord {
  id: string;
  nip: string;
  name: string;
  roleLabel: string;
  employmentStatus: 'PNS' | 'PPPK' | 'GTT';
  assignment: string;
  teachingHours: number;
  email: string;
  status: 'Aktif' | 'Cuti';
}

export interface TeacherAttendanceRecord {
  id: string;
  teacherName: string;
  date: string;
  checkIn: string;
  checkOut: string;
  status: 'Hadir' | 'Izin' | 'Sakit' | 'Dinas Luar';
  note?: string;
}

export interface SchoolDocument {
  id: string;
  number: string;
  title: string;
  type: 'Surat Masuk' | 'Surat Keluar' | 'SK Kepala Sekolah' | 'Berita Acara';
  date: string;
  senderOrRecipient: string;
  status: 'Disetujui' | 'Menunggu Persetujuan' | 'Perlu Revisi' | 'Diarsipkan';
  owner: string;
  summary: string;
}

export interface ArchiveRecord {
  id: string;
  code: string;
  title: string;
  category: string;
  year: string;
  location: string;
  format: 'Digital' | 'Fisik & Digital';
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  read: boolean;
  route: NavRoute;
}

export interface SchoolData {
  profile: SchoolProfile;
  users: Record<Role, UserProfile>;
  modules: ModuleConfig[];
  classes: ClassRoom[];
  customCategories: string[];
  events: CalendarEvent[];
  todos: TodoItem[];
  schedules: TeachingScheduleItem[];
  journals: TeachingJournal[];
  materials: TeachingMaterial[];
  assessments: AssessmentRecord[];
  students: StudentRecord[];
  teachers: TeacherRecord[];
  teacherAttendance: TeacherAttendanceRecord[];
  documents: SchoolDocument[];
  archives: ArchiveRecord[];
  notifications: NotificationItem[];
}

/* ---------------- REGULATORY KNOWLEDGE BASE TYPES ---------------- */
export type RegulationStatus = 'berlaku' | 'diubah' | 'dicabut' | 'belum-terverifikasi';

export type RegulationDomain =
  | 'dasar-hukum'
  | 'kurikulum'
  | 'pembelajaran'
  | 'penilaian'
  | 'guru-tendik'
  | 'pengelolaan'
  | 'persuratan-arsip'
  | 'kalender-daerah';

export type RequirementLevel =
  | 'wajib'
  | 'praktik-baik'
  | 'opsional'
  | 'belum-terverifikasi';

export type RegulationModuleKey =
  | 'perencanaan-pembelajaran'
  | 'jurnal-mengajar'
  | 'penilaian-asesmen'
  | 'administrasi-guru'
  | 'administrasi-kelas'
  | 'kalender-agenda'
  | 'administrasi-sekolah'
  | 'surat-dokumen'
  | 'pelaporan';

export interface RegulationRevision {
  date: string; // YYYY-MM-DD
  summary: string;
  verifiedBy: string;
  statusAfter: RegulationStatus;
}

export type RegulationLevel =
  | 'nasional'
  | 'provinsi-jatim'
  | 'kota-batu'
  | 'satuan-pendidikan';

export interface RegulationRecord {
  id: string;
  title: string;
  number: string;
  year: number;
  issuingBody: string;
  regulationLevel?: RegulationLevel;
  authorityNote?: string;
  enactedDate?: string; // YYYY-MM-DD
  effectiveDate?: string; // YYYY-MM-DD
  status: RegulationStatus;
  amendedBy?: string;
  revokes?: string;
  revokedBy?: string;
  sourceName: string;
  sourceUrl: string;
  officialDocumentRef: string;
  domain: RegulationDomain;
  jenjangScope: string;
  kurikulumScope: string;
  articlesAndAnnexes: string[];
  substanceSummary: string;
  transitionalNotes?: string;
  requirementLevel: RequirementLevel;
  complianceNote: string;
  affectedModules: RegulationModuleKey[];
  lastVerifiedAt?: string; // YYYY-MM-DD; empty when unverified
  verificationNote: string;
  history: RegulationRevision[];
}

export interface ModuleComplianceMapping {
  key: RegulationModuleKey;
  label: string;
  routes: NavRoute[];
  description: string;
  requirementType: 'wajib' | 'campuran' | 'praktik-baik' | 'belum-terverifikasi';
  mandatoryScope: string;
  optionalScope: string;
  operationalGuidance: string;
  regulationIds: string[];
}

/* ---------------- GURU MODULE (KOTA BATU SD) TYPES ---------------- */
export interface SubjectMaster {
  id: string;
  code: string;
  name: string;
  group: 'Wajib' | 'Muatan Lokal' | 'Pilihan / Pengembangan';
  requirementLevel: RequirementLevel;
  kktp?: number;
  regulationNote: string;
}

export interface LearningPlanRecord {
  id: string;
  title: string;
  subject: string;
  className: string;
  phase: SdPhase;
  academicYear: string;
  semester: string;
  cpText: string;
  tpList: string;
  atpSummary?: string;
  activitiesSummary: string;
  assessmentLink: string;
  studentContext?: string;
  status: 'Draf' | 'Menunggu Tinjauan' | 'Disetujui';
  updatedAt: string;
  author: string;
  regulationNote: string;
}

export type ProgressNoteCategory =
  | 'Observasi Perilaku'
  | 'Kejadian'
  | 'Bimbingan Individual'
  | 'Kemajuan'
  | 'Pendampingan'
  | 'Umpan Balik'
  | 'Tindak Lanjut';

export interface StudentProgressNote {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  date: string; // YYYY-MM-DD
  subject: string;
  category: ProgressNoteCategory;
  note: string;
  followUp: string;
  recordedBy: string;
}

export type WorkflowStatus = 'Belum dimulai' | 'Sedang dikerjakan' | 'Selesai';

export interface TeachingPrepChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface DeepLearningLessonPlan {
  judul: string;
  alokasiWaktu: string;
  dimensiProfilLulusan: string[];
  prinsipDeepLearning: string;
  tujuanPembelajaran: string;
  kegiatanAwal: string;
  memahami: string;
  mengaplikasi: string;
  merefleksi: string;
  kegiatanPenutup: string;
  asesmenFormatif: string;
  asesmenSumatif: string;
  kesiapanMedia: string[];
  dasarRegulasi: string[];
  identifikasi?: {
    pesertaDidik: string;
    materiPelajaran: string;
    pengetahuanEsensial: string;
    pengetahuanAplikatif: string;
    pengetahuanNilaiKarakter: string;
  };
  desain?: {
    capaianPembelajaran: string;
    lintasDisiplin: string;
    praktikPedagogis: string;
    budayaBelajar: string;
    ruangFisikVirtual: string;
    pemanfaatanDigital: string;
    kemitraan: string;
  };
  asesmen?: {
    awalTeknik: string;
    awalInstrumen: string;
    prosesTeknik: string;
    prosesInstrumen: string;
    akhirPerlu: boolean;
    akhirTeknik: string;
    akhirInstrumen: string;
  };
  lampiran?: {
    bahanAjarRingkas: string;
    lkpdSingkat: string;
    rubrik?: {
      title: string;
      rows: Array<{
        aspect: string;
        level1: string;
        level2: string;
        level3: string;
        level4: string;
      }>;
    };
  };
}

export interface TeachingPrepRecord {
  id: string;
  scheduleId?: string;
  date: string; // YYYY-MM-DD
  className: string;
  subject: string;
  timeSlot: string;
  topic: string;
  learningGoal: string;
  linkedMaterialId?: string;
  linkedJournalId?: string;
  deepLearningPlan?: DeepLearningLessonPlan;
  mediaChecklist: TeachingPrepChecklistItem[];
  activityOutline: string;
  status: WorkflowStatus;
  updatedAt: string;
}

export type AttendanceMark = 'Hadir' | 'Sakit' | 'Izin' | 'Alpa';

export interface StudentAttendanceEntry {
  studentId: string;
  studentName: string;
  nis: string;
  status: AttendanceMark;
  note?: string;
}

export interface StudentAttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  className: string;
  teacherName: string;
  entries: StudentAttendanceEntry[];
  updatedAt: string;
}

export type TeacherDutyCategory =
  | 'Tugas Tambahan'
  | 'Intrakurikuler'
  | 'Kokurikuler'
  | 'Ekstrakurikuler'
  | 'Pengembangan Kompetensi';

export interface TeacherDutyRecord {
  id: string;
  title: string;
  category: TeacherDutyCategory;
  assignmentBasis: string;
  date: string;
  dueDate?: string;
  status: 'Direncanakan' | 'Berjalan' | 'Selesai';
  documentationNote: string;
  isAssignedBySchool: boolean;
  owner: string;
}

export interface SkLampiran1Item {
  id: string;
  name: string;
  nip: string;
  golRuang: string;
  tmt: string;
  mainRole: string;
  mainJp: number;
  additionalDuties: string;
  additionalJp: number;
  totalJp: number;
}

export interface SkLampiran2Item {
  id: string;
  name: string;
  nip: string;
  golRuang: string;
  teachingRole: string;
  menteeCount: number | null;
}

export interface SkLampiran3Item {
  id: string;
  name: string;
  nip: string;
  roleInActivity: string;
  coachName: string;
  scheduleTime: string;
  gradeRange: string;
}

export interface SkLampiran4Item {
  id: string;
  name: string;
  nip: string;
  golRuang: string;
  position: string;
  additionalDuty: string;
}

export interface SkLampiran5Item {
  id: string;
  name: string;
  roleLabel: string;
}

export interface SkPembagianTugasDoc {
  skNumber: string;
  annexHeaderNumber: string;
  semesterLabel: string;
  dateIssued: string;
  workshopNote: string;
  supervisorName: string;
  supervisorNip: string;
  principalName: string;
  principalNip: string;
  discrepancyNotes: string[];
  lampiran1Pbm: SkLampiran1Item[];
  lampiran2GuruWali: SkLampiran2Item[];
  lampiran3Ekskul: SkLampiran3Item[];
  lampiran4TugasTambahan: SkLampiran4Item[];
  lampiran5Tpq: SkLampiran5Item[];
}

export type StickyNoteColor = 'teal' | 'cyan' | 'indigo' | 'emerald' | 'rose' | 'slate';

export interface StickyNoteCheckItem {
  id: string;
  text: string;
  done: boolean;
}

export interface StickyNoteRecord {
  id: string;
  title: string;
  content: string;
  color: StickyNoteColor;
  tag: string;
  pinned: boolean;
  dueDate?: string;
  checklist?: StickyNoteCheckItem[];
  updatedAt: string;
}

export interface SchoolGuruExtensions {
  subjects: SubjectMaster[];
  learningPlans: LearningPlanRecord[];
  studentProgress: StudentProgressNote[];
  teacherDuties: TeacherDutyRecord[];
  teachingPreps?: TeachingPrepRecord[];
  studentAttendance?: StudentAttendanceRecord[];
  stickyNotes?: StickyNoteRecord[];
  skPembagianTugas?: SkPembagianTugasDoc;
}
