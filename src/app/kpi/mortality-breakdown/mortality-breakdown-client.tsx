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

type MortalityDatum = { batch: BatchRecord; value: number };

function MortalityByBatchChart({ data, standard }: { data: MortalityDatum[]; standard: number | null }) {
  const tooltip = useBatchChartTooltip();
  const width = Math.max(720, data.length * 34 + 76);
  const height = 292;
  const left = 58;
  const right = 18;
  const top = 22;
  const bottom = 80;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const maxValue = Math.max(0.1, standard ?? 0, ...data.map(({ value }) => value)) * 1.15;
  const step = plotWidth / Math.max(data.length, 1);
  const barWidth = Math.min(20, step * .62);
  const standardY = standard === null ? null : top + plotHeight - standard / maxValue * plotHeight;

  return <section className="fcr-chart-panel">
    <div className="fcr-chart-heading"><div><h2>Mortality Rate by Batch</h2><p>Batch rate = Mortality Birds ÷ Input Chicks × 100.</p></div><span>{data.length} batches</span></div>
    {data.length === 0 ? <div className="fcr-chart-empty">No batches have enough data to calculate mortality rate.</div> : <div className="fcr-chart-scroll">
      <svg className="fcr-chart-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Mortality Rate by batch column chart">
        <defs>
          <linearGradient id="mortality-pass-gradient" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stopColor="#159653" /><stop offset="100%" stopColor="#42d987" /></linearGradient>
          <linearGradient id="mortality-fail-gradient" x1="0" y1="1" x2="0" y2="0"><stop offset="0%" stopColor="#c92e39" /><stop offset="100%" stopColor="#ff7478" /></linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map((tick) => {
          const y = top + plotHeight * tick / 4;
          return <g key={tick}><line x1={left} x2={width - right} y1={y} y2={y} className="fcr-chart-gridline" /><text x={left - 9} y={y + 4} textAnchor="end" className="fcr-chart-tick">{numberLabel(maxValue * (1 - tick / 4), 1)}%</text></g>;
        })}
        {data.map(({ batch, value }, index) => {
          const barHeight = value / maxValue * plotHeight;
          const x = left + index * step + (step - barWidth) / 2;
          const y = top + plotHeight - barHeight;
          const passed = standard !== null && value <= standard;
          const fill = standard === null ? "#2876bb" : passed ? "url(#mortality-pass-gradient)" : "url(#mortality-fail-gradient)";
          const status = standard === null ? undefined : passed ? "Pass" : "Fail";
          return <g key={`${batch.batchNumber}-${index}`}>
            <rect x={x} y={y} width={barWidth} height={Math.max(1, barHeight)} rx="3" fill={fill} tabIndex={0}
              onMouseEnter={(event) => tooltip.show(event, batch, "Mortality Rate", `${numberLabel(value, 2)}%`, status)} onMouseMove={tooltip.move} onMouseLeave={tooltip.hide}
              onFocus={(event) => tooltip.show(event, batch, "Mortality Rate", `${numberLabel(value, 2)}%`, status)} onBlur={tooltip.hide} />
            <text transform={`translate(${x + barWidth / 2},${top + plotHeight + 15}) rotate(-48)`} textAnchor="end" className="fcr-chart-batch-label">{batch.batchNumber}</text>
          </g>;
        })}
        {standardY !== null && <line x1={left} x2={width - right} y1={standardY} y2={standardY} className="fcr-chart-standard-line" />}
      </svg>
    </div>}
    {standard !== null && <div className="fcr-chart-legend"><span><i className="fcr-legend-dot fcr-legend-pass" />Mortality ≤ Standard</span><span><i className="fcr-legend-dot fcr-legend-fail" />Mortality &gt; Standard</span><span><i className="fcr-legend-line" />Standard line</span></div>}
    <BatchChartTooltip tooltip={tooltip.tooltip} />
  </section>;
}

