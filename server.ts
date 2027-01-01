import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY belum terkonfigurasi di panel Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const LESSON_PLAN_SCHEMA = {
  type: 'object',
  properties: {
    judul: { type: 'string' },
    alokasiWaktu: { type: 'string' },
    dimensiProfilLulusan: {
      type: 'array',
      items: { type: 'string' },
    },
    prinsipDeepLearning: { type: 'string' },
    tujuanPembelajaran: { type: 'string' },
    kegiatanAwal: { type: 'string' },
    memahami: { type: 'string' },
    mengaplikasi: { type: 'string' },
    merefleksi: { type: 'string' },
    kegiatanPenutup: { type: 'string' },
    asesmenFormatif: { type: 'string' },
    asesmenSumatif: { type: 'string' },
    kesiapanMedia: {
      type: 'array',
      items: { type: 'string' },
    },
    dasarRegulasi: {
      type: 'array',
      items: { type: 'string' },
    },
    identifikasi: {
      type: 'object',
      properties: {
        pesertaDidik: { type: 'string' },
        materiPelajaran: { type: 'string' },
        pengetahuanEsensial: { type: 'string' },
        pengetahuanAplikatif: { type: 'string' },
        pengetahuanNilaiKarakter: { type: 'string' },
      },
      required: [
        'pesertaDidik',
        'materiPelajaran',
        'pengetahuanEsensial',
        'pengetahuanAplikatif',
        'pengetahuanNilaiKarakter',
      ],
    },
    desain: {
      type: 'object',
      properties: {
        capaianPembelajaran: { type: 'string' },
        lintasDisiplin: { type: 'string' },
        praktikPedagogis: { type: 'string' },
        budayaBelajar: { type: 'string' },
        ruangFisikVirtual: { type: 'string' },
        pemanfaatanDigital: { type: 'string' },
        kemitraan: { type: 'string' },
      },
      required: [
        'capaianPembelajaran',
        'lintasDisiplin',
        'praktikPedagogis',
        'budayaBelajar',
        'ruangFisikVirtual',
        'pemanfaatanDigital',
        'kemitraan',
      ],
    },
    asesmen: {
      type: 'object',
      properties: {
        awalTeknik: { type: 'string' },
        awalInstrumen: { type: 'string' },
        prosesTeknik: { type: 'string' },
        prosesInstrumen: { type: 'string' },
        akhirPerlu: { type: 'boolean' },
        akhirTeknik: { type: 'string' },
        akhirInstrumen: { type: 'string' },
      },
      required: [
        'awalTeknik',
        'awalInstrumen',
        'prosesTeknik',
        'prosesInstrumen',
        'akhirPerlu',
        'akhirTeknik',
        'akhirInstrumen',
      ],
    },
    lampiran: {
      type: 'object',
      properties: {
        bahanAjarRingkas: { type: 'string' },
        lkpdSingkat: { type: 'string' },
        rubrik: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            rows: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  aspect: { type: 'string' },
                  level1: { type: 'string' },
                  level2: { type: 'string' },
                  level3: { type: 'string' },
                  level4: { type: 'string' },
                },
                required: ['aspect', 'level1', 'level2', 'level3', 'level4'],
              },
            },
          },
          required: ['title', 'rows'],
        },
      },
      required: ['bahanAjarRingkas', 'lkpdSingkat', 'rubrik'],
    },
  },
  required: [
    'judul',
    'alokasiWaktu',
    'dimensiProfilLulusan',
    'prinsipDeepLearning',
    'tujuanPembelajaran',
    'kegiatanAwal',
    'memahami',
    'mengaplikasi',
    'merefleksi',
    'kegiatanPenutup',
    'asesmenFormatif',
    'asesmenSumatif',
    'kesiapanMedia',
    'dasarRegulasi',
    'identifikasi',
    'desain',
    'asesmen',
    'lampiran',
  ],
};

const PDF_QUESTIONS_SCHEMA = {
  type: 'object',
  properties: {
    detectedFormat: { type: 'string' },
    detectedSubject: { type: 'string' },
    detectedClass: { type: 'string' },
    detectedNote: { type: 'string' },
    tpCatalog: {
      type: 'array',
      items: { type: 'string' },
    },
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          prompt: { type: 'string' },
          options: {
            type: 'array',
            items: { type: 'string' },
          },
          correctIndex: { type: 'integer' },
          tpLabel: { type: 'string' },
          difficulty: { type: 'string' },
          points: { type: 'integer' },
        },
        required: ['prompt', 'options', 'correctIndex', 'tpLabel', 'difficulty', 'points'],
      },
    },
  },
  required: ['detectedFormat', 'detectedSubject', 'detectedClass', 'detectedNote', 'tpCatalog', 'questions'],
};

const SCHEDULE_EXTRACT_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    events: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          category: { type: 'string' },
          date: { type: 'string' },
          startTime: { type: 'string' },
          endTime: { type: 'string' },
          location: { type: 'string' },
          description: { type: 'string' },
          reminder: { type: 'string' },
        },
        required: ['title', 'category', 'date', 'startTime', 'endTime', 'location', 'description', 'reminder'],
      },
    },
    todos: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          notes: { type: 'string' },
          dueDate: { type: 'string' },
          dueTime: { type: 'string' },
          priority: { type: 'string' },
          category: { type: 'string' },
          linkedModule: { type: 'string' },
          reminder: { type: 'string' },
        },
        required: ['title', 'notes', 'dueDate', 'dueTime', 'priority', 'category', 'linkedModule', 'reminder'],
      },
    },
    notes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          content: { type: 'string' },
          tag: { type: 'string' },
          dueDate: { type: 'string' },
          color: { type: 'string' },
        },
        required: ['title', 'content', 'tag', 'dueDate', 'color'],
      },
    },
  },
  required: ['summary', 'events', 'todos', 'notes'],
};

