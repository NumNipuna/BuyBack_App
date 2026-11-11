"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Activity, AlertCircle, ArrowLeft, BarChart3, CalendarDays, Database, Info, Scale, Wheat } from "lucide-react";
import AppSidebar from "../../components/app-sidebar";
import BreakdownLoader from "../components/breakdown-loader";
import MonthSwitcher, { monthsFromBatches } from "../components/month-switcher";
import LogoutButton from "../../components/logout-button";
import { ThemeSwitcher } from "../../components/theme-provider";
import type { BatchRecord } from "../../batch-store";
import type { CatchingBreakdownRow, KpiStandards } from "@/lib/google-sheets";
import { BatchChartTooltip, useBatchChartTooltip } from "../components/batch-chart-tooltip";
import CopyrightFooter from "../../components/copyright-footer";

function monthLabel(month: string) {
  if (!/^\d{4}-\d{2}$/.test(month)) return "All catching months";
  const [year, monthNumber] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, monthNumber - 1, 1)));
}

function numberValue(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function numberLabel(value: number | null | undefined, digits = 2) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(value);
}

function batchKey(value: string | number | null | undefined) {
  return String(value ?? "").trim().toLocaleUpperCase("en-US").replace(/\s+/g, "");
}

function batchMetricsFromBreakdown(rows: CatchingBreakdownRow[]) {
  let ageTimesNob = 0;
  let ageWeightTotal = 0;
  let totalCatchingBirds = 0;
  for (const row of rows) {
    const age = numberValue(row.age);
    const nob = numberValue(row.totalNob);
    if (nob === null || nob <= 0) continue;
    totalCatchingBirds += nob;
    if (age === null || age < 0) continue;
    const suppliedAgeTimesNob = numberValue(row.ageTotalNob);
    ageTimesNob += suppliedAgeTimesNob !== null && suppliedAgeTimesNob > 0 ? suppliedAgeTimesNob : age * nob;
    ageWeightTotal += nob;
  }
  return ageWeightTotal > 0 ? { averageAge: ageTimesNob / ageWeightTotal, ageNob: ageWeightTotal, catchingBirds: totalCatchingBirds } : null;
}

type PefDatum = {
  batch: BatchRecord;
  value: number;
  age: number;
  ageNob: number;
  livability: number;
  inputChicks: number;
  catchingBirds: number;
  averageWeight: number;
  fcr: number;
  netWeight: number;
};
type MonthlyPefCalculation = {
  batchCount: number;
  totalInputChicks: number;
  totalCatchingBirds: number;
  totalNetWeight: number;
  totalAgeNob: number;
  ageTimesNob: number;
  weightTimesBirds: number;
  fcrTimesWeight: number;
  livability: number | null;
  averageWeight: number | null;
  averageAge: number | null;
  fcr: number | null;
  pef: number | null;
};
type CatchingReport = { batch: BatchRecord; breakdownRows: CatchingBreakdownRow[] };

