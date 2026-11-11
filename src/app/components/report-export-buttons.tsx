"use client";

import { FileSpreadsheet, FileText, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { downloadCsv, downloadPdf, type ReportExport } from "@/lib/report-export";

/** CSV and PDF download buttons. `getReport` builds the export from what the page currently shows. */
export default function ReportExportButtons({ getReport, disabled }: { getReport: () => ReportExport; disabled?: boolean }) {
  const [busy, setBusy] = useState<"" | "csv" | "pdf">("");
  const [error, setError] = useState("");

  async function run(kind: "csv" | "pdf") {
    setBusy(kind);
    setError("");
    try {
      const report = getReport();
      if (kind === "csv") downloadCsv(report);
      else await downloadPdf(report);
    } catch {
      setError("Could not create the file. Please try again.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="report-export-actions">
      <button className="secondary-button report-export-button" type="button" onClick={() => run("csv")} disabled={disabled || busy !== ""}>
        {busy === "csv" ? <LoaderCircle className="icon logout-spinner" aria-hidden /> : <FileSpreadsheet className="icon" aria-hidden />} CSV
      </button>
      <button className="primary-button report-export-button" type="button" onClick={() => run("pdf")} disabled={disabled || busy !== ""}>
        {busy === "pdf" ? <LoaderCircle className="icon logout-spinner" aria-hidden /> : <FileText className="icon" aria-hidden />} PDF
      </button>
      {error && <span className="report-export-error" role="alert">{error}</span>}
    </div>
  );
}
