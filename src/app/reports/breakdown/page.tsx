"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, BarChart3, CalendarDays, Search } from "lucide-react";
import AppSidebar from "../../components/app-sidebar";
import { ThemeSwitcher } from "../../components/theme-provider";
import LogoutButton from "../../components/logout-button";
import AnimatedNumber from "../../components/animated-number";
import ReportSkeleton from "../../components/report-skeleton";
import ReportExportButtons from "../../components/report-export-buttons";
import CopyrightFooter from "../../components/copyright-footer";
import type { PdfCell, ReportExport } from "@/lib/report-export";

type BreakdownReportRow = {
  batch: { id: string; inputDate: string; farmerName: string; batchNumber: string; brand: string; inputChicks: number | null };
  breakdownRows: {
    date: string;
    type: string;
    farmerName: string;
    customerName: string;
    billNo: string;
    disableNob: number;
    disableWeight: number;
    disablePrice: number;
    healthyNob: number;
    healthyWeight: number;
    healthyAverageWeight: number;
    healthyPrice: number;
    healthyAmount: number;
    totalNob: number;
  }[];
};

function dateLabel(value?: string) {
  if (!value) return "—";
  const [year, month, day] = value.slice(0, 10).split("-");
  return year && month && day ? `${day}.${month}.${year}` : "—";
}

