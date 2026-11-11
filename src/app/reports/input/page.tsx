"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CalendarDays, ClipboardList, Search } from "lucide-react";
import type { BatchRecord } from "../../batch-store";
import AppSidebar from "../../components/app-sidebar";
import { ThemeSwitcher } from "../../components/theme-provider";
import LogoutButton from "../../components/logout-button";
import AnimatedNumber from "../../components/animated-number";
import ReportSkeleton from "../../components/report-skeleton";
import ReportExportButtons from "../../components/report-export-buttons";
import CopyrightFooter from "../../components/copyright-footer";
import type { ReportExport } from "@/lib/report-export";

type CompletionFilter = "all" | "complete" | "incomplete";

function dateLabel(value: string) {
  if (!value) return "—";
  const [year, month, day] = value.slice(0, 10).split("-");
  return year && month && day ? `${day}.${month}.${year}` : "—";
}

function isComplete(batch: BatchRecord) {
  return Boolean(batch.catchingDate) && batch.catchingBirds != null;
}

function batchRowKey(batch: BatchRecord, index: number) {
  const id = String(batch.id ?? "").trim();
  return id && id !== "null" ? id : `${batch.inputDate}-${String(batch.batchNumber ?? "")}-${index}`;
}

export default function BatchInputReportPage() {
  const [batches, setBatches] = useState<BatchRecord[]>([]);
  const [completion, setCompletion] = useState<CompletionFilter>("all");
  const [inputDateFrom, setInputDateFrom] = useState("");
  const [inputDateTo, setInputDateTo] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/batches", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load the report data.");
        if (active) setBatches(Array.isArray(result.batches) ? result.batches as BatchRecord[] : []);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load the report data.");
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const visibleBatches = useMemo(() => {
    const query = search.trim().toLocaleUpperCase("en-US");
    return batches
      .filter((batch) => completion === "all" || (completion === "complete" ? isComplete(batch) : !isComplete(batch)))
      .filter((batch) => !inputDateFrom || batch.inputDate >= inputDateFrom)
      .filter((batch) => !inputDateTo || batch.inputDate <= inputDateTo)
      .filter((batch) => !query || [batch.farmerName, batch.batchNumber, batch.brand].some((value) => String(value ?? "").toLocaleUpperCase("en-US").includes(query)))
      .sort((a, b) => b.inputDate.localeCompare(a.inputDate)
        || String(a.batchNumber ?? "").localeCompare(String(b.batchNumber ?? ""), "en-US", { numeric: true }));
  }, [batches, completion, inputDateFrom, inputDateTo, search]);

  function buildReport(): ReportExport {
    return {
      title: "Batch Input Report",
      subtitle: "Input details only. Complete means catching details have been saved; incomplete means the batch is registered but catching is not saved yet.",
      fileBase: "batch-input-report",
      filters: [
        completion !== "all" && `Catching status: ${completion === "complete" ? "Complete" : "Incomplete"}`,
        search.trim() && `Search: ${search.trim()}`,
        inputDateFrom && `Input date from: ${dateLabel(inputDateFrom)}`,
        inputDateTo && `Input date to: ${dateLabel(inputDateTo)}`,
      ].filter(Boolean) as string[],
      columns: [{ header: "Input Date" }, { header: "Brand" }, { header: "Farmer" }, { header: "Batch No" }, { header: "Input Birds", numeric: true }],
      rows: visibleBatches.map((batch) => [
        dateLabel(batch.inputDate), batch.brand ?? "", batch.farmerName ?? "", String(batch.batchNumber ?? ""),
        batch.inputChicks == null || !Number.isFinite(Number(batch.inputChicks)) ? "—" : new Intl.NumberFormat("en-US").format(Number(batch.inputChicks)),
      ]),
    };
  }

  return (
    <div className="app-shell">
      <AppSidebar />
      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-separator">/</span><strong>Batch Input Report</strong></div>
          <div className="topbar-actions"><ThemeSwitcher /><div className="user-chip"><div className="user-avatar">U</div><span>Extension Department</span></div><LogoutButton /></div>
        </header>

        <div className="page-content report-page-content">
          <div className="page-heading-row">
            <div>
              <div className="eyebrow">REPORTS / INPUT DETAILS</div>
              <h1>Batch Input Report</h1>
              <p className="page-subtitle">Input details only, with a filter for catching completion.</p>
            </div>
            <div className="report-heading-side">
              <ReportExportButtons disabled={isLoading || visibleBatches.length === 0} getReport={buildReport} />
              <div className="step-pill"><ClipboardList className="icon" aria-hidden /> INPUT DETAILS</div>
            </div>
          </div>

          <section className="report-toolbar input-report-toolbar" aria-label="Batch input report filters">
            <label className="field-group report-search" htmlFor="input-report-search">
              <span className="field-label">Search farmer, batch or brand</span>
              <span className="report-search-control"><Search className="icon" aria-hidden /><input id="input-report-search" type="search" placeholder="Type to search" value={search} onChange={(event) => setSearch(event.target.value)} /></span>
            </label>
            <label className="field-group" htmlFor="completion-filter">
              <span className="field-label">Catching status</span>
              <select id="completion-filter" value={completion} onChange={(event) => setCompletion(event.target.value as CompletionFilter)}>
                <option value="all">All batches</option>
                <option value="complete">Complete</option>
                <option value="incomplete">Incomplete</option>
              </select>
            </label>
            <label className="field-group" htmlFor="input-report-date-from">
              <span className="field-label"><CalendarDays className="icon" aria-hidden /> Input date from</span>
              <input id="input-report-date-from" type="date" value={inputDateFrom} max={inputDateTo || undefined} onChange={(event) => setInputDateFrom(event.target.value)} />
            </label>
            <label className="field-group" htmlFor="input-report-date-to">
              <span className="field-label"><CalendarDays className="icon" aria-hidden /> Input date to</span>
              <input id="input-report-date-to" type="date" value={inputDateTo} min={inputDateFrom || undefined} onChange={(event) => setInputDateTo(event.target.value)} />
            </label>
            <div className="report-count"><strong><AnimatedNumber value={visibleBatches.length} duration={700} delay={300} render={(n) => String(Math.round(n))} /></strong><span>RECORDS</span></div>
          </section>

          <div className="report-caption-row">
            <p>Complete means catching details have been saved. Incomplete means the batch is registered but catching is not saved yet.</p>
            {error && <div className="report-error" role="alert"><AlertCircle className="icon" aria-hidden />{error}</div>}
          </div>

          <section className="report-table-shell" aria-label="Batch input report table">
            {isLoading ? (
              <ReportSkeleton />
            ) : !error && visibleBatches.length === 0 ? (
              <div className="report-state"><strong>No batches found</strong><span>Try changing the status, date range or search term.</span></div>
            ) : (
              <div className="report-table-scroll" role="region" aria-label="Scrollable Batch Input Report rows" tabIndex={0}>
                <table className="report-table input-report-table">
                  <thead><tr>
                    <th scope="col">Input Date</th>
                    <th scope="col">Brand</th>
                    <th scope="col">Farmer</th>
                    <th scope="col">Batch No</th>
                    <th scope="col" className="numeric">Input Birds</th>
                  </tr></thead>
                  <tbody>
                    {visibleBatches.map((batch, index) => (
                      <tr key={batchRowKey(batch, index)}>
                        <td className="date-cell">{dateLabel(batch.inputDate)}</td>
                        <td><span className="report-brand">{batch.brand}</span></td>
                        <td className="farmer-cell">{batch.farmerName}</td>
                        <td className="batch-number-cell">{batch.batchNumber}</td>
                        <td className="numeric">{batch.inputChicks == null || !Number.isFinite(Number(batch.inputChicks)) ? "—" : new Intl.NumberFormat("en-US").format(Number(batch.inputChicks))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <div className="database-note report-database-note">
            <div className="database-icon"><ClipboardList className="icon" aria-hidden /></div>
            <div><strong>Database records</strong><p>Input details are read from the database. The completion filter checks whether catching details were saved.</p></div>
          </div>
          <CopyrightFooter />
        </div>
      </main>
    </div>
  );
}
