import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { resolveImageDataUrlForPdf } from './schoolCrest';

export type RaporMode = 'semester' | 'tengah-semester';

export interface RaporSubjectRow {
  no: number;
  subjectName: string;
  group: 'A' | 'B';
  score: number | null;
  description: string;
}

export interface OfficialRaporPdfInput {
  filename: string;
  mode: RaporMode;
  studentName: string;
  nis: string;
  nisn?: string;
  schoolName: string;
  schoolAddress: string;
  className: string;
  fase: string;
  semesterNumberLabel: string;
  academicYear: string;
  city: string;
  printDateLabel: string;
  teacherName: string;
  teacherNip?: string;
  principalName: string;
  principalNip?: string;
  logoUrl?: string | null;
  showHeaderLogo: boolean;
  showWatermark: boolean;
  headerLogoSizeMm?: number;
  watermarkSizeMm?: number;
  watermarkOpacity?: number;
  kelompokA: RaporSubjectRow[];
  kelompokB: RaporSubjectRow[];
  showKokurikuler: boolean;
  kokurikulerLines: string[];
  showEkskul: boolean;
  ekskulRows: Array<{ name: string; description: string }>;
  attendanceSick: number;
  attendancePermit: number;
  attendanceAlpha: number;
  teacherNote: string;
  parentResponse: string;
}

type RaporDoc = jsPDF & {
  lastAutoTable?: { finalY: number };
};

function drawStudentIdentityHeader(
  doc: RaporDoc,
  input: OfficialRaporPdfInput,
  logoAsset: { dataUrl: string; format: 'PNG' | 'JPEG' } | null
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 16;
  const configuredLogoMm =
    typeof input.headerLogoSizeMm === 'number' && Number.isFinite(input.headerLogoSizeMm)
      ? Math.max(10, Math.min(28, input.headerLogoSizeMm))
      : 16;
  const logoSize = input.showHeaderLogo && logoAsset ? configuredLogoMm : 0;
  const infoStartX = marginX + (logoSize > 0 ? logoSize + 4 : 0);

  if (logoSize > 0 && logoAsset) {
    try {
      doc.addImage(logoAsset.dataUrl, logoAsset.format, marginX, 13, logoSize, logoSize);
    } catch {
      // ignore invalid image cleanly
    }
  }

  const leftRows: Array<[string, string]> = [
    ['Nama Murid', input.studentName.toUpperCase()],
    ['NIS/NISN', input.nisn ? `${input.nis || '-'} / ${input.nisn}` : input.nis || '-'],
    ['Sekolah', input.schoolName.toUpperCase()],
    ['Alamat', input.schoolAddress || '-'],
  ];

  const rightRows: Array<[string, string]> = [
    ['Kelas', input.className],
    ['Fase', input.fase],
    ['Semester', input.semesterNumberLabel],
    ['Tahun Ajaran', input.academicYear],
  ];

  const topY = 15.5;
  const lineH = 5.1;
  const leftLabelW = 24;
  const rightX = pageWidth - 68;
  const rightLabelW = 24;

  doc.setTextColor(18, 24, 32);
  doc.setFontSize(8.8);

  leftRows.forEach(([label, val], idx) => {
    const y = topY + idx * lineH;
    doc.setFont('helvetica', 'normal');
    doc.text(label, infoStartX, y);
    doc.text(':', infoStartX + leftLabelW, y);
    doc.setFont('helvetica', idx === 0 ? 'bold' : 'normal');
    const maxW = rightX - (infoStartX + leftLabelW + 4);
    const wrapped = doc.splitTextToSize(val, Math.max(40, maxW));
    doc.text(wrapped[0] || '', infoStartX + leftLabelW + 2.5, y);
  });

  rightRows.forEach(([label, val], idx) => {
    const y = topY + idx * lineH;
    doc.setFont('helvetica', 'normal');
    doc.text(label, rightX, y);
    doc.text(':', rightX + rightLabelW, y);
    doc.text(val, rightX + rightLabelW + 2.5, y);
  });

  return topY + leftRows.length * lineH + 4;
}

