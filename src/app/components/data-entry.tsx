"use client";

import { ChangeEvent, FormEvent, KeyboardEvent, useEffect, useMemo, useState } from "react";
import { ArrowRight, ClipboardPlus, Database, Info } from "lucide-react";
import AppSidebar from "./app-sidebar";
import { ThemeSwitcher } from "./theme-provider";
import LogoutButton from "./logout-button";
import CopyrightFooter from "./copyright-footer";

type BatchForm = {
  inputDate: string;
  farmNumber: string;
  farmerName: string;
  batchNumber: string;
  brand: string;
  inputChicks: string;
};

const emptyForm: BatchForm = {
  inputDate: "",
  farmNumber: "",
  farmerName: "",
  batchNumber: "",
  brand: "",
  inputChicks: "",
};

export default function DataEntry() {
  const [form, setForm] = useState<BatchForm>(emptyForm);
  const [message, setMessage] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [knownFarmers, setKnownFarmers] = useState<string[]>([]);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [farmSuggestOpen, setFarmSuggestOpen] = useState(false);

  // Farmer names already in the database, offered as suggestions while typing.
  useEffect(() => {
    let active = true;
    fetch("/api/batches", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || !active || !Array.isArray(result.batches)) return;
        const names = new Set<string>();
        for (const batch of result.batches as { farmerName?: string }[]) {
          const name = String(batch.farmerName ?? "").trim().toLocaleUpperCase("en-US");
          if (name) names.add(name);
        }
        setKnownFarmers([...names].sort((a, b) => a.localeCompare(b, "en-US")));
      })
      .catch(() => { /* Suggestions are optional; typing a new name still works. */ });
    return () => { active = false; };
  }, []);

  const suggestions = useMemo(() => {
    const query = form.farmerName.trim();
    if (!query) return [];
    const starts = knownFarmers.filter((name) => name.startsWith(query));
    const contains = knownFarmers.filter((name) => !name.startsWith(query) && name.includes(query));
    return [...starts, ...contains].filter((name) => name !== query).slice(0, 8);
  }, [knownFarmers, form.farmerName]);

  function chooseSuggestion(name: string) {
    setForm((current) => ({ ...current, farmerName: name }));
    setSuggestOpen(false);
    setActiveSuggestion(-1);
  }

  function handleFarmerKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!suggestOpen || suggestions.length === 0) return;
    if (event.key === "ArrowDown") { event.preventDefault(); setActiveSuggestion((index) => (index + 1) % suggestions.length); }
    else if (event.key === "ArrowUp") { event.preventDefault(); setActiveSuggestion((index) => (index <= 0 ? suggestions.length - 1 : index - 1)); }
    else if (event.key === "Enter" && activeSuggestion >= 0) { event.preventDefault(); chooseSuggestion(suggestions[activeSuggestion]); }
    else if (event.key === "Escape") setSuggestOpen(false);
  }

  function handleTextChange(field: "farmerName" | "batchNumber" | "brand") {
    return (event: ChangeEvent<HTMLInputElement>) => {
      setForm((current) => ({
        ...current,
        [field]: event.target.value.toLocaleUpperCase("en-US"),
      }));
      setMessage("");
    };
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setMessage("");
    const normalizedBatch = {
      ...form,
      farm: `Farm ${Number(form.farmNumber.match(/^(?:Farm\s*)?(\d+)$/i)?.[1])}`,
      farmerName: form.farmerName.trim().toLocaleUpperCase("en-US"),
      batchNumber: form.batchNumber.trim().toLocaleUpperCase("en-US"),
      brand: form.brand.trim().toLocaleUpperCase("en-US"),
    };
    try {
      const response = await fetch("/api/batches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...normalizedBatch, inputChicks: Number(normalizedBatch.inputChicks) }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save the batch.");
      setForm(emptyForm);
      setMessage("Batch saved in the database. It will appear in Catching Data.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save the batch. Check the database connection.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="app-shell">
      <AppSidebar />

      <main className="main-area" id="data-entry">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-separator">/</span><strong>Batch Input</strong></div>
          <div className="topbar-actions"><ThemeSwitcher /><div className="user-chip"><div className="user-avatar">U</div><span>Extension Department</span></div><LogoutButton /></div>
        </header>

        <div className="page-content">
          <div className="page-heading-row">
            <div>
              <div className="eyebrow">BATCH REGISTRATION</div>
              <h1>Batch Input</h1>
              <p className="page-subtitle">Register the starting details for each batch.</p>
            </div>
            <div className="step-pill"><span className="step-dot" /> BATCH DETAILS</div>
          </div>

          <section className="form-card" aria-labelledby="form-heading">
            <div className="form-card-header">
              <div className="section-icon"><ClipboardPlus className="icon" aria-hidden /></div>
              <div>
                <h2 id="form-heading">Batch input data</h2>
                <p>Fill in the six required fields to register a batch.</p>
              </div>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-grid">
                <label className="field-group" htmlFor="input-date">
                  <span className="field-label">Input date <span className="required-mark">*</span></span>
                  <input id="input-date" name="inputDate" type="date" value={form.inputDate} onChange={(event) => { setForm((current) => ({ ...current, inputDate: event.target.value })); setMessage(""); }} required />
                  <span className="field-hint">Select the date the chicks were received.</span>
                </label>

                <label className="field-group" htmlFor="farmer-name">
                  <span className="field-label">Farmer Name <span className="required-mark">*</span></span>
                  <span className="suggest-wrap">
                    <input id="farmer-name" name="farmerName" type="text" placeholder="Enter farmer name" value={form.farmerName} onChange={(event) => { handleTextChange("farmerName")(event); setSuggestOpen(true); setActiveSuggestion(-1); }} onKeyDown={handleFarmerKeyDown} onBlur={() => setSuggestOpen(false)} autoComplete="off" role="combobox" aria-expanded={suggestOpen && suggestions.length > 0} aria-controls="farmer-suggestions" aria-autocomplete="list" required />
                    {suggestOpen && suggestions.length > 0 && <ul className="suggest-list" id="farmer-suggestions" role="listbox">
                      {suggestions.map((name, index) => <li key={name} role="option" aria-selected={index === activeSuggestion} className={index === activeSuggestion ? "active" : undefined} onMouseDown={(event) => { event.preventDefault(); chooseSuggestion(name); }}>{name}</li>)}
                    </ul>}
                  </span>
                  <span className="field-hint">Text is converted to uppercase. Existing farmers are suggested as you type.</span>
                </label>

                <label className="field-group" htmlFor="farm-number">
                  <span className="field-label">Farm <span className="required-mark">*</span></span>
                  <span className="suggest-wrap">
                    <input id="farm-number" name="farmNumber" type="text" inputMode="numeric" placeholder="Enter farm number" value={form.farmNumber} onFocus={() => { const selected = form.farmNumber.match(/^Farm\s*(\d+)$/i); if (selected) setForm((current) => ({ ...current, farmNumber: selected[1] })); setFarmSuggestOpen(true); }} onChange={(event) => { setForm((current) => ({ ...current, farmNumber: event.target.value })); setFarmSuggestOpen(true); setMessage(""); }} onBlur={() => setFarmSuggestOpen(false)} onKeyDown={(event) => { const match = form.farmNumber.match(/^(\d+)$/); if (event.key === "Enter" && match && Number(match[1]) > 0) { event.preventDefault(); setForm((current) => ({ ...current, farmNumber: `Farm ${Number(match[1])}` })); setFarmSuggestOpen(false); } }} autoComplete="off" role="combobox" aria-expanded={farmSuggestOpen && /^\d+$/.test(form.farmNumber) && Number(form.farmNumber) > 0} aria-controls="farm-suggestions" aria-autocomplete="list" required />
                    {farmSuggestOpen && (() => { const match = form.farmNumber.match(/^(\d+)$/); return match && Number.isSafeInteger(Number(match[1])) && Number(match[1]) > 0 ? <ul className="suggest-list" id="farm-suggestions" role="listbox"><li role="option" aria-selected="false" onMouseDown={(event) => { event.preventDefault(); setForm((current) => ({ ...current, farmNumber: `Farm ${Number(match[1])}` })); setFarmSuggestOpen(false); }}>Farm {Number(match[1])}</li></ul> : null; })()}
                  </span>
                </label>

                <label className="field-group" htmlFor="batch-number">
                  <span className="field-label">Batch Number <span className="required-mark">*</span></span>
                  <input id="batch-number" name="batchNumber" type="text" placeholder="Enter batch number" value={form.batchNumber} onChange={handleTextChange("batchNumber")} autoComplete="off" required />
                  <span className="field-hint">Text is converted to uppercase.</span>
                </label>

                <label className="field-group" htmlFor="brand">
                  <span className="field-label">Brand <span className="required-mark">*</span></span>
                  <input id="brand" name="brand" type="text" placeholder="Enter brand" value={form.brand} onChange={handleTextChange("brand")} autoComplete="off" required />
                  <span className="field-hint">Text is converted to uppercase.</span>
                </label>

                <label className="field-group" htmlFor="input-chicks">
                  <span className="field-label">Number of Input chicks <span className="required-mark">*</span></span>
                  <input id="input-chicks" name="inputChicks" type="number" min="1" step="1" placeholder="e.g. 1200" value={form.inputChicks} onChange={(event) => { setForm((current) => ({ ...current, inputChicks: event.target.value })); setMessage(""); }} required />
                  <span className="field-hint">Enter a whole number of chicks.</span>
                </label>
              </div>

              <div className="form-divider" />
              <div className="form-actions">
                <span className="required-hint"><span className="required-mark">*</span> Required fields</span>
                <button className="primary-button save-button" type="submit" disabled={isSaving || !form.inputDate || !form.farmNumber || !form.farmerName || !form.batchNumber || !form.brand || !form.inputChicks}>
                  {isSaving ? "Saving…" : "Save batch"} <ArrowRight className="icon" aria-hidden />
                </button>
              </div>
              {message && <div className="save-message" role="status"><Info className="icon" aria-hidden />{message}</div>}
            </form>
          </section>

          <div className="database-note setup-note">
            <div className="database-icon"><Database className="icon" aria-hidden /></div>
            <div><strong>Database</strong><p>Batch details are saved in the database and can be used on the Catching Data page.</p></div>
          </div>
        </div>
        <CopyrightFooter />
      </main>
    </div>
  );
}