function BirdCountsChart({ data }: { data: BatchRecord[] }) {
  const tooltip = useBatchChartTooltip();
  const width = Math.max(760, data.length * 78 + 140);
  const height = 320;
  const left = 62;
  const right = 18;
  const top = 22;
  const bottom = 82;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const maxValue = Math.max(1, ...data.flatMap((batch) => [numberValue(batch.inputChicks) ?? 0, numberValue(batch.catchingBirds) ?? 0, numberValue(batch.mortalityBird) ?? 0])) * 1.12;
  const step = plotWidth / Math.max(data.length, 1);
  const groupWidth = Math.min(54, step * .75);
  const barWidth = groupWidth / 3;
  const series = [
    { key: "inputChicks", label: "Input Chicks", color: "#3978d4" },
    { key: "catchingBirds", label: "Catching Birds", color: "#20a875" },
    { key: "mortalityBird", label: "Mortality Birds", color: "#ef5962" },
  ] as const;

  return <section className="fcr-chart-panel mortality-counts-chart-panel" style={{ gridColumn: "1 / -1", width: "100%", minWidth: 0 }}>
    <div className="fcr-chart-heading"><div><h2>Input Chicks, Catching Birds &amp; Mortality Birds</h2><p>Compare the bird counts recorded for each batch.</p></div><span>{data.length} batches</span></div>
    {data.length === 0 ? <div className="fcr-chart-empty">No bird count data is available for this month.</div> : <div className="fcr-chart-scroll">
      <svg className="fcr-chart-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Grouped column chart comparing input chicks, catching birds, and mortality birds by batch">
        {[0, 1, 2, 3, 4].map((tick) => {
          const y = top + plotHeight * tick / 4;
          return <g key={tick}><line x1={left} x2={width - right} y1={y} y2={y} className="fcr-chart-gridline" /><text x={left - 9} y={y + 4} textAnchor="end" className="fcr-chart-tick">{numberLabel(maxValue * (1 - tick / 4), 0)}</text></g>;
        })}
        {data.map((batch, batchIndex) => {
          const groupX = left + batchIndex * step + (step - groupWidth) / 2;
          return <g key={`${batch.batchNumber}-${batchIndex}`}>
            {series.map((item, seriesIndex) => {
              const raw = numberValue(batch[item.key]);
              const value = raw ?? 0;
              const barHeight = value / maxValue * plotHeight;
              const x = groupX + seriesIndex * barWidth;
              const y = top + plotHeight - barHeight;
              return <rect key={item.key} x={x} y={y} width={Math.max(2, barWidth - 1)} height={Math.max(1, barHeight)} rx="2" fill={item.color} opacity={raw === null ? .28 : 1} tabIndex={0}
                onMouseEnter={(event) => tooltip.show(event, batch, item.label, raw === null ? "No data" : numberLabel(value, 0))} onMouseMove={tooltip.move} onMouseLeave={tooltip.hide}
                onFocus={(event) => tooltip.show(event, batch, item.label, raw === null ? "No data" : numberLabel(value, 0))} onBlur={tooltip.hide} />;
            })}
            <text transform={`translate(${groupX + groupWidth / 2},${top + plotHeight + 15}) rotate(-48)`} textAnchor="end" className="fcr-chart-batch-label">{batch.batchNumber}</text>
          </g>;
        })}
      </svg>
    </div>}
    <div className="fcr-chart-legend">{series.map((item) => <span key={item.key}><i className="mortality-series-dot" style={{ background: item.color }} />{item.label}</span>)}</div>
    <BatchChartTooltip tooltip={tooltip.tooltip} />
  </section>;
}

