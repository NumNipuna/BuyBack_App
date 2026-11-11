"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, BarChart3, CalendarDays, Search } from "lucide-react";
import type { BatchRecord } from "../batch-store";
import AppSidebar from "../components/app-sidebar";
import { ThemeSwitcher } from "../components/theme-provider";
import LogoutButton from "../components/logout-button";
import AnimatedNumber from "../components/animated-number";
import ReportSkeleton from "../components/report-skeleton";
import ReportExportButtons from "../components/report-export-buttons";
import CopyrightFooter from "../components/copyright-footer";
import type { ReportExport } from "@/lib/report-export";

function dateLabel(value?: string) {
  if (!value) return "—";
  const [year, month, day] = value.slice(0, 10).split("-");
  return year && month && day ? `${day}.${month}.${year}` : "—";
}

function numberLabel(value?: number | null, digits = 3) {
  if (value === undefined || value === null || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(value);
}

function averageAgeDays(batch: BatchRecord) {
  if (!batch.inputDate || !batch.catchingDate) return null;
  const input = Date.parse(`${batch.inputDate.slice(0, 10)}T00:00:00Z`);
  const catching = Date.parse(`${batch.catchingDate.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(input) || !Number.isFinite(catching) || catching < input) return null;
  return Math.floor((catching - input) / 86_400_000);
}

function mortalityPercentage(batch: BatchRecord) {
  const calculated = batch.mortalityBird != null && batch.catchingBirds != null
    ? (batch.catchingBirds + batch.mortalityBird) > 0
      ? (batch.mortalityBird / (batch.catchingBirds + batch.mortalityBird)) * 100
      : 0
    : null;
  // The sheet stores mortality as a fraction (0.017 = 1.70%); prefer the value derived from the bird counts.
  return calculated ?? (batch.mortalityRate == null ? null : Math.abs(batch.mortalityRate) <= 1 ? batch.mortalityRate * 100 : batch.mortalityRate);
}

function batchRowKey(batch: BatchRecord, index: number) {
  const id = String(batch.id ?? "").trim();
  return id && id !== "null" ? id : `${batch.inputDate}-${String(batch.batchNumber ?? "")}-${index}`;
}

export default function ReportsPage() {
  const [batches, setBatches] = useState<BatchRecord[]>([]);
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
      .filter((batch) => Boolean(batch.catchingDate) && batch.catchingBirds != null)
      .filter((batch) => !inputDateFrom || batch.inputDate >= inputDateFrom)
      .filter((batch) => !inputDateTo || batch.inputDate <= inputDateTo)
      .filter((batch) => !query || [batch.farmerName, batch.batchNumber, batch.brand].some((value) => String(value ?? "").toLocaleUpperCase("en-US").includes(query)))
      .sort((a, b) => b.inputDate.localeCompare(a.inputDate)
        || String(a.batchNumber ?? "").localeCompare(String(b.batchNumber ?? ""), "en-US", { numeric: true }));
  }, [batches, inputDateFrom, inputDateTo, search]);

  function buildReport(): ReportExport {
    return {
      title: "Batch & Catching Report",
      subtitle: "Batches with saved catching data. Average age is the days between Input Date and Catching Date; mortality is calculated from Mortality Bird and Catching Birds.",
      fileBase: "batch-catching-report",
      landscape: true,
      filters: [search.trim() && `Search: ${search.trim()}`, inputDateFrom && `Input date from: ${dateLabel(inputDateFrom)}`, inputDateTo && `Input date to: ${dateLabel(inputDateTo)}`].filter(Boolean) as string[],
      columns: [
        { header: "Input Date" }, { header: "Brand" }, { header: "Farmer" }, { header: "Batch No" },
        { header: "Input Birds", numeric: true }, { header: "Catching Date" }, { header: "Collected Birds", numeric: true },
        { header: "Mortality", numeric: true }, { header: "Mortality %", numeric: true }, { header: "FCR", numeric: true },
        { header: "Net Weight", numeric: true }, { header: "Avg Weight", numeric: true }, { header: "Avg Age (days)", numeric: true },
        { header: "Feed / 1000 Birds", numeric: true }, { header: "Total Feed Bags", numeric: true },
      ],
      rows: visibleBatches.map((batch) => {
        const mortalityPercent = mortalityPercentage(batch);
        return [
          dateLabel(batch.inputDate), batch.brand ?? "", batch.farmerName ?? "", String(batch.batchNumber ?? ""),
          numberLabel(batch.inputChicks, 0), dateLabel(batch.catchingDate), numberLabel(batch.catchingBirds, 0),
          numberLabel(batch.mortalityBird, 0), mortalityPercent == null ? "—" : `${mortalityPercent.toFixed(2)}%`, numberLabel(batch.fcr),
          numberLabel(batch.netWeight), numberLabel(batch.averageWeight, 2), numberLabel(averageAgeDays(batch), 0),
          numberLabel(batch.feedBagsPer1000), numberLabel(batch.totalFeedBagQuantity),
        ];
      }),
    };
  }

  return (
    <div className="app-shell">
      <AppSidebar />
      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-separator">/</span><strong>Reports</strong></div>
          <div className="topbar-actions"><ThemeSwitcher /><div className="user-chip"><div className="user-avatar">U</div><span>Extension Department</span></div><LogoutButton /></div>
        </header>

        <div className="page-content report-page-content">
          <div className="page-heading-row">
            <div>
              <div className="eyebrow">REPORTS / BATCH OVERVIEW</div>
              <h1>Batch &amp; Catching Report</h1>
              <p className="page-subtitle">Only batches with saved catching data are included in this report.</p>
            </div>
            <div className="report-heading-side">
              <ReportExportButtons disabled={isLoading || visibleBatches.length === 0} getReport={buildReport} />
              <div className="step-pill"><BarChart3 className="icon" aria-hidden /> BATCH REPORT</div>
            </div>
          </div>

          <section className="report-toolbar" aria-label="Report filters">
            <label className="field-group report-search" htmlFor="report-search">
              <span className="field-label">Search farmer, batch or brand</span>
              <span className="report-search-control"><Search className="icon" aria-hidden /><input id="report-search" type="search" placeholder="Type to search" value={search} onChange={(event) => setSearch(event.target.value)} /></span>
            </label>
            <label className="field-group" htmlFor="report-date-from">
              <span className="field-label"><CalendarDays className="icon" aria-hidden /> Input date from</span>
              <input id="report-date-from" type="date" value={inputDateFrom} max={inputDateTo || undefined} onChange={(event) => setInputDateFrom(event.target.value)} />
            </label>
            <label className="field-group" htmlFor="report-date-to">
              <span className="field-label"><CalendarDays className="icon" aria-hidden /> Input date to</span>
              <input id="report-date-to" type="date" value={inputDateTo} min={inputDateFrom || undefined} onChange={(event) => setInputDateTo(event.target.value)} />
            </label>
            <div className="report-count"><strong><AnimatedNumber value={visibleBatches.length} duration={700} delay={300} render={(n) => String(Math.round(n))} /></strong><span>RECORDS</span></div>
          </section>

          <div className="report-caption-row">
            <p>Average age is the number of days between Input Date and Catching Date. Mortality rate is calculated from Mortality Bird and Catching Birds.</p>
            {error && <div className="report-error" role="alert"><AlertCircle className="icon" aria-hidden />{error}</div>}
          </div>

          <section className="report-table-shell" aria-label="Batch and catching report table">
            {isLoading ? (
              <ReportSkeleton />
            ) : !error && visibleBatches.length === 0 ? (
              <div className="report-state"><strong>No completed batches found</strong><span>Only batches with saved catching details appear here. Try changing the date range or search term.</span></div>
            ) : (
              <div className="report-table-scroll" role="region" aria-label="Scrollable Batch and Catching Report rows" tabIndex={0}>
                <table className="report-table catching-report-table">
                  <thead><tr>
                    <th scope="col">Input Date</th>
                    <th scope="col">Brand</th>
                    <th scope="col">Farmer</th>
                    <th scope="col">Batch No</th>
                    <th scope="col" className="numeric">Input Birds</th>
                    <th scope="col">Catching Date</th>
                    <th scope="col" className="numeric">Collected Birds</th>
                    <th scope="col" className="numeric">Mortality</th>
                    <th scope="col" className="numeric">Mortality Percentage</th>
                    <th scope="col" className="numeric">FCR</th>
                    <th scope="col" className="numeric">Net Weight</th>
                    <th scope="col" className="numeric">Average Weight</th>
                    <th scope="col" className="numeric">Average Age (days)</th>
                    <th scope="col" className="numeric">Feed Required / 1000 Birds</th>
                    <th scope="col" className="numeric">Total Feed Bag Quantity</th>
                  </tr></thead>
                  <tbody>
                    {visibleBatches.map((batch, index) => {
                      const mortalityPercent = mortalityPercentage(batch);
                      return (
                        <tr key={batchRowKey(batch, index)}>
                          <td className="date-cell">{dateLabel(batch.inputDate)}</td>
                          <td><span className="report-brand">{batch.brand}</span></td>
                          <td className="farmer-cell">{batch.farmerName}</td>
                          <td className="batch-number-cell">{batch.batchNumber}</td>
                          <td className="numeric">{numberLabel(batch.inputChicks, 0)}</td>
                          <td className="date-cell">{dateLabel(batch.catchingDate)}</td>
                          <td className="numeric">{numberLabel(batch.catchingBirds, 0)}</td>
                          <td className="numeric">{numberLabel(batch.mortalityBird, 0)}</td>
                          <td className="numeric">{mortalityPercent == null ? "—" : `${mortalityPercent.toFixed(2)}%`}</td>
                          <td className="numeric">{numberLabel(batch.fcr)}</td>
                          <td className="numeric">{numberLabel(batch.netWeight)}</td>
                          <td className="numeric">{numberLabel(batch.averageWeight, 2)}</td>
                          <td className="numeric">{numberLabel(averageAgeDays(batch), 0)}</td>
                          <td className="numeric">{numberLabel(batch.feedBagsPer1000)}</td>
                          <td className="numeric">{numberLabel(batch.totalFeedBagQuantity)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <div className="database-note report-database-note">
            <div className="database-icon"><BarChart3 className="icon" aria-hidden /></div>
            <div><strong>Database records</strong><p>Report rows come from the database and update when batch or catching details are saved.</p></div>
          </div>
          <CopyrightFooter />
        </div>
      </main>
    </div>
  );
}
