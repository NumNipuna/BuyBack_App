"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import type { BatchRecord } from "../../batch-store";

type TooltipState = {
  batch: BatchRecord;
  metricLabel: string;
  metricValue: string;
  metricPair?: { leftLabel: string; leftValue: string; rightLabel: string; rightValue: string };
  extraDetails?: { label: string; value: string }[];
  status?: "Pass" | "Fail";
  left: number;
  top: number;
};

type ChartPointerEvent = {
  clientX?: number;
  clientY?: number;
  currentTarget: Element | null;
};

function tooltipPosition(event: ChartPointerEvent) {
  // React may clear currentTarget once event dispatch finishes, so callers must
  // calculate this synchronously before scheduling any state updater.
  const rect = event.currentTarget?.getBoundingClientRect();
  const pointerX = event.clientX || (rect ? rect.left + rect.width / 2 : window.innerWidth / 2);
  const pointerY = event.clientY || (rect ? rect.top + rect.height / 2 : window.innerHeight / 2);
  const width = Math.min(350, window.innerWidth - 20);
  const height = Math.min(360, window.innerHeight - 20);
  const left = Math.max(10, Math.min(pointerX + 16, window.innerWidth - width - 10));
  const top = pointerY + height + 18 > window.innerHeight
    ? Math.max(10, pointerY - height - 14)
    : Math.min(pointerY + 16, window.innerHeight - height - 10);
  return { left, top };
}

export function useBatchChartTooltip() {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);

  function show(
    event: ChartPointerEvent,
    batch: BatchRecord,
    metricLabel: string,
    metricValue: string,
    status?: "Pass" | "Fail",
    metricPair?: TooltipState["metricPair"],
    extraDetails?: TooltipState["extraDetails"],
  ) {
    setTooltip({ batch, metricLabel, metricValue, status, metricPair, extraDetails, ...tooltipPosition(event) });
  }

  function move(event: ChartPointerEvent) {
    const position = tooltipPosition(event);
    setTooltip((current) => current ? { ...current, ...position } : current);
  }

  function hide() {
    setTooltip(null);
  }

  return { tooltip, show, move, hide };
}

export function BatchChartTooltip({ tooltip }: { tooltip: TooltipState | null }) {
  if (!tooltip) return null;
  const { batch, metricLabel, metricValue, metricPair, extraDetails, status, left, top } = tooltip;
  const details: readonly (readonly [string, unknown, string?])[] = [
    ["Input Chicks", batch.inputChicks],
    ["Mortality Birds", batch.mortalityBird],
    ...(!metricPair ? [["Yalu ERP FCR", batch.fcr] as const, ["Average Weight", batch.averageWeight, "kg / bird"] as const] : []),
    ["Net Weight", batch.netWeight, "kg"],
    ["Catching Birds", batch.catchingBirds],
    ["Feed Bags / 1,000", batch.feedBagsPer1000],
    ["Total Feed Bags", batch.totalFeedBagQuantity],
    ...(extraDetails ?? []).map(({ label, value }) => [label, value] as const),
  ] as const;

  if (typeof document === "undefined") return null;
  return createPortal(<div className="batch-chart-tooltip" role="tooltip" style={{ left, top }}>
    <div className="batch-chart-tooltip-heading">
      <span className="batch-chart-tooltip-number">BATCH #{batch.batchNumber || "—"}</span>
      {status && <span className={`batch-chart-tooltip-status ${status === "Pass" ? "is-pass" : "is-fail"}`}>{status}</span>}
    </div>
    <strong className="batch-chart-tooltip-farmer">{batch.farmerName || "Farmer not set"}</strong>
    <span className="batch-chart-tooltip-date">Catching Date · {String(batch.catchingDate || "—").slice(0, 10)}</span>
    {metricPair ? <div className="batch-chart-tooltip-primary batch-chart-tooltip-pair">
      <div><span>{metricPair.leftLabel}</span><strong>{metricPair.leftValue}</strong></div>
      <div><span>{metricPair.rightLabel}</span><strong>{metricPair.rightValue}</strong></div>
    </div> : <div className="batch-chart-tooltip-primary"><span>{metricLabel}</span><strong>{metricValue}</strong></div>}
    <div className="batch-chart-tooltip-details">
      {details.map(([label, value, unit]) => <div key={label}><span>{label}</span><strong>{value === null || value === undefined || value === "" ? "—" : Number(value).toLocaleString("en-US", { maximumFractionDigits: 3 })}{unit ? ` ${unit}` : ""}</strong></div>)}
    </div>
  </div>, document.body);
}
