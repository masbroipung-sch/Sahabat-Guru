export type KokurikulerPredikat = 'Berkembang' | 'Cakap' | 'Mahir';

export interface ProfilLulusanDimensi {
  id: string;
  label: string;
  subdimensions: string[];
}

export const KOKURIKULER_REGULATION_REF =
  'Permendikdasmen No. 13 Tahun 2025 · Panduan Kokurikuler PAUD-Dikdasmen 2025/2026';

export const KOKURIKULER_PREDIKAT_OPTIONS: Array<{
  value: KokurikulerPredikat;
  label: string;
  description: string;
}> = [
  {
    value: 'Berkembang',
    label: 'Berkembang',
    description: 'Mulai menunjukkan pemahaman dan kebiasaan sesuai subdimensi dengan pendampingan guru.',
  },
  {
    value: 'Cakap',
    label: 'Cakap',
    description: 'Mampu menerapkan subdimensi secara konsisten dan mandiri dalam kegiatan kokurikuler.',
  },
  {
    value: 'Mahir',
    label: 'Mahir',
    description: 'Menunjukkan penguasaan unggul, berinisiatif, dan menjadi teladan bagi teman sebaya.',
  },
];

export const KOKURIKULER_BENTUK_OPTIONS = [
  'Pembelajaran Kolaboratif Lintas Disiplin Ilmu',
  'Gerakan 7 Kebiasaan Anak Indonesia Hebat (7 KAIH)',
  'Projek Kontekstual Sekolah / KSP',
];

export const PROFIL_LULUSAN_DIMENSI: ProfilLulusanDimensi[] = [
  {
    id: 'keimanan',
    label: 'Keimanan dan Ketakwaan terhadap Tuhan Yang Maha Esa',
    subdimensions: [
      'Akhlak beragama',
      'Akhlak pribadi',
      'Akhlak kepada sesama',
      'Akhlak kepada alam',
    ],
  },
  {
    id: 'kewargaan',
    label: 'Kewargaan',
    subdimensions: [
      'Kesadaran berbangsa dan bernegara',
      'Penghargaan keberagaman budaya',
      'Partisipasi sosial dan kepedulian lingkungan',
    ],
  },
  {
    id: 'penalaran-kritis',
    label: 'Penalaran Kritis',
    subdimensions: [
      'Mengolah informasi dan gagasan',
      'Menganalisis dan mengevaluasi penalaran',
      'Merefleksikan pemikiran',
    ],
  },
  {
    id: 'kreativitas',
    label: 'Kreativitas',
    subdimensions: [
      'Fleksibilitas berpikir',
      'Menghasilkan gagasan orisinal',
      'Menghasilkan karya dan tindakan inovatif',
    ],
  },
  {
    id: 'kolaborasi',
    label: 'Kolaborasi',
    subdimensions: [
      'Kerja sama',
      'Kepedulian dalam tim',
      'Berbagi peran dan tanggung jawab',
    ],
  },
  {
    id: 'kemandirian',
    label: 'Kemandirian',
    subdimensions: [
      'Bertanggung jawab',
      'Regulasi diri dan disiplin',
      'Inisiatif dan kesadaran situasi',
    ],
  },
  {
    id: 'kesehatan',
    label: 'Kesehatan',
    subdimensions: [
      'Kebugaran fisik',
      'Kebiasaan hidup bersih dan sehat',
      'Kesehatan mental dan emosional',
    ],
  },
  {
    id: 'komunikasi',
    label: 'Komunikasi',
    subdimensions: [
      'Menyimak dan berbicara santun',
      'Penyampaian ide lisan dan tulis',
      'Komunikasi visual dan digital',
    ],
  },
];

export function formatKokurikulerActivityLine(activityTitle: string): string {
  const clean = activityTitle.trim() || 'Eksplorasi Proyek Lintas Disiplin Sekolah';
  return `Pada semester ini, ananda menunjukkan capaian yang baik dalam penguatan profil lulusan, yang ditunjukkan melalui kegiatan kokurikuler ${clean}.`;
}

export function formatKokurikulerDimensionLine(
  dimensi: string,
  subdimensi: string,
  predikat: KokurikulerPredikat
): string {
  const dimLower = dimensi.trim().toLowerCase();
  const subLower = subdimensi.trim().toLowerCase();
  const predLower = predikat.toLowerCase();
  return `Pada dimensi ${dimLower}, ananda ${predLower} dalam subdimensi ${subLower}.`;
}