function InputChicksScatter({ data, standard }: { data: { batch: BatchRecord; input: number; rate: number }[]; standard: number | null }) {
  const tooltip = useBatchChartTooltip();
  const width = 720;
  const height = 330;
  const left = 64;
  const right = 24;
  const top = 22;
  const bottom = 52;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const rawXMin = data.length ? Math.min(...data.map((point) => point.input)) : 0;
  const rawXMax = data.length ? Math.max(...data.map((point) => point.input)) : 1;
  const rawYMin = data.length ? Math.min(...data.map((point) => point.rate)) : 0;
  const rawYMax = data.length ? Math.max(...data.map((point) => point.rate)) : 1;
  const xPad = (rawXMax - rawXMin) * .08 || 1;
  const yPad = (rawYMax - rawYMin) * .12 || .1;
  const xMin = Math.max(0, rawXMin - xPad);
  const xMax = rawXMax + xPad;
  const yMin = Math.max(0, rawYMin - yPad);
  const yMax = rawYMax + yPad;
  const xPos = (value: number) => left + (value - xMin) / (xMax - xMin || 1) * plotWidth;
  const yPos = (value: number) => top + plotHeight - (value - yMin) / (yMax - yMin || 1) * plotHeight;

  return <section className="fcr-chart-panel">
    <div className="fcr-chart-heading"><div><h2>Input Chicks vs Mortality Rate</h2><p>Check how mortality rate varies with the number of chicks placed.</p></div><span>{data.length} batches</span></div>
    {data.length === 0 ? <div className="fcr-chart-empty">No batches have both Input Chicks and Mortality Rate values.</div> : <div className="fcr-scatter-wrap">
      <svg className="fcr-scatter-svg" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Scatter plot of input chicks against mortality rate">
        {[0, 1, 2, 3, 4].map((tick) => {
          const y = top + plotHeight * tick / 4;
          const x = left + plotWidth * tick / 4;
          return <g key={tick}><line x1={left} x2={width - right} y1={y} y2={y} className="fcr-chart-gridline" /><line x1={x} x2={x} y1={top} y2={top + plotHeight} className="fcr-chart-gridline" />
            <text x={left - 9} y={y + 4} textAnchor="end" className="fcr-chart-tick">{numberLabel(yMax - (yMax - yMin) * tick / 4, 2)}%</text>
            <text x={x} y={height - 22} textAnchor="middle" className="fcr-chart-tick">{numberLabel(xMin + (xMax - xMin) * tick / 4, 0)}</text></g>;
        })}
        {standard !== null && standard >= yMin && standard <= yMax && <line x1={left} x2={width - right} y1={yPos(standard)} y2={yPos(standard)} className="fcr-chart-standard-line" />}
        {data.map(({ batch, input, rate }, index) => {
          const passed = standard !== null && rate <= standard;
          const status = standard === null ? undefined : passed ? "Pass" : "Fail";
          return <circle key={`${batch.batchNumber}-${index}`} cx={xPos(input)} cy={yPos(rate)} r="5.5" tabIndex={0} fill={standard === null ? "#2876bb" : passed ? "#20bd69" : "#f0444b"} className="mortality-scatter-point"
            onMouseEnter={(event) => tooltip.show(event, batch, "Mortality Rate", `${numberLabel(rate, 2)}%`, status)} onMouseMove={tooltip.move} onMouseLeave={tooltip.hide}
            onFocus={(event) => tooltip.show(event, batch, "Mortality Rate", `${numberLabel(rate, 2)}%`, status)} onBlur={tooltip.hide} />;
        })}
        <text x={left + plotWidth / 2} y={height - 3} textAnchor="middle" className="fcr-chart-axis-label">Input Chicks</text>
        <text transform={`translate(16 ${top + plotHeight / 2}) rotate(-90)`} textAnchor="middle" className="fcr-chart-axis-label">Mortality Rate (%)</text>
      </svg>
    </div>}
    {standard !== null && <div className="fcr-chart-legend"><span><i className="fcr-legend-dot fcr-legend-pass" />Mortality ≤ Standard</span><span><i className="fcr-legend-dot fcr-legend-fail" />Mortality &gt; Standard</span><span><i className="fcr-legend-line" />Standard line</span></div>}
    <BatchChartTooltip tooltip={tooltip.tooltip} />
  </section>;
}

