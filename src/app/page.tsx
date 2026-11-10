import Link from "next/link";
import Image from "next/image";
import { Suspense } from "react";
import { ArrowRight, BarChart3, CaseUpper, ChevronDown, ClipboardPlus, FileSpreadsheet, Gauge, PackageCheck, ShieldCheck } from "lucide-react";
import { connection } from "next/server";
import { listSheetBatches } from "@/lib/google-sheets";
import "./landing.css";

type TicketBatch = { inputDate: string; farmerName: string; batchNumber: string; brand: string; inputChicks: number };

const fallbackBatch: TicketBatch = { inputDate: "2026-11-03", farmerName: "GREEN VALLEY FARM", batchNumber: "B-2611-07", brand: "CP", inputChicks: 12500 };

async function pickRandomBatch(): Promise<{ batch: TicketBatch; live: boolean }> {
  try {
    const batches = await listSheetBatches();
    if (batches.length === 0) return { batch: fallbackBatch, live: false };
    const b = batches[Math.floor(Math.random() * batches.length)];
    return { batch: { inputDate: String(b.inputDate), farmerName: b.farmerName, batchNumber: b.batchNumber, brand: b.brand, inputChicks: Number(b.inputChicks) }, live: true };
  } catch {
    return { batch: fallbackBatch, live: false };
  }
}

