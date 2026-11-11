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
import type { KpiStandards } from "@/lib/google-sheets";
import { BatchChartTooltip, useBatchChartTooltip } from "../components/batch-chart-tooltip";
import CopyrightFooter from "../../components/copyright-footer";

function monthLabel(month: string) {
  if (!/^\d{4}-\d{2}$/.test(month)) return "All catching months";
  const [year, monthNumber] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, monthNumber - 1, 1)));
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

type AverageWeightDatum = { batch: BatchRecord; value: number };

function AverageWeightByBatchChart({ data, standard }: { data: AverageWeightDatum[]; standard: number | null }) {
  const chartTooltip = useBatchChartTooltip();
  const width = Math.max(720, data.length * 34 + 76);
  const height = 292;
  const left = 54;
  const right = 18;
  const top = 22;
  const bottom = 80;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const maxValue = Math.max(1, standard ?? 0, ...data.map((row) => row.value)) * 1.12;
  const step = plotWidth / Math.max(data.length, 1);
  const barWidth = Math.min(20, step * .62);
  const standardY = standard === null ? null : top + plotHeight - (standard / maxValue) * plotHeight;

  return <section className="fcr-chart-panel">
    <div className="fcr-chart-heading"><div><h2>Average Weight by Batch</h2><p>Compare average bird weight across batches.</p></div><span>{data.length} batches</span></div>
    {data.length === 0 ? <div className="fcr-chart-empty">No Average Weight values are available for this month.</div> : <div className="fcr-chart-scroll">
      <svg className="fcr-chart-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Average Weight by batch column chart">
        <defs>
          <linearGradient id="average-weight-pass-gradient" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stopColor="#159653" /><stop offset="100%" stopColor="#42d987" /></linearGradient>
          <linearGradient id="average-weight-fail-gradient" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stopColor="#c92e39" /><stop offset="100%" stopColor="#ff7478" /></linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map((tick) => {
          const y = top + (plotHeight * tick) / 4;
          const value = maxValue * (1 - tick / 4);
          return <g key={tick}><line x1={left} x2={width - right} y1={y} y2={y} className="fcr-chart-gridline" /><text x={left - 9} y={y + 4} textAnchor="end" className="fcr-chart-tick">{numberLabel(value, 2)}</text></g>;
        })}
        {data.map(({ batch, value }, index) => {
          const barHeight = (value / maxValue) * plotHeight;
          const x = left + index * step + (step - barWidth) / 2;
          const y = top + plotHeight - barHeight;
          const fill = standard === null ? "#2876bb" : value >= standard ? "url(#average-weight-pass-gradient)" : "url(#average-weight-fail-gradient)";
          return <g key={`${batch.batchNumber}-${index}`}>
            <rect x={x} y={y} width={barWidth} height={Math.max(1, barHeight)} rx="3" fill={fill} tabIndex={0}
              onMouseEnter={(event) => chartTooltip.show(event, batch, "Average Weight (kg / bird)", `${numberLabel(value, 2)} kg`, standard === null ? undefined : value >= standard ? "Pass" : "Fail")}
              onMouseMove={chartTooltip.move} onMouseLeave={chartTooltip.hide}
              onFocus={(event) => chartTooltip.show(event, batch, "Average Weight (kg / bird)", `${numberLabel(value, 2)} kg`, standard === null ? undefined : value >= standard ? "Pass" : "Fail")}
              onBlur={chartTooltip.hide} />
            <text transform={`translate(${x + barWidth / 2},${top + plotHeight + 15}) rotate(-48)`} textAnchor="end" className="fcr-chart-batch-label">{batch.batchNumber}</text>
          </g>;
        })}
        {standardY !== null && <line x1={left} x2={width - right} y1={standardY} y2={standardY} className="fcr-chart-standard-line" />}
      </svg>
    </div>}
    {standard !== null && <div className="fcr-chart-legend"><span><i className="fcr-legend-dot fcr-legend-pass" />Average Weight ≥ Standard</span><span><i className="fcr-legend-dot fcr-legend-fail" />Average Weight &lt; Standard</span><span><i className="fcr-legend-line" />Standard line</span></div>}
    <BatchChartTooltip tooltip={chartTooltip.tooltip} />
  </section>;
}

