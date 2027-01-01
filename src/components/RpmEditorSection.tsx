import { Plus, Trash2 } from './icons/SolarIconFamily';
import { useState } from 'react';
import { RpmRubricTable, RpmStructure } from '../types';
import { UnderlineTabs } from './ScheduleShared';

const INPUT_CLASS =
  'sg-input w-full rounded-[10px] px-3 py-2 text-[12.5px]';
const LABEL_CLASS = 'mb-1 block text-[12px] font-semibold text-[#1B2B31] dark:text-[#EAF2F4]';

export function computeRubricRangeLabel(table: RpmRubricTable): string {
  const aspectCount = table.rows.length;
  if (aspectCount === 0) return 'Belum ada aspek';
  const min = aspectCount * 1;
  const max = aspectCount * (table.maxScorePerAspect || 4);
  const span = max - min + 1;
  const q1 = min + Math.floor(span * 0.25) - 1;
  const q2 = min + Math.floor(span * 0.5) - 1;
  const q3 = min + Math.floor(span * 0.75) - 1;
  return `${aspectCount} aspek × skor 1–${table.maxScorePerAspect || 4} → Rentang aktual ${min}–${max} | Perlu Bimbingan: ${min}–${Math.max(min, q1)} | Cukup: ${Math.max(min, q1) + 1}–${Math.max(min, q2)} | Baik: ${Math.max(min, q2) + 1}–${Math.max(min, q3)} | Sangat Baik: ${Math.max(min, q3) + 1}–${max}`;
}

export function createEmptyRpm(): RpmStructure {
  return {
    allocation: '2 x 35 menit',
    identifikasi: {
      pesertaDidik: '',
      materiPelajaran: '',
      pengetahuanEsensial: '',
      pengetahuanAplikatif: '',
      pengetahuanNilaiKarakter: '',
      dimensiProfilLulusan: '',
    },
    desain: {
      capaianPembelajaran: '',
      lintasDisiplin: '',
      tujuanPembelajaran: '',
      praktikPedagogis: '',
      budayaBelajar: '',
      ruangFisikVirtual: '',
      pemanfaatanDigital: '',
      kemitraan: '',
    },
    pengalaman: {
      prinsip: 'Berkesadaran, Bermakna, Menggembirakan',
      kegiatanAwal: '',
      memahami: '',
      mengaplikasi: '',
      merefleksi: '',
      kegiatanPenutup: '',
    },
    asesmen: {
      awalTeknik: 'Pertanyaan Diagnostik',
      awalInstrumen: '',
      prosesTeknik: 'Observasi & Penilaian Diri (AfL & AaL — tidak masuk rapor)',
      prosesInstrumen: '',
      akhirTeknik: 'Produk / Unjuk Kerja / Tes Akhir (AoL — Sumatif)',
      akhirInstrumen: '',
    },
    lampiran: {
      bahanAjar: '',
      lkpd: '',
      rubrikTables: [
        {
          id: `rb-${Date.now()}`,
          title: 'A. Rubrik Penilaian Produk / Kinerja',
          maxScorePerAspect: 4,
          rows: [
            {
              aspect: 'Aspek 1',
              level1: 'Perlu bimbingan',
              level2: 'Cukup',
              level3: 'Baik',
              level4: 'Sangat baik',
            },
          ],
        },
      ],
      literasiNumerasi: '',
    },
  };
}

type RpmTab =
  | 'identifikasi'
  | 'desain'
  | 'pengalaman'
  | 'asesmen'
  | 'lampiran12'
  | 'lampiran34';

