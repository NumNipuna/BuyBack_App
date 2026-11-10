import type { CSSProperties } from "react";

/** Shimmering table placeholder shown while report data loads. */
export default function ReportSkeleton({ rows = 9 }: { rows?: number }) {
  return (
    <div className="report-skeleton" role="status" aria-label="Loading report data">
      <span className="kpi-skel report-skel-head" aria-hidden="true" />
      {Array.from({ length: rows }, (_, index) => (
        <span className="kpi-skel report-skel-row" key={index} style={{ "--r": index } as CSSProperties} aria-hidden="true" />
      ))}
      <span className="sr-only">Loading report data…</span>
    </div>
  );
}