function drawCenteredWatermark(
  doc: RaporDoc,
  input: OfficialRaporPdfInput,
  logoAsset: { dataUrl: string; format: 'PNG' | 'JPEG' } | null
) {
  if (!input.showWatermark || !logoAsset) return;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const wmSize =
    typeof input.watermarkSizeMm === 'number' && Number.isFinite(input.watermarkSizeMm)
      ? Math.max(50, Math.min(160, input.watermarkSizeMm))
      : 112;
  const wmOpacity =
    typeof input.watermarkOpacity === 'number' && Number.isFinite(input.watermarkOpacity)
      ? Math.max(0.04, Math.min(0.4, input.watermarkOpacity))
      : 0.13;
  const x = (pageWidth - wmSize) / 2;
  const y = (pageHeight - wmSize) / 2 - 4;

  try {
    doc.saveGraphicsState();
    const gStateCtor = (doc as unknown as { GState?: new (opts: { opacity: number }) => unknown }).GState;
    if (gStateCtor) {
      doc.setGState(new gStateCtor({ opacity: wmOpacity }) as never);
    }
    doc.addImage(logoAsset.dataUrl, logoAsset.format, x, y, wmSize, wmSize);
    doc.restoreGraphicsState();
  } catch {
    // Fallback without GState crash if image unsupported
  }
}