export function RpmEditorSection({
  rpm,
  onChange,
}: {
  rpm: RpmStructure;
  onChange: (next: RpmStructure) => void;
}) {
  const [tab, setTab] = useState<RpmTab>('identifikasi');

  const updateRubricRow = (
    tableId: string,
    rowIdx: number,
    field: keyof RpmRubricTable['rows'][number],
    value: string
  ) => {
    onChange({
      ...rpm,
      lampiran: {
        ...rpm.lampiran,
        rubrikTables: rpm.lampiran.rubrikTables.map((tb) => {
          if (tb.id !== tableId) return tb;
          return {
            ...tb,
            rows: tb.rows.map((r, i) => (i === rowIdx ? { ...r, [field]: value } : r)),
          };
        }),
      },
    });
  };

  const addRubricRow = (tableId: string) => {
    onChange({
      ...rpm,
      lampiran: {
        ...rpm.lampiran,
        rubrikTables: rpm.lampiran.rubrikTables.map((tb) =>
          tb.id !== tableId
            ? tb
            : {
                ...tb,
                rows: [
                  ...tb.rows,
                  {
                    aspect: `Aspek ${tb.rows.length + 1}`,
                    level1: '',
                    level2: '',
                    level3: '',
                    level4: '',
                  },
                ],
              }
        ),
      },
    });
  };

  const removeRubricRow = (tableId: string, rowIdx: number) => {
    onChange({
      ...rpm,
      lampiran: {
        ...rpm.lampiran,
        rubrikTables: rpm.lampiran.rubrikTables.map((tb) =>
          tb.id !== tableId
            ? tb
            : { ...tb, rows: tb.rows.filter((_, i) => i !== rowIdx) }
        ),
      },
    });
  };

  return (
    <div className="sg-glass-colored space-y-3 rounded-[14px] bg-[var(--acc)]/10 p-3.5 dark:bg-[var(--acc-dark)]/12">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[12.5px] font-bold text-[var(--acc)] dark:text-[#52C6D2]">
          Struktur RPM (4 Bagian Inti + 4 Lampiran)
        </p>
        <div className="w-36">
          <input
            type="text"
            value={rpm.allocation}
            onChange={(e) => onChange({ ...rpm, allocation: e.target.value })}
            placeholder="2 x 35 menit"
            className="sg-input w-full rounded-[8px] px-2.5 py-1 text-[12px]"
          />
        </div>
      </div>

      <UnderlineTabs
        activeId={tab}
        onChange={setTab}
        tabs={[
          { id: 'identifikasi', label: '1. Identifikasi' },
          { id: 'desain', label: '2. Desain' },
          { id: 'pengalaman', label: '3. Pengalaman' },
          { id: 'asesmen', label: '4. Asesmen' },
          { id: 'lampiran12', label: 'L1–L2 Bahan & LKPD' },
          { id: 'lampiran34', label: 'L3–L4 Rubrik & Lit-Num' },
        ]}
      />

      {tab === 'identifikasi' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={LABEL_CLASS}>Identifikasi Peserta Didik</label>
            <textarea rows={2} value={rpm.identifikasi.pesertaDidik} onChange={(e) => onChange({ ...rpm, identifikasi: { ...rpm.identifikasi, pesertaDidik: e.target.value } })} className={INPUT_CLASS} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Identifikasi Materi Pelajaran</label>
            <textarea rows={2} value={rpm.identifikasi.materiPelajaran} onChange={(e) => onChange({ ...rpm, identifikasi: { ...rpm.identifikasi, materiPelajaran: e.target.value } })} className={INPUT_CLASS} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Pengetahuan Esensial</label>
            <textarea rows={2} value={rpm.identifikasi.pengetahuanEsensial} onChange={(e) => onChange({ ...rpm, identifikasi: { ...rpm.identifikasi, pengetahuanEsensial: e.target.value } })} className={INPUT_CLASS} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Pengetahuan Aplikatif</label>
            <textarea rows={2} value={rpm.identifikasi.pengetahuanAplikatif} onChange={(e) => onChange({ ...rpm, identifikasi: { ...rpm.identifikasi, pengetahuanAplikatif: e.target.value } })} className={INPUT_CLASS} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Pengetahuan Nilai & Karakter</label>
            <textarea rows={2} value={rpm.identifikasi.pengetahuanNilaiKarakter} onChange={(e) => onChange({ ...rpm, identifikasi: { ...rpm.identifikasi, pengetahuanNilaiKarakter: e.target.value } })} className={INPUT_CLASS} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Dimensi Profil Lulusan (8 Dimensi SKL 10/2025)</label>
            <textarea rows={2} value={rpm.identifikasi.dimensiProfilLulusan} onChange={(e) => onChange({ ...rpm, identifikasi: { ...rpm.identifikasi, dimensiProfilLulusan: e.target.value } })} className={INPUT_CLASS} />
          </div>
        </div>
      )}

      {tab === 'desain' && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={LABEL_CLASS}>Capaian Pembelajaran</label>
            <textarea rows={2} value={rpm.desain.capaianPembelajaran} onChange={(e) => onChange({ ...rpm, desain: { ...rpm.desain, capaianPembelajaran: e.target.value } })} className={INPUT_CLASS} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Lintas Disiplin Ilmu</label>
            <textarea rows={2} value={rpm.desain.lintasDisiplin} onChange={(e) => onChange({ ...rpm, desain: { ...rpm.desain, lintasDisiplin: e.target.value } })} className={INPUT_CLASS} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Praktik Pedagogis</label>
            <textarea rows={2} value={rpm.desain.praktikPedagogis} onChange={(e) => onChange({ ...rpm, desain: { ...rpm.desain, praktikPedagogis: e.target.value } })} className={INPUT_CLASS} />
          </div>
          <div className="sm:col-span-2">
            <label className={LABEL_CLASS}>Tujuan Pembelajaran</label>
            <textarea rows={2} value={rpm.desain.tujuanPembelajaran} onChange={(e) => onChange({ ...rpm, desain: { ...rpm.desain, tujuanPembelajaran: e.target.value } })} className={INPUT_CLASS} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Budaya Belajar</label>
            <input value={rpm.desain.budayaBelajar} onChange={(e) => onChange({ ...rpm, desain: { ...rpm.desain, budayaBelajar: e.target.value } })} className={INPUT_CLASS} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Ruang Fisik & Virtual</label>
            <input value={rpm.desain.ruangFisikVirtual} onChange={(e) => onChange({ ...rpm, desain: { ...rpm.desain, ruangFisikVirtual: e.target.value } })} className={INPUT_CLASS} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Pemanfaatan Digital</label>
            <input value={rpm.desain.pemanfaatanDigital} onChange={(e) => onChange({ ...rpm, desain: { ...rpm.desain, pemanfaatanDigital: e.target.value } })} className={INPUT_CLASS} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Kemitraan Pembelajaran</label>
            <input value={rpm.desain.kemitraan} onChange={(e) => onChange({ ...rpm, desain: { ...rpm.desain, kemitraan: e.target.value } })} className={INPUT_CLASS} />
          </div>
        </div>
      )}

      {tab === 'pengalaman' && (
        <div className="space-y-3">
          <div>
            <label className={LABEL_CLASS}>Prinsip Pembelajaran</label>
            <input value={rpm.pengalaman.prinsip} onChange={(e) => onChange({ ...rpm, pengalaman: { ...rpm.pengalaman, prinsip: e.target.value } })} className={INPUT_CLASS} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Kegiatan Awal</label>
            <textarea rows={2} value={rpm.pengalaman.kegiatanAwal} onChange={(e) => onChange({ ...rpm, pengalaman: { ...rpm.pengalaman, kegiatanAwal: e.target.value } })} className={INPUT_CLASS} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className={LABEL_CLASS}>A. Memahami</label>
              <textarea rows={3} value={rpm.pengalaman.memahami} onChange={(e) => onChange({ ...rpm, pengalaman: { ...rpm.pengalaman, memahami: e.target.value } })} className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>B. Mengaplikasi</label>
              <textarea rows={3} value={rpm.pengalaman.mengaplikasi} onChange={(e) => onChange({ ...rpm, pengalaman: { ...rpm.pengalaman, mengaplikasi: e.target.value } })} className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>C. Merefleksi</label>
              <textarea rows={3} value={rpm.pengalaman.merefleksi} onChange={(e) => onChange({ ...rpm, pengalaman: { ...rpm.pengalaman, merefleksi: e.target.value } })} className={INPUT_CLASS} />
            </div>
          </div>
          <div>
            <label className={LABEL_CLASS}>Kegiatan Penutup</label>
            <textarea rows={2} value={rpm.pengalaman.kegiatanPenutup} onChange={(e) => onChange({ ...rpm, pengalaman: { ...rpm.pengalaman, kegiatanPenutup: e.target.value } })} className={INPUT_CLASS} />
          </div>
        </div>
      )}

      {tab === 'asesmen' && (
        <div className="space-y-3">
          <div className="sg-glass-colored rounded-[10px] bg-indigo-500/14 px-3 py-2 text-[11.5px] text-indigo-800 dark:bg-indigo-400/16 dark:text-indigo-200">
            Sesuai Permendikbudristek 21/2022: <strong>Asesmen Awal & Proses (AfL/AaL)</strong> tidak dimasukkan ke pengolahan nilai rapor; hanya <strong>Asesmen Akhir (AoL / Sumatif)</strong> yang menjadi bukti capaian rapor.
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={LABEL_CLASS}>Asesmen Awal — Teknik</label>
              <input value={rpm.asesmen.awalTeknik} onChange={(e) => onChange({ ...rpm, asesmen: { ...rpm.asesmen, awalTeknik: e.target.value } })} className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>Asesmen Awal — Instrumen</label>
              <input value={rpm.asesmen.awalInstrumen} onChange={(e) => onChange({ ...rpm, asesmen: { ...rpm.asesmen, awalInstrumen: e.target.value } })} className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>Asesmen Proses (AfL & AaL) — Teknik</label>
              <input value={rpm.asesmen.prosesTeknik} onChange={(e) => onChange({ ...rpm, asesmen: { ...rpm.asesmen, prosesTeknik: e.target.value } })} className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>Asesmen Proses (AfL & AaL) — Instrumen</label>
              <input value={rpm.asesmen.prosesInstrumen} onChange={(e) => onChange({ ...rpm, asesmen: { ...rpm.asesmen, prosesInstrumen: e.target.value } })} className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>Asesmen Akhir (AoL) — Teknik</label>
              <input value={rpm.asesmen.akhirTeknik} onChange={(e) => onChange({ ...rpm, asesmen: { ...rpm.asesmen, akhirTeknik: e.target.value } })} className={INPUT_CLASS} />
            </div>
            <div>
              <label className={LABEL_CLASS}>Asesmen Akhir (AoL) — Instrumen</label>
              <input value={rpm.asesmen.akhirInstrumen} onChange={(e) => onChange({ ...rpm, asesmen: { ...rpm.asesmen, akhirInstrumen: e.target.value } })} className={INPUT_CLASS} />
            </div>
          </div>
        </div>
      )}

      {tab === 'lampiran12' && (
        <div className="space-y-3">
          <div>
            <label className={LABEL_CLASS}>Lampiran 1: Bahan Ajar</label>
            <textarea rows={4} value={rpm.lampiran.bahanAjar} onChange={(e) => onChange({ ...rpm, lampiran: { ...rpm.lampiran, bahanAjar: e.target.value } })} className={INPUT_CLASS} />
          </div>
          <div>
            <label className={LABEL_CLASS}>Lampiran 2: LKPD</label>
            <textarea rows={4} value={rpm.lampiran.lkpd} onChange={(e) => onChange({ ...rpm, lampiran: { ...rpm.lampiran, lkpd: e.target.value } })} className={INPUT_CLASS} />
          </div>
        </div>
      )}

      {tab === 'lampiran34' && (
        <div className="space-y-4">
          {rpm.lampiran.rubrikTables.map((tb) => (
            <div key={tb.id} className="sg-glass rounded-[14px] p-3">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] font-bold text-[#1B2B31] dark:text-[#EAF2F4]">{tb.title}</span>
                <button
                  type="button"
                  onClick={() => addRubricRow(tb.id)}
                  className="sg-btn-soft inline-flex h-7 items-center gap-1 px-2.5 text-[11px] font-semibold"
                >
                  <Plus className="h-3 w-3" strokeWidth={1.65} /> Tambah Aspek
                </button>
              </div>
              <p className="sg-glass-colored mb-2 rounded-[8px] bg-emerald-500/12 px-2.5 py-1.5 text-[11px] font-medium text-emerald-800 dark:bg-emerald-400/14 dark:text-emerald-200">
                Otomatis: {computeRubricRangeLabel(tb)}
              </p>
              <div className="space-y-2">
                {tb.rows.map((r, idx) => (
                  <div key={idx} className="grid grid-cols-1 gap-1.5 rounded-[9px] border border-white/75 bg-white/45 p-2 dark:border-white/10 dark:bg-white/[0.04] sm:grid-cols-[1.2fr_1fr_1fr_1fr_1fr_auto]">
                    <input value={r.aspect} onChange={(e) => updateRubricRow(tb.id, idx, 'aspect', e.target.value)} placeholder="Aspek" className={INPUT_CLASS} />
                    <input value={r.level1} onChange={(e) => updateRubricRow(tb.id, idx, 'level1', e.target.value)} placeholder="Skor 1" className={INPUT_CLASS} />
                    <input value={r.level2} onChange={(e) => updateRubricRow(tb.id, idx, 'level2', e.target.value)} placeholder="Skor 2" className={INPUT_CLASS} />
                    <input value={r.level3} onChange={(e) => updateRubricRow(tb.id, idx, 'level3', e.target.value)} placeholder="Skor 3" className={INPUT_CLASS} />
                    <input value={r.level4} onChange={(e) => updateRubricRow(tb.id, idx, 'level4', e.target.value)} placeholder="Skor 4" className={INPUT_CLASS} />
                    {tb.rows.length > 1 && (
                      <button type="button" onClick={() => removeRubricRow(tb.id, idx)} aria-label="Hapus aspek" className="flex h-8 w-8 items-center justify-center rounded-full text-rose-600 transition-all hover:bg-rose-500/12 dark:text-rose-300">
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.65} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
          <div>
            <label className={LABEL_CLASS}>Lampiran 4: Asesmen Literasi dan Numerasi</label>
            <textarea rows={3} value={rpm.lampiran.literasiNumerasi} onChange={(e) => onChange({ ...rpm, lampiran: { ...rpm.lampiran, literasiNumerasi: e.target.value } })} className={INPUT_CLASS} />
          </div>
        </div>
      )}
    </div>
  );
}