const STUDENT_REPORT_NOTE_SCHEMA = {
  type: 'object',
  properties: {
    insufficientData: { type: 'boolean' },
    missingPrompt: { type: 'string' },
    namaPesertaDidik: { type: 'string' },
    yangSudahBaik: { type: 'string' },
    yangPerluDitingkatkan: { type: 'string' },
    saranTargetBelajar: { type: 'string' },
    raporParagraph: { type: 'string' },
  },
  required: [
    'insufficientData',
    'missingPrompt',
    'namaPesertaDidik',
    'yangSudahBaik',
    'yangPerluDitingkatkan',
    'saranTargetBelajar',
    'raporParagraph',
  ],
};

async function startServer() {
  const app = express();
  app.use('/api/gemini/import-questions-pdf', express.json({ limit: '28mb' }));
  app.use('/api/gemini/extract-schedule', express.json({ limit: '14mb' }));
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/gemini/lesson-plan', async (req, res) => {
    try {
      const { materi, subject, className, phase, timeSlot, schoolName, city } = req.body ?? {};
      if (!materi || typeof materi !== 'string' || !materi.trim()) {
        res.status(400).json({ error: 'Materi pembelajaran hari ini wajib diisi.' });
        return;
      }

      const ai = getGeminiClient();
      const safeSubject = String(subject || 'Tematik / Mapel SD');
      const safeClass = String(className || 'Kelas V');
      const safePhase = String(phase || 'Fase C');
      const safeTime = String(timeSlot || '2 x 35 menit');
      const safeSchool = String(schoolName || 'SD Negeri Pesanggrahan 01 Batu');
      const safeCity = String(city || 'Kota Batu, Jawa Timur');

      const systemInstruction = `Anda adalah asisten pedagogis guru Sekolah Dasar di Indonesia yang ahli menyusun Rencana Pembelajaran Mendalam (RPM) sesuai regulasi resmi:
1. Permendikbudristek No. 16 Tahun 2022 (Standar Proses).
2. Permendikdasmen No. 10 Tahun 2025 (8 Dimensi Profil Lulusan).
3. Permendikdasmen No. 13 Tahun 2025 (Pembelajaran Mendalam: prinsip Berkesadaran, Bermakna, Menggembirakan dan 3 pengalaman belajar Memahami -> Mengaplikasi -> Merefleksi).
4. Permendikbudristek No. 21 Tahun 2022 (Standar Penilaian: Asesmen Formatif AfL/AaL non-rapor & Asesmen Sumatif AoL bila diperlukan di akhir topik/unjuk kerja).

Susunlah RPM terstruktur dalam 4 bagian inti (1. Identifikasi, 2. Desain Pembelajaran, 3. Pengalaman Belajar dengan estimasi menit di awal tiap tahap, 4. Asesmen Pembelajaran) serta Lampiran ringkas (Bahan Ajar, LKPD, Rubrik 3 aspek skala 1-4). Bahasa Indonesia lugas, rapi, praktis untuk guru SD di ${safeSchool} (${safeCity}).`;

      const userPrompt = `Buatkan Rencana Pembelajaran Mendalam (RPM) terstruktur untuk:
- Sekolah: ${safeSchool} (${safeCity})
- Kelas / Fase: ${safeClass} (${safePhase})
- Mata Pelajaran: ${safeSubject}
- Alokasi Waktu / Sesi: ${safeTime}
- Materi Pokok Hari Ini: ${materi.trim()}

Ketentuan pengisian:
- Identifikasi: isi karakter peserta didik, materi pelajaran, pengetahuan esensial, pengetahuan aplikatif, dan nilai/karakter secara padat (gunakan poin baris baru bila perlu).
- Desain: isi CP ringkas sesuai fase, lintas disiplin, tujuan pembelajaran operasional (1-3 butir bernomor), praktik pedagogis, budaya belajar, ruang fisik/virtual, pemanfaatan digital, dan kemitraan.
- Pengalaman Belajar: awali setiap tahap (kegiatanAwal, memahami, mengaplikasi, merefleksi, kegiatanPenutup) dengan estimasi menit, misal "(10 Menit) ...".
- Asesmen: isi asesmen awal diagnostik, asesmen formatif proses (AfL & AaL — tidak masuk rapor) baik di asesmenFormatif maupun asesmen.prosesTeknik/prosesInstrumen. Tentukan asesmen.akhirPerlu (true jika materi memerlukan evaluasi sumatif produk/unjuk kerja/tes akhir pada pertemuan ini, false jika pertemuan ini cukup berfokus pada asesmen formatif) dan isi akhirTeknik/akhirInstrumen serta asesmenSumatif secara jelas.
- Lampiran: bahanAjarRingkas, lkpdSingkat (langkah aktivitas siswa), dan rubrik berisi 3 aspek dengan level1..level4.
- Cantumkan 3-4 item siap centang di kesiapanMedia dan regulasi acuan di dasarRegulasi.`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: userPrompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: LESSON_PLAN_SCHEMA,
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Respons AI kosong. Silakan coba lagi.' });
        return;
      }

      const plan = JSON.parse(rawText);
      res.json({ plan });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Gagal menyusun rencana pembelajaran AI.';
      const status =
        message.includes('GEMINI_API_KEY')
          ? 503
          : message.includes('403') || message.includes('PERMISSION_DENIED')
            ? 403
            : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
              ? 429
              : 500;
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/gemini/assist', async (req, res) => {
    try {
      const { prompt, contextTitle, schoolName, schoolJenjang, activeRegulations } = req.body ?? {};
      if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({ error: 'Pertanyaan atau permintaan tidak boleh kosong.' });
        return;
      }

      const ai = getGeminiClient();
      const regsList = Array.isArray(activeRegulations) ? activeRegulations.join(', ') : '';
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: `Anda adalah Sahabat Guru AI, asisten pendamping guru SD di ${String(schoolName || 'SD Negeri Pesanggrahan 01 Batu')} (${String(schoolJenjang || 'SD')}). Jawablah ringkas, praktis, dalam Bahasa Indonesia yang mudah dipahami guru segala usia. Konteks halaman: ${String(contextTitle || 'Umum')}. Regulasi acuan: ${regsList || 'Permendikbudristek 16/2022, 21/2022, Permendikdasmen 10/2025, 13/2025'}. Jangan mengarang data siswa atau presensi fiktif.`,
        input: prompt.trim(),
        store: false,
        generation_config: { thinking_level: 'low' },
      });

      const text = interaction.output_text?.trim();
      if (!text) {
        res.status(502).json({ error: 'Respons AI kosong.' });
        return;
      }
      res.json({ text });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Gagal menghubungi asisten AI.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/gemini/import-questions-pdf', async (req, res) => {
    try {
      const {
        pdfBase64,
        fileName,
        tpPdfBase64,
        tpFileName,
        tpListText,
        subject,
        className,
        defaultPoints,
        formatMode,
      } = req.body ?? {};
      if (!pdfBase64 || typeof pdfBase64 !== 'string') {
        res.status(400).json({ error: 'Berkas PDF soal belum dipilih atau kosong.' });
        return;
      }

      const cleanBase64 = pdfBase64.replace(/^data:application\/pdf;base64,/i, '').trim();
      if (!cleanBase64 || cleanBase64.length > 14_500_000) {
        res.status(400).json({ error: 'Ukuran PDF naskah soal maksimal 10 MB.' });
        return;
      }

      const cleanTpBase64 =
        typeof tpPdfBase64 === 'string' && tpPdfBase64.trim()
          ? tpPdfBase64.replace(/^data:application\/pdf;base64,/i, '').trim()
          : '';
      if (cleanTpBase64 && cleanTpBase64.length > 7_500_000) {
        res.status(400).json({ error: 'Ukuran PDF Daftar TP maksimal 5 MB.' });
        return;
      }

      const cleanTpText =
        typeof tpListText === 'string' ? tpListText.trim().slice(0, 6000) : '';
      const safeFormatMode = formatMode === 'kartu-soal' ? 'kartu-soal' : 'auto';

      const ai = getGeminiClient();
      const safeSubject = String(subject || 'Umum').trim();
      const safeClass = String(className || 'Kelas V').trim();
      const fallbackPts = Math.max(1, Math.min(100, Math.round(Number(defaultPoints) || 10)));

      const inputParts: Array<
        | { type: 'document'; mime_type: 'application/pdf'; data: string }
        | { type: 'text'; text: string }
      > = [
        {
          type: 'document',
          mime_type: 'application/pdf',
          data: cleanBase64,
        },
      ];

      if (cleanTpBase64) {
        inputParts.push({
          type: 'document',
          mime_type: 'application/pdf',
          data: cleanTpBase64,
        });
      }

      const kartuSoalGuidance =
        safeFormatMode === 'kartu-soal'
          ? 'Dokumen ini adalah KARTU SOAL resmi SD. Baca setiap kotak/tabel kartu soal secara teliti: kolom Identitas (Mata Pelajaran, Kelas/Semester), Materi/Elemen, Tujuan Pembelajaran (TP) atau Indikator Soal, Level Kognitif/Taksonomi Bloom, Stimulus/Wacana + Butir Soal, Pilihan A-D, Kunci Jawaban tercetak, serta Skor/Bobot.'
          : 'Kenali otomatis apakah dokumen berbentuk "kartu-soal" (tabel/kotak berisi identitas, indikator/TP, level kognitif, rumusan soal, kunci, skor) atau "naskah" (daftar soal biasa). Isi detectedFormat hanya dengan "kartu-soal" atau "naskah".';

      const tpGuidance = [
        kartuSoalGuidance,
        'DETEKSI IDENTITAS: Jika tertulis nama Mata Pelajaran dan Kelas/Semester di kop atau tabel identitas dokumen, salin ke detectedSubject (misal "Bahasa Indonesia", "Matematika", "IPAS", "Bahasa Inggris", "KKA", "PLH", dll.) dan detectedClass (misal "Kelas V" atau "Kelas VI"). Jika tidak tertulis, isi string kosong "".',
        'LEVEL KOGNITIF KE DIFFICULTY: Petakan otomatis label level kognitif pada kartu soal: L1 / C1 / C2 / Pengetahuan / Pemahaman -> "Mudah"; L2 / C3 / Aplikasi / Penerapan -> "Sedang"; L3 / C4 / C5 / C6 / Penalaran / HOTS -> "Sukar". Jika tidak tertulis, tentukan dari kompleksitas pertanyaan.',
        'STIMULUS & PERTANYAAN: Jika soal memiliki wacana/stimulus singkat atau pengantar sebelum kalimat tanya, gabungkan ringkas di prompt (maks 500 karakter) agar soal tetap utuh di Bank Soal.',
        'UTAMAKAN membaca Tujuan Pembelajaran (TP) atau Indikator Soal yang sudah tertulis langsung pada masing-masing kartu soal, kisi-kisi, label soal, atau header soal di dalam PDF utama ini. Salin redaksi TP yang tertera apa adanya (ringkas maks 160 karakter) ke tpLabel soal terkait dan kumpulkan semua TP unik ke tpCatalog.',
        cleanTpBase64
          ? `Jika sebagian soal di PDF utama belum mencantumkan TP, gunakan lampiran kedua "${String(tpFileName || 'daftar-tp.pdf')}" sebagai referensi pelengkap untuk tpCatalog dan pemetaan tpLabel.`
          : '',
        cleanTpText
          ? `Daftar TP tambahan dari guru (gunakan jika soal pada PDF belum mencantumkan TP eksplisit):\n${cleanTpText}`
          : '',
        !cleanTpBase64 && !cleanTpText
          ? 'Hanya jika benar-benar tidak ada tulisan TP/indikator pada kartu soal maupun bagian mana pun di PDF, rumuskan redaksi Tujuan Pembelajaran (TP) deskriptif per topik (misal "Menjelaskan cara menjaga organ pernapasan manusia") ke tpCatalog dan petakan tpLabel.'
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      inputParts.push({
        type: 'text',
        text: `Ekstrak semua soal pilihan ganda (maksimal 40 butir) dari dokumen PDF pertama "${String(fileName || 'kartu-soal.pdf')}" (target bawaan guru: ${safeSubject}, ${safeClass}). Jika kunci jawaban tercetak di tabel Kartu Soal/kisi-kisi, WAJIB gunakan kunci tersebut; hanya jika kunci tidak tercantum eksplisit, tentukan jawaban paling tepat dan beri tahu guru di detectedNote agar memeriksa ulang sebelum menyimpan. Gunakan bobot default ${fallbackPts} poin jika bobot/skor tidak tercantum.\n\n${tpGuidance}`,
      });

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'Anda adalah asisten kurikulum SD/MI yang mengekstrak soal pilihan ganda beserta identitas mapel/kelas, Tujuan Pembelajaran (TP)/indikator soal, level kognitif, kunci jawaban, dan bobot skor langsung dari Kartu Soal atau Naskah Soal PDF menjadi JSON siap edit. Pastikan setiap soal memiliki tepat 4 pilihan jawaban (A, B, C, D) tanpa awalan huruf "A."/"B." di teks opsi, correctIndex (0=A, 1=B, 2=C, 3=D), difficulty hanya "Mudah", "Sedang", atau "Sukar", tpLabel maks 160 karakter, prompt maks 500 karakter (sertakan stimulus singkat bila perlu), tpCatalog daftar unik TP, detectedFormat ("kartu-soal" atau "naskah"), detectedSubject, detectedClass, dan points (bobot integer). Maksimal 40 soal.',
        input: inputParts,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: PDF_QUESTIONS_SCHEMA,
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Tidak ada soal yang berhasil dibaca dari PDF.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        detectedFormat?: unknown;
        detectedSubject?: unknown;
        detectedClass?: unknown;
        detectedNote?: string;
        tpCatalog?: unknown;
        questions?: Array<{
          prompt?: unknown;
          options?: unknown;
          correctIndex?: unknown;
          tpLabel?: unknown;
          difficulty?: unknown;
          points?: unknown;
        }>;
      };

      const rawQuestions = Array.isArray(parsed.questions) ? parsed.questions.slice(0, 40) : [];
      const normalized = rawQuestions
        .map((q) => {
          const prompt = typeof q.prompt === 'string' ? q.prompt.trim().slice(0, 500) : '';
          if (!prompt) return null;
          const optsRaw = Array.isArray(q.options) ? q.options : [];
          const options: [string, string, string, string] = [
            String(optsRaw[0] ?? 'Pilihan A').replace(/^[A-Da-d][.)]\s*/, '').trim().slice(0, 180) || 'Pilihan A',
            String(optsRaw[1] ?? 'Pilihan B').replace(/^[A-Da-d][.)]\s*/, '').trim().slice(0, 180) || 'Pilihan B',
            String(optsRaw[2] ?? 'Pilihan C').replace(/^[A-Da-d][.)]\s*/, '').trim().slice(0, 180) || 'Pilihan C',
            String(optsRaw[3] ?? 'Pilihan D').replace(/^[A-Da-d][.)]\s*/, '').trim().slice(0, 180) || 'Pilihan D',
          ];
          const idxNum = Number(q.correctIndex);
          const correctIndex = Number.isFinite(idxNum)
            ? Math.max(0, Math.min(3, Math.trunc(idxNum)))
            : 0;
          const diffRaw = typeof q.difficulty === 'string' ? q.difficulty.trim() : 'Sedang';
          const difficulty =
            diffRaw === 'Mudah' || diffRaw === 'Sukar' ? diffRaw : 'Sedang';
          const ptsNum = Number(q.points);
          const points =
            Number.isFinite(ptsNum) && ptsNum >= 1
              ? Math.min(100, Math.round(ptsNum))
              : fallbackPts;
          const tpLabel =
            typeof q.tpLabel === 'string' && q.tpLabel.trim()
              ? q.tpLabel.trim().slice(0, 160)
              : 'TP 1';

          return {
            prompt,
            options,
            correctIndex,
            tpLabel,
            difficulty,
            points,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (normalized.length === 0) {
        res.status(422).json({
          error: 'PDF tidak berisi soal pilihan ganda yang dapat dikenali.',
        });
        return;
      }

      const rawTpCatalog = Array.isArray(parsed.tpCatalog)
        ? parsed.tpCatalog
            .filter((item): item is string => typeof item === 'string')
            .map((item) => item.trim().slice(0, 160))
            .filter(Boolean)
        : [];
      const tpCatalog = Array.from(
        new Set([...rawTpCatalog, ...normalized.map((q) => q.tpLabel).filter(Boolean)])
      ).slice(0, 40);

      const detectedFormat =
        parsed.detectedFormat === 'kartu-soal' ? 'kartu-soal' : 'naskah';
      const detectedSubject =
        typeof parsed.detectedSubject === 'string'
          ? parsed.detectedSubject.trim().slice(0, 80)
          : '';
      const detectedClass =
        typeof parsed.detectedClass === 'string'
          ? parsed.detectedClass.trim().slice(0, 40)
          : '';

      res.json({
        detectedFormat,
        detectedSubject,
        detectedClass,
        detectedNote:
          typeof parsed.detectedNote === 'string' && parsed.detectedNote.trim()
            ? parsed.detectedNote.trim().slice(0, 400)
            : `${normalized.length} soal dan ${tpCatalog.length} TP berhasil dibaca dari ${detectedFormat === 'kartu-soal' ? 'Kartu Soal' : 'PDF'}. Silakan tinjau poin dan kunci jawaban sebelum menyimpan.`,
        tpCatalog,
        questions: normalized,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Gagal mengekstrak soal dari PDF.';
      const status =
        message.includes('GEMINI_API_KEY')
          ? 503
          : message.includes('403') || message.includes('PERMISSION_DENIED')
            ? 403
            : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
              ? 429
              : 500;
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/gemini/extract-schedule', async (req, res) => {
    try {
      const { imageBase64, mimeType, rawText, referenceDate } = req.body ?? {};
      const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
      const VALID_EVENT_CATEGORIES = new Set([
        'agenda-sekolah',
        'jadwal-mengajar',
        'tugas-pribadi',
        'tenggat-administrasi',
        'hari-libur',
        'kegiatan-khusus',
      ]);
      const VALID_PRIORITIES = new Set(['rendah', 'sedang', 'tinggi']);
      const VALID_TODO_CATEGORIES = new Set(['tugas-pribadi', 'tenggat-administrasi']);
      const VALID_NOTE_COLORS = new Set(['teal', 'cyan', 'indigo', 'emerald', 'rose', 'slate']);

      const cleanRawText = typeof rawText === 'string' ? rawText.trim().slice(0, 8000) : '';
      let cleanImageBase64 = '';
      let safeMime = '';

      if (typeof imageBase64 === 'string' && imageBase64.trim()) {
        const requestedMime = typeof mimeType === 'string' ? mimeType.trim().toLowerCase() : '';
        const dataUriMatch = imageBase64.match(/^data:(image\/(?:jpeg|png|webp));base64,/i);
        safeMime = dataUriMatch ? dataUriMatch[1].toLowerCase() : requestedMime;
        if (!ALLOWED_IMAGE_MIMES.has(safeMime)) {
          res.status(400).json({ error: 'Format gambar harus JPG, PNG, atau WebP.' });
          return;
        }
        cleanImageBase64 = imageBase64.replace(/^data:image\/[a-z]+;base64,/i, '').trim();
        if (!cleanImageBase64 || cleanImageBase64.length > 10_000_000) {
          res.status(400).json({ error: 'Ukuran gambar maksimal sekitar 7 MB.' });
          return;
        }
      }

      if (!cleanImageBase64 && !cleanRawText) {
        res.status(400).json({ error: 'Unggah gambar jadwal/edaran atau tempel teks pesan WA terlebih dahulu.' });
        return;
      }

      const fallbackDate = /^\d{4}-\d{2}-\d{2}$/.test(String(referenceDate || ''))
        ? String(referenceDate)
        : new Date().toISOString().slice(0, 10);

      const clampDate = (val: unknown, fallback: string): string => {
        const s = typeof val === 'string' ? val.trim() : '';
        return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : fallback;
      };
      const clampTime = (val: unknown, fallback: string): string => {
        const s = typeof val === 'string' ? val.trim() : '';
        if (/^\d{2}:\d{2}$/.test(s)) return s;
        const m = s.match(/^(\d{1,2})[.:](\d{2})$/);
        if (m) {
          const hh = Math.min(23, Math.max(0, Number(m[1])));
          const mm = Math.min(59, Math.max(0, Number(m[2])));
          return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
        }
        return fallback;
      };

      const inputParts: Array<
        | { type: 'image'; mime_type: string; data: string }
        | { type: 'text'; text: string }
      > = [];

      if (cleanImageBase64 && safeMime) {
        inputParts.push({
          type: 'image',
          mime_type: safeMime,
          data: cleanImageBase64,
        });
      }

      const contextLines = [
        `Tanggal acuan hari ini: ${fallbackDate}. Ubah kata relatif seperti "besok", "lusa", atau nama hari berikutnya ke format tanggal YYYY-MM-DD berdasarkan tanggal acuan ini.`,
        cleanRawText ? `Teks pesan WA / edaran dari guru:\n${cleanRawText}` : 'Baca seluruh teks di dalam gambar jadwal, tabel, poster, surat edaran, atau tangkapan layar WA yang dilampirkan.',
        'Pisahkan hasil secara tepat menjadi 3 kelompok:\n1. events (Agenda Kalender): kegiatan bertanggal/berjam seperti rapat, upacara, jadwal mengajar, pelatihan, ujian, libur, atau undangan.\n2. todos (To-do / Tugas): tindakan yang perlu disiapkan/dikerjakan/dikumpulkan guru beserta tenggat waktunya.\n3. notes (Catatan Tempel): info penting, seragam, tautan, daftar bawaan, nomor kontak, atau pengumuman umum yang tidak berupa jadwal rapat spesifik.',
        'Jangan mengarang item yang tidak ada di gambar/teks. Jika suatu kelompok kosong, kembalikan array kosong [].',
      ];

      inputParts.push({ type: 'text', text: contextLines.join('\n\n') });

      const ai = getGeminiClient();
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'Anda adalah asisten sekretaris guru SD di Indonesia yang mengekstrak jadwal, pengumuman, surat edaran sekolah, foto papan jadwal, atau pesan WhatsApp menjadi daftar terstruktur Agenda Kalender (events), Tugas/Pengingat (todos), dan Catatan Tempel (notes) dalam Bahasa Indonesia yang rapi dan ringkas. Category event hanya boleh salah satu dari: "agenda-sekolah", "jadwal-mengajar", "tugas-pribadi", "tenggat-administrasi", "hari-libur", "kegiatan-khusus". Priority todo hanya "rendah", "sedang", atau "tinggi". Category todo hanya "tugas-pribadi" atau "tenggat-administrasi". Color note hanya "teal", "cyan", "indigo", "emerald", "rose", atau "slate". Format tanggal wajib YYYY-MM-DD dan jam HH:MM.',
        input: inputParts,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: SCHEDULE_EXTRACT_SCHEMA,
        },
      });

      const rawOutput = interaction.output_text?.trim();
      if (!rawOutput) {
        res.status(502).json({ error: 'Tidak ada jadwal atau informasi yang terbaca.' });
        return;
      }

      const parsed = JSON.parse(rawOutput) as {
        summary?: unknown;
        events?: Array<Record<string, unknown>>;
        todos?: Array<Record<string, unknown>>;
        notes?: Array<Record<string, unknown>>;
      };

      const events = (Array.isArray(parsed.events) ? parsed.events : [])
        .slice(0, 25)
        .map((ev) => {
          const title = typeof ev.title === 'string' ? ev.title.trim().slice(0, 200) : '';
          if (!title) return null;
          const catRaw = typeof ev.category === 'string' ? ev.category.trim() : 'agenda-sekolah';
          const category = VALID_EVENT_CATEGORIES.has(catRaw) ? catRaw : 'agenda-sekolah';
          return {
            title,
            category,
            date: clampDate(ev.date, fallbackDate),
            startTime: clampTime(ev.startTime, '08:00'),
            endTime: clampTime(ev.endTime, '09:00'),
            location: typeof ev.location === 'string' ? ev.location.trim().slice(0, 160) : '',
            description: typeof ev.description === 'string' ? ev.description.trim().slice(0, 1500) : '',
            reminder:
              typeof ev.reminder === 'string' && ev.reminder.trim()
                ? ev.reminder.trim().slice(0, 80)
                : '30 menit sebelumnya',
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const todos = (Array.isArray(parsed.todos) ? parsed.todos : [])
        .slice(0, 25)
        .map((td) => {
          const title = typeof td.title === 'string' ? td.title.trim().slice(0, 200) : '';
          if (!title) return null;
          const prioRaw = typeof td.priority === 'string' ? td.priority.trim().toLowerCase() : 'sedang';
          const priority = VALID_PRIORITIES.has(prioRaw) ? prioRaw : 'sedang';
          const catRaw = typeof td.category === 'string' ? td.category.trim() : 'tugas-pribadi';
          const category = VALID_TODO_CATEGORIES.has(catRaw) ? catRaw : 'tugas-pribadi';
          return {
            title,
            notes: typeof td.notes === 'string' ? td.notes.trim().slice(0, 2000) : '',
            dueDate: clampDate(td.dueDate, fallbackDate),
            dueTime: clampTime(td.dueTime, '08:00'),
            priority,
            category,
            linkedModule:
              typeof td.linkedModule === 'string' && td.linkedModule.trim()
                ? td.linkedModule.trim().slice(0, 80)
                : 'Umum',
            reminder:
              typeof td.reminder === 'string' && td.reminder.trim()
                ? td.reminder.trim().slice(0, 80)
                : '1 hari sebelumnya',
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      const notes = (Array.isArray(parsed.notes) ? parsed.notes : [])
        .slice(0, 15)
        .map((nt) => {
          const title = typeof nt.title === 'string' ? nt.title.trim().slice(0, 200) : '';
          const content = typeof nt.content === 'string' ? nt.content.trim().slice(0, 4000) : '';
          if (!title && !content) return null;
          const colorRaw = typeof nt.color === 'string' ? nt.color.trim().toLowerCase() : 'teal';
          const color = VALID_NOTE_COLORS.has(colorRaw) ? colorRaw : 'teal';
          const rawDue = typeof nt.dueDate === 'string' ? nt.dueDate.trim() : '';
          return {
            title: title || content.split('\n')[0].slice(0, 80),
            content,
            tag: typeof nt.tag === 'string' && nt.tag.trim() ? nt.tag.trim().slice(0, 60) : 'Pengumuman',
            dueDate: /^\d{4}-\d{2}-\d{2}$/.test(rawDue) ? rawDue : '',
            color,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (events.length === 0 && todos.length === 0 && notes.length === 0) {
        res.status(422).json({
          error: 'Belum ditemukan agenda, tugas, atau catatan dari gambar/teks tersebut. Coba gambar yang lebih jelas atau tempel teks lengkapnya.',
        });
        return;
      }

      res.json({
        summary:
          typeof parsed.summary === 'string' && parsed.summary.trim()
            ? parsed.summary.trim().slice(0, 320)
            : `Berhasil membaca ${events.length} agenda, ${todos.length} to-do, dan ${notes.length} catatan tempel.`,
        events,
        todos,
        notes,
      });
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Gagal membaca jadwal dari gambar atau teks.';
      const status =
        message.includes('GEMINI_API_KEY')
          ? 503
          : message.includes('403') || message.includes('PERMISSION_DENIED')
            ? 403
            : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
              ? 429
              : 500;
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/gemini/student-report-note', async (req, res) => {
    try {
      const {
        studentName,
        className,
        semester,
        attitude,
        attendance,
        subjectSummaries,
        observations,
        characterNotes,
        peerNamesHint,
      } = req.body ?? {};

      const safeName = typeof studentName === 'string' ? studentName.trim().slice(0, 120) : '';
      if (!safeName) {
        res.status(400).json({ error: 'Nama peserta didik wajib dipilih.' });
        return;
      }

      const subjectList = Array.isArray(subjectSummaries)
        ? subjectSummaries
            .filter((s): s is Record<string, unknown> => Boolean(s) && typeof s === 'object')
            .slice(0, 16)
        : [];
      const obs =
        observations && typeof observations === 'object'
          ? (observations as Record<string, unknown>)
          : {};

      const obsTexts = {
        akademik: String(obs.akademik || '').trim().slice(0, 300),
        sikap: String(obs.sikap || '').trim().slice(0, 300),
        kedisiplinan: String(obs.kedisiplinan || '').trim().slice(0, 300),
        sosialEmosional: String(obs.sosialEmosional || '').trim().slice(0, 300),
        kemandirian: String(obs.kemandirian || '').trim().slice(0, 300),
      };
      const cleanCharNote = String(characterNotes || '').trim().slice(0, 400);
      const hasAnyObservation =
        Object.values(obsTexts).some((v) => v.length > 0) || cleanCharNote.length > 0;
      const scoredSubjects = subjectList.filter((s) => typeof s.score === 'number');

      if (!hasAnyObservation && scoredSubjects.length === 0) {
        res.json({
          insufficientData: true,
          missingPrompt: `Data nilai maupun catatan pengamatan guru untuk Ananda ${safeName} masih kosong. Mohon lengkapi minimal nilai asesmen atau pengamatan singkat pada aspek Akademik, Sikap/Karakter, Kedisiplinan, Sosial-Emosional, atau Kemandirian terlebih dahulu agar catatan rapor tetap objektif.`,
          namaPesertaDidik: safeName,
          yangSudahBaik: '',
          yangPerluDitingkatkan: '',
          saranTargetBelajar: '',
          raporParagraph: '',
        });
        return;
      }

      const ai = getGeminiClient();
      const att =
        attendance && typeof attendance === 'object'
          ? (attendance as Record<string, unknown>)
          : {};
      const sick = Number(att.sick) || 0;
      const permit = Number(att.permit) || 0;
      const alpha = Number(att.alpha) || 0;

      const systemInstruction = `CATATAN PERKEMBANGAN PESERTA DIDIK
TUJUAN:
Anda bertugas membantu wali kelas menyusun catatan perkembangan peserta didik untuk disampaikan kepada wali murid saat pembagian rapor. Catatan harus personal, objektif, edukatif, dan konstruktif.

ASPEK YANG DIANALISIS (gunakan HANYA data yang tersedia):
1. Akademik: kemampuan memahami materi, membaca, menulis, berhitung, ketelitian, dan penyelesaian tugas.
2. Sikap dan Karakter: sopan santun, tanggung jawab, kejujuran, kepedulian, dan perilaku sehari-hari.
3. Kedisiplinan: ketepatan waktu, kepatuhan terhadap aturan, kehadiran, dan tanggung jawab tugas.
4. Sosial dan Emosional: kemampuan berinteraksi, bekerja sama, percaya diri, komunikasi, pengendalian emosi.
5. Kemandirian: mengurus keperluan pribadi, menyiapkan perlengkapan, belajar mandiri, dan mengambil tanggung jawab.

PRINSIP & KETENTUAN KHUSUS (WAJIB DIPATUHI):
- Gunakan data asesmen dan pengamatan guru sebagai sumber utama. DILARANG mengarang informasi atau menyimpulkan sesuatu yang tidak terdapat dalam data.
- DILARANG menganggap data aspek yang kosong sebagai bukti kekurangan anak. Jika data hanya tersedia pada sebagian aspek, buat catatan berdasarkan aspek yang tersedia saja.
- Jika data masih terlalu minim untuk menyusun catatan yang objektif, set insufficientData=true dan jelaskan apa yang perlu dilengkapi guru pada missingPrompt.
- DILARANG membandingkan peserta didik dengan teman sekelasnya.
- DILARANG menggunakan label negatif seperti "malas", "nakal", "bodoh", "bandel", atau "tidak mampu".
- DILARANG menyimpulkan kondisi psikologis, gangguan belajar, atau kondisi kesehatan berdasarkan pengamatan sederhana.
- Jangan menjadikan nilai akademik sebagai satu-satunya tolok ukur perkembangan anak.
- Jika akademik baik tetapi sikap perlu diperbaiki, berikan apresiasi akademik sekaligus saran perbaikan sikap yang santun.
- Jika akademik masih rendah, identifikasi kemampuan yang sudah dikuasai/upaya positif dan berikan saran latihan bertahap.
- Jika perkembangan sangat baik di semua aspek, tetap berikan target pengembangan konkret agar potensinya terus bertumbuh.

GAYA BAHASA & PANJANG:
- Bahasa Indonesia baku yang sederhana, hangat, santun, dan mudah dipahami orang tua (nada kemitraan guru-orang tua, bukan menghakimi/menyalahkan).
- Gunakan istilah "Ananda" (misal "Ananda ${safeName}" atau "Ananda"). Hindari istilah teknis pendidikan seperti KKTP, sumatif, formatif, modul, dll.
- Total panjang catatan keseluruhan sekitar 80–130 kata (maksimal 1200 karakter).
- Awali dengan hal yang sudah baik, lanjutkan dengan hal yang perlu ditingkatkan secara santun, tutup dengan saran konkret realistis yang bisa dilakukan di rumah.

FORMAT OUTPUT JSON:
- namaPesertaDidik: nama lengkap peserta didik.
- yangSudahBaik: 1 paragraf singkat berisi 2–3 hal positif nyata dari data.
- yangPerluDitingkatkan: 1 paragraf singkat berisi 1–2 hal yang masih perlu dikembangkan dengan bahasa lembut (atau target pengayaan jika sudah sangat baik).
- saranTargetBelajar: 1 paragraf singkat berisi 1–2 saran konkret kolaborasi rumah-sekolah.
- raporParagraph: gabungkan ketiga paragraf di atas secara mengalir (80–130 kata total) agar siap langsung masuk kotak "Catatan Wali Kelas" pada rapor cetak.`;

      const subjectLines =
        subjectList.length > 0
          ? subjectList
              .map((s) => {
                const name = String(s.subjectName || '');
                const sc = typeof s.score === 'number' ? s.score : null;
                const ach = Array.isArray(s.achieved) ? s.achieved.slice(0, 3).join('; ') : '';
                const unach = Array.isArray(s.unachieved) ? s.unachieved.slice(0, 3).join('; ') : '';
                return `- ${name}: Nilai=${sc !== null ? sc : 'Belum ada'}${ach ? ` | Dikuasai: ${ach}` : ''}${unach ? ` | Perlu pendampingan: ${unach}` : ''}`;
              })
              .join('\n')
          : '- Belum ada nilai mata pelajaran yang diinput.';

      const userPrompt = `Susun Catatan Wali Kelas yang personal & berbeda untuk:
Nama Peserta Didik: ${safeName}
Kelas / Semester: ${String(className || 'Kelas V')} · Semester ${String(semester || 'Ganjil')}
Predikat Sikap Umum: ${String(attitude || 'Baik')}
Ketidakhadiran Semester: Sakit ${sick} hari, Izin ${permit} hari, Tanpa Keterangan ${alpha} hari

Ringkasan Data Lintas Mata Pelajaran:
${subjectLines}

Catatan Pengamatan Guru per Aspek (kosong = belum diamati, jangan diasumsikan negatif):
- Akademik: ${obsTexts.akademik || '(tidak dicatat)'}
- Sikap dan Karakter: ${obsTexts.sikap || '(tidak dicatat)'}
- Kedisiplinan: ${obsTexts.kedisiplinan || '(tidak dicatat)'}
- Sosial dan Emosional: ${obsTexts.sosialEmosional || '(tidak dicatat)'}
- Kemandirian: ${obsTexts.kemandirian || '(tidak dicatat)'}
- Catatan Tambahan Wali Kelas: ${cleanCharNote || '(tidak ada)'}
${peerNamesHint ? `\nPastikan redaksi unik untuk ${safeName} dan tidak identik dengan siswa lain.` : ''}`;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: userPrompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: STUDENT_REPORT_NOTE_SCHEMA,
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Respons AI kosong. Silakan coba lagi.' });
        return;
      }

      const result = JSON.parse(rawText);
      res.json(result);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Gagal menyusun catatan wali kelas AI.';
      const status =
        message.includes('GEMINI_API_KEY')
          ? 503
          : message.includes('403') || message.includes('PERMISSION_DENIED')
            ? 403
            : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
              ? 429
              : 500;
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SAHABAT GURU server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
