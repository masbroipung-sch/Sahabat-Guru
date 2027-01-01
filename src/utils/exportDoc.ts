import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  Packer,
  PageNumber,
  PageOrientation,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface ExportSignatureBlock {
  leftRole: string;
  leftName: string;
  leftNip?: string;
  rightPlaceDate?: string;
  rightRole: string;
  rightName: string;
  rightNip?: string;
}

export interface ExportTable {
  caption?: string;
  headers: string[];
  rows: string[][];
  note?: string;
}

export interface ExportDocumentPayload {
  filename: string;
  title: string;
  subtitle?: string;
  orientation?: 'portrait' | 'landscape';
  kopTop?: string;
  kopSub?: string;
  logoLeftUrl?: string;
  logoRightUrl?: string;
  schoolName: string;
  schoolMeta: string;
  author: string;
  sections: Array<{ heading: string; body: string }>;
  tables?: ExportTable[];
  signature?: ExportSignatureBlock;
  regulationBasis: string[];
  requirementStatus: string;
  disclaimer?: string;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 6000);
}

function renderSignatureHtml(sig?: ExportSignatureBlock): string {
  if (!sig) return '';
  return `
  <table style="width:100%;margin-top:28px;border-collapse:collapse;font-size:10.5pt;color:#102D29;page-break-inside:avoid;">
    <tr>
      <td style="width:50%;vertical-align:top;padding-right:16px;">
        <div>Mengetahui,</div>
        <div>${escapeHtml(sig.leftRole)},</div>
        <div style="height:52px;"></div>
        <div style="font-weight:700;text-decoration:underline;">${escapeHtml(sig.leftName)}</div>
        ${sig.leftNip ? `<div style="font-size:9.5pt;">NIP ${escapeHtml(sig.leftNip)}</div>` : ''}
      </td>
      <td style="width:50%;vertical-align:top;padding-left:16px;">
        <div>${escapeHtml(sig.rightPlaceDate || 'Batu, …………………… 2026')}</div>
        <div>${escapeHtml(sig.rightRole)},</div>
        <div style="height:52px;"></div>
        <div style="font-weight:700;text-decoration:underline;">${escapeHtml(sig.rightName)}</div>
        ${sig.rightNip ? `<div style="font-size:9.5pt;">NIP ${escapeHtml(sig.rightNip)}</div>` : ''}
      </td>
    </tr>
  </table>`;
}

function renderKopHtml(payload: ExportDocumentPayload): string {
  const leftImg = payload.logoLeftUrl
    ? `<img src="${payload.logoLeftUrl}" alt="Logo Daerah" style="width:54px;height:54px;object-fit:contain;" />`
    : '';
  const rightImg = payload.logoRightUrl
    ? `<img src="${payload.logoRightUrl}" alt="Logo Sekolah" style="width:54px;height:54px;object-fit:contain;" />`
    : '';

  if (payload.kopTop || payload.kopSub || leftImg || rightImg) {
    return `
    <table style="width:100%;border-collapse:collapse;border-bottom:3px double #102D29;padding-bottom:8px;margin-bottom:14px;">
      <tr>
        <td style="width:66px;vertical-align:middle;text-align:left;padding-bottom:8px;">${leftImg}</td>
        <td style="vertical-align:middle;text-align:center;padding:0 8px 8px;">
          ${payload.kopTop ? `<div style="font-size:11pt;font-weight:700;letter-spacing:0.04em;color:#102D29;">${escapeHtml(payload.kopTop)}</div>` : ''}
          ${payload.kopSub ? `<div style="font-size:11pt;font-weight:700;letter-spacing:0.04em;color:#102D29;">${escapeHtml(payload.kopSub)}</div>` : ''}
          <div style="font-size:14pt;font-weight:800;letter-spacing:0.02em;color:#102D29;margin-top:2px;">${escapeHtml(payload.schoolName)}</div>
          <div style="font-size:9.5pt;color:#2E4540;margin-top:2px;">${escapeHtml(payload.schoolMeta)}</div>
        </td>
        <td style="width:66px;vertical-align:middle;text-align:right;padding-bottom:8px;">${rightImg}</td>
      </tr>
    </table>`;
  }
  return `
  <div style="border-bottom:2px solid #0F7682;padding-bottom:10px;margin-bottom:14px;">
    <div style="font-size:12pt;font-weight:700;color:#0F7682;text-transform:uppercase;">${escapeHtml(payload.schoolName)}</div>
    <div style="font-size:9.5pt;color:#405853;margin-top:2px;">${escapeHtml(payload.schoolMeta)}</div>
  </div>`;
}

