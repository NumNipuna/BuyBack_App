"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, CalendarSearch, CheckCircle2, ChevronRight, ClipboardList, Database } from "lucide-react";
import type { BatchRecord } from "../batch-store";
import AppSidebar from "./app-sidebar";
import { ThemeSwitcher } from "./theme-provider";
import LogoutButton from "./logout-button";
import AnimatedNumber from "./animated-number";
import CopyrightFooter from "./copyright-footer";

type CatchingForm = {
  catchingDate: string;
  catchingBirds: string;
  mortalityBird: string;
  fcr: string;
  netWeight: string;
  averageWeight: string;
  feedBagsPer1000: string;
  totalFeedBagQuantity: string;
};

const emptyForm: CatchingForm = {
  catchingDate: "",
  catchingBirds: "",
  mortalityBird: "",
  fcr: "",
  netWeight: "",
  averageWeight: "",
  feedBagsPer1000: "",
  totalFeedBagQuantity: "",
};

function formFromBatch(batch: BatchRecord): CatchingForm {
  const savedAverage = numberValue(batch.averageWeight);
  const netWeight = numberValue(batch.netWeight);
  const catchingBirds = numberValue(batch.catchingBirds);
  const calculatedAverage = savedAverage ?? (netWeight !== null && catchingBirds !== null && catchingBirds > 0
    ? netWeight / catchingBirds
    : null);
  return {
    catchingDate: batch.catchingDate ?? "",
    catchingBirds: batch.catchingBirds?.toString() ?? "",
    mortalityBird: batch.mortalityBird?.toString() ?? "",
    fcr: batch.fcr?.toString() ?? "",
    netWeight: batch.netWeight?.toString() ?? "",
    averageWeight: calculatedAverage?.toFixed(2) ?? "",
    feedBagsPer1000: batch.feedBagsPer1000?.toString() ?? "",
    totalFeedBagQuantity: batch.totalFeedBagQuantity?.toString() ?? "",
  };
}

function dateLabel(value: string) {
  if (!value) return "—";
  const [year, month, day] = value.split("-");
  return `${day}.${month}.${year}`;
}

