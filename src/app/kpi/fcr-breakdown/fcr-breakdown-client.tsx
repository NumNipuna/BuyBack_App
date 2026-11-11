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

type Datum = { batch: BatchRecord; value: number };

function VerticalBatchChart({
  title,
  subtitle,
  metricLabel,
  data,
  color = "#2379c9",
  standard = null,
}: {
  title: string;
  subtitle: string;
  metricLabel: string;
  data: Datum[];
  color?: string;
  standard?: number | null;
}) {
  const chartTooltip = useBatchChartTooltip();
  const width = Math.max(720, data.length * 34 + 76);
  const height = 292;
  const left = 54;
  const right = 18;
  const top = 22;
  const bottom = 80;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const chartId = title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const passGradientId = `${chartId}-pass-gradient`;
  const failGradientId = `${chartId}-fail-gradient`;
  const defaultGradientId = `${chartId}-default-gradient`;
  const maxValue = Math.max(1, standard ?? 0, ...data.map(({ value }) => value)) * 1.12;
  const step = plotWidth / Math.max(data.length, 1);
  const barWidth = Math.min(20, step * 0.62);
  const standardY = standard === null ? null : top + plotHeight - (standard / maxValue) * plotHeight;

  return (
    <section className="fcr-chart-panel">
      <div className="fcr-chart-heading"><div><h2>{title}</h2><p>{subtitle}</p></div><span>{data.length} batches</span></div>
      {data.length === 0 ? <div className="fcr-chart-empty">No values are available for this chart in the selected month.</div> :
        <div className="fcr-chart-scroll">
          <svg className="fcr-chart-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title}>
            <defs>
              <linearGradient id={passGradientId} x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stopColor="#159653" /><stop offset="100%" stopColor="#42d987" /></linearGradient>
              <linearGradient id={failGradientId} x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stopColor="#c92e39" /><stop offset="100%" stopColor="#ff7478" /></linearGradient>
              <linearGradient id={defaultGradientId} x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stopColor={color} /><stop offset="100%" stopColor="#83b9e8" /></linearGradient>
            </defs>
            {[0, 1, 2, 3, 4].map((tick) => {
              const y = top + (plotHeight * tick) / 4;
              const value = maxValue * (1 - tick / 4);
              return <g key={tick}>
                <line x1={left} x2={width - right} y1={y} y2={y} className="fcr-chart-gridline" />
                <text x={left - 9} y={y + 4} textAnchor="end" className="fcr-chart-tick">{numberLabel(value, 1)}</text>
              </g>;
            })}
            {data.map(({ batch, value }, index) => {
              const barHeight = (value / maxValue) * plotHeight;
              const x = left + index * step + (step - barWidth) / 2;
              const y = top + plotHeight - barHeight;
              const fill = standard === null ? `url(#${defaultGradientId})` : value <= standard ? `url(#${passGradientId})` : `url(#${failGradientId})`;
              return <g key={`${batch.batchNumber}-${index}`}>
                <rect x={x} y={y} width={barWidth} height={Math.max(1, barHeight)} rx="3" fill={fill} tabIndex={0}
                  onMouseEnter={(event) => chartTooltip.show(event, batch, metricLabel, `${numberLabel(value, 3)}`, standard === null ? undefined : value <= standard ? "Pass" : "Fail")}
                  onMouseMove={chartTooltip.move} onMouseLeave={chartTooltip.hide}
                  onFocus={(event) => chartTooltip.show(event, batch, metricLabel, `${numberLabel(value, 3)}`, standard === null ? undefined : value <= standard ? "Pass" : "Fail")}
                  onBlur={chartTooltip.hide} />
                <text transform={`translate(${x + barWidth / 2},${top + plotHeight + 15}) rotate(-48)`} textAnchor="end" className="fcr-chart-batch-label">{batch.batchNumber}</text>
              </g>;
            })}
            {standardY !== null && <g>
              <line x1={left} x2={width - right} y1={standardY} y2={standardY} className="fcr-chart-standard-line" />
            </g>}
          </svg>
        </div>}
      {standard !== null && <div className="fcr-chart-legend"><span><i className="fcr-legend-dot fcr-legend-pass" />FCR ≤ Standard (pass)</span><span><i className="fcr-legend-dot fcr-legend-fail" />FCR &gt; Standard (fail)</span><span><i className="fcr-legend-line" />Standard line</span></div>}
      <BatchChartTooltip tooltip={chartTooltip.tooltip} />
    </section>
  );
}

