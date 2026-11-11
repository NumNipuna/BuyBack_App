// Branding printed on every exported report. Change the names here.
export const REPORT_BRANDING = {
  company: "Imo Chicken & Agro (Pvt) Ltd",
  copyright: "Copyright © 2026 | MIS Department | All Rights Reserved",
  department: "Extension Department",
  portal: "Operations Portal",
  logoUrl: "/logo.png",
};

export type ExportCell = string | number;
export type PdfCell = ExportCell | { content: ExportCell; rowSpan?: number };

export type ReportExport = {
  /** Shown as the PDF title, e.g. "Batch & Catching Report". */
  title: string;
  subtitle?: string;
  /** Used for the file name, e.g. "batch-catching-report". */
  fileBase: string;
  columns: { header: string; numeric?: boolean }[];
  /** Flat rows: used for the CSV and, unless pdfRows is given, for the PDF. */
  rows: ExportCell[][];
  /** Optional PDF rows that merge cells with rowSpan (CSV always repeats the values). */
  pdfRows?: PdfCell[][];
  /** Filters in effect, printed under the title, e.g. ["Search: abc", "Input date from: 01.10.2026"]. */
  filters: string[];
  landscape?: boolean;
};

function stamp(date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function csvCell(value: ExportCell) {
  const text = String(value ?? "");
  // Quote values with separators, quotes or line breaks; neutralise spreadsheet formulas.
  const safe = /^[=+\-@]/.test(text) && Number.isNaN(Number(text)) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function downloadCsv(report: ReportExport) {
  const lines = [report.columns.map((column) => csvCell(column.header)).join(","), ...report.rows.map((row) => row.map(csvCell).join(","))];
  // The BOM makes Excel open UTF-8 files correctly.
  saveBlob(new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" }), `${report.fileBase}-${stamp()}.csv`);
}

type LogoImage = { data: string; pad: number };

/**
 * Loads the logo and bakes a soft white glow that follows the logo's own outline
 * (like the sidebar logo). `pad` is the transparent margin added around it, in pixels.
 */
async function loadLogo(): Promise<LogoImage | null> {
  try {
    const response = await fetch(REPORT_BRANDING.logoUrl);
    if (!response.ok) return null;
    const bitmap = await createImageBitmap(await response.blob());
    const pad = 70;
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width + pad * 2;
    canvas.height = bitmap.height + pad * 2;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    // The logo file has faint, nearly transparent pixels around it; drop them so the halo follows only the real shape.
    const shape = document.createElement("canvas");
    shape.width = bitmap.width;
    shape.height = bitmap.height;
    const shapeCtx = shape.getContext("2d");
    if (!shapeCtx) return null;
    shapeCtx.drawImage(bitmap, 0, 0);
    const pixels = shapeCtx.getImageData(0, 0, shape.width, shape.height);
    for (let i = 3; i < pixels.data.length; i += 4) pixels.data[i] = pixels.data[i] < 100 ? 0 : 255;
    shapeCtx.putImageData(pixels, 0, 0);
    // Each pass adds a white halo (the shadow of the logo shape); stacking passes makes it stronger near the edge.
    ctx.shadowColor = "rgba(255, 255, 255, 0.5)";
    for (const blur of [40, 24]) {
      ctx.shadowBlur = blur;
      ctx.drawImage(shape, pad, pad);
    }
    ctx.shadowColor = "transparent";
    ctx.shadowBlur = 0;
    ctx.drawImage(bitmap, pad, pad);
    return { data: canvas.toDataURL("image/png"), pad };
  } catch {
    return null;
  }
}

export async function createPdf(report: ReportExport, logoOverride?: string | null) {
  const logoSource: Promise<LogoImage | null> = logoOverride === undefined ? loadLogo() : Promise.resolve(logoOverride ? { data: logoOverride, pad: 0 } : null);
  const [{ jsPDF }, { default: autoTable }, logo] = await Promise.all([import("jspdf"), import("jspdf-autotable"), logoSource]);
  const doc = new jsPDF({ orientation: report.landscape ? "landscape" : "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 12;
  const navy: [number, number, number] = [0, 36, 94];
  const gold: [number, number, number] = [222, 156, 64];
  const ink: [number, number, number] = [26, 38, 61];
  const muted: [number, number, number] = [100, 116, 139];
  const generated = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date());

  // Header band: logo, company, department.
  const bandHeight = 30;
  doc.setFillColor(...navy);
  doc.rect(0, 0, pageWidth, bandHeight, "F");
  doc.setFillColor(...gold);
  doc.rect(0, bandHeight, pageWidth, 1.2, "F");
  const logoBox = { x: margin, y: 7, w: 23, h: 16 };
  if (logo) {
    const props = doc.getImageProperties(logo.data);
    // Size by the logo itself; the glow margin sticks out around it.
    const contentW = props.width - logo.pad * 2;
    const contentH = props.height - logo.pad * 2;
    const scale = Math.min(logoBox.w / contentW, logoBox.h / contentH);
    const w = props.width * scale;
    const h = props.height * scale;
    doc.addImage(logo.data, "PNG", logoBox.x + logoBox.w / 2 - w / 2, logoBox.y + logoBox.h / 2 - h / 2, w, h);
  }
  const textX = logoBox.x + logoBox.w + 6;
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(REPORT_BRANDING.company, textX, 13);
  doc.setFontSize(10.5);
  doc.setTextColor(...gold);
  doc.text(`${REPORT_BRANDING.department.toUpperCase()}  |  ${REPORT_BRANDING.portal.toUpperCase()}`, textX, 20);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(214, 224, 242);
  doc.text(`Generated ${generated}`, pageWidth - margin, 13, { align: "right" });

  // Report title and details.
  let y = bandHeight + 11;
  doc.setTextColor(...navy);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text(report.title, margin, y);
  y += 6;
  if (report.subtitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...muted);
    const lines = doc.splitTextToSize(report.subtitle, pageWidth - margin * 2) as string[];
    doc.text(lines, margin, y);
    y += lines.length * 4.2;
  }
  y += 2;
  const details = [`Records: ${report.rows.length.toLocaleString("en-US")}`, ...(report.filters.length ? report.filters : ["Filters: none (all records)"])];
  doc.setFontSize(8.5);
  const detailLines = doc.splitTextToSize(details.join("   |   "), pageWidth - margin * 2 - 8) as string[];
  const boxHeight = detailLines.length * 4.2 + 5;
  doc.setFillColor(238, 243, 250);
  doc.setDrawColor(207, 218, 235);
  doc.roundedRect(margin, y, pageWidth - margin * 2, boxHeight, 2, 2, "FD");
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...ink);
  doc.text(detailLines, margin + 4, y + 5.2);
  y += boxHeight + 5;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, top: 14, bottom: 14 },
    head: [report.columns.map((column) => column.header)],
    body: (report.pdfRows ?? report.rows) as never,
    theme: "grid",
    styles: { font: "helvetica", fontSize: 8, cellPadding: 2, textColor: ink, lineColor: [221, 228, 240], lineWidth: 0.2, valign: "middle" },
    headStyles: { fillColor: navy, textColor: [255, 255, 255], fontStyle: "bold", halign: "left", lineColor: navy },
    alternateRowStyles: { fillColor: [247, 250, 253] },
    columnStyles: Object.fromEntries(report.columns.map((column, index) => [index, column.numeric ? { halign: "right" } : { halign: "left" }])),
    didParseCell: (data) => {
      if (data.section === "head" && report.columns[data.column.index]?.numeric) data.cell.styles.halign = "right";
    },
  });

  // Footer on every page.
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setDrawColor(207, 218, 235);
    doc.line(margin, pageHeight - 10, pageWidth - margin, pageHeight - 10);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...muted);
    doc.text(report.title, margin, pageHeight - 5.5);
    doc.text(REPORT_BRANDING.copyright, pageWidth / 2, pageHeight - 5.5, { align: "center" });
    doc.text(`Page ${page} of ${pages}`, pageWidth - margin, pageHeight - 5.5, { align: "right" });
  }

  return doc;
}

export async function downloadPdf(report: ReportExport) {
  const doc = await createPdf(report);
  doc.save(`${report.fileBase}-${stamp()}.pdf`);
}