function AverageWeightFcrScatter({
  data,
  averageWeightStandard,
  fcrStandard,
}: {
  data: { batch: BatchRecord; averageWeight: number; fcr: number }[];
  averageWeightStandard: number | null;
  fcrStandard: number | null;
}) {
  const chartTooltip = useBatchChartTooltip();
  const width = 720;
  const height = 330;
  const left = 64;
  const right = 24;
  const top = 22;
  const bottom = 52;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const rawXMin = data.length ? Math.min(...data.map((point) => point.averageWeight)) : 0;
  const rawXMax = data.length ? Math.max(...data.map((point) => point.averageWeight)) : 1;
  const rawYMin = data.length ? Math.min(...data.map((point) => point.fcr)) : 0;
  const rawYMax = data.length ? Math.max(...data.map((point) => point.fcr)) : 1;
  const xPad = (rawXMax - rawXMin) * .08 || .1;
  const yPad = (rawYMax - rawYMin) * .12 || .1;
  const xMin = Math.max(0, rawXMin - xPad);
  const xMax = rawXMax + xPad;
  const yMin = Math.max(0, rawYMin - yPad);
  const yMax = rawYMax + yPad;
  const xPos = (value: number) => left + ((value - xMin) / (xMax - xMin || 1)) * plotWidth;
  const yPos = (value: number) => top + plotHeight - ((value - yMin) / (yMax - yMin || 1)) * plotHeight;
  let trend: { x1: number; y1: number; x2: number; y2: number } | null = null;
  if (data.length > 1) {
    const meanX = data.reduce((sum, point) => sum + point.averageWeight, 0) / data.length;
    const meanY = data.reduce((sum, point) => sum + point.fcr, 0) / data.length;
    const denominator = data.reduce((sum, point) => sum + (point.averageWeight - meanX) ** 2, 0);
    if (denominator > 0) {
      const slope = data.reduce((sum, point) => sum + (point.averageWeight - meanX) * (point.fcr - meanY), 0) / denominator;
      const intercept = meanY - slope * meanX;
      trend = { x1: xMin, y1: intercept + slope * xMin, x2: xMax, y2: intercept + slope * xMax };
    }
  }

  return <section className="fcr-chart-panel">
    <div className="fcr-chart-heading"><div><h2>Average Weight vs FCR</h2><p>Explore the relationship between bird weight and feed conversion.</p></div><span>{data.length} batches</span></div>
    {data.length === 0 ? <div className="fcr-chart-empty">No batches have both values for this month.</div> : <div className="fcr-scatter-wrap">
      <svg className="fcr-scatter-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Scatter plot showing average weight against FCR">
        {[0, 1, 2, 3, 4].map((tick) => {
          const y = top + (plotHeight * tick) / 4;
          const x = left + (plotWidth * tick) / 4;
          const yValue = yMax - ((yMax - yMin) * tick) / 4;
          const xValue = xMin + ((xMax - xMin) * tick) / 4;
          return <g key={tick}>
            <line x1={left} x2={width - right} y1={y} y2={y} className="fcr-chart-gridline" />
            <line x1={x} x2={x} y1={top} y2={top + plotHeight} className="fcr-chart-gridline" />
            <text x={left - 9} y={y + 4} textAnchor="end" className="fcr-chart-tick">{numberLabel(yValue, 2)}</text>
            <text x={x} y={height - 22} textAnchor="middle" className="fcr-chart-tick">{numberLabel(xValue, 2)}</text>
          </g>;
        })}
        {averageWeightStandard !== null && averageWeightStandard >= xMin && averageWeightStandard <= xMax && <line x1={xPos(averageWeightStandard)} x2={xPos(averageWeightStandard)} y1={top} y2={top + plotHeight} className="fcr-chart-standard-line" />}
        {fcrStandard !== null && fcrStandard >= yMin && fcrStandard <= yMax && <line x1={left} x2={width - right} y1={yPos(fcrStandard)} y2={yPos(fcrStandard)} className="fcr-chart-standard-line fcr-chart-standard-line-alt" />}
        {trend && <line x1={xPos(trend.x1)} y1={yPos(Math.max(yMin, Math.min(yMax, trend.y1)))} x2={xPos(trend.x2)} y2={yPos(Math.max(yMin, Math.min(yMax, trend.y2)))} className="fcr-scatter-trend" />}
        {data.map(({ batch, averageWeight, fcr }, index) => {
          const weightPassed = averageWeightStandard !== null && averageWeight >= averageWeightStandard;
          const fcrPassed = fcrStandard !== null && fcr <= fcrStandard;
          const bothStandardsSet = averageWeightStandard !== null && fcrStandard !== null;
          const pointClass = weightPassed && fcrPassed
            ? "fcr-scatter-point fcr-scatter-point-pass"
            : weightPassed
              ? "fcr-scatter-point avg-weight-scatter-weight-only"
              : "fcr-scatter-point fcr-scatter-point-fail";
          const pointFill = weightPassed && fcrPassed ? "#20bd69" : weightPassed ? "#f5c842" : "#f0444b";
          const status = bothStandardsSet ? weightPassed && fcrPassed ? "Pass" : "Fail" : undefined;
          return <circle key={`${batch.batchNumber}-${index}`} cx={xPos(averageWeight)} cy={yPos(fcr)} r="5" tabIndex={0} className={pointClass} fill={pointFill}
          onMouseEnter={(event) => chartTooltip.show(event, batch, "Average Weight vs FCR", "", status, { leftLabel: "AVERAGE WEIGHT", leftValue: `${numberLabel(averageWeight, 2)} kg`, rightLabel: "FCR", rightValue: numberLabel(fcr, 3) })}
          onMouseMove={chartTooltip.move} onMouseLeave={chartTooltip.hide}
          onFocus={(event) => chartTooltip.show(event, batch, "Average Weight vs FCR", "", status, { leftLabel: "AVERAGE WEIGHT", leftValue: `${numberLabel(averageWeight, 2)} kg`, rightLabel: "FCR", rightValue: numberLabel(fcr, 3) })}
          onBlur={chartTooltip.hide} />;
        })}
        <text x={left + plotWidth / 2} y={height - 3} textAnchor="middle" className="fcr-chart-axis-label">Average Weight (kg / bird)</text>
        <text transform={`translate(16 ${top + plotHeight / 2}) rotate(-90)`} textAnchor="middle" className="fcr-chart-axis-label">FCR (Yalu ERP)</text>
      </svg>
    </div>}
    <BatchChartTooltip tooltip={chartTooltip.tooltip} />
    <div className="fcr-chart-legend">
      <span><i className="fcr-legend-dot fcr-legend-pass" />Weight and FCR passed</span>
      <span><i className="fcr-legend-dot fcr-legend-weight-pass" />Weight passed only</span>
      <span><i className="fcr-legend-dot fcr-legend-fail" />Other results</span>
      {averageWeightStandard !== null && <span><i className="fcr-legend-line" />Average Weight Standard</span>}
      {fcrStandard !== null && <span><i className="fcr-legend-line fcr-legend-line-alt" />FCR Standard</span>}
    </div>
  </section>;
}