function buildPrintableHtml(payload: ExportDocumentPayload): string {
  const isLandscape = payload.orientation === 'landscape';
  const sectionsHtml = payload.sections
    .map(
      (s) => `
      <section style="margin-bottom:14px;page-break-inside:avoid;">
        <h2 style="font-size:11.5pt;margin:0 0 5px;color:#102D29;border-bottom:1px solid #C8D6D0;padding-bottom:3px;">${escapeHtml(s.heading)}</h2>
        <div style="font-size:10.5pt;line-height:1.5;color:#1E3531;white-space:pre-line;">${escapeHtml(s.body || '—')}</div>
      </section>`
    )
    .join('\n');

  const tablesHtml = (payload.tables || [])
    .map((t) => {
      const thead = `<tr>${t.headers
        .map(
          (h) =>
            `<th style="border:1px solid #3C4F4A;background:#EEF3F0;padding:6px 7px;text-align:left;font-size:10pt;color:#102D29;font-weight:700;">${escapeHtml(h)}</th>`
        )
        .join('')}</tr>`;
      const tbody = t.rows
        .map(
          (row) =>
            `<tr style="page-break-inside:avoid;">${row
              .map(
                (cell) =>
                  `<td style="border:1px solid #3C4F4A;padding:6px 7px;vertical-align:top;font-size:10pt;line-height:1.4;color:#1A2E2A;white-space:pre-line;">${escapeHtml(cell)}</td>`
              )
              .join('')}</tr>`
        )
        .join('');
      return `
      <div style="margin:12px 0;">
        ${t.caption ? `<div style="font-size:11pt;font-weight:700;color:#102D29;margin-bottom:5px;">${escapeHtml(t.caption)}</div>` : ''}
        <table style="width:100%;border-collapse:collapse;table-layout:auto;">
          <thead style="display:table-header-group;">${thead}</thead>
          <tbody>${tbody}</tbody>
        </table>
        ${t.note ? `<div style="font-size:9pt;color:#405853;margin-top:5px;font-style:italic;">${escapeHtml(t.note)}</div>` : ''}
      </div>`;
    })
    .join('\n');

  const regListHtml = payload.regulationBasis
    .map((r) => `<li>${escapeHtml(r)}</li>`)
    .join('');

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(payload.title)}</title>
  <style>
    @page { size: A4 ${isLandscape ? 'landscape' : 'portrait'}; margin: 15mm 14mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #102D29; margin: 0; font-size: 10.5pt; line-height: 1.45; }
    .doc-shell { max-width: ${isLandscape ? '1060px' : '780px'}; margin: 0 auto; padding: 14px; }
    .footer-note { margin-top: 20px; padding: 9px 12px; background: #F4F7F5; border: 1px solid #CFDAD5; font-size: 9pt; color: #3D544F; page-break-inside: avoid; }
    @media print { .doc-shell { max-width: none; padding: 0; } }
  </style>
</head>
<body>
  <div class="doc-shell">
    ${renderKopHtml(payload)}
    <div style="text-align:center;margin-bottom:12px;">
      <h1 style="font-size:13.5pt;margin:0 0 3px;color:#102D29;text-transform:uppercase;letter-spacing:0.015em;">${escapeHtml(payload.title)}</h1>
      ${payload.subtitle ? `<p style="margin:0;font-size:10.5pt;font-weight:700;color:#2E4540;">${escapeHtml(payload.subtitle)}</p>` : ''}
    </div>
    <p style="margin:0 0 10px;font-size:10pt;color:#2E4540;"><strong>Nama Guru / Penyusun:</strong> ${escapeHtml(payload.author)}</p>
    ${sectionsHtml}
    ${tablesHtml}
    ${renderSignatureHtml(payload.signature)}
    <div class="footer-note">
      <p style="margin:0 0 3px;"><strong>Status Format:</strong> ${escapeHtml(payload.requirementStatus)}</p>
      <p style="margin:0 0 2px;"><strong>Rujukan Regulasi:</strong></p>
      <ul style="margin:2px 0 4px 16px;padding:0;">${regListHtml || '<li>Periksa Pusat Regulasi.</li>'}</ul>
      <p style="margin:0;font-style:italic;">${escapeHtml(
        payload.disclaimer ||
          'Dokumen wajib ditinjau dan disetujui guru/kepala sekolah sesuai kebijakan satuan pendidikan.'
      )}</p>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Download standalone printable HTML (legacy fallback).
 */
export function exportStructuredHtmlDocument(payload: ExportDocumentPayload): void {
  const html = buildPrintableHtml(payload);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  triggerBlobDownload(
    blob,
    payload.filename.endsWith('.html') ? payload.filename : `${payload.filename}.html`
  );
}

function pdfSafe(raw: string): string {
  return (raw || '')
    .replace(/\u2192/g, '->')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u00D7/g, 'x')
    .replace(/\u00B7/g, '·');
}

/**
 * Generate and download a real A4 PDF file directly using jsPDF + jspdf-autotable.
 * Works reliably inside sandboxed WebViews and iframes without relying on window.print().
 */
export function printStructuredPdfDocument(payload: ExportDocumentPayload): void {
  const isLandscape = payload.orientation === 'landscape';
  const doc = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const margin = 14;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const usableW = pageWidth - margin * 2;
  let y = 14;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - 16) {
      doc.addPage();
      y = 15;
    }
  };

  // Kop Surat
  doc.setTextColor(16, 45, 41);
  if (payload.kopTop) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(pdfSafe(payload.kopTop), pageWidth / 2, y, { align: 'center' });
    y += 4.5;
  }
  if (payload.kopSub) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.text(pdfSafe(payload.kopSub), pageWidth / 2, y, { align: 'center' });
    y += 4.8;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(pdfSafe(payload.schoolName.toUpperCase()), pageWidth / 2, y, { align: 'center' });
  y += 4.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(46, 69, 64);
  const metaLines = doc.splitTextToSize(pdfSafe(payload.schoolMeta), usableW) as string[];
  doc.text(metaLines, pageWidth / 2, y, { align: 'center' });
  y += metaLines.length * 3.8 + 1.5;

  // Double kop border
  doc.setDrawColor(16, 45, 41);
  doc.setLineWidth(0.7);
  doc.line(margin, y, pageWidth - margin, y);
  doc.setLineWidth(0.25);
  doc.line(margin, y + 1.1, pageWidth - margin, y + 1.1);
  y += 6.5;

  // Document Title & Subtitle
  doc.setTextColor(16, 45, 41);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  const titleLines = doc.splitTextToSize(pdfSafe(payload.title.toUpperCase()), usableW) as string[];
  doc.text(titleLines, pageWidth / 2, y, { align: 'center' });
  y += titleLines.length * 5 + 1;

  if (payload.subtitle) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(46, 69, 64);
    const subLines = doc.splitTextToSize(pdfSafe(payload.subtitle), usableW) as string[];
    doc.text(subLines, pageWidth / 2, y, { align: 'center' });
    y += subLines.length * 4.2 + 2;
  }

  // Author
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(16, 45, 41);
  doc.text('Nama Guru / Penyusun:', margin, y);
  const labelW = doc.getTextWidth('Nama Guru / Penyusun: ');
  doc.setFont('helvetica', 'normal');
  doc.text(pdfSafe(payload.author), margin + labelW, y);
  y += 6;

  // Text Sections
  for (const s of payload.sections) {
    ensureSpace(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(16, 45, 41);
    doc.text(pdfSafe(s.heading), margin, y);
    y += 1.6;
    doc.setDrawColor(200, 214, 208);
    doc.setLineWidth(0.3);
    doc.line(margin, y, pageWidth - margin, y);
    y += 4.2;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 53, 49);
    const paragraphs = pdfSafe(s.body || '-').split('\n');
    for (const para of paragraphs) {
      const wrapped = doc.splitTextToSize(para || ' ', usableW) as string[];
      for (const line of wrapped) {
        ensureSpace(4.6);
        doc.text(line, margin, y);
        y += 4.3;
      }
    }
    y += 2.5;
  }

  // Tables
  for (const t of payload.tables || []) {
    ensureSpace(18);
    if (t.caption) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(16, 45, 41);
      doc.text(pdfSafe(t.caption), margin, y);
      y += 3.5;
    }

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [t.headers.map((h) => pdfSafe(h))],
      body: t.rows.map((row) => row.map((cell) => pdfSafe(cell || '-'))),
      theme: 'grid',
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        cellPadding: 2.2,
        textColor: [26, 46, 42],
        lineColor: [60, 79, 74],
        lineWidth: 0.22,
        valign: 'top',
        overflow: 'linebreak',
      },
      headStyles: {
        fillColor: [238, 243, 240],
        textColor: [16, 45, 41],
        fontStyle: 'bold',
      },
    });

    const finalY =
      (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 10;
    y = finalY + 4;

    if (t.note) {
      ensureSpace(6);
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.2);
      doc.setTextColor(64, 88, 83);
      const noteLines = doc.splitTextToSize(pdfSafe(t.note), usableW) as string[];
      doc.text(noteLines, margin, y);
      y += noteLines.length * 3.8 + 2;
    }
  }

  // Signature block
  if (payload.signature) {
    ensureSpace(34);
    y += 4;
    const sig = payload.signature;
    const rightX = pageWidth / 2 + 8;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(16, 45, 41);

    doc.text('Mengetahui,', margin, y);
    doc.text(pdfSafe(sig.rightPlaceDate || 'Batu, 2026'), rightX, y);
    y += 4.5;

    doc.text(pdfSafe(`${sig.leftRole},`), margin, y);
    doc.text(pdfSafe(`${sig.rightRole},`), rightX, y);
    y += 16;

    doc.setFont('helvetica', 'bold');
    doc.text(pdfSafe(sig.leftName), margin, y);
    doc.text(pdfSafe(sig.rightName), rightX, y);
    const leftNameW = doc.getTextWidth(pdfSafe(sig.leftName));
    const rightNameW = doc.getTextWidth(pdfSafe(sig.rightName));
    doc.setDrawColor(16, 45, 41);
    doc.setLineWidth(0.25);
    doc.line(margin, y + 0.8, margin + leftNameW, y + 0.8);
    doc.line(rightX, y + 0.8, rightX + rightNameW, y + 0.8);
    y += 4.2;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    if (sig.leftNip) doc.text(pdfSafe(`NIP ${sig.leftNip}`), margin, y);
    if (sig.rightNip) doc.text(pdfSafe(`NIP ${sig.rightNip}`), rightX, y);
    y += 6;
  }

  // Footer regulatory note
  ensureSpace(22);
  doc.setDrawColor(207, 218, 213);
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageWidth - margin, y);
  y += 4;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(61, 84, 79);
  const statusLines = doc.splitTextToSize(
    pdfSafe(`Status Format: ${payload.requirementStatus}`),
    usableW
  ) as string[];
  doc.text(statusLines, margin, y);
  y += statusLines.length * 3.5 + 1;

  doc.setFont('helvetica', 'normal');
  for (const reg of payload.regulationBasis) {
    ensureSpace(4);
    const regLines = doc.splitTextToSize(pdfSafe(`- ${reg}`), usableW) as string[];
    doc.text(regLines, margin, y);
    y += regLines.length * 3.4;
  }

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(92, 115, 110);
    doc.text(`Halaman ${i} / ${totalPages}`, pageWidth - margin, pageHeight - 8, {
      align: 'right',
    });
  }

  const safeName = payload.filename.replace(/\.(html|docx|pdf)$/i, '');
  const pdfBlob = doc.output('blob');
  triggerBlobDownload(pdfBlob, `${safeName}.pdf`);
}

