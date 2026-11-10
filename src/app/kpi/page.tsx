"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import fcrImage from "../../../public/images/kpi/fcr.png";
import averageWeightImage from "../../../public/images/kpi/average-weight.png";
import mortalityRateImage from "../../../public/images/kpi/mortality-rate.png";
import pefPassRateImage from "../../../public/images/kpi/pef-pass-rate.png";
import { Activity, AlertCircle, CalendarDays, Gauge, Pencil, Scale, Target, TrendingUp, X } from "lucide-react";
import AppSidebar from "../components/app-sidebar";
import AnimatedNumber from "../components/animated-number";
import LogoutButton from "../components/logout-button";
import { ThemeSwitcher } from "../components/theme-provider";
import type { KpiBatchPassSummaries, KpiBatchPassSummary, KpiStandardKey, KpiStandards, KpiSummaryRow } from "@/lib/google-sheets";

const emptyStandards: KpiStandards = {
  fcr: { standard: null, standardRate: null },
  averageWeight: { standard: null, standardRate: null },
  mortalityRate: { standard: null, standardRate: null },
  pefPassRate: { standard: null, standardRate: null },
};
const emptyBatchPassSummaries: KpiBatchPassSummaries = {
  fcr: { passed: 0, failed: 0, total: 0 },
  averageWeight: { passed: 0, failed: 0, total: 0 },
  mortalityRate: { passed: 0, failed: 0, total: 0 },
  pefPassRate: { passed: 0, failed: 0, total: 0 },
};

function percentLabel(value: number) {
  const percent = Math.abs(value) <= 1 ? value * 100 : value;
  return `${percent.toFixed(2)}%`;
}