function ScatterChart({ data, standard }: { data: { batch: BatchRecord; x: number; y: number }[]; standard: number | null }) {
  const chartTooltip = useBatchChartTooltip();
  const width = 720;
  const height = 330;
  const left = 62;
  const right = 24;
  const top = 22;
  const bottom = 52;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const rawXMin = data.length ? Math.min(...data.map((point) => point.x)) : 0;
  const rawXMax = data.length ? Math.max(...data.map((point) => point.x)) : 1;
  const rawYMin = data.length ? Math.min(...data.map((point) => point.y)) : 0;
  const rawYMax = data.length ? Math.max(...data.map((point) => point.y)) : 1;
  const xPad = (rawXMax - rawXMin) * 0.08 || 1;
  const yPad = (rawYMax - rawYMin) * 0.12 || 0.1;
  const xMin = Math.max(0, rawXMin - xPad);
  const xMax = rawXMax + xPad;
  const yMin = Math.max(0, rawYMin - yPad);
  const yMax = rawYMax + yPad;
  const xPos = (value: number) => left + ((value - xMin) / (xMax - xMin || 1)) * plotWidth;
  const yPos = (value: number) => top + plotHeight - ((value - yMin) / (yMax - yMin || 1)) * plotHeight;

  let regression: { x1: number; y1: number; x2: number; y2: number } | null = null;
  if (data.length > 1) {
    const meanX = data.reduce((sum, point) => sum + point.x, 0) / data.length;
    const meanY = data.reduce((sum, point) => sum + point.y, 0) / data.length;
    const denominator = data.reduce((sum, point) => sum + (point.x - meanX) ** 2, 0);
    if (denominator > 0) {
      const slope = data.reduce((sum, point) => sum + (point.x - meanX) * (point.y - meanY), 0) / denominator;
      const intercept = meanY - slope * meanX;
      regression = { x1: xMin, y1: intercept + slope * xMin, x2: xMax, y2: intercept + slope * xMax };
    }
  }

  return (
    <section className="fcr-chart-panel">
      <div className="fcr-chart-heading"><div><h2>Feed Bags / 1,000 vs FCR</h2><p>Each point is one batch; hover a point to see its batch number.</p></div><span>{data.length} batches</span></div>
      {data.length === 0 ? <div className="fcr-chart-empty">No batches have both values in this month.</div> :
        <div className="fcr-scatter-wrap"><svg className="fcr-scatter-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Scatter chart showing feed bags per 1,000 birds against FCR">
          {[0, 1, 2, 3, 4].map((tick) => {
            const y = top + (plotHeight * tick) / 4;
            const x = left + (plotWidth * tick) / 4;
            const yValue = yMax - ((yMax - yMin) * tick) / 4;
            const xValue = xMin + ((xMax - xMin) * tick) / 4;
            return <g key={tick}>
              <line x1={left} x2={width - right} y1={y} y2={y} className="fcr-chart-gridline" />
              <line x1={x} x2={x} y1={top} y2={top + plotHeight} className="fcr-chart-gridline" />
              <text x={left - 9} y={y + 4} textAnchor="end" className="fcr-chart-tick">{numberLabel(yValue, 2)}</text>
              <text x={x} y={height - 22} textAnchor="middle" className="fcr-chart-tick">{numberLabel(xValue, 1)}</text>
            </g>;
          })}
          {standard !== null && standard >= yMin && standard <= yMax && <line x1={left} x2={width - right} y1={yPos(standard)} y2={yPos(standard)} className="fcr-chart-standard-line" />}
          {regression && <line x1={xPos(regression.x1)} y1={yPos(Math.max(yMin, Math.min(yMax, regression.y1)))} x2={xPos(regression.x2)} y2={yPos(Math.max(yMin, Math.min(yMax, regression.y2)))} className="fcr-scatter-trend" />}
          {data.map(({ batch, x, y }, index) => <circle key={`${batch.batchNumber}-${index}`} cx={xPos(x)} cy={yPos(y)} r="5" tabIndex={0} className={standard === null || y <= standard ? "fcr-scatter-point fcr-scatter-point-pass" : "fcr-scatter-point fcr-scatter-point-fail"}
            onMouseEnter={(event) => chartTooltip.show(event, batch, "Feed Bags / 1,000", numberLabel(x, 2), standard === null ? undefined : y <= standard ? "Pass" : "Fail")}
            onMouseMove={chartTooltip.move} onMouseLeave={chartTooltip.hide}
            onFocus={(event) => chartTooltip.show(event, batch, "Feed Bags / 1,000", numberLabel(x, 2), standard === null ? undefined : y <= standard ? "Pass" : "Fail")}
            onBlur={chartTooltip.hide} />)}
          <text x={left + plotWidth / 2} y={height - 3} textAnchor="middle" className="fcr-chart-axis-label">Feed Bags / 1,000 Birds</text>
          <text transform={`translate(16 ${top + plotHeight / 2}) rotate(-90)`} textAnchor="middle" className="fcr-chart-axis-label">FCR (Yalu ERP)</text>
        </svg></div>}
      <BatchChartTooltip tooltip={chartTooltip.tooltip} />
    </section>
  );
}