function numberLabel(value?: number | null, digits = 3) {
  if (value === undefined || value === null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(value);
}

function reportRowKey(row: BreakdownReportRow, index: number) {
  const id = String(row.batch.id ?? "").trim();
  return id && id !== "null" ? id : `${row.batch.inputDate}-${String(row.batch.batchNumber ?? "")}-${index}`;
}

export default function CatchingBreakdownReportPage() {
  const [reports, setReports] = useState<BreakdownReportRow[]>([]);
  const [inputDateFrom, setInputDateFrom] = useState("");
  const [inputDateTo, setInputDateTo] = useState("");
  const [search, setSearch] = useState("");
  const [showOnlyMatched, setShowOnlyMatched] = useState(false);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/reports/verified-breakdown", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load the catching breakdown report.");
        if (active) setReports(Array.isArray(result.reports) ? result.reports as BreakdownReportRow[] : []);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load the catching breakdown report.");
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const visibleReports = useMemo(() => {
    const query = search.trim().toLocaleUpperCase("en-US");
  return reports
      .filter((row) => !inputDateFrom || row.batch.inputDate >= inputDateFrom)
      .filter((row) => !inputDateTo || row.batch.inputDate <= inputDateTo)
      .filter((row) => !showOnlyMatched || row.breakdownRows.length > 0)
      .filter((row) => !query || [row.batch.farmerName, row.batch.batchNumber, row.batch.brand, ...row.breakdownRows.flatMap((detail) => [detail.farmerName, detail.customerName, detail.billNo])]
        .some((value) => String(value ?? "").toLocaleUpperCase("en-US").includes(query)))
      .sort((a, b) => b.batch.inputDate.localeCompare(a.batch.inputDate)
        || String(a.batch.batchNumber ?? "").localeCompare(String(b.batch.batchNumber ?? ""), "en-US", { numeric: true }));
  }, [reports, inputDateFrom, inputDateTo, search, showOnlyMatched]);

  const matchedCount = visibleReports.filter((row) => row.breakdownRows.length > 0).length;

  function buildReport(): ReportExport {
    const rows: (string | number)[][] = [];
    const pdfRows: PdfCell[][] = [];
    for (const row of visibleReports) {
      const details = row.breakdownRows.length ? row.breakdownRows : [null];
      const batchCells = [dateLabel(row.batch.inputDate), String(row.batch.batchNumber ?? ""), numberLabel(row.batch.inputChicks, 0), row.batch.farmerName ?? ""];
      details.forEach((detail, index) => {
        const detailCells = [detail ? dateLabel(detail.date) : "—", detail?.billNo || "—", detail?.customerName || "—", detail ? numberLabel(detail.totalNob, 0) : "—"];
        rows.push([...batchCells, ...detailCells]);
        // In the PDF the batch cells are merged across that batch's breakdown rows.
        pdfRows.push([...(index === 0 ? batchCells.map((content) => ({ content, rowSpan: details.length })) : []), ...detailCells]);
      });
    }
    return {
      title: "Input vs Catching Breakdown",
      subtitle: "Input birds compared with the collected bird breakdown for each batch.",
      fileBase: "input-vs-catching-breakdown",
      landscape: true,
      filters: [
        search.trim() && `Search: ${search.trim()}`,
        inputDateFrom && `Input date from: ${dateLabel(inputDateFrom)}`,
        inputDateTo && `Input date to: ${dateLabel(inputDateTo)}`,
        showOnlyMatched && "Only batches with breakdown",
        `Matched / input batches: ${matchedCount}/${visibleReports.length}`,
      ].filter(Boolean) as string[],
      columns: [{ header: "Input Date" }, { header: "Batch No" }, { header: "Input Birds", numeric: true }, { header: "Farmer" }, { header: "Breakdown Date" }, { header: "Bill No" }, { header: "Customer Name" }, { header: "Total NOB", numeric: true }],
      rows,
      pdfRows,
    };
  }

  return (
    <div className="app-shell">
      <AppSidebar />
      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-separator">/</span><strong>Input vs Catching Breakdown</strong></div>
          <div className="topbar-actions"><ThemeSwitcher /><div className="user-chip"><div className="user-avatar">U</div><span>Extension Department</span></div><LogoutButton /></div>
        </header>

        <div className="page-content report-page-content">
          <div className="page-heading-row">
            <div>
              <div className="eyebrow">REPORTS / BIRD RECONCILIATION</div>
              <h1>Input vs Catching Breakdown</h1>
              <p className="page-subtitle">Compare input birds with the collected bird breakdown for each batch.</p>
            </div>
            <div className="report-heading-side">
              <ReportExportButtons disabled={isLoading || visibleReports.length === 0} getReport={buildReport} />
              <div className="step-pill"><BarChart3 className="icon" aria-hidden /> BIRD COMPARISON</div>
            </div>
          </div>

          <section className="report-toolbar breakdown-report-toolbar" aria-label="Input and catching breakdown report filters">
            <label className="field-group report-search" htmlFor="breakdown-report-search">
              <span className="field-label">Search farmer, batch or brand</span>
              <span className="report-search-control"><Search className="icon" aria-hidden /><input id="breakdown-report-search" type="search" placeholder="Type to search" value={search} onChange={(event) => setSearch(event.target.value)} /></span>
            </label>
            <label className="field-group" htmlFor="breakdown-date-from">
              <span className="field-label"><CalendarDays className="icon" aria-hidden /> Input date from</span>
              <input id="breakdown-date-from" type="date" value={inputDateFrom} max={inputDateTo || undefined} onChange={(event) => setInputDateFrom(event.target.value)} />
            </label>
            <label className="field-group" htmlFor="breakdown-date-to">
              <span className="field-label"><CalendarDays className="icon" aria-hidden /> Input date to</span>
              <input id="breakdown-date-to" type="date" value={inputDateTo} min={inputDateFrom || undefined} onChange={(event) => setInputDateTo(event.target.value)} />
            </label>
            <label className="breakdown-matched-toggle">
              <input type="checkbox" checked={showOnlyMatched} onChange={(event) => setShowOnlyMatched(event.target.checked)} />
              <span>Only batches with breakdown</span>
            </label>
            <div className="report-count"><strong><AnimatedNumber value={matchedCount} duration={700} delay={300} render={(n) => String(Math.round(n))} />/{visibleReports.length}</strong><span>MATCHED / INPUT</span></div>
          </section>

          <div className="report-caption-row">
            <p>Input details are grouped by batch. Each catching breakdown row is shown separately with its own values.</p>
            {error && <div className="report-error" role="alert"><AlertCircle className="icon" aria-hidden />{error}</div>}
          </div>

          <section className="report-table-shell breakdown-report-shell" aria-label="Input birds compared with catching breakdown">
            {isLoading ? (
              <ReportSkeleton />
            ) : !error && visibleReports.length === 0 ? (
              <div className="report-state"><strong>No batch records found</strong><span>Try changing the date range or search term.</span></div>
            ) : (
              <div className="report-table-scroll breakdown-report-scroll" role="region" aria-label="Scrollable Input vs Catching Breakdown rows" tabIndex={0}>
                <table className="report-table breakdown-report-table">
                  <thead><tr>
                    <th scope="col">Input Date</th>
                    <th scope="col">Batch No</th>
                    <th scope="col" className="numeric">Input Birds</th>
                    <th scope="col">Farmer</th>
                    <th scope="col">Breakdown Date</th>
                    <th scope="col">Bill No</th>
                    <th scope="col">Customer Name</th>
                    <th scope="col" className="numeric">Total NOB</th>
                  </tr></thead>
                  <tbody>
                    {visibleReports.map((row, index) => {
                      const detailRows = row.breakdownRows.length ? row.breakdownRows : [null];
                      return detailRows.map((detail, detailIndex) => {
                        const key = `${reportRowKey(row, index)}:${detail?.billNo || detail?.date || "no-breakdown"}:${detailIndex}`;
                        const rowSpan = detailRows.length;
                        return (
                          <tr key={key}>
                            {detailIndex === 0 && <>
                              <td className="date-cell" rowSpan={rowSpan}>{dateLabel(row.batch.inputDate)}</td>
                              <td className="batch-number-cell" rowSpan={rowSpan}>{row.batch.batchNumber}</td>
                              <td className="numeric" rowSpan={rowSpan}>{numberLabel(row.batch.inputChicks, 0)}</td>
                              <td className="farmer-cell" rowSpan={rowSpan}>{row.batch.farmerName}</td>
                            </>}
                            <td className="date-cell">{detail ? dateLabel(detail.date) : "—"}</td>
                            <td>{detail?.billNo || "—"}</td>
                            <td>{detail?.customerName || "—"}</td>
                            <td className="numeric">{detail ? numberLabel(detail.totalNob, 0) : "—"}</td>
                          </tr>
                        );
                      });
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <div className="database-note report-database-note">
            <div className="database-icon"><BarChart3 className="icon" aria-hidden /></div>
            <div><strong>Input and breakdown details</strong><p>Input details come from BuyBackBatches. Catching rows come from the VerifiedCatching tab (data checked on the Verify Catching Data page) and are shown individually by Batch No.</p></div>
          </div>
          <CopyrightFooter />
        </div>
      </main>
    </div>
  );
}