async function fetchMonthSummaries(month: string): Promise<KpiBatchPassSummaries> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await fetch(`/api/reports/kpi/batch-summary?month=${encodeURIComponent(month)}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not load batch results.");
      return { ...emptyBatchPassSummaries, ...(result.summaries ?? {}) };
    } catch (reason) {
      if (attempt >= 1) throw reason;
    }
  }
}

function passDegrees(summary: KpiBatchPassSummary) {
  return summary.total === 0 ? 0 : (summary.passed / summary.total) * 360;
}

function KpiSkeleton() {
  return (
    <div className="kpi-grid" role="status" aria-label="Loading monthly KPI data">
      {[0, 1, 2, 3].map((index) => (
        <div className="kpi-card kpi-skeleton" key={index} style={{ "--i": index } as React.CSSProperties} aria-hidden="true">
          <span className="kpi-skel kpi-skel-icon" />
          <span className="kpi-skel kpi-skel-line kpi-skel-title" />
          <span className="kpi-skel kpi-skel-line kpi-skel-sub" />
          <span className="kpi-skel kpi-skel-value" />
          <span className="kpi-skel kpi-skel-line kpi-skel-badge" />
          <span className="kpi-skel kpi-skel-donut" />
        </div>
      ))}
      <span className="sr-only">Loading monthly KPI data…</span>
    </div>
  );
}

type KpiMetricDefinition = {
  key: KpiStandardKey;
  label: string;
  description: string;
  image: typeof fcrImage;
  icon: typeof Gauge;
  direction: "lower" | "higher";
  format: typeof percentLabel;
};

const metrics: KpiMetricDefinition[] = [
  { key: "fcr", label: "FCR RATE", description: "FCR pass rate", image: fcrImage, icon: Gauge, direction: "higher", format: percentLabel },
  { key: "averageWeight", label: "AVERAGE WEIGHT RATE", description: "Average weight pass rate", image: averageWeightImage, icon: Scale, direction: "higher", format: percentLabel },
  { key: "mortalityRate", label: "MORTALITY RATE", description: "Mortality pass rate", image: mortalityRateImage, icon: Activity, direction: "higher", format: percentLabel },
  { key: "pefPassRate", label: "EPEF PASS RATE", description: "Monthly European Production Efficiency pass rate", image: pefPassRateImage, icon: TrendingUp, direction: "higher", format: percentLabel },
] as const;

function monthLabel(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, monthNumber - 1, 1)));
}

export default function KpiPage() {
  const router = useRouter();
  const [rows, setRows] = useState<KpiSummaryRow[]>([]);
  const [selectedMonth, setSelectedMonth] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [standards, setStandards] = useState<KpiStandards>(emptyStandards);
  // Donut data per month. A month that is not in here yet shows a loading ring, never another month's numbers.
  const [summaryByMonth, setSummaryByMonth] = useState<Record<string, KpiBatchPassSummaries>>({});
  const summaryCache = useRef<Record<string, KpiBatchPassSummaries>>({});
  const [summaryFailedMonth, setSummaryFailedMonth] = useState("");
  const [summaryRetry, setSummaryRetry] = useState(0);
  const [batchPassRefresh, setBatchPassRefresh] = useState(0);
  const hasLoadedOnce = useRef(false);
  const selectedMonthRef = useRef("");
  const [editingMetric, setEditingMetric] = useState<KpiStandardKey | null>(null);
  const [standardInput, setStandardInput] = useState("");
  const [standardRateInput, setStandardRateInput] = useState("");
  const [isSavingStandard, setIsSavingStandard] = useState(false);
  const [standardSaveError, setStandardSaveError] = useState("");

  useEffect(() => { selectedMonthRef.current = selectedMonth; }, [selectedMonth]);

  function storeSummaries(month: string, summaries: KpiBatchPassSummaries) {
    summaryCache.current = { ...summaryCache.current, [month]: summaries };
    setSummaryByMonth(summaryCache.current);
  }

  // First load, and reload after a standard is saved: month list, standards and the current month's donuts.
  useEffect(() => {
    let active = true;
    const month = selectedMonthRef.current;
    const query = month ? `?month=${encodeURIComponent(month)}` : "";
    setError("");
    if (!hasLoadedOnce.current) setIsLoading(true);
    fetch(`/api/reports/kpi${query}`, { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load KPI data.");
        if (active) {
          const loadedRows = Array.isArray(result.rows) ? result.rows as KpiSummaryRow[] : [];
          const sortedRows = loadedRows.sort((a, b) => b.month.localeCompare(a.month));
          const resolvedMonth = String(result.month ?? month);
          setRows(sortedRows);
          setStandards({ ...emptyStandards, ...(result.standards ?? {}) });
          summaryCache.current = resolvedMonth ? { [resolvedMonth]: { ...emptyBatchPassSummaries, ...(result.summaries ?? {}) } } : {};
          setSummaryByMonth(summaryCache.current);
          setSummaryFailedMonth("");
          hasLoadedOnce.current = true;
          setSelectedMonth((current) => current || resolvedMonth || sortedRows[0]?.month || "");
        }
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load KPI data.");
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [batchPassRefresh]);

  // Changing the month: fetch that month's donuts only if they are not already cached.
  useEffect(() => {
    if (isLoading || !selectedMonth || summaryCache.current[selectedMonth]) return;
    let active = true;
    setSummaryFailedMonth("");
    fetchMonthSummaries(selectedMonth)
      .then((summaries) => { if (active) storeSummaries(selectedMonth, summaries); })
      .catch(() => { if (active) setSummaryFailedMonth(selectedMonth); });
    return () => { active = false; };
  }, [isLoading, selectedMonth, summaryRetry, batchPassRefresh]);

  // Warm the cache with the most recent months so switching months is instant.
  useEffect(() => {
    if (isLoading || rows.length === 0) return;
    let active = true;
    (async () => {
      for (const row of rows.slice(0, 6)) {
        if (!active) return;
        if (summaryCache.current[row.month]) continue;
        try {
          const summaries = await fetchMonthSummaries(row.month);
          if (active) storeSummaries(row.month, summaries);
        } catch {
          // The month is fetched on demand if the user opens it.
        }
      }
    })();
    return () => { active = false; };
  }, [isLoading, rows, batchPassRefresh]);

  const selectedRow = useMemo(() => rows.find((row) => row.month === selectedMonth), [rows, selectedMonth]);
  const editingMetricDetails = metrics.find((metric) => metric.key === editingMetric);

  function openStandardEditor(metricKey: KpiStandardKey) {
    const current = standards[metricKey];
    setStandardInput(current.standard === null ? "" : String(current.standard));
    setStandardRateInput(current.standardRate === null ? "" : String(current.standardRate));
    setStandardSaveError("");
    setEditingMetric(metricKey);
  }

  async function saveStandard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingMetric) return;
    const value = Number(standardInput);
    const rate = Number(standardRateInput);
    if (!Number.isFinite(value) || value < 0 || !Number.isFinite(rate) || rate < 0) {
      setStandardSaveError("Enter valid standard and standard rate values of 0 or higher.");
      return;
    }
    setIsSavingStandard(true);
    setStandardSaveError("");
    try {
      const response = await fetch("/api/reports/kpi/standards", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metricKey: editingMetric, standard: value, standardRate: rate }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save the KPI standard.");
      setStandards({ ...emptyStandards, ...result.standards });
      setBatchPassRefresh((current) => current + 1);
      setEditingMetric(null);
    } catch (reason) {
      setStandardSaveError(reason instanceof Error ? reason.message : "Could not save the KPI standard.");
    } finally {
      setIsSavingStandard(false);
    }
  }

  return (
    <div className="app-shell">
      <AppSidebar />
      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-separator">/</span><strong>Key Performance Indicator</strong></div>
          <div className="topbar-actions"><ThemeSwitcher /><div className="user-chip"><div className="user-avatar">U</div><span>Extension Department</span></div><LogoutButton /></div>
        </header>

        <div className="page-content kpi-page-content">
          <div className="kpi-page-heading">
            <div><div className="eyebrow">MONTHLY PERFORMANCE</div><h1>Key Performance Indicator</h1><p className="page-subtitle">Monthly Key Performance Indicator results from the KPI-Summary sheet.</p></div>
            <label className="kpi-month-picker" htmlFor="kpi-month"><span><CalendarDays className="icon" aria-hidden /> Month</span>
              <select id="kpi-month" value={selectedMonth} onChange={(event) => setSelectedMonth(event.target.value)} disabled={!rows.length}>
                {rows.map((row) => <option key={row.month} value={row.month}>{monthLabel(row.month)}</option>)}
                {!rows.length && <option value="">No months available</option>}
              </select>
            </label>
          </div>

          {error && <div className="kpi-error" role="alert"><AlertCircle className="icon" aria-hidden />{error}</div>}
          {isLoading ? <KpiSkeleton />
            : !error && !selectedRow ? <div className="kpi-state"><strong>No monthly Key Performance Indicator data</strong><span>Add a month and its values to the KPI-Summary tab.</span></div>
              : selectedRow && <section className="kpi-grid" aria-label={`${monthLabel(selectedRow.month)} Key Performance Indicator results`}>
                {metrics.map(({ key, label, description, image, icon: Icon, format, direction }, index) => {
                  const rawValue = selectedRow[key];
                  const hasActual = rawValue !== null && Number.isFinite(Number(rawValue));
                  const actual = hasActual ? Number(rawValue) : null;
                  const comparableActual = actual === null ? null : Math.abs(actual) <= 1 ? actual * 100 : actual;
                  const standard = standards[key].standard;
                  const standardRate = standards[key].standardRate;
                  const monthSummaries = summaryByMonth[selectedRow.month];
                  const batchSummary = monthSummaries ? monthSummaries[key] : null;
                  const summaryFailed = !monthSummaries && summaryFailedMonth === selectedRow.month;
                  const achieved = standardRate !== null && comparableActual !== null
                    ? direction === "lower" ? comparableActual <= standardRate : comparableActual >= standardRate
                    : null;
                  const value = actual === null ? "No Data" : format(actual);
                  const cardStatus = achieved === null ? "" : achieved ? " kpi-card-achieved" : " kpi-card-not-achieved";
                  const openMetricBreakdown = key === "fcr" || key === "averageWeight" || key === "mortalityRate" || key === "pefPassRate";
                  const breakdownRoute = key === "fcr" ? "fcr-breakdown" : key === "averageWeight" ? "average-weight-breakdown" : key === "mortalityRate" ? "mortality-breakdown" : "pef-breakdown";
                  function navigateToMetricBreakdown() {
                    if (openMetricBreakdown && selectedMonth) router.push(`/kpi/${breakdownRoute}?month=${encodeURIComponent(selectedMonth)}`);
                  }
                  function onCardClick(event: MouseEvent<HTMLElement>) {
                    if (event.target instanceof Element && event.target.closest("button")) return;
                    navigateToMetricBreakdown();
                  }
                  function onCardKeyDown(event: KeyboardEvent<HTMLElement>) {
                    if (!openMetricBreakdown || event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
                    event.preventDefault();
                    navigateToMetricBreakdown();
                  }
                  return <article
                    style={{ "--i": index } as React.CSSProperties}
                    className={`kpi-card kpi-card-enter kpi-card-${index + 1}${cardStatus}${openMetricBreakdown ? " kpi-card-clickable" : ""}`}
                    key={key}
                    role={openMetricBreakdown ? "link" : undefined}
                    tabIndex={openMetricBreakdown ? 0 : undefined}
                    aria-label={openMetricBreakdown ? `Open ${label} breakdown for ${monthLabel(selectedRow.month)}` : undefined}
                    onClick={openMetricBreakdown ? onCardClick : undefined}
                    onKeyDown={openMetricBreakdown ? onCardKeyDown : undefined}
                  >
                    <div className="kpi-card-top">
                      <div className="kpi-card-icon"><Icon className="icon" aria-hidden /></div>
                      <Image className="kpi-card-image" src={image} alt="" width={88} height={88} aria-hidden />
                    </div>
                    <h2>{label}</h2>
                    <p className="kpi-card-description">{description}</p>
                    <div className="kpi-card-value">{comparableActual === null ? value : <AnimatedNumber value={comparableActual} delay={index * 110 + 250} render={(n) => `${n.toFixed(2)}%`} />}</div>
                    <div className="kpi-card-standard-row">
                      <span className={`kpi-status-badge${achieved === null ? " kpi-result-pending" : achieved ? " kpi-result-achieved" : " kpi-result-not-achieved"}`}>
                        {achieved === null ? standardRate === null ? "Set standard rate" : "No data" : achieved ? "Achieved" : "Not Achieved"}
                      </span>
                      <div className="kpi-standard-grid">
                        <div className="kpi-standard-value"><span>STANDARD</span><strong>{standard === null ? "Not set" : standard.toLocaleString("en", { maximumFractionDigits: 3 })}</strong></div>
                        <div className="kpi-standard-value"><span>STANDARD RATE</span><strong>{standardRate === null ? "Not set" : `${direction === "lower" ? "≤" : "≥"} ${standardRate.toLocaleString("en", { maximumFractionDigits: 2 })}%`}</strong></div>
                      </div>
                    </div>
                    <div className="kpi-card-donut-section" style={{ display: "grid", justifyItems: "center", gap: 9, margin: "4px 0 12px" }} aria-label={batchSummary ? `${batchSummary.passed} of ${batchSummary.total} evaluated batches passed ${label}` : `Batch results for ${label} are ${summaryFailed ? "unavailable" : "loading"}`}>
                      <div key={batchSummary ? "ready" : "pending"} className={`kpi-donut ${batchSummary === null ? (summaryFailed ? "kpi-donut-empty" : "kpi-donut-loading") : batchSummary.total === 0 ? "kpi-donut-empty" : "kpi-donut-animated"}`} style={{ "--pass-deg": `${batchSummary ? passDegrees(batchSummary) : 0}deg`, "--donut-delay": `${index * 110 + 350}ms`, width: "clamp(116px, 13vw, 148px)", height: "clamp(116px, 13vw, 148px)", minWidth: 116, minHeight: 116, flex: "none", position: "relative", display: "grid", placeItems: "center", borderRadius: "50%" } as React.CSSProperties} aria-hidden="true">
                        <span className="kpi-donut-hole" style={{ position: "absolute", inset: "11.5%", display: "grid", placeItems: "center", border: "1px solid var(--border)", borderRadius: "50%", background: "var(--surface)", boxShadow: "inset 0 1px 5px rgba(0, 20, 55, .08)", color: "var(--text)", fontFamily: "var(--font-display), sans-serif", fontSize: "clamp(18px, 2vw, 22px)", fontWeight: 850, fontVariantNumeric: "tabular-nums" }}>
                          {batchSummary ? <AnimatedNumber value={batchSummary.passed} duration={900} delay={index * 110 + 350} render={(n) => `${Math.round(n)}/${batchSummary.total}`} /> : <span className="kpi-donut-wait">{summaryFailed ? "—" : "…"}</span>}
                        </span>
                      </div>
                      <div className="kpi-donut-legend" style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: "6px 14px" }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, whiteSpace: "nowrap" }}><i className="kpi-donut-dot kpi-donut-pass" style={{ display: "inline-block", width: 9, height: 9, flex: "none", borderRadius: "50%", background: "#20bd69" }} />Pass <strong>{batchSummary ? batchSummary.passed : "–"}</strong></span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, whiteSpace: "nowrap" }}><i className="kpi-donut-dot kpi-donut-fail" style={{ display: "inline-block", width: 9, height: 9, flex: "none", borderRadius: "50%", background: "#f0444b" }} />Fail <strong>{batchSummary ? batchSummary.failed : "–"}</strong></span>
                      </div>
                      {summaryFailed && <button className="kpi-donut-retry" type="button" onClick={() => setSummaryRetry((current) => current + 1)}>Couldn&apos;t load · Retry</button>}
                    </div>
                    <div className="kpi-card-footer">
                      <span className="kpi-month-tag">{monthLabel(selectedRow.month)}</span>
                      <span className="kpi-footer-actions"><span>{openMetricBreakdown ? "Open breakdown" : "Monthly result"}</span>
                        <button className="kpi-edit-button" type="button" aria-label={`Edit ${label} standard`} title={`Edit ${label} standard`} onClick={() => openStandardEditor(key)}><Pencil className="icon" aria-hidden /></button>
                      </span>
                    </div>
                  </article>;
                })}
              </section>}
        </div>
        {editingMetricDetails && <div className="kpi-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !isSavingStandard) setEditingMetric(null); }}>
          <section className="kpi-standard-modal" role="dialog" aria-modal="true" aria-labelledby="kpi-standard-title">
            <button className="kpi-modal-close" type="button" aria-label="Close" onClick={() => setEditingMetric(null)} disabled={isSavingStandard}><X className="icon" aria-hidden /></button>
            <div className="kpi-modal-heading">
              <span className="kpi-modal-icon"><Target className="icon" aria-hidden /></span>
              <div><div className="eyebrow">MONTHLY KEY PERFORMANCE INDICATOR TARGET</div><h2 id="kpi-standard-title">Set {editingMetricDetails.label} standard</h2></div>
            </div>
            <div className="kpi-standard-rule"><span className="kpi-rule-check">✓</span><div><strong>Achievement rule</strong><span>{editingMetricDetails.direction === "lower" ? "The monthly result is compared with Standard Rate and should be at or below it." : "The monthly result is compared with Standard Rate and should be at or above it."}</span></div></div>
            <form onSubmit={saveStandard}>
              <p className="kpi-standard-note">Both values are saved. Achievement status uses Standard Rate.</p>
              <div className="kpi-modal-two-fields">
                <label className="field-group" htmlFor="kpi-standard-input"><span className="field-label">Standard</span>
                  <div className="kpi-standard-input-wrap">
                    <input id="kpi-standard-input" type="number" min="0" step="any" value={standardInput} onChange={(event) => setStandardInput(event.target.value)} autoFocus required />
                  </div>
                </label>
                <label className="field-group" htmlFor="kpi-standard-rate-input"><span className="field-label">Standard Rate</span>
                  <div className="kpi-standard-input-wrap">
                    <input id="kpi-standard-rate-input" type="number" min="0" step="any" value={standardRateInput} onChange={(event) => setStandardRateInput(event.target.value)} required />
                    <span>%</span>
                  </div>
                </label>
              </div>
              <p className="kpi-modal-hint">Enter Standard Rate as a whole percentage number, for example 95 for 95%.</p>
              <p className="kpi-modal-scope">This standard is used to check the selected month and other months.</p>
              {standardSaveError && <div className="form-error" role="alert">{standardSaveError}</div>}
              <div className="kpi-modal-actions">
                <button className="secondary-button" type="button" onClick={() => setEditingMetric(null)} disabled={isSavingStandard}>Cancel</button>
                <button className="primary-button" type="submit" disabled={isSavingStandard}>{isSavingStandard ? "Saving…" : "Save standard"}</button>
              </div>
            </form>
          </section>
        </div>}
      </main>
    </div>
  );
}