function FeedBagsChart({ data }: { data: Datum[] }) {
  const chartTooltip = useBatchChartTooltip();
  const sorted = [...data].sort((a, b) => b.value - a.value);
  const max = Math.max(1, ...sorted.map(({ value }) => value));
  return (
    <section className="fcr-chart-panel">
      <div className="fcr-chart-heading"><div><h2>Total Feed Bags by Batch</h2><p>Compare total feed consumption across batches.</p></div><span>{sorted.length} batches</span></div>
      {sorted.length === 0 ? <div className="fcr-chart-empty">No feed bag totals are available for this month.</div> :
        <div className="fcr-feed-bars-scroll"><div className="fcr-feed-bars">
          {sorted.map(({ batch, value }, index) => <div className="fcr-feed-row" key={`${batch.batchNumber}-${index}`} tabIndex={0}
            onMouseEnter={(event) => chartTooltip.show(event, batch, "Total Feed Bags", numberLabel(value, 2))}
            onMouseMove={chartTooltip.move} onMouseLeave={chartTooltip.hide}
            onFocus={(event) => chartTooltip.show(event, batch, "Total Feed Bags", numberLabel(value, 2))}
            onBlur={chartTooltip.hide}>
            <strong>#{batch.batchNumber}</strong><div className="fcr-feed-track"><span style={{ width: `${(value / max) * 100}%` }} /></div><span>{numberLabel(value, 1)}</span>
          </div>)}
        </div></div>}
      <BatchChartTooltip tooltip={chartTooltip.tooltip} />
    </section>
  );
}