export default function AverageWeightBreakdownClient({ month }: { month: string }) {
  const [batches, setBatches] = useState<BatchRecord[]>([]);
  const [standard, setStandard] = useState<number | null>(null);
  const [fcrStandard, setFcrStandard] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/batches", { cache: "no-store" }).then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load batch records.");
        return Array.isArray(result.batches) ? result.batches as BatchRecord[] : [];
      }),
      fetch("/api/reports/kpi/standards", { cache: "no-store" }).then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load KPI standards.");
        return result.standards as KpiStandards | undefined;
      }),
    ]).then(([loadedBatches, standards]) => {
      if (!active) return;
      setBatches(loadedBatches);
      setStandard(standards?.averageWeight?.standard ?? null);
      setFcrStandard(standards?.fcr?.standard ?? null);
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Could not load Average Weight breakdown data.");
    }).finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const availableMonths = useMemo(() => monthsFromBatches(batches, month), [batches, month]);
  const monthBatches = useMemo(() => batches
    .filter((batch) => String(batch.batchNumber ?? "").trim() !== "")
    .filter((batch) => Boolean(batch.catchingDate))
    .filter((batch) => !/^\d{4}-\d{2}$/.test(month) || String(batch.catchingDate).slice(0, 7) === month)
    .sort((a, b) => String(a.batchNumber).localeCompare(String(b.batchNumber), "en", { numeric: true })), [batches, month]);

  const weightData = useMemo(() => monthBatches.flatMap((batch) => {
    const value = numberValue(batch.averageWeight);
    return value === null ? [] : [{ batch, value }];
  }), [monthBatches]);
  const scatterData = useMemo(() => monthBatches.flatMap((batch) => {
    const averageWeight = numberValue(batch.averageWeight);
    const fcr = numberValue(batch.fcr);
    return averageWeight === null || fcr === null ? [] : [{ batch, averageWeight, fcr }];
  }), [monthBatches]);
  const weightedRows = useMemo(() => monthBatches.flatMap((batch) => {
    const averageWeight = numberValue(batch.averageWeight);
    const birds = numberValue(batch.catchingBirds);
    return averageWeight === null || birds === null || birds <= 0 ? [] : [{ averageWeight, birds }];
  }), [monthBatches]);
  const birdTotal = weightedRows.reduce((sum, row) => sum + row.birds, 0);
  const weightedNumerator = weightedRows.reduce((sum, row) => sum + row.averageWeight * row.birds, 0);
  const weightedAverage = birdTotal > 0 ? weightedNumerator / birdTotal : null;
  const achieved = standard === null || weightedAverage === null ? null : weightedAverage >= standard;
  const achievementLabel = achieved === null ? standard === null ? "Standard not set" : "No Data" : achieved ? "Achieved" : "Not Achieved";

  return <div className="app-shell">
    <AppSidebar />
    <main className="main-area">
      <header className="topbar">
        <div className="breadcrumb"><Link href="/kpi">Workspace</Link><span className="crumb-separator">/</span><Link href="/kpi">KPI</Link><span className="crumb-separator">/</span><strong>Average Weight Breakdown</strong></div>
        <div className="topbar-actions"><ThemeSwitcher /><div className="user-chip"><div className="user-avatar">U</div><span>Extension Department</span></div><LogoutButton /></div>
      </header>

      <div className="page-content fcr-breakdown-page average-weight-breakdown-page">
        <div className="page-heading-row fcr-breakdown-heading">
          <div><div className="eyebrow">KPI / BREAKDOWN</div><div className="fcr-title-line"><h1>Average Weight Breakdown</h1><span className={`fcr-achievement-badge${achieved === null ? " fcr-achievement-pending" : achieved ? " fcr-achievement-achieved" : " fcr-achievement-not-achieved"}`}>{achievementLabel}</span></div><p className="page-subtitle">Batch-level bird weight for {monthLabel(month)}. Month is determined by Catching Date.</p></div>
          <div className="breakdown-heading-actions"><MonthSwitcher month={month} months={availableMonths} /><Link className="secondary-button fcr-back-button" href="/kpi"><ArrowLeft className="icon" aria-hidden /> Back to KPI</Link></div>
        </div>

        {error && <div className="kpi-error" role="alert"><AlertCircle className="icon" aria-hidden />{error}</div>}
        {isLoading ? <BreakdownLoader label="Average Weight breakdown" /> : <>
          <section className="fcr-formula-grid" aria-label="Average Weight formulas and monthly result">
            <article className="fcr-info-panel fcr-formula-panel">
              <div className="fcr-panel-kicker"><Scale className="icon" aria-hidden /> AVERAGE WEIGHT FORMULAS</div>
              <div className="fcr-formula-stack">
                <div className="fcr-formula fcr-formula-raw"><span>Average Weight</span><span className="fcr-equals">=</span><span className="fcr-fraction"><span>Total Net Weight (kg)</span><i /><span>Total Catching Birds</span></span></div>
                <div className="fcr-formula fcr-formula-weighted"><span>Weighted Average</span><span className="fcr-equals">=</span><span className="fcr-fraction"><span>Σ (Average Weight × Catching Birds)</span><i /><span>Σ Catching Birds</span></span></div>
              </div>
              <p className="fcr-source-note"><Database className="icon" aria-hidden /> Batch Average Weight and Catching Birds values come from the saved <strong>BuyBackBatches</strong> records.</p>
            </article>
            <article className={`fcr-info-panel fcr-weighted-result-panel${achieved === null ? " fcr-weighted-result-pending" : achieved ? " fcr-weighted-result-achieved" : " fcr-weighted-result-not-achieved"}`}>
              <div className="fcr-result-panel-heading"><div className="fcr-panel-kicker"><Activity className="icon" aria-hidden /> WEIGHTED MONTH RESULT</div><span className="fcr-result-month">{monthLabel(month)}</span></div>
              <div className="fcr-calculation-flow" aria-label={`Weighted Average Weight calculation: ${numberLabel(weightedNumerator, 2)} divided by ${numberLabel(birdTotal, 0)} equals ${numberLabel(weightedAverage, 2)}`}>
                <div className="fcr-substituted-fraction">
                  <div><span>Σ (Average Weight × Catching Birds)</span><strong>{numberLabel(weightedNumerator, 2)}</strong></div>
                  <i />
                  <div><span>Σ Catching Birds</span><strong>{numberLabel(birdTotal, 0)} birds</strong></div>
                </div>
                <span className="fcr-substitution-equals">=</span>
                <div className="fcr-answer-value"><span>WEIGHTED AVERAGE WEIGHT</span><strong>{numberLabel(weightedAverage, 2)} kg</strong></div>
              </div>
              <div className="fcr-result-meta"><div className="fcr-weighted-standard"><span>STANDARD</span><strong>{standard === null ? "Not set" : `≥ ${numberLabel(standard, 2)} kg`}</strong></div><p className="fcr-assumption-note"><Info className="icon" aria-hidden /> Weighted from {weightedRows.length} batches with Average Weight and positive Catching Birds.</p></div>
            </article>
          </section>

          <section className="fcr-summary-grid" aria-label="Average Weight month summary">
            <article><span><CalendarDays className="icon" aria-hidden /> CATCHING MONTH</span><strong>{monthLabel(month)}</strong></article>
            <article><span><BarChart3 className="icon" aria-hidden /> BATCHES WITH AVERAGE WEIGHT</span><strong>{weightData.length}</strong></article>
            <article><span><Wheat className="icon" aria-hidden /> CATCHING BIRDS WEIGHTED</span><strong>{numberLabel(birdTotal, 0)}</strong></article>
            <article><span><Scale className="icon" aria-hidden /> AVERAGE WEIGHT STANDARD</span><strong>{standard === null ? "Not set" : `${numberLabel(standard, 2)} kg`}</strong></article>
          </section>

          {standard === null && <div className="fcr-standard-warning" role="status">Average Weight Standard is not set. Batch values are shown, but achievement coloring is unavailable.</div>}
          <section className="fcr-chart-grid average-weight-chart-grid" aria-label="Average Weight charts">
            <AverageWeightByBatchChart data={weightData} standard={standard} />
            <AverageWeightFcrScatter data={scatterData} averageWeightStandard={standard} fcrStandard={fcrStandard} />
          </section>
          {monthBatches.length === 0 && <div className="kpi-state"><strong>No batches for {monthLabel(month)}</strong><span>No Catching Date records match this selected month.</span></div>}
        </>}
      </div>
      <CopyrightFooter />
    </main>
  </div>;
}