function BatchPefChart({ data, standard }: { data: PefDatum[]; standard: number | null }) {
  const tooltip = useBatchChartTooltip();
  const width = Math.max(900, data.length * 78 + 120);
  const height = 320;
  const left = 62;
  const right = 20;
  const top = 24;
  const bottom = 82;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const maxValue = Math.max(1, standard ?? 0, ...data.map(({ value }) => value)) * 1.12;
  const step = plotWidth / Math.max(data.length, 1);
  const barWidth = Math.min(48, step * .58);
  const standardY = standard === null ? null : top + plotHeight - standard / maxValue * plotHeight;

  return <section className="fcr-chart-panel pef-batch-chart-panel">
    <div className="fcr-chart-heading"><div><h2>Batch-wise EPEF Comparison</h2><p>Compare formula-calculated EPEF across batches against the saved Standard.</p></div><span>{data.length} batches</span></div>
    {data.length === 0 ? <div className="fcr-chart-empty">No batches have all inputs required to calculate EPEF.</div> : <div className="fcr-chart-scroll">
      <svg className="fcr-chart-svg pef-chart-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="EPEF comparison by batch">
        <defs><linearGradient id="pef-pass-gradient" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stopColor="#159653" /><stop offset="100%" stopColor="#42d987" /></linearGradient><linearGradient id="pef-fail-gradient" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stopColor="#c92e39" /><stop offset="100%" stopColor="#ff7478" /></linearGradient></defs>
        {[0, 1, 2, 3, 4].map((tick) => {
          const y = top + plotHeight * tick / 4;
          return <g key={tick}><line x1={left} x2={width - right} y1={y} y2={y} className="fcr-chart-gridline" /><text x={left - 9} y={y + 4} textAnchor="end" className="fcr-chart-tick">{numberLabel(maxValue * (1 - tick / 4), 0)}</text></g>;
        })}
        {data.map((item, index) => {
          const barHeight = item.value / maxValue * plotHeight;
          const x = left + index * step + (step - barWidth) / 2;
          const y = top + plotHeight - barHeight;
          const passed = standard !== null && item.value >= standard;
          const fill = standard === null ? "#2876bb" : passed ? "url(#pef-pass-gradient)" : "url(#pef-fail-gradient)";
          const status = standard === null ? undefined : passed ? "Pass" : "Fail";
          const extra = [{ label: "Age", value: `${item.age} days` }, { label: "Livability", value: `${numberLabel(item.livability, 2)}%` }, { label: "FCR", value: numberLabel(item.fcr, 3) }];
          return <g key={`${item.batch.batchNumber}-${index}`}>
            <rect x={x} y={y} width={barWidth} height={Math.max(1, barHeight)} rx="4" fill={fill} tabIndex={0}
              onMouseEnter={(event) => tooltip.show(event, item.batch, "Calculated EPEF", numberLabel(item.value, 2), status, undefined, extra)} onMouseMove={tooltip.move} onMouseLeave={tooltip.hide}
              onFocus={(event) => tooltip.show(event, item.batch, "Calculated EPEF", numberLabel(item.value, 2), status, undefined, extra)} onBlur={tooltip.hide} />
            <text transform={`translate(${x + barWidth / 2},${top + plotHeight + 15}) rotate(-48)`} textAnchor="end" className="fcr-chart-batch-label">{item.batch.batchNumber}</text>
          </g>;
        })}
        {standardY !== null && <line x1={left} x2={width - right} y1={standardY} y2={standardY} className="fcr-chart-standard-line" />}
      </svg>
    </div>}
    {standard !== null && <div className="fcr-chart-legend"><span><i className="fcr-legend-dot fcr-legend-pass" />EPEF ≥ Standard (pass)</span><span><i className="fcr-legend-dot fcr-legend-fail" />EPEF &lt; Standard (fail)</span><span><i className="fcr-legend-line" />Standard line</span></div>}
    <BatchChartTooltip tooltip={tooltip.tooltip} />
  </section>;
}

function PassedFailedChart({ passed, failed, total, standardIsSet }: { passed: number; failed: number; total: number; standardIsSet: boolean }) {
  const passedPercent = total > 0 ? passed / total * 100 : 0;
  const conic = !standardIsSet || total === 0
    ? "conic-gradient(#cbd5e1 0deg 360deg)"
    : `conic-gradient(#20bd69 0deg ${passedPercent * 3.6}deg, #f0444b ${passedPercent * 3.6}deg 360deg)`;
  return <section className="fcr-chart-panel pef-pass-fail-panel">
    <div className="fcr-chart-heading"><div><h2>Passed vs Failed Batches</h2><p>{standardIsSet ? "Calculated EPEF is compared with the saved Standard." : "Set a EPEF Standard to evaluate batches."}</p></div><span>{standardIsSet ? `${total} evaluated` : `${total} calculated`}</span></div>
    <div className="pef-pass-fail-content">
      <div className="pef-pass-fail-donut" style={{ background: conic }} role="img" aria-label={standardIsSet ? `${passed} passed and ${failed} failed batches` : "EPEF Standard not set"}>
        <div><strong>{standardIsSet ? `${passed}/${total}` : total}</strong><span>{standardIsSet ? "PASSED" : "BATCHES"}</span></div>
      </div>
      <div className="pef-pass-fail-legend">
        {standardIsSet ? <><div><i className="fcr-legend-dot fcr-legend-pass" /><span>Passed</span><strong>{passed}</strong></div><div><i className="fcr-legend-dot fcr-legend-fail" /><span>Failed</span><strong>{failed}</strong></div><small>Pass condition: EPEF ≥ {"saved Standard"}</small></> : <><div><i className="fcr-legend-dot fcr-legend-neutral" /><span>Standard not set</span><strong>—</strong></div><small>All {total} EPEF values are calculated, but pass/fail is unavailable.</small></>}
      </div>
    </div>
  </section>;
}