function numberValue(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function countLabel(value: unknown) {
  const count = numberValue(value);
  return count === null ? "—" : count.toLocaleString();
}

function calculateAverageWeight(netWeight: string, catchingBirds: string) {
  const weight = numberValue(netWeight);
  const birds = numberValue(catchingBirds);
  if (weight === null || weight < 0 || birds === null || birds <= 0) return "";
  return (weight / birds).toFixed(2);
}

export default function CatchingData() {
  const [batches, setBatches] = useState<BatchRecord[]>([]);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [form, setForm] = useState<CatchingForm>(emptyForm);
  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/batches", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load batches.");
        if (active) setBatches(result.batches as BatchRecord[]);
      })
      .catch((error: unknown) => {
        if (active) setMessage(error instanceof Error ? error.message : "Could not load batches from the database.");
      })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const filteredBatches = useMemo(() => batches
    .filter((batch) => !dateFrom || batch.inputDate >= dateFrom)
    .filter((batch) => !dateTo || batch.inputDate <= dateTo)
    .sort((a, b) => b.inputDate.localeCompare(a.inputDate)), [batches, dateFrom, dateTo]);
  function batchIdentity(batch: BatchRecord) {
    const id = typeof batch.id === "string" ? batch.id.trim() : "";
    if (id && id.toLowerCase() !== "null") return id;

    // Older/imported sheet rows may not have an ID. Use their source-list
    // position as a final disambiguator so even identical rows stay unique.
    const sourceIndex = batches.indexOf(batch);
    return `missing-id:${batch.inputDate}:${batch.batchNumber}:${batch.farmerName}:${sourceIndex}`;
  }

  const selectedBatch = batches.find((batch) => batchIdentity(batch) === selectedId) ?? null;
  const selectedInputChicks = selectedBatch ? numberValue(selectedBatch.inputChicks) : null;
  const catchingBirds = form.catchingBirds === "" ? null : Number(form.catchingBirds);
  const mortalityBird = form.mortalityBird === "" ? null : Number(form.mortalityBird);
  const netWeight = form.netWeight === "" ? null : Number(form.netWeight);
  const averageWeight = form.averageWeight === "" ? null : Number(form.averageWeight);
  const mortalityRate = catchingBirds !== null && mortalityBird !== null && Number.isFinite(catchingBirds) && Number.isFinite(mortalityBird)
    ? (catchingBirds + mortalityBird) > 0 ? (mortalityBird / (catchingBirds + mortalityBird)) * 100 : 0
    : null;
  const catchingCountTooHigh = Boolean(selectedInputChicks !== null && catchingBirds !== null && catchingBirds > selectedInputChicks);

  function chooseBatch(batch: BatchRecord) {
    const id = batchIdentity(batch);
    if (selectedId === id) {
      setSelectedId("");
      setForm(emptyForm);
      setMessage("");
      return;
    }
    setSelectedId(id);
    setForm(formFromBatch(batch));
    setMessage("");
  }

  function updateField(field: keyof CatchingForm, value: string) {
    setForm((current) => {
      const next = { ...current, [field]: value };
      if (field === "netWeight" || field === "catchingBirds") {
        next.averageWeight = calculateAverageWeight(
          field === "netWeight" ? value : current.netWeight,
          field === "catchingBirds" ? value : current.catchingBirds,
        );
      }
      if (field === "catchingBirds") {
        const count = value === "" ? null : Number(value);
        next.mortalityBird = selectedInputChicks !== null && count !== null && Number.isFinite(count) && count >= 0
          ? String(Math.max(0, selectedInputChicks - count))
          : "";
      }
      return next;
    });
    setMessage("");
  }

  async function saveCatchingData(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedBatch || catchingBirds === null || mortalityBird === null || catchingCountTooHigh) return;

    setIsSaving(true);
    setMessage("");
    try {
      const response = await fetch(`/api/batches/${selectedBatch.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
      catchingDate: form.catchingDate,
      catchingBirds,
      mortalityBird,
      mortalityRate,
      fcr: form.fcr === "" ? null : Number(form.fcr),
      netWeight,
      averageWeight,
      feedBagsPer1000: form.feedBagsPer1000 === "" ? null : Number(form.feedBagsPer1000),
      totalFeedBagQuantity: form.totalFeedBagQuantity === "" ? null : Number(form.totalFeedBagQuantity),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save batch finalizing data.");
      const updatedBatch = result.batch as BatchRecord;
      // Update the selected batch in place so its finalized values stay on the
      // same batch card and never become a new item at the end of the list.
      setBatches((current) => current.map((batch) => String(batch.id) === String(updatedBatch.id) ? updatedBatch : batch));
      setMessage("Batch finalizing data saved in the database.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save batch finalizing data. Check the database connection.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="app-shell">
      <AppSidebar />

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-separator">/</span><strong>Batch Finalizing Data</strong></div>
          <div className="topbar-actions"><ThemeSwitcher /><div className="user-chip"><div className="user-avatar">U</div><span>Extension Department</span></div><LogoutButton /></div>
        </header>

        <div className="page-content catching-page">
          <div className="page-heading-row">
            <div><div className="eyebrow">DATA ENTRY / STEP 2</div><h1>Batch Finalizing Data</h1><p className="page-subtitle">Find a batch by input date, then enter its final results directly under that batch.</p></div>
            <div className="step-pill"><span className="step-dot" /> BATCH FINALIZING</div>
          </div>

          <section className="filter-card" aria-labelledby="batch-range-heading">
            <div className="filter-heading"><div className="section-icon"><CalendarSearch className="icon" aria-hidden /></div><div><h2 id="batch-range-heading">Select input date range</h2><p>Show batches received within these dates.</p></div></div>
            <div className="range-controls">
              <label className="field-group" htmlFor="date-from"><span className="field-label">Input date from</span><input id="date-from" type="date" value={dateFrom} onChange={(event) => { setDateFrom(event.target.value); setSelectedId(""); setForm(emptyForm); setMessage(""); }} /></label>
              <span className="range-separator">to</span>
              <label className="field-group" htmlFor="date-to"><span className="field-label">Input date to</span><input id="date-to" type="date" value={dateTo} min={dateFrom || undefined} onChange={(event) => { setDateTo(event.target.value); setSelectedId(""); setForm(emptyForm); setMessage(""); }} /></label>
              <div className="batch-count"><strong><AnimatedNumber value={filteredBatches.length} duration={700} delay={250} render={(n) => String(Math.round(n))} /></strong><span>{filteredBatches.length === 1 ? "BATCH FOUND" : "BATCHES FOUND"}</span></div>
            </div>
          </section>

          {!selectedBatch && message && <div className="save-message" role="alert"><AlertCircle className="icon" aria-hidden />{message}</div>}

          <section className="batch-section" aria-labelledby="batches-heading">
            <div className="list-heading"><div><h2 id="batches-heading">Batches in selected range</h2><p>Select a batch to enter or update its finalizing data.</p></div></div>
            {isLoading ? (
              <div className="batch-list" role="status" aria-label="Loading batches">{[0, 1, 2, 3, 4].map((index) => <span className="kpi-skel batch-skel" key={index} aria-hidden="true" />)}<span className="sr-only">Loading batches…</span></div>
            ) : filteredBatches.length ? (
              <div className="batch-list">
                {filteredBatches.map((batch) => {
                  const identity = batchIdentity(batch);
                  const isSelected = selectedId === identity;
                  return <div className="batch-entry" key={identity}>
                    <button className={`batch-row${isSelected ? " batch-row-selected" : ""}`} type="button" onClick={() => chooseBatch(batch)} aria-expanded={isSelected}>
                      <span className="batch-date">{dateLabel(batch.inputDate)}</span>
                      <span className="batch-primary"><strong>{batch.farmerName}</strong><span>{batch.batchNumber} <i>·</i> {batch.brand}</span></span>
                      <span className="batch-chicks"><strong>{countLabel(batch.inputChicks)}</strong><span>INPUT CHICKS</span></span>
                      <span className={`batch-status${batch.catchingDate ? " status-complete" : ""}`}>{batch.catchingDate ? "Finalized" : "Awaiting finalization"}</span>
                      <span className="batch-arrow"><ChevronRight className="icon" aria-hidden /></span>
                    </button>

                    {isSelected && selectedBatch && (
                      <section className="catching-card batch-finalizing-inline" aria-labelledby="catching-form-heading">
                        <div className="selected-batch-heading">
                          <div><div className="eyebrow">FINALIZING BATCH #{selectedBatch.batchNumber}</div><h2 id="catching-form-heading">{selectedBatch.farmerName}</h2></div>
                          <div className="selected-batch-meta" aria-label="Selected batch details">
                            <div className="batch-meta-card"><span>BATCH NUMBER</span><strong>#{selectedBatch.batchNumber}</strong></div>
                            <div className="batch-meta-card"><span>BRAND</span><strong>{selectedBatch.brand}</strong></div>
                            <div className="batch-meta-card"><span>INPUT CHICKS</span><strong>{countLabel(selectedBatch.inputChicks)}</strong></div>
                          </div>
                        </div>

                        <form onSubmit={saveCatchingData}>
                          <div className="catching-form-grid">
                            <label className="field-group" htmlFor="catching-date"><span className="field-label">Batch close date <span className="required-mark">*</span></span><input id="catching-date" type="date" value={form.catchingDate} onChange={(event) => updateField("catchingDate", event.target.value)} required /></label>
                            <label className="field-group" htmlFor="catching-birds"><span className="field-label">Number of Catching birds <span className="required-mark">*</span></span><input id="catching-birds" type="number" min="0" max={selectedInputChicks ?? undefined} step="1" placeholder="Enter catching bird count" value={form.catchingBirds} onChange={(event) => updateField("catchingBirds", event.target.value)} required /><span className="field-hint">{selectedInputChicks === null ? "Input chick count is missing from this batch." : `Cannot exceed ${selectedInputChicks.toLocaleString()} input chicks.`}</span></label>
                            <label className="field-group" htmlFor="mortality-birds"><span className="field-label">Mortality bird <span className="auto-tag">AUTO</span></span><input id="mortality-birds" type="number" min="0" step="1" value={form.mortalityBird} readOnly aria-readonly="true" /><span className="field-hint">Automatically calculated as input chicks minus catching birds.</span></label>
                            <label className="field-group computed-field" htmlFor="mortality-rate"><span className="field-label">Mortality rate <span className="auto-tag">AUTO</span></span><output id="mortality-rate" className="computed-value">{mortalityRate === null ? "Enter catching and mortality birds" : `${mortalityRate.toFixed(2)}%`}</output><span className="field-hint">Mortality Bird ÷ (Catching Birds + Mortality Bird) × 100</span></label>
                            <label className="field-group" htmlFor="fcr"><span className="field-label">FCR <span className="required-mark">*</span></span><input id="fcr" type="number" min="0" step="0.001" placeholder="Enter FCR" value={form.fcr} onChange={(event) => updateField("fcr", event.target.value)} required /></label>
                            <label className="field-group" htmlFor="net-weight"><span className="field-label">Net weight <span className="required-mark">*</span></span><input id="net-weight" type="number" min="0" step="0.001" placeholder="Enter net weight" value={form.netWeight} onChange={(event) => updateField("netWeight", event.target.value)} required /></label>
                            <label className="field-group" htmlFor="average-weight"><span className="field-label">Average weight (per bird) <span className="auto-tag">AUTO-FILLED · EDITABLE</span></span><input id="average-weight" type="number" min="0" step="any" placeholder="Enter or calculate average weight" value={form.averageWeight} onChange={(event) => updateField("averageWeight", event.target.value)} required /><span className="field-hint">Auto-filled as Net weight ÷ Catching birds. You can edit this value.</span></label>
                            <label className="field-group" htmlFor="feed-bags-per-1000"><span className="field-label">Number of feed bags req. for 1000 birds <span className="required-mark">*</span></span><input id="feed-bags-per-1000" type="number" min="0" step="0.001" placeholder="Enter feed bags per 1,000 birds" value={form.feedBagsPer1000} onChange={(event) => updateField("feedBagsPer1000", event.target.value)} required /></label>
                            <label className="field-group" htmlFor="total-feed-bags"><span className="field-label">Total feed bag qty. <span className="required-mark">*</span></span><input id="total-feed-bags" type="number" min="0" step="0.001" placeholder="Enter total feed bag quantity" value={form.totalFeedBagQuantity} onChange={(event) => updateField("totalFeedBagQuantity", event.target.value)} required /></label>
                          </div>
                          {catchingCountTooHigh && <div className="form-error" role="alert">Catching birds cannot exceed the input chicks for this batch.</div>}
                          <div className="form-divider" />
                          <div className="form-actions"><span className="required-hint"><span className="required-mark">*</span> Required fields</span><button className="primary-button" type="submit" disabled={isSaving || !form.catchingDate || catchingBirds === null || !Number.isFinite(catchingBirds) || averageWeight === null || !Number.isFinite(averageWeight) || form.mortalityBird === "" || form.fcr === "" || form.netWeight === "" || form.feedBagsPer1000 === "" || form.totalFeedBagQuantity === "" || catchingCountTooHigh}>{isSaving ? "Saving…" : "Save finalizing data"} <ArrowRight className="icon" aria-hidden /></button></div>
                          {message && <div className="save-message save-message-success" role="status"><CheckCircle2 className="icon" aria-hidden />{message}</div>}
                        </form>
                      </section>
                    )}
                  </div>;
                })}
              </div>
            ) : (
              <div className="empty-batches"><div className="empty-batches-icon"><ClipboardList className="icon" aria-hidden /></div><strong>No batches in this date range</strong><p>Add a batch on the Data Entry page first. It will appear here for catching data entry.</p><Link className="secondary-button" href="/entry">Go to Data Entry <ArrowRight className="icon" aria-hidden /></Link></div>
            )}
          </section>

          <div className="database-note"><div className="database-icon"><Database className="icon" aria-hidden /></div><div><strong>Database</strong><p>Batch and catching details are saved in the database.</p></div></div>
        </div>
        <CopyrightFooter />
      </main>
    </div>
  );
}