export default function MortalityBreakdownClient({ month }: { month: string }) {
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
      setStandard(standards?.mortalityRate?.standard ?? null);
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Could not load Mortality Rate breakdown data.");
    }).finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const availableMonths = useMemo(() => monthsFromBatches(batches, month), [batches, month]);
  const monthBatches = useMemo(() => batches
    .filter((batch) => String(batch.batchNumber ?? "").trim() !== "")
    .filter((batch) => Boolean(batch.catchingDate))
    .filter((batch) => !/^\d{4}-\d{2}$/.test(month) || String(batch.catchingDate).slice(0, 7) === month)
    .sort((a, b) => String(a.batchNumber).localeCompare(String(b.batchNumber), "en", { numeric: true })), [batches, month]);

  const mortalityData = useMemo(() => monthBatches.flatMap((batch) => {
    const input = numberValue(batch.inputChicks);
    const mortality = numberValue(batch.mortalityBird);
    return input === null || input <= 0 || mortality === null ? [] : [{ batch, value: mortality / input * 100 }];
  }), [monthBatches]);
  const countData = useMemo(() => monthBatches.filter((batch) => numberValue(batch.inputChicks) !== null || numberValue(batch.catchingBirds) !== null || numberValue(batch.mortalityBird) !== null), [monthBatches]);
  const scatterData = useMemo(() => mortalityData.flatMap(({ batch, value }) => {
    const input = numberValue(batch.inputChicks);
    return input === null ? [] : [{ batch, input, rate: value }];
  }), [mortalityData]);
  const monthlyRows = useMemo(() => monthBatches.flatMap((batch) => {
    const input = numberValue(batch.inputChicks);
    const mortality = numberValue(batch.mortalityBird);
    return input === null || input <= 0 || mortality === null ? [] : [{ input, mortality }];
  }), [monthBatches]);
  const totalInput = monthlyRows.reduce((sum, row) => sum + row.input, 0);
  const totalMortality = monthlyRows.reduce((sum, row) => sum + row.mortality, 0);
  const monthlyRate = totalInput > 0 ? totalMortality / totalInput * 100 : null;
  // Percent-formatted standards are stored as fractions (for example 0.04 means 4%).
  const standardPercent = standard === null ? null : standard <= 1 ? standard * 100 : standard;
  const achieved = standardPercent === null || monthlyRate === null ? null : monthlyRate <= standardPercent;
  const achievementLabel = achieved === null ? standard === null ? "Standard not set" : "No Data" : achieved ? "Achieved" : "Not Achieved";
  const passCount = standardPercent === null ? null : mortalityData.filter(({ value }) => value <= standardPercent).length;
  const failCount = passCount === null ? null : mortalityData.length - passCount;

  return <div className="app-shell">
    <AppSidebar />
    <main className="main-area">
      <header className="topbar"><div className="breadcrumb"><Link href="/kpi">Workspace</Link><span className="crumb-separator">/</span><Link href="/kpi">KPI</Link><span className="crumb-separator">/</span><strong>Mortality Rate Breakdown</strong></div><div className="topbar-actions"><ThemeSwitcher /><div className="user-chip"><div className="user-avatar">U</div><span>Extension Department</span></div><LogoutButton /></div></header>
      <div className="page-content fcr-breakdown-page mortality-breakdown-page">
        <div className="page-heading-row fcr-breakdown-heading"><div><div className="eyebrow">KPI / BREAKDOWN</div><div className="fcr-title-line"><h1>Mortality Rate Breakdown</h1><span className={`fcr-achievement-badge${achieved === null ? " fcr-achievement-pending" : achieved ? " fcr-achievement-achieved" : " fcr-achievement-not-achieved"}`}>{achievementLabel}</span></div><p className="page-subtitle">Batch-level mortality performance for {monthLabel(month)}. Month is determined by Catching Date.</p></div><div className="breakdown-heading-actions"><MonthSwitcher month={month} months={availableMonths} /><Link className="secondary-button fcr-back-button" href="/kpi"><ArrowLeft className="icon" aria-hidden /> Back to KPI</Link></div></div>
        {error && <div className="kpi-error" role="alert"><AlertCircle className="icon" aria-hidden />{error}</div>}
        {isLoading ? <BreakdownLoader label="Mortality Rate breakdown" /> : <>
          <section className="fcr-formula-grid" aria-label="Mortality Rate formula and monthly result">
            <article className="fcr-info-panel fcr-formula-panel">
              <div className="fcr-panel-kicker"><Scale className="icon" aria-hidden /> MORTALITY RATE FORMULA</div>
              <div className="fcr-formula-stack">
                <div className="fcr-formula fcr-formula-raw"><span>Mortality Rate</span><span className="fcr-equals">=</span><span className="fcr-fraction"><span>Total Mortality Birds</span><i /><span>Total Input Chicks</span></span><span className="mortality-percent">× 100</span></div>
                <div className="fcr-formula fcr-formula-weighted"><span>Monthly Rate</span><span className="fcr-equals">=</span><span className="fcr-fraction"><span>Σ Mortality Birds</span><i /><span>Σ Input Chicks</span></span><span className="mortality-percent">× 100</span></div>
              </div>
              <p className="fcr-source-note"><Database className="icon" aria-hidden /> Mortality Birds and Input Chicks are read from the saved <strong>BuyBackBatches</strong> records.</p>
            </article>
            <article className={`fcr-info-panel fcr-weighted-result-panel${achieved === null ? " fcr-weighted-result-pending" : achieved ? " fcr-weighted-result-achieved" : " fcr-weighted-result-not-achieved"}`}>
              <div className="fcr-result-panel-heading"><div className="fcr-panel-kicker"><Activity className="icon" aria-hidden /> WEIGHTED MONTH RESULT</div><span className="fcr-result-month">{monthLabel(month)}</span></div>
              <div className="fcr-calculation-flow" aria-label={`Monthly mortality rate: ${numberLabel(totalMortality, 0)} divided by ${numberLabel(totalInput, 0)}, multiplied by 100, equals ${numberLabel(monthlyRate, 2)} percent`}>
                <div className="fcr-substituted-fraction"><div><span>Σ Mortality Birds</span><strong>{numberLabel(totalMortality, 0)}</strong></div><i /><div><span>Σ Input Chicks</span><strong>{numberLabel(totalInput, 0)} chicks</strong></div></div>
                <span className="fcr-substitution-equals">× 100 =</span>
                <div className="fcr-answer-value"><span>MONTHLY MORTALITY RATE</span><strong>{monthlyRate === null ? "—" : `${numberLabel(monthlyRate, 2)}%`}</strong></div>
              </div>
              <div className="fcr-result-meta"><div className="fcr-weighted-standard"><span>STANDARD</span><strong>{standardPercent === null ? "Not set" : `≤ ${numberLabel(standardPercent, 2)}%`}</strong></div><p className="fcr-assumption-note"><Info className="icon" aria-hidden /> Calculated from {monthlyRows.length} batches with recorded mortality and positive Input Chicks.</p></div>
            </article>
          </section>
          <section className="fcr-summary-grid" aria-label="Mortality month summary">
            <article><span><CalendarDays className="icon" aria-hidden /> CATCHING MONTH</span><strong>{monthLabel(month)}</strong></article>
            <article><span><BarChart3 className="icon" aria-hidden /> BATCHES WITH MORTALITY RATE</span><strong>{mortalityData.length}</strong></article>
            <article><span><Wheat className="icon" aria-hidden /> TOTAL MORTALITY BIRDS</span><strong>{numberLabel(totalMortality, 0)}</strong></article>
            <article><span><Scale className="icon" aria-hidden /> MONTHLY RATE STANDARD</span><strong>{standardPercent === null ? "Not set" : `≤ ${numberLabel(standardPercent, 2)}%`}</strong></article>
          </section>
          {standard === null && <div className="fcr-standard-warning" role="status">Mortality Rate Standard is not set. Batch values are shown in blue without pass/fail coloring.</div>}
          {standard !== null && <div className="fcr-pass-fail-summary"><span><i className="fcr-legend-dot fcr-legend-pass" />Passed batches <strong>{passCount}</strong></span><span><i className="fcr-legend-dot fcr-legend-fail" />Failed batches <strong>{failCount}</strong></span><small>Batch passes when Mortality Rate is at or below the Standard.</small></div>}
          <section className="fcr-chart-grid mortality-chart-grid" aria-label="Mortality Rate charts">
            <MortalityByBatchChart data={mortalityData} standard={standardPercent} />
            <InputChicksScatter data={scatterData} standard={standardPercent} />
            <BirdCountsChart data={countData} />
          </section>
          {monthBatches.length === 0 && <div className="kpi-state"><strong>No batches for {monthLabel(month)}</strong><span>No Catching Date records match the selected month.</span></div>}
        </>}
      </div>
      <CopyrightFooter />
    </main>
  </div>;
}