function PefWeightScatter({ data, standard }: { data: PefDatum[]; standard: number | null }) {
  const tooltip = useBatchChartTooltip();
  const width = 720;
  const height = 330;
  const left = 64;
  const right = 24;
  const top = 22;
  const bottom = 52;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const rawXMin = data.length ? Math.min(...data.map((item) => item.averageWeight)) : 0;
  const rawXMax = data.length ? Math.max(...data.map((item) => item.averageWeight)) : 1;
  const rawYMin = data.length ? Math.min(...data.map((item) => item.value)) : 0;
  const rawYMax = data.length ? Math.max(...data.map((item) => item.value)) : 1;
  const xPad = (rawXMax - rawXMin) * .08 || .1;
  const yPad = (rawYMax - rawYMin) * .12 || 1;
  const xMin = Math.max(0, rawXMin - xPad);
  const xMax = rawXMax + xPad;
  const yMin = Math.max(0, rawYMin - yPad);
  const yMax = rawYMax + yPad;
  const xPos = (value: number) => left + (value - xMin) / (xMax - xMin || 1) * plotWidth;
  const yPos = (value: number) => top + plotHeight - (value - yMin) / (yMax - yMin || 1) * plotHeight;

  return <section className="fcr-chart-panel">
    <div className="fcr-chart-heading"><div><h2>EPEF vs Average Bird Weight</h2><p>Explore how average live weight relates to EPEF.</p></div><span>{data.length} batches</span></div>
    {data.length === 0 ? <div className="fcr-chart-empty">No batches have both a calculated EPEF and Average Weight.</div> : <div className="fcr-scatter-wrap">
      <svg className="fcr-scatter-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Scatter plot of EPEF against average bird weight">
        {[0, 1, 2, 3, 4].map((tick) => {
          const y = top + plotHeight * tick / 4;
          const x = left + plotWidth * tick / 4;
          return <g key={tick}><line x1={left} x2={width - right} y1={y} y2={y} className="fcr-chart-gridline" /><line x1={x} x2={x} y1={top} y2={top + plotHeight} className="fcr-chart-gridline" />
            <text x={left - 9} y={y + 4} textAnchor="end" className="fcr-chart-tick">{numberLabel(yMax - (yMax - yMin) * tick / 4, 0)}</text>
            <text x={x} y={height - 22} textAnchor="middle" className="fcr-chart-tick">{numberLabel(xMin + (xMax - xMin) * tick / 4, 2)}</text></g>;
        })}
        {standard !== null && standard >= yMin && standard <= yMax && <line x1={left} x2={width - right} y1={yPos(standard)} y2={yPos(standard)} className="fcr-chart-standard-line" />}
        {data.map((item, index) => {
          const passed = standard !== null && item.value >= standard;
          const status = standard === null ? undefined : passed ? "Pass" : "Fail";
          const extra = [{ label: "Age", value: `${item.age} days` }, { label: "Livability", value: `${numberLabel(item.livability, 2)}%` }, { label: "FCR", value: numberLabel(item.fcr, 3) }];
          return <circle key={`${item.batch.batchNumber}-${index}`} cx={xPos(item.averageWeight)} cy={yPos(item.value)} r="5.5" tabIndex={0} fill={standard === null ? "#2876bb" : passed ? "#20bd69" : "#f0444b"} className="mortality-scatter-point"
            onMouseEnter={(event) => tooltip.show(event, item.batch, "Calculated EPEF", numberLabel(item.value, 2), status, { leftLabel: "AVERAGE WEIGHT", leftValue: `${numberLabel(item.averageWeight, 2)} kg`, rightLabel: "EPEF", rightValue: numberLabel(item.value, 2) }, extra)} onMouseMove={tooltip.move} onMouseLeave={tooltip.hide}
            onFocus={(event) => tooltip.show(event, item.batch, "Calculated EPEF", numberLabel(item.value, 2), status, { leftLabel: "AVERAGE WEIGHT", leftValue: `${numberLabel(item.averageWeight, 2)} kg`, rightLabel: "EPEF", rightValue: numberLabel(item.value, 2) }, extra)} onBlur={tooltip.hide} />;
        })}
        <text x={left + plotWidth / 2} y={height - 3} textAnchor="middle" className="fcr-chart-axis-label">Average Bird Weight (kg)</text>
        <text transform={`translate(16 ${top + plotHeight / 2}) rotate(-90)`} textAnchor="middle" className="fcr-chart-axis-label">EPEF</text>
      </svg>
    </div>}
    {standard !== null && <div className="fcr-chart-legend"><span><i className="fcr-legend-dot fcr-legend-pass" />EPEF ≥ Standard</span><span><i className="fcr-legend-dot fcr-legend-fail" />EPEF &lt; Standard</span><span><i className="fcr-legend-line" />Standard line</span></div>}
    <BatchChartTooltip tooltip={tooltip.tooltip} />
  </section>;
}