export async function exportOfficialRaporPdf(input: OfficialRaporPdfInput): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  }) as RaporDoc;

  const logoAsset = input.logoUrl ? await resolveImageDataUrlForPdf(input.logoUrl) : null;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;
  const headerLogoMm =
    input.showHeaderLogo && logoAsset
      ? Math.max(10, Math.min(28, input.headerLogoSizeMm ?? 16))
      : 0;
  const pageTopReserve = Math.max(41, headerLogoMm > 0 ? 13 + headerLogoMm + 4 : 41);

  // Draw watermark behind Page 1 before any content
  drawCenteredWatermark(doc, input, logoAsset);
  let cursorY = drawStudentIdentityHeader(doc, input, logoAsset);

  // Main Title
  const reportTitle =
    input.mode === 'tengah-semester'
      ? 'LAPORAN HASIL BELAJAR TENGAH SEMESTER'
      : 'LAPORAN HASIL BELAJAR';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 32);
  doc.text(reportTitle, pageWidth / 2, cursorY + 2, { align: 'center' });
  cursorY += 7;

  // 1. Academic Table (Kelompok A & Kelompok B)
  const academicBody: Array<Array<string | { content: string; colSpan?: number; styles?: Record<string, unknown> }>> = [];

  if (input.kelompokA.length > 0) {
    academicBody.push([
      {
        content: 'Kelompok A',
        colSpan: 4,
        styles: {
          fontStyle: 'bold',
          fillColor: [255, 255, 255],
          textColor: [15, 23, 32],
          halign: 'left',
        },
      },
    ]);
    input.kelompokA.forEach((row) => {
      academicBody.push([
        String(row.no),
        row.subjectName,
        row.score !== null ? String(row.score) : '—',
        row.description,
      ]);
    });
  }

  if (input.kelompokB.length > 0) {
    academicBody.push([
      {
        content: 'Kelompok B',
        colSpan: 4,
        styles: {
          fontStyle: 'bold',
          fillColor: [255, 255, 255],
          textColor: [15, 23, 32],
          halign: 'left',
        },
      },
    ]);
    input.kelompokB.forEach((row) => {
      academicBody.push([
        String(row.no),
        row.subjectName,
        row.score !== null ? String(row.score) : '—',
        row.description,
      ]);
    });
  }

  const watermarkPagesDone = new Set<number>([1]);
  const ensurePageDecor = () => {
    const pageNo = doc.getNumberOfPages();
    if (!watermarkPagesDone.has(pageNo)) {
      watermarkPagesDone.add(pageNo);
      drawCenteredWatermark(doc, input, logoAsset);
    }
    if (pageNo > 1) {
      drawStudentIdentityHeader(doc, input, logoAsset);
    }
  };

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX, top: pageTopReserve, bottom: 20 },
    head: [['No', 'Mata Pelajaran', 'Nilai Akhir', 'Capaian Kompetensi']],
    body: academicBody,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.3,
      cellPadding: 2.4,
      textColor: [20, 26, 34],
      lineColor: [90, 90, 90],
      lineWidth: 0.25,
      fillColor: undefined,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [248, 250, 252],
      textColor: [15, 23, 32],
      fontStyle: 'bold',
      halign: 'center',
      fontSize: 8.6,
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 40, halign: 'left' },
      2: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: contentWidth - 68, halign: 'left' },
    },
    didDrawPage: () => {
      ensurePageDecor();
    },
  });

  cursorY = (doc.lastAutoTable?.finalY ?? cursorY + 20) + 5;

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm <= pageHeight - 22) return;
    doc.addPage();
    ensurePageDecor();
    cursorY = pageTopReserve + 2;
  };

  // 2. Kokurikuler Box
  if (input.showKokurikuler && input.kokurikulerLines.length > 0) {
    ensureSpace(26);
    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, top: pageTopReserve, bottom: 20 },
      head: [['Kokurikuler']],
      body: [[input.kokurikulerLines.join('\n')]],
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8.3,
        cellPadding: 2.8,
        textColor: [20, 26, 34],
        lineColor: [90, 90, 90],
        lineWidth: 0.25,
        fillColor: undefined,
      },
      headStyles: {
        fillColor: [248, 250, 252],
        textColor: [15, 23, 32],
        fontStyle: 'bold',
        halign: 'center',
        fontSize: 8.7,
      },
      didDrawPage: () => {
        ensurePageDecor();
      },
    });
    cursorY = (doc.lastAutoTable?.finalY ?? cursorY + 20) + 5;
  }

  // 3. Ekstrakurikuler Table
  if (input.showEkskul && input.ekskulRows.length > 0) {
    ensureSpace(28);
    autoTable(doc, {
      startY: cursorY,
      margin: { left: marginX, right: marginX, top: pageTopReserve, bottom: 20 },
      head: [['No', 'Ekstrakurikuler', 'Keterangan']],
      body: input.ekskulRows.map((item, idx) => [
        String(idx + 1),
        item.name,
        item.description || '—',
      ]),
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8.2,
        cellPadding: 2.4,
        textColor: [20, 26, 34],
        lineColor: [90, 90, 90],
        lineWidth: 0.25,
        fillColor: undefined,
        valign: 'middle',
      },
      headStyles: {
        fillColor: [248, 250, 252],
        textColor: [15, 23, 32],
        fontStyle: 'bold',
        halign: 'center',
        fontSize: 8.6,
      },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 48, halign: 'left' },
        2: { cellWidth: contentWidth - 58, halign: 'left' },
      },
      didDrawPage: () => {
        ensurePageDecor();
      },
    });
    cursorY = (doc.lastAutoTable?.finalY ?? cursorY + 20) + 5;
  }

  // 4. Side-by-side Ketidakhadiran (left) & Catatan Wali Kelas (right)
  ensureSpace(34);
  const gapMm = 5;
  const attW = 54;
  const noteW = contentWidth - attW - gapMm;
  const blockTopY = cursorY;

  autoTable(doc, {
    startY: blockTopY,
    margin: { left: marginX, right: pageWidth - marginX - attW },
    head: [[{ content: 'Ketidakhadiran', colSpan: 2 }]],
    body: [
      ['Sakit', `:  ${input.attendanceSick}  hari`],
      ['Izin', `:  ${input.attendancePermit}  hari`],
      ['Tanpa Keterangan', `:  ${input.attendanceAlpha}  hari`],
    ],
    theme: 'grid',
    tableWidth: attW,
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: 2.2,
      textColor: [20, 26, 34],
      lineColor: [90, 90, 90],
      lineWidth: 0.25,
      fillColor: undefined,
    },
    headStyles: {
      fillColor: [248, 250, 252],
      textColor: [15, 23, 32],
      fontStyle: 'bold',
      halign: 'center',
      fontSize: 8.5,
    },
    columnStyles: {
      0: { cellWidth: 31 },
      1: { cellWidth: attW - 31 },
    },
  });
  const attEndY = doc.lastAutoTable?.finalY ?? blockTopY + 26;

  autoTable(doc, {
    startY: blockTopY,
    margin: { left: marginX + attW + gapMm, right: marginX },
    head: [['Catatan Wali Kelas']],
    body: [[input.teacherNote || 'Menunjukkan perkembangan belajar dan sikap yang positif selama semester ini.']],
    theme: 'grid',
    tableWidth: noteW,
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: 2.6,
      textColor: [20, 26, 34],
      lineColor: [90, 90, 90],
      lineWidth: 0.25,
      fillColor: undefined,
      minCellHeight: Math.max(20, attEndY - blockTopY - 7),
    },
    headStyles: {
      fillColor: [248, 250, 252],
      textColor: [15, 23, 32],
      fontStyle: 'bold',
      halign: 'center',
      fontSize: 8.5,
    },
  });
  const noteEndY = doc.lastAutoTable?.finalY ?? blockTopY + 26;
  cursorY = Math.max(attEndY, noteEndY) + 5;

  // 5. Tanggapan Orang Tua/Wali Murid
  ensureSpace(26);
  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    head: [['Tanggapan Orang Tua/Wali Murid']],
    body: [[input.parentResponse?.trim() ? input.parentResponse.trim() : ' ']],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.3,
      cellPadding: 2.6,
      textColor: [20, 26, 34],
      lineColor: [90, 90, 90],
      lineWidth: 0.25,
      fillColor: undefined,
      minCellHeight: 15,
    },
    headStyles: {
      fillColor: [248, 250, 252],
      textColor: [15, 23, 32],
      fontStyle: 'bold',
      halign: 'center',
      fontSize: 8.6,
    },
  });
  cursorY = (doc.lastAutoTable?.finalY ?? cursorY + 22) + 8;

  // 6. Signature Block (Orang Tua Murid left, Wali Kelas right, Kepala Sekolah centered below)
  ensureSpace(58);
  const rightSignX = pageWidth - marginX - 58;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 32);

  doc.text('Orang Tua Murid', marginX + 4, cursorY + 4.5);
  doc.text(`${input.city || 'Batu'}, ${input.printDateLabel}`, rightSignX, cursorY);
  doc.text('Wali Kelas', rightSignX, cursorY + 4.5);

  const row1SigY = cursorY + 22;
  doc.text('....................................', marginX + 4, row1SigY);
  doc.setFont('helvetica', 'bold');
  doc.text(input.teacherName, rightSignX, row1SigY);
  const wTextW = doc.getTextWidth(input.teacherName);
  doc.line(rightSignX, row1SigY + 0.8, rightSignX + wTextW, row1SigY + 0.8);
  doc.setFont('helvetica', 'normal');
  if (input.teacherNip) {
    doc.text(`NIP. ${input.teacherNip}`, rightSignX, row1SigY + 4.5);
  }

  const headTopY = row1SigY + 11;
  doc.text('Kepala Sekolah', pageWidth / 2, headTopY, { align: 'center' });
  const headNameY = headTopY + 17;
  doc.setFont('helvetica', 'bold');
  doc.text(input.principalName, pageWidth / 2, headNameY, { align: 'center' });
  const pTextW = doc.getTextWidth(input.principalName);
  doc.line(
    pageWidth / 2 - pTextW / 2,
    headNameY + 0.8,
    pageWidth / 2 + pTextW / 2,
    headNameY + 0.8
  );
  doc.setFont('helvetica', 'normal');
  if (input.principalNip) {
    doc.text(`NIP. ${input.principalNip}`, pageWidth / 2, headNameY + 4.5, { align: 'center' });
  }

  // 7. Page Footers on all pages (matches sample PDF)
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(90, 90, 90);
    doc.setLineWidth(0.25);
    const footerLineY = pageHeight - 13;
    doc.line(marginX, footerLineY, pageWidth - marginX, footerLineY);

    doc.setFont('courier', 'oblique');
    doc.setFontSize(7.8);
    doc.setTextColor(30, 41, 59);
    doc.text(
      `${input.className} | ${input.studentName.toUpperCase()} | ${input.nis || '-'}`,
      marginX,
      pageHeight - 8.5
    );
    doc.text(`Halaman   : ${p}`, pageWidth - marginX, pageHeight - 8.5, {
      align: 'right',
    });
  }

  const safeFilename = input.filename.toLowerCase().endsWith('.pdf')
    ? input.filename
    : `${input.filename}.pdf`;
  const pdfBlob = doc.output('blob');
  const blobUrl = URL.createObjectURL(pdfBlob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = safeFilename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 6000);
}