function makeBorder(color = '3C4F4A', size = 4) {
  return {
    top: { style: BorderStyle.SINGLE, size, color },
    bottom: { style: BorderStyle.SINGLE, size, color },
    left: { style: BorderStyle.SINGLE, size, color },
    right: { style: BorderStyle.SINGLE, size, color },
  };
}

function textToParagraphs(
  text: string,
  opts: { size?: number; bold?: boolean; italics?: boolean; color?: string; after?: number } = {}
): Paragraph[] {
  const lines = (text || '—').split('\n');
  return lines.map(
    (line) =>
      new Paragraph({
        spacing: { after: opts.after ?? 40 },
        children: [
          new TextRun({
            text: line || ' ',
            font: 'Arial',
            size: opts.size ?? 20, // 20 half-points = 10pt
            bold: opts.bold,
            italics: opts.italics,
            color: opts.color ?? '102D29',
          }),
        ],
      })
  );
}

/**
 * Generate a real A4 Microsoft Word (.docx) file using the `docx` library.
 */
export async function exportStructuredDocxDocument(
  payload: ExportDocumentPayload
): Promise<void> {
  const isLandscape = payload.orientation === 'landscape';
  const children: Array<Paragraph | Table> = [];

  // Kop Surat
  if (payload.kopTop) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 20 },
        children: [
          new TextRun({
            text: payload.kopTop,
            font: 'Arial',
            size: 22,
            bold: true,
            color: '102D29',
          }),
        ],
      })
    );
  }
  if (payload.kopSub) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 20 },
        children: [
          new TextRun({
            text: payload.kopSub,
            font: 'Arial',
            size: 22,
            bold: true,
            color: '102D29',
          }),
        ],
      })
    );
  }
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 40 },
      children: [
        new TextRun({
          text: payload.schoolName.toUpperCase(),
          font: 'Arial',
          size: 26,
          bold: true,
          color: '102D29',
        }),
      ],
    })
  );
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 180 },
      border: {
        bottom: {
          style: BorderStyle.DOUBLE,
          size: 12,
          color: '102D29',
          space: 6,
        },
      },
      children: [
        new TextRun({
          text: payload.schoolMeta,
          font: 'Arial',
          size: 18,
          color: '334E49',
        }),
      ],
    })
  );

  // Title & Subtitle
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 120, after: 40 },
      children: [
        new TextRun({
          text: payload.title.toUpperCase(),
          font: 'Arial',
          size: 26,
          bold: true,
          color: '102D29',
        }),
      ],
    })
  );
  if (payload.subtitle) {
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 160 },
        children: [
          new TextRun({
            text: payload.subtitle,
            font: 'Arial',
            size: 21,
            bold: true,
            color: '2E4540',
          }),
        ],
      })
    );
  }

  // Author
  children.push(
    new Paragraph({
      spacing: { after: 140 },
      children: [
        new TextRun({
          text: 'Nama Guru / Penyusun: ',
          font: 'Arial',
          size: 20,
          bold: true,
          color: '102D29',
        }),
        new TextRun({
          text: payload.author,
          font: 'Arial',
          size: 20,
          color: '102D29',
        }),
      ],
    })
  );

  // Text Sections
  for (const s of payload.sections) {
    children.push(
      new Paragraph({
        spacing: { before: 160, after: 60 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 4, color: 'C8D6D0', space: 3 },
        },
        children: [
          new TextRun({
            text: s.heading,
            font: 'Arial',
            size: 22,
            bold: true,
            color: '102D29',
          }),
        ],
      })
    );
    children.push(...textToParagraphs(s.body, { size: 20, color: '1E3531', after: 40 }));
  }

  // Tables (with repeating header rows)
  for (const t of payload.tables || []) {
    if (t.caption) {
      children.push(
        new Paragraph({
          spacing: { before: 180, after: 60 },
          children: [
            new TextRun({
              text: t.caption,
              font: 'Arial',
              size: 21,
              bold: true,
              color: '102D29',
            }),
          ],
        })
      );
    }

    const colCount = Math.max(1, t.headers.length);
    const cellPct = Math.floor(100 / colCount);

    const headerRow = new TableRow({
      tableHeader: true,
      children: t.headers.map(
        (h) =>
          new TableCell({
            width: { size: cellPct, type: WidthType.PERCENTAGE },
            shading: { fill: 'EEF3F0' },
            borders: makeBorder(),
            margins: { top: 90, bottom: 90, left: 100, right: 100 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: h,
                    font: 'Arial',
                    size: 19,
                    bold: true,
                    color: '102D29',
                  }),
                ],
              }),
            ],
          })
      ),
    });

    const bodyRows = t.rows.map(
      (row) =>
        new TableRow({
          cantSplit: true,
          children: row.map(
            (cell) =>
              new TableCell({
                width: { size: cellPct, type: WidthType.PERCENTAGE },
                borders: makeBorder(),
                margins: { top: 80, bottom: 80, left: 100, right: 100 },
                children: textToParagraphs(cell, { size: 19, color: '1A2E2A', after: 20 }),
              })
          ),
        })
    );

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [headerRow, ...bodyRows],
      })
    );

    if (t.note) {
      children.push(
        new Paragraph({
          spacing: { before: 60, after: 100 },
          children: [
            new TextRun({
              text: t.note,
              font: 'Arial',
              size: 18,
              italics: true,
              color: '405853',
            }),
          ],
        })
      );
    }
  }

  // Signature block (borderless 2-column table)
  if (payload.signature) {
    const sig = payload.signature;
    const noBorder = {
      top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    };
    children.push(new Paragraph({ spacing: { before: 260 }, children: [] }));
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
          insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
        },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                borders: noBorder,
                children: [
                  new Paragraph({
                    children: [new TextRun({ text: 'Mengetahui,', font: 'Arial', size: 20 })],
                  }),
                  new Paragraph({
                    spacing: { after: 680 },
                    children: [
                      new TextRun({ text: `${sig.leftRole},`, font: 'Arial', size: 20 }),
                    ],
                  }),
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: sig.leftName,
                        font: 'Arial',
                        size: 20,
                        bold: true,
                        underline: {},
                      }),
                    ],
                  }),
                  ...(sig.leftNip
                    ? [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: `NIP ${sig.leftNip}`,
                              font: 'Arial',
                              size: 18,
                            }),
                          ],
                        }),
                      ]
                    : []),
                ],
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                borders: noBorder,
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: sig.rightPlaceDate || 'Batu, …………………… 2026',
                        font: 'Arial',
                        size: 20,
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { after: 680 },
                    children: [
                      new TextRun({ text: `${sig.rightRole},`, font: 'Arial', size: 20 }),
                    ],
                  }),
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: sig.rightName,
                        font: 'Arial',
                        size: 20,
                        bold: true,
                        underline: {},
                      }),
                    ],
                  }),
                  ...(sig.rightNip
                    ? [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: `NIP ${sig.rightNip}`,
                              font: 'Arial',
                              size: 18,
                            }),
                          ],
                        }),
                      ]
                    : []),
                ],
              }),
            ],
          }),
        ],
      })
    );
  }

  // Regulation note box
  children.push(
    new Paragraph({
      spacing: { before: 240, after: 40 },
      border: {
        top: { style: BorderStyle.SINGLE, size: 4, color: 'CFDAD5', space: 4 },
      },
      children: [
        new TextRun({
          text: `Status Format: ${payload.requirementStatus}`,
          font: 'Arial',
          size: 17,
          bold: true,
          color: '3D544F',
        }),
      ],
    })
  );
  for (const r of payload.regulationBasis) {
    children.push(
      new Paragraph({
        spacing: { after: 20 },
        children: [
          new TextRun({
            text: `• ${r}`,
            font: 'Arial',
            size: 17,
            color: '3D544F',
          }),
        ],
      })
    );
  }
  children.push(
    new Paragraph({
      spacing: { before: 40 },
      children: [
        new TextRun({
          text:
            payload.disclaimer ||
            'Dokumen wajib ditinjau dan disetujui guru/kepala sekolah sesuai kebijakan satuan pendidikan.',
          font: 'Arial',
          size: 17,
          italics: true,
          color: '4A625D',
        }),
      ],
    })
  );

  // A4 dimensions in twips (1 mm = 56.6929 twips): 210mm = 11906, 297mm = 16838
  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: 11906,
              height: 16838,
              orientation: isLandscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
            },
            margin: {
              top: 850,
              bottom: 850,
              left: 850,
              right: 850,
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({ text: 'Halaman ', font: 'Arial', size: 16, color: '5C736E' }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    font: 'Arial',
                    size: 16,
                    color: '5C736E',
                  }),
                  new TextRun({ text: ' dari ', font: 'Arial', size: 16, color: '5C736E' }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    font: 'Arial',
                    size: 16,
                    color: '5C736E',
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeName = payload.filename.replace(/\.(html|docx|pdf)$/i, '');
  triggerBlobDownload(blob, `${safeName}.docx`);
}