export default function PefBreakdownClient({ month }: { month: string }) {
  const [batches, setBatches] = useState<BatchRecord[]>([]);
  const [breakdownMetricsByBatch, setBreakdownMetricsByBatch] = useState<Record<string, { averageAge: number; ageNob: number; catchingBirds: number }>>({});
  const [selectedPefIndex, setSelectedPefIndex] = useState(0);
  const [standard, setStandard] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/reports/catching-breakdown", { cache: "no-store" }).then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load CatchingBreakdown records.");
        return Array.isArray(result.reports) ? result.reports as CatchingReport[] : [];
      }),
      fetch("/api/reports/kpi/standards", { cache: "no-store" }).then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load KPI standards.");
        return result.standards as KpiStandards | undefined;
      }),
    ]).then(([reports, standards]) => {
      if (!active) return;
      setBatches(reports.map((report) => report.batch));
      const metricsByBatch: Record<string, { averageAge: number; ageNob: number; catchingBirds: number }> = {};
      reports.forEach((report) => {
        const metrics = batchMetricsFromBreakdown(report.breakdownRows ?? []);
        const key = batchKey(report.batch.batchNumber);
        if (key && metrics !== null) metricsByBatch[key] = metrics;
      });
      setBreakdownMetricsByBatch(metricsByBatch);
      setStandard(standards?.pefPassRate?.standard ?? null);
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Could not load EPEF breakdown data.");
    }).finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, [month]);

  const availableMonths = useMemo(() => monthsFromBatches(batches, month), [batches, month]);
  const monthBatches = useMemo(() => batches
    .filter((batch) => String(batch.batchNumber ?? "").trim() !== "")
    .filter((batch) => Boolean(batch.catchingDate))
    .filter((batch) => !/^\d{4}-\d{2}$/.test(month) || String(batch.catchingDate).slice(0, 7) === month)
    .sort((a, b) => String(a.batchNumber).localeCompare(String(b.batchNumber), "en", { numeric: true })), [batches, month]);

  const pefData = useMemo(() => monthBatches.flatMap((batch) => {
    const inputChicks = numberValue(batch.inputChicks);
    const batchBreakdownMetrics = breakdownMetricsByBatch[batchKey(batch.batchNumber)];
    const catchingBirds = numberValue(batch.catchingBirds) ?? batchBreakdownMetrics?.catchingBirds ?? null;
    const averageWeight = numberValue(batch.averageWeight);
    const fcr = numberValue(batch.fcr);
    const netWeight = numberValue(batch.netWeight);
    const age = batchBreakdownMetrics?.averageAge ?? null;
    const ageNob = batchBreakdownMetrics?.ageNob ?? null;
    if (inputChicks === null || inputChicks <= 0 || catchingBirds === null || catchingBirds <= 0
      || averageWeight === null || averageWeight <= 0 || fcr === null || fcr <= 0
      || netWeight === null || netWeight <= 0 || age === null || ageNob === null || ageNob <= 0) return [];
    const livability = catchingBirds / inputChicks * 100;
    const value = livability * averageWeight * 100 / (age * fcr);
    return Number.isFinite(value) ? [{ batch, value, age, ageNob, livability, inputChicks, catchingBirds, averageWeight, fcr, netWeight }] : [];
  }), [monthBatches, breakdownMetricsByBatch]);

  const passed = standard === null ? 0 : pefData.filter(({ value }) => value >= standard).length;
  const failed = standard === null ? 0 : pefData.length - passed;
  const monthlyPefCalculation = useMemo<MonthlyPefCalculation>(() => {
    const totals = pefData.reduce((sum, item) => ({
      inputChicks: sum.inputChicks + item.inputChicks,
      catchingBirds: sum.catchingBirds + item.catchingBirds,
      weightTimesBirds: sum.weightTimesBirds + item.averageWeight * item.catchingBirds,
      netWeight: sum.netWeight + item.netWeight,
      fcrTimesWeight: sum.fcrTimesWeight + item.fcr * item.netWeight,
      ageTimesNob: sum.ageTimesNob + item.age * item.ageNob,
      ageNob: sum.ageNob + item.ageNob,
    }), { inputChicks: 0, catchingBirds: 0, weightTimesBirds: 0, netWeight: 0, fcrTimesWeight: 0, ageTimesNob: 0, ageNob: 0 });
    const livability = totals.inputChicks > 0 ? totals.catchingBirds / totals.inputChicks * 100 : null;
    const averageWeight = totals.catchingBirds > 0 ? totals.weightTimesBirds / totals.catchingBirds : null;
    const averageAge = totals.ageNob > 0 ? totals.ageTimesNob / totals.ageNob : null;
    const fcr = totals.netWeight > 0 ? totals.fcrTimesWeight / totals.netWeight : null;
    const pef = livability !== null && averageWeight !== null && averageAge !== null && averageAge > 0 && fcr !== null && fcr > 0
      ? livability * averageWeight * 100 / (averageAge * fcr)
      : null;
    return {
      batchCount: pefData.length,
      totalInputChicks: totals.inputChicks,
      totalCatchingBirds: totals.catchingBirds,
      totalNetWeight: totals.netWeight,
      totalAgeNob: totals.ageNob,
      ageTimesNob: totals.ageTimesNob,
      weightTimesBirds: totals.weightTimesBirds,
      fcrTimesWeight: totals.fcrTimesWeight,
      livability,
      averageWeight,
      averageAge,
      fcr,
      pef: pef !== null && Number.isFinite(pef) ? pef : null,
    };
  }, [pefData]);
  const selectedPef = pefData[selectedPefIndex] ?? pefData[0] ?? null;
  const achieved = standard === null || monthlyPefCalculation.pef === null ? null : monthlyPefCalculation.pef >= standard;
  const achievementLabel = achieved === null ? standard === null ? "Standard not set" : "No Data" : achieved ? "Achieved" : "Not Achieved";

  return <div className="app-shell">
    <AppSidebar />
    <main className="main-area">
      <header className="topbar"><div className="breadcrumb"><Link href="/kpi">Workspace</Link><span className="crumb-separator">/</span><Link href="/kpi">KPI</Link><span className="crumb-separator">/</span><strong>EPEF Breakdown</strong></div><div className="topbar-actions"><ThemeSwitcher /><div className="user-chip"><div className="user-avatar">U</div><span>Extension Department</span></div><LogoutButton /></div></header>
      <div className="page-content fcr-breakdown-page pef-breakdown-page">
        <div className="page-heading-row fcr-breakdown-heading"><div><div className="eyebrow">KPI / BREAKDOWN</div><div className="fcr-title-line"><h1>EPEF Breakdown</h1><span className={`fcr-achievement-badge${achieved === null ? " fcr-achievement-pending" : achieved ? " fcr-achievement-achieved" : " fcr-achievement-not-achieved"}`}>{achievementLabel}</span></div><p className="page-subtitle">Formula-calculated European Production Efficiency (EPEF) for {monthLabel(month)}. Month is determined by Catching Date.</p></div><div className="breakdown-heading-actions"><MonthSwitcher month={month} months={availableMonths} /><Link className="secondary-button fcr-back-button" href="/kpi"><ArrowLeft className="icon" aria-hidden /> Back to KPI</Link></div></div>
        {error && <div className="kpi-error" role="alert"><AlertCircle className="icon" aria-hidden />{error}</div>}
        {isLoading ? <BreakdownLoader label="EPEF breakdown" /> : <>
          <section className="fcr-formula-grid" aria-label="EPEF formulas and monthly result">
            <article className="fcr-info-panel fcr-formula-panel">
              <div className="fcr-panel-kicker"><Scale className="icon" aria-hidden /> EPEF FORMULAS</div>
              <div className="fcr-formula-stack">
                <div className="fcr-formula fcr-formula-raw"><span>EPEF</span><span className="fcr-equals">=</span><span className="fcr-fraction"><span>Livability (%) × Average Live Weight (kg) × 100</span><i /><span>Age (days) × FCR</span></span></div>
                <div className="fcr-formula fcr-formula-weighted"><span>Livability</span><span className="fcr-equals">=</span><span className="fcr-fraction"><span>Catching Birds</span><i /><span>Input Chicks</span></span><span className="mortality-percent">× 100</span></div>
              </div>
              <div className="pef-value-substitution">
                <div className="pef-value-substitution-heading"><span>VALUE SUBSTITUTION</span>
                  {pefData.length > 0 && <label>Batch
                    <select value={Math.min(selectedPefIndex, pefData.length - 1)} onChange={(event) => setSelectedPefIndex(Number(event.target.value))} aria-label="Choose a batch for EPEF value substitution">
                      {pefData.map((item, index) => <option key={`${item.batch.batchNumber}-${index}`} value={index}>#{item.batch.batchNumber} · {item.batch.farmerName}</option>)}
                    </select>
                  </label>}
                </div>
                {selectedPef ? <div className="pef-value-substitution-flow">
                  <div className="pef-value-substitution-fraction">
                    <strong>{numberLabel(selectedPef.livability, 2)}% × {numberLabel(selectedPef.averageWeight, 2)} kg × 100</strong>
                    <i />
                    <strong>{numberLabel(selectedPef.age, 2)} days × {numberLabel(selectedPef.fcr, 3)}</strong>
                  </div>
                  <span>=</span>
                  <div className="pef-value-substitution-answer"><small>EPEF · BATCH #{selectedPef.batch.batchNumber}</small><strong>{numberLabel(selectedPef.value, 2)}</strong></div>
                </div> : <div className="fcr-chart-empty">No complete batch values are available for substitution.</div>}
              </div>
              <p className="fcr-source-note"><Database className="icon" aria-hidden /> Batch Age is the NOB-weighted average from <strong>CatchingBreakdown</strong> (Age × Total NOB ÷ Total NOB). Other formula inputs are from <strong>BuyBackBatches</strong>.</p>
            </article>
            <article className={`fcr-info-panel fcr-weighted-result-panel${achieved === null ? " fcr-weighted-result-pending" : achieved ? " fcr-weighted-result-achieved" : " fcr-weighted-result-not-achieved"}`}>
              <div className="fcr-result-panel-heading">
                <div className="fcr-panel-kicker"><Activity className="icon" aria-hidden /> MONTHLY EPEF</div>
                <span className="fcr-result-month">{monthLabel(month)}</span>
              </div>
              <div className="pef-month-calc-layout">
                <div className="pef-month-components" aria-label="Monthly EPEF input substitutions">
                  <article className="pef-month-component-card">
                    <span className="pef-month-component-label">LIVABILITY</span>
                    <strong className="pef-month-component-result">{monthlyPefCalculation.livability === null ? "—" : `${numberLabel(monthlyPefCalculation.livability, 2)}%`}</strong>
                    <small className="pef-month-component-formula">Total catching birds ÷ total input chicks × 100</small>
                    <div className="pef-month-component-values"><b>{numberLabel(monthlyPefCalculation.totalCatchingBirds, 0)}</b><i>÷</i><b>{numberLabel(monthlyPefCalculation.totalInputChicks, 0)}</b><i>× 100</i></div>
                  </article>
                  <article className="pef-month-component-card">
                    <span className="pef-month-component-label">AVERAGE LIVE WEIGHT</span>
                    <strong className="pef-month-component-result">{monthlyPefCalculation.averageWeight === null ? "—" : `${numberLabel(monthlyPefCalculation.averageWeight, 2)} kg`}</strong>
                    <small className="pef-month-component-formula">Σ (average weight × catching birds) ÷ total catching birds</small>
                    <div className="pef-month-component-values"><b>{numberLabel(monthlyPefCalculation.weightTimesBirds, 2)}</b><i>÷</i><b>{numberLabel(monthlyPefCalculation.totalCatchingBirds, 0)}</b></div>
                  </article>
                  <article className="pef-month-component-card">
                    <span className="pef-month-component-label">WEIGHTED AVERAGE AGE</span>
                    <strong className="pef-month-component-result">{monthlyPefCalculation.averageAge === null ? "—" : `${numberLabel(monthlyPefCalculation.averageAge, 2)} days`}</strong>
                    <small className="pef-month-component-formula">Σ (age × Total NOB) ÷ total NOB</small>
                    <div className="pef-month-component-values"><b>{numberLabel(monthlyPefCalculation.ageTimesNob, 2)}</b><i>÷</i><b>{numberLabel(monthlyPefCalculation.totalAgeNob, 0)}</b></div>
                  </article>
                  <article className="pef-month-component-card">
                    <span className="pef-month-component-label">WEIGHTED ERP FCR</span>
                    <strong className="pef-month-component-result">{monthlyPefCalculation.fcr === null ? "—" : numberLabel(monthlyPefCalculation.fcr, 3)}</strong>
                    <small className="pef-month-component-formula">Σ (ERP FCR × net weight) ÷ total net weight</small>
                    <div className="pef-month-component-values"><b>{numberLabel(monthlyPefCalculation.fcrTimesWeight, 2)}</b><i>÷</i><b>{numberLabel(monthlyPefCalculation.totalNetWeight, 2)} kg</b></div>
                  </article>
                </div>
                <aside className="pef-month-answer-card">
                  <span className="pef-month-answer-kicker">MONTHLY EPEF FORMULA</span>
                  <div className="pef-month-answer-expression">
                    <span><small>Livability</small><strong>{monthlyPefCalculation.livability === null ? "—" : `${numberLabel(monthlyPefCalculation.livability, 2)}%`}</strong></span>
                    <i>×</i><span><small>Average weight</small><strong>{monthlyPefCalculation.averageWeight === null ? "—" : `${numberLabel(monthlyPefCalculation.averageWeight, 2)} kg`}</strong></span>
                    <i>× 100 ÷</i><span><small>Age × FCR</small><strong>{monthlyPefCalculation.averageAge === null || monthlyPefCalculation.fcr === null ? "—" : `${numberLabel(monthlyPefCalculation.averageAge, 2)} × ${numberLabel(monthlyPefCalculation.fcr, 3)}`}</strong></span>
                  </div>
                  <div className="pef-month-answer-result"><span>MONTHLY EPEF</span><strong>{numberLabel(monthlyPefCalculation.pef, 2)}</strong><small>Calculated from {pefData.length} batches with complete inputs</small></div>
                </aside>
              </div>
              <div className="fcr-result-meta"><div className="fcr-weighted-standard"><span>EPEF STANDARD</span><strong>{standard === null ? "Not set" : `≥ ${numberLabel(standard, 3)}`}</strong></div><p className="fcr-assumption-note"><Info className="icon" aria-hidden /> Monthly EPEF is recalculated from this month’s combined inputs. Batch EPEF values are not averaged.</p></div>
            </article>
          </section>
          <section className="fcr-summary-grid" aria-label="EPEF month summary">
            <article><span><CalendarDays className="icon" aria-hidden /> CATCHING MONTH</span><strong>{monthLabel(month)}</strong></article>
            <article><span><BarChart3 className="icon" aria-hidden /> BATCHES INCLUDED</span><strong>{pefData.length} / {monthBatches.length}</strong></article>
            <article><span><Wheat className="icon" aria-hidden /> TOTAL INPUT CHICKS</span><strong>{numberLabel(monthlyPefCalculation.totalInputChicks, 0)}</strong></article>
            <article><span><Activity className="icon" aria-hidden /> TOTAL CATCHING BIRDS</span><strong>{numberLabel(monthlyPefCalculation.totalCatchingBirds, 0)}</strong></article>
          </section>
          {standard === null && <div className="fcr-standard-warning" role="status">EPEF Standard is not set. EPEF values are shown in blue without pass/fail coloring.</div>}
          <section className="fcr-chart-grid pef-chart-grid" aria-label="EPEF charts">
            <BatchPefChart data={pefData} standard={standard} />
            <PassedFailedChart passed={passed} failed={failed} total={pefData.length} standardIsSet={standard !== null} />
            <PefWeightScatter data={pefData} standard={standard} />
          </section>
          {monthBatches.length === 0 && <div className="kpi-state"><strong>No batches for {monthLabel(month)}</strong><span>No Catching Date records match the selected month.</span></div>}
        </>}
      </div>
      <CopyrightFooter />
    </main>
  </div>;
}