export default function FcrBreakdownClient({ month }: { month: string }) {
  const [batches, setBatches] = useState<BatchRecord[]>([]);
  const [standard, setStandard] = useState<number | null>(null);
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
      setStandard(standards?.fcr?.standard ?? null);
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Could not load FCR breakdown data.");
    }).finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const availableMonths = useMemo(() => monthsFromBatches(batches, month), [batches, month]);
  const monthBatches = useMemo(() => batches
    .filter((batch) => String(batch.batchNumber ?? "").trim() !== "")
    .filter((batch) => Boolean(batch.catchingDate))
    .filter((batch) => !/^\d{4}-\d{2}$/.test(month) || String(batch.catchingDate).slice(0, 7) === month)
    .sort((a, b) => String(a.batchNumber).localeCompare(String(b.batchNumber), "en", { numeric: true })), [batches, month]);

  const fcrData = useMemo(() => monthBatches.flatMap((batch) => {
    const value = numberValue(batch.fcr);
    return value === null ? [] : [{ batch, value }];
  }), [monthBatches]);
  const netWeightData = useMemo(() => monthBatches.flatMap((batch) => {
    const value = numberValue(batch.netWeight);
    return value === null ? [] : [{ batch, value }];
  }), [monthBatches]);
  const feedBagsPerThousandData = useMemo(() => monthBatches.flatMap((batch) => {
    const x = numberValue(batch.feedBagsPer1000);
    const y = numberValue(batch.fcr);
    return x === null || y === null ? [] : [{ batch, x, y }];
  }), [monthBatches]);
  const totalFeedData = useMemo(() => monthBatches.flatMap((batch) => {
    const value = numberValue(batch.totalFeedBagQuantity);
    return value === null ? [] : [{ batch, value }];
  }), [monthBatches]);

  const weightedFcrRows = useMemo(() => monthBatches.flatMap((batch) => {
    const fcr = numberValue(batch.fcr);
    const netWeight = numberValue(batch.netWeight);
    return fcr === null || netWeight === null || netWeight <= 0 ? [] : [{ fcr, netWeight }];
  }), [monthBatches]);
  const weightTotal = weightedFcrRows.reduce((sum, row) => sum + row.netWeight, 0);
  const weightedNumerator = weightedFcrRows.reduce((sum, row) => sum + row.fcr * row.netWeight, 0);
  const weightedAverageFcr = weightTotal > 0
    ? weightedNumerator / weightTotal
    : null;
  const weightedAchievement = standard === null || weightedAverageFcr === null
    ? null
    : weightedAverageFcr <= standard;
  const achievementLabel = weightedAchievement === null
    ? standard === null ? "Standard not set" : "No Data"
    : weightedAchievement ? "Achieved" : "Not Achieved";
  const passCount = standard === null ? null : fcrData.filter(({ value }) => value <= standard).length;
  const failCount = passCount === null ? null : fcrData.length - passCount;

  return (
    <div className="app-shell">
      <AppSidebar />
      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><Link href="/kpi">Workspace</Link><span className="crumb-separator">/</span><Link href="/kpi">KPI</Link><span className="crumb-separator">/</span><strong>FCR Breakdown</strong></div>
          <div className="topbar-actions"><ThemeSwitcher /><div className="user-chip"><div className="user-avatar">U</div><span>Extension Department</span></div><LogoutButton /></div>
        </header>

        <div className="page-content fcr-breakdown-page">
          <div className="page-heading-row fcr-breakdown-heading">
            <div><div className="eyebrow">KPI / BREAKDOWN</div><div className="fcr-title-line"><h1>FCR Rate Breakdown</h1><span className={`fcr-achievement-badge${weightedAchievement === null ? " fcr-achievement-pending" : weightedAchievement ? " fcr-achievement-achieved" : " fcr-achievement-not-achieved"}`}>{achievementLabel}</span></div><p className="page-subtitle">Batch-level feed efficiency for {monthLabel(month)}. Month is determined by Catching Date.</p></div>
            <div className="breakdown-heading-actions"><MonthSwitcher month={month} months={availableMonths} /><Link className="secondary-button fcr-back-button" href="/kpi"><ArrowLeft className="icon" aria-hidden /> Back to KPI</Link></div>
          </div>

          {error && <div className="kpi-error" role="alert"><AlertCircle className="icon" aria-hidden />{error}</div>}
          {isLoading ? <BreakdownLoader label="FCR breakdown" /> : <>
            <section className="fcr-formula-grid" aria-label="Weighted FCR formula and monthly result">
              <article className="fcr-info-panel fcr-formula-panel">
                <div className="fcr-panel-kicker"><Scale className="icon" aria-hidden /> FCR FORMULAS</div>
                <div className="fcr-formula-stack">
                  <div className="fcr-formula fcr-formula-raw"><span>FCR</span><span className="fcr-equals">=</span><span className="fcr-fraction"><span>Total Feed Consumed</span><i /><span>Total Weight Gain</span></span></div>
                  <div className="fcr-formula fcr-formula-weighted"><span>Weighted FCR</span><span className="fcr-equals">=</span><span className="fcr-fraction"><span>Σ (FCR × Net Weight)</span><i /><span>Σ Net Weight</span></span></div>
                </div>
                <p className="fcr-source-note"><Database className="icon" aria-hidden /> Batch FCR values used in this page come directly from <strong>Yalu ERP</strong>.</p>
              </article>
              <article className={`fcr-info-panel fcr-weighted-result-panel${weightedAchievement === null ? " fcr-weighted-result-pending" : weightedAchievement ? " fcr-weighted-result-achieved" : " fcr-weighted-result-not-achieved"}`}>
                <div className="fcr-result-panel-heading"><div className="fcr-panel-kicker"><Activity className="icon" aria-hidden /> WEIGHTED MONTH RESULT</div><span className="fcr-result-month">{monthLabel(month)}</span></div>
                <div className="fcr-calculation-flow" aria-label={`Weighted FCR calculation: ${numberLabel(weightedNumerator, 2)} divided by ${numberLabel(weightTotal, 2)} equals ${numberLabel(weightedAverageFcr, 3)}`}>
                  <div className="fcr-substituted-fraction">
                    <div><span>Σ (FCR × Net Weight)</span><strong>{numberLabel(weightedNumerator, 2)}</strong></div>
                    <i />
                    <div><span>Σ Net Weight</span><strong>{numberLabel(weightTotal, 2)} kg</strong></div>
                  </div>
                  <span className="fcr-substitution-equals">=</span>
                  <div className="fcr-answer-value"><span>AVERAGE ERP FCR</span><strong>{numberLabel(weightedAverageFcr, 3)}</strong></div>
                </div>
                <div className="fcr-result-meta"><div className="fcr-weighted-standard"><span>STANDARD</span><strong>{standard === null ? "Not set" : `≤ ${numberLabel(standard, 3)}`}</strong></div><p className="fcr-assumption-note"><Info className="icon" aria-hidden /> Weighted from {weightedFcrRows.length} batches with ERP FCR and positive Net Weight.</p></div>
              </article>
            </section>

            <section className="fcr-summary-grid" aria-label="FCR month summary">
              <article><span><CalendarDays className="icon" aria-hidden /> CATCHING MONTH</span><strong>{monthLabel(month)}</strong></article>
              <article><span><BarChart3 className="icon" aria-hidden /> BATCHES WITH ERP FCR</span><strong>{fcrData.length}</strong></article>
              <article><span><Wheat className="icon" aria-hidden /> WEIGHT INCLUDED</span><strong>{numberLabel(weightTotal, 0)} kg</strong></article>
              <article><span><Scale className="icon" aria-hidden /> FCR STANDARD</span><strong>{numberLabel(standard, 3)}</strong></article>
            </section>

            {standard === null && <div className="fcr-standard-warning" role="status">FCR Standard is not set. FCR values are still shown, but Pass/Fail coloring and counts are unavailable.</div>}
            {standard !== null && <div className="fcr-pass-fail-summary"><span><i className="fcr-legend-dot fcr-legend-pass" />Pass <strong>{passCount}</strong></span><span><i className="fcr-legend-dot fcr-legend-fail" />Fail <strong>{failCount}</strong></span><small>For this batch breakdown, FCR at or below the saved Standard is counted as Pass.</small></div>}

            <section className="fcr-chart-grid" aria-label="FCR visual breakdown charts">
              <VerticalBatchChart title="FCR by Batch" subtitle="Compare Yalu ERP FCR values with the saved Standard line." metricLabel="FCR (Yalu ERP)" data={fcrData} color="#2379c9" standard={standard} />
              <VerticalBatchChart title="Net Weight by Batch" subtitle="Compare production weight across batches." metricLabel="Net Weight (kg)" data={netWeightData} color="#8059c7" />
              <ScatterChart data={feedBagsPerThousandData} standard={standard} />
              <FeedBagsChart data={totalFeedData} />
            </section>

            {monthBatches.length === 0 && <div className="kpi-state"><strong>No batches for {monthLabel(month)}</strong><span>No Catching Date records match this selected month.</span></div>}
          </>}
        </div>
        <CopyrightFooter />
      </main>
    </div>
  );
}