function formatDate(value: string): string {
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00` : value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

const steps = [
  { title: "Register the batch", text: "Enter the input date, farmer, batch number, brand and number of chicks. Names are standardized in capitals as you type." },
  { title: "Record the catching", text: "Pick a date range, choose the batch, and enter its catching data in the same place." },
  { title: "Find it in Google Sheets", text: "Each batch is saved to your Google Sheet, so the whole team works from one record." },
];

const modules = [
  { icon: ClipboardPlus, title: "Batch Input", text: "Register a new batch with its farmer, brand and chick count.", live: true, cta: "Open Batch Input" },
  { icon: PackageCheck, title: "Catching Data", text: "Filter batches by date and record what was caught.", live: true, cta: "Open Catching Data" },
  { icon: BarChart3, title: "Reports", text: "View input and catching details together in one batch report.", live: true, cta: "Sign in to the portal" },
  { icon: Gauge, title: "KPI", text: "Review monthly performance figures from the KPI summary.", live: true, cta: "Open KPI" },
];

const guarantees = [
  { icon: ShieldCheck, title: "Sign-in only", text: "Only authorized team members can open the portal or its data." },
  { icon: CaseUpper, title: "Consistent entries", text: "Farmer, batch and brand names are standardized in capitals, so records match." },
  { icon: FileSpreadsheet, title: "Saved to Google Sheets", text: "Every batch is written to your Google Sheet when you save it." },
];

const faqs = [
  { q: "Who can use the portal?", a: "Authorized team members with an account. If you need access, contact your administrator." },
  { q: "What do I need to register a batch?", a: "The input date, farmer name, batch number, brand and number of input chicks." },
  { q: "Where is my data saved?", a: "Batches are saved to Google Sheets, then appear in Catching Data so you can add their catching records." },
  { q: "When will Reports and KPI be available?", a: "Batch reports and monthly KPI results are available in the portal." },
];

// /login forwards already signed-in users to /entry, so every call to action can point there.
const portalHref = "/login";

async function BatchTicket() {
  await connection();
  const { batch, live } = await pickRandomBatch();
  return (
    <aside className="lp-ticket lp-glass lp-rise" style={{ "--d": "300ms" } as React.CSSProperties} aria-label="Batch record">
        <div className="lp-ticket-head">
          <span className="lp-ticket-title">{batch.batchNumber}</span>
          <span className="lp-chip">Registered</span>
        </div>
        <dl>
          <div className="lp-ticket-row"><dt>Input date</dt><dd>{formatDate(batch.inputDate)}</dd></div>
          <div className="lp-ticket-row"><dt>Farmer</dt><dd>{batch.farmerName}</dd></div>
          <div className="lp-ticket-row"><dt>Batch number</dt><dd>{batch.batchNumber}</dd></div>
          <div className="lp-ticket-row"><dt>Brand</dt><dd>{batch.brand}</dd></div>
        </dl>
        <div className="lp-ticket-total"><span>Input chicks</span><strong>{batch.inputChicks.toLocaleString("en-US")}</strong></div>
        <div className="lp-ticket-foot"><FileSpreadsheet className="icon" aria-hidden /> {live ? "Live from Google Sheets" : "Saved to Google Sheets · example"}</div>
      </aside>
  );
}

function TicketSkeleton() {
  return (
    <aside className="lp-ticket lp-glass lp-rise" style={{ "--d": "300ms" } as React.CSSProperties} aria-label="Batch record" aria-busy="true">
      <div className="lp-ticket-head"><span className="lp-ticket-title">Loading batch…</span></div>
      <div style={{ minHeight: 260 }} />
    </aside>
  );
}

export default function Home() {
  return (
    <div className="lp">
      <div className="lp-nav-shell">
        <div className="lp-wrap">
          <header className="lp-nav lp-glass">
            <Link href="/" className="lp-brand" aria-label="Extension Department home">
              <span className="brand-mark"><Image src="/logo.png" alt="IMO" width={713} height={482} priority unoptimized /></span>
              <span className="brand-name">EXTENSION DEPARTMENT</span>
            </Link>
            <nav className="lp-nav-links" aria-label="Page sections">
              <a href="#how">How it works</a>
              <a href="#modules">Modules</a>
              <a href="#faq">FAQ</a>
            </nav>
            <Link href={portalHref} className="lp-btn lp-btn-glass lp-btn-sm">Sign in</Link>
          </header>
        </div>
      </div>

      <main>
        <div className="lp-wrap">
          <section className="lp-hero" aria-labelledby="hero-title">
            <div className="lp-hero-copy">
              <h1 id="hero-title" className="lp-rise">One record for every batch, from placement to catching.</h1>
              <p className="lp-lead lp-rise" style={{ "--d": "120ms" } as React.CSSProperties}>
                Extension Department keeps farmer batch and catching data together and saves them straight to Google Sheets.
              </p>
              <div className="lp-cta-row lp-rise" style={{ "--d": "240ms" } as React.CSSProperties}>
                <Link href={portalHref} className="lp-btn lp-btn-gold">Sign in to the portal <ArrowRight className="icon" aria-hidden /></Link>
                <a href="#how" className="lp-btn lp-btn-glass">See how it works</a>
              </div>
              <p className="lp-hero-note lp-rise" style={{ "--d": "320ms" } as React.CSSProperties}>Authorized team members only.</p>
            </div>

            <Suspense fallback={<TicketSkeleton />}>
              <BatchTicket />
            </Suspense>
          </section>

          <section className="lp-section" id="how" aria-labelledby="how-title">
            <div className="lp-section-head">
              <h2 id="how-title">How it works</h2>
              <p>Three steps from a new batch to a finished record.</p>
            </div>
            <ol className="lp-steps">
              {steps.map((step, index) => (
                <li className="lp-step lp-glass" key={step.title}>
                  <div className="lp-step-num" aria-hidden>{index + 1}</div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </li>
              ))}
            </ol>
          </section>

          <section className="lp-section" id="modules" aria-labelledby="modules-title">
            <div className="lp-section-head">
              <h2 id="modules-title">What&apos;s inside the portal</h2>
              <p>Batch Input, Catching Data, Reports and monthly KPI results are available.</p>
            </div>
            <div className="lp-modules">
              {modules.map(({ icon: Icon, title, text, live, cta }) => (
                <article className="lp-module lp-glass" key={title}>
                  <div className="lp-module-top">
                    <span className="lp-module-icon"><Icon className="icon" aria-hidden /></span>
                    <span className={`lp-chip${live ? "" : " lp-chip-quiet"}`}>{live ? "Live" : "Soon"}</span>
                  </div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                  {live && <Link href={portalHref} className="lp-module-link">{cta} <ArrowRight className="icon" aria-hidden /></Link>}
                </article>
              ))}
            </div>
          </section>

          <section className="lp-section" id="faq" aria-labelledby="trust-title">
            <div className="lp-section-head">
              <h2 id="trust-title">Built for careful record keeping</h2>
              <p>Clear access, consistent entries and one source of truth.</p>
            </div>
            <div className="lp-guarantees">
              {guarantees.map(({ icon: Icon, title, text }) => (
                <article className="lp-guarantee lp-glass" key={title}>
                  <span className="lp-module-icon"><Icon className="icon" aria-hidden /></span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
            <h3 className="lp-faq-title" style={{ fontFamily: "var(--font-serif), Georgia, serif", fontWeight: 600, letterSpacing: "-.02em" }}>Common questions</h3>
            <div className="lp-faq">
              {faqs.map((item) => (
                <details className="lp-glass" key={item.q}>
                  <summary>{item.q}<ChevronDown className="icon" aria-hidden /></summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </section>
        </div>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap lp-footer-inner">
          <div>
            <div className="lp-brand"><span className="brand-mark"><Image src="/logo.png" alt="IMO" width={713} height={482} unoptimized /></span><span className="brand-name">EXTENSION DEPARTMENT</span></div>
            <p className="lp-footer-blurb">Batch and catching records, saved to Google Sheets.</p>
          </div>
          <nav aria-label="Footer">
            <a href="#how">How it works</a>
            <a href="#modules">Modules</a>
            <a href="#faq">FAQ</a>
            <Link href={portalHref}>Sign in</Link>
          </nav>
          <p className="lp-footer-fine">© 2026 Extension Department. Authorized team members only.</p>
        </div>
      </footer>
    </div>
  );
}
