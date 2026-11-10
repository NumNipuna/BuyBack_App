import type { CSSProperties } from "react";

const steps = ["Reading batch records", "Calculating monthly results", "Drawing your charts"];

/** Animated loading screen shown while a KPI breakdown page and its data load. */
export default function BreakdownLoader({ label }: { label: string }) {
  return (
    <div className="bl-wrap" role="status" aria-live="polite" aria-label={`Loading ${label}`}>
      <section className="bl-hero">
        <div className="bl-stage" aria-hidden="true">
          <span className="bl-orbit" />
          <span className="bl-orbit bl-orbit-inner" />
          <span className="bl-ring" />
          <span className="bl-ring bl-ring-inner" />
          <span className="bl-bars">
            {[0, 1, 2, 3, 4, 5, 6].map((k) => <i key={k} style={{ "--k": k } as CSSProperties} />)}
          </span>
        </div>
        <h2 className="bl-title">Preparing {label}<span className="bl-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></h2>
        <div className="bl-steps" aria-hidden="true">
          {steps.map((step, k) => <span key={step} style={{ "--s": k } as CSSProperties}>{step}</span>)}
        </div>
        <div className="bl-progress" aria-hidden="true"><span /></div>
      </section>

      <div className="bl-skeleton" aria-hidden="true">
        {[0, 1, 2, 3].map((k) => <span className="kpi-skel bl-skel-stat" key={k} style={{ animationDelay: `${k * 120}ms` }} />)}
        <span className="kpi-skel bl-skel-chart" />
        <span className="kpi-skel bl-skel-chart" style={{ animationDelay: "160ms" }} />
      </div>
    </div>
  );
}
