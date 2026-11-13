"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, AlertTriangle, CalendarDays, CheckCircle2, ShieldCheck, Search, Maximize2, Minimize2, Pencil, Check, RotateCcw } from "lucide-react";
import type { CatchingVerifyRow } from "@/lib/google-sheets";
import AppSidebar from "../components/app-sidebar";
import { ThemeSwitcher } from "../components/theme-provider";
import LogoutButton from "../components/logout-button";
import ReportSkeleton from "../components/report-skeleton";
import CopyrightFooter from "../components/copyright-footer";

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

function dateLabel(value: string) {
  const [year, month, day] = value.slice(0, 10).split("-");
  return year && month && day ? `${day}.${month}.${year}` : "—";
}

type EditFields = Pick<CatchingVerifyRow, "date" | "billNo" | "customerName" | "totalNob" | "totalWeight" | "totalPrice" | "totalAmount">;
type CheckedRow = { row: CatchingVerifyRow; key: string; issues: string[]; verified: boolean; edited: boolean };
type BatchGroup = { id: string; inputDate: string; batchNumber: string; farmerName: string; farm: string; rows: CheckedRow[] };

export default function VerifyCatchingPage() {
  const [rows, setRows] = useState<CatchingVerifyRow[]>([]);
  const [verifiedKeys, setVerifiedKeys] = useState<Set<string>>(new Set());
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [search, setSearch] = useState("");
  const [onlyPending, setOnlyPending] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const [edits, setEdits] = useState<Record<string, Partial<EditFields>>>({});
  const [editingKey, setEditingKey] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/catching-verify", { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Could not load the catching data.");
        if (!active) return;
        setRows(Array.isArray(result.rows) ? result.rows : []);
        setVerifiedKeys(new Set(Array.isArray(result.verifiedKeys) ? result.verifiedKeys : []));
      })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "Could not load the catching data."); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    // Real browser full screen: the whole screen shows only the table panel (no sidebar or top bar).
    const sync = () => setFullscreen(document.fullscreenElement === panelRef.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void panelRef.current?.requestFullscreen?.().catch(() => setError("Your browser did not allow full screen."));
  }

  // The sheet rows with any corrections made on this page applied.
  const effectiveRows = useMemo(() => rows.map((row) => {
    const key = row.key || `${row.date}|${row.batchNumber}|${row.billNo}|0`;
    return { ...row, ...edits[key], key, edited: Boolean(edits[key]) };
  }), [rows, edits]);

  // Bill numbers should be unique across the whole sheet, so duplicates are counted before any filter.
  const billCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of effectiveRows) counts.set(row.billNo.trim(), (counts.get(row.billNo.trim()) ?? 0) + 1);
    return counts;
  }, [effectiveRows]);

  // One group per Input Date + Batch No; every catching bill under it has its own tick.
  const groups = useMemo<BatchGroup[]>(() => {
    const query = search.trim().toLocaleUpperCase("en-US");
    const byBatch = new Map<string, BatchGroup>();
    for (const row of effectiveRows) {
      if (dateFrom && row.inputDate < dateFrom) continue;
      if (dateTo && row.inputDate > dateTo) continue;
      if (query && ![row.farmerName, row.batchNumber, row.billNo, row.customerName].some((value) => value.toLocaleUpperCase("en-US").includes(query))) continue;
      const issues: string[] = [];
      if (!row.billNo.trim()) issues.push("Bill number is missing");
      else if ((billCounts.get(row.billNo.trim()) ?? 0) > 1) issues.push("Bill number appears more than once");
      if (!(row.totalNob > 0)) issues.push("Total NOB is zero or missing");
      if (!(row.totalWeight > 0)) issues.push("Total weight is zero or missing");
      if (!(row.totalPrice > 0)) issues.push("Total price is zero or missing");
      if (row.totalWeight > 0 && row.totalPrice > 0 && Math.abs(row.totalWeight * row.totalPrice - row.totalAmount) > 1) {
        issues.push(`Weight × price is ${number.format(row.totalWeight * row.totalPrice)}, but Total Amount is ${number.format(row.totalAmount)}`);
      }
      const id = `${row.inputDate}|${row.batchNumber}`;
      const group = byBatch.get(id) ?? { id, inputDate: row.inputDate, batchNumber: row.batchNumber, farmerName: row.farmerName, farm: row.farm ?? "", rows: [] };
      const key = row.key;
      group.rows.push({ row, key, issues, verified: verifiedKeys.has(key), edited: row.edited });
      byBatch.set(id, group);
    }
    return [...byBatch.values()]
      .filter((group) => !onlyPending || group.rows.some((item) => !item.verified))
      .sort((a, b) => b.inputDate.localeCompare(a.inputDate) || a.batchNumber.localeCompare(b.batchNumber, "en-US", { numeric: true }));
  }, [effectiveRows, dateFrom, dateTo, search, onlyPending, verifiedKeys, billCounts]);

  const pendingKeys = useMemo(() => groups.flatMap((group) => group.rows.filter((item) => !item.verified).map((item) => item.key)), [groups]);
  const selectedKeys = pendingKeys.filter((key) => selected.has(key));
  const allSelected = pendingKeys.length > 0 && selectedKeys.length === pendingKeys.length;

  function toggle(key: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  function toggleAll() {
    setSelected(allSelected ? new Set() : new Set(pendingKeys));
  }

  async function save() {
    const keys = selectedKeys;
    const sentEdits = Object.fromEntries(keys.filter((key) => edits[key]).map((key) => [key, edits[key]]));
    if (keys.length === 0 || isSaving) return;
    setIsSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/catching-verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ keys, edits: sentEdits }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not save the verified catching data.");
      setVerifiedKeys(new Set(Array.isArray(result.verifiedKeys) ? result.verifiedKeys : []));
      setSelected(new Set());
      setEditingKey(null);
      setMessage(`${result.saved} bill${result.saved === 1 ? "" : "s"} saved to the VerifiedCatching tab.${result.skipped ? ` ${result.skipped} were already saved.` : ""}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save the verified catching data.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="app-shell">
      <AppSidebar />
      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-separator">/</span><strong>Verify Catching Data</strong></div>
          <div className="topbar-actions"><ThemeSwitcher /><div className="user-chip"><div className="user-avatar">U</div><span>Extension Department</span></div><LogoutButton /></div>
        </header>

        <div className="page-content report-page-content">
          <div className="page-heading-row">
            <div>
              <div className="eyebrow">DATA ENTRY / VERIFICATION</div>
              <h1>Verify Catching Data</h1>
              <p className="page-subtitle">Check the CatchingBreakdown bills batch by batch. Correct a row with the pencil if needed, tick each correct catching row and save them to the VerifiedCatching tab. The Input vs Catching Breakdown report uses this saved data.</p>
            </div>
            <div className="report-heading-side"><div className="step-pill"><ShieldCheck className="icon" aria-hidden /> VERIFICATION</div></div>
          </div>

          <section className="report-toolbar input-report-toolbar" aria-label="Verification filters">
            <label className="field-group report-search" htmlFor="verify-search">
              <span className="field-label">Search farmer, batch, bill or customer</span>
              <span className="report-search-control"><Search className="icon" aria-hidden /><input id="verify-search" type="search" placeholder="Type to search" value={search} onChange={(event) => setSearch(event.target.value)} /></span>
            </label>
            <label className="field-group" htmlFor="verify-date-from">
              <span className="field-label"><CalendarDays className="icon" aria-hidden /> Input date from</span>
              <input id="verify-date-from" type="date" value={dateFrom} max={dateTo || undefined} onChange={(event) => setDateFrom(event.target.value)} />
            </label>
            <label className="field-group" htmlFor="verify-date-to">
              <span className="field-label"><CalendarDays className="icon" aria-hidden /> Input date to</span>
              <input id="verify-date-to" type="date" value={dateTo} min={dateFrom || undefined} onChange={(event) => setDateTo(event.target.value)} />
            </label>
            <label className="field-group" htmlFor="verify-pending">
              <span className="field-label">Show</span>
              <select id="verify-pending" value={onlyPending ? "pending" : "all"} onChange={(event) => setOnlyPending(event.target.value === "pending")}>
                <option value="all">All batches</option>
                <option value="pending">Not verified yet</option>
              </select>
            </label>
            <div className="report-count"><strong>{groups.length}</strong><span>BATCHES</span></div>
          </section>

          <div className="report-caption-row">
            <p>Warnings are automatic checks (duplicate bill numbers, missing values, weight × price not matching the amount). You decide what is correct.</p>
            {error && <div className="report-error" role="alert"><AlertCircle className="icon" aria-hidden />{error}</div>}
            {message && <div className="verify-message" role="status"><CheckCircle2 className="icon" aria-hidden />{message}</div>}
          </div>

          <div ref={panelRef} className="verify-panel">
          <div className="verify-panel-bar">
            <strong>{groups.length} batches · {pendingKeys.length} not verified</strong>
            <button className="secondary-button" type="button" onClick={toggleFullscreen}>{fullscreen ? <><Minimize2 className="icon" aria-hidden /> Exit full screen</> : <><Maximize2 className="icon" aria-hidden /> Full screen</>}</button>
          </div>
          <section className="report-table-shell" aria-label="Catching data to verify">
            {isLoading ? (
              <ReportSkeleton />
            ) : !error && groups.length === 0 ? (
              <div className="report-state"><strong>No catching data found</strong><span>Try changing the date range, search term or filter.</span></div>
            ) : (
              <div className="report-table-scroll" role="region" aria-label="Scrollable catching data" tabIndex={0}>
                <table className="report-table verify-table">
                  <thead><tr>
                    <th scope="col">Input Date</th>
                    <th scope="col">Batch No</th>
                    <th scope="col">Farmer</th>
                    <th scope="col">Farm</th>
                    <th scope="col" className="verify-check-col"><input type="checkbox" checked={allSelected} disabled={pendingKeys.length === 0} onChange={toggleAll} aria-label="Tick all catching rows that are not verified yet" /></th>
                    <th scope="col">Date</th>
                    <th scope="col">Bill No</th>
                    <th scope="col">Customer</th>
                    <th scope="col" className="numeric">Total NOB</th>
                    <th scope="col" className="numeric">Total Weight</th>
                    <th scope="col" className="numeric">Price</th>
                    <th scope="col" className="numeric">Total Amount</th>
                    <th scope="col" className="verify-edit-col">Edit</th>
                  </tr></thead>
                  <tbody>
                    {groups.map((group) => group.rows.map((item, index) => {
                      const editing = editingKey === item.key && !item.verified;
                      const setField = (field: keyof EditFields, value: string | number) => setEdits((current) => ({ ...current, [item.key]: { ...current[item.key], [field]: value } }));
                      const numberInput = (field: "totalNob" | "totalWeight" | "totalPrice" | "totalAmount") => <input className="verify-edit-input numeric" type="number" min="0" step="any" value={item.row[field]} onChange={(event) => setField(field, Number(event.target.value))} aria-label={field} />;
                      return (
                        <tr key={`${group.id}:${item.key}#${index}`} className={`${index === 0 ? "verify-group-start" : ""}${item.issues.length ? " verify-row-warn" : ""}${item.verified ? " verify-done" : ""}${editing ? " verify-row-editing" : ""}`}>
                          {index === 0 && <>
                            <td className="date-cell" rowSpan={group.rows.length}>{dateLabel(group.inputDate)}</td>
                            <td className="batch-number-cell" rowSpan={group.rows.length}>{group.batchNumber}</td>
                            <td className="farmer-cell" rowSpan={group.rows.length}>{group.farmerName}</td>
                            <td rowSpan={group.rows.length}>{group.farm || "—"}</td>
                          </>}
                          <td className="verify-check-col"><input type="checkbox" checked={item.verified || selected.has(item.key)} disabled={item.verified} onChange={() => toggle(item.key)} aria-label={`Verify bill ${item.row.billNo}`} /></td>
                          <td className="date-cell">{editing ? <input className="verify-edit-input" type="date" value={item.row.date} onChange={(event) => setField("date", event.target.value)} aria-label="Date" /> : dateLabel(item.row.date)}</td>
                          <td>{editing ? <input className="verify-edit-input" value={item.row.billNo} onChange={(event) => setField("billNo", event.target.value)} aria-label="Bill No" /> : <>{item.row.billNo || "—"}{item.edited && <span className="verify-badge verify-badge-edited">Edited</span>}{item.verified && <span className="verify-badge verify-badge-ok"><CheckCircle2 className="icon" aria-hidden /> Verified</span>}{item.issues.length > 0 && <span className="verify-issue" title={item.issues.join(" | ")}><AlertTriangle className="icon" aria-hidden /> {item.issues[0]}{item.issues.length > 1 ? ` (+${item.issues.length - 1})` : ""}</span>}</>}</td>
                          <td>{editing ? <input className="verify-edit-input" value={item.row.customerName} onChange={(event) => setField("customerName", event.target.value)} aria-label="Customer" /> : item.row.customerName}</td>
                          <td className="numeric">{editing ? numberInput("totalNob") : number.format(item.row.totalNob)}</td>
                          <td className="numeric">{editing ? numberInput("totalWeight") : number.format(item.row.totalWeight)}</td>
                          <td className="numeric">{editing ? numberInput("totalPrice") : number.format(item.row.totalPrice)}</td>
                          <td className="numeric">{editing ? numberInput("totalAmount") : number.format(item.row.totalAmount)}</td>
                          <td className="verify-edit-col">
                            {item.verified ? null : editing
                              ? <button className="verify-icon-button" type="button" onClick={() => setEditingKey(null)} title="Done editing" aria-label="Done editing"><Check className="icon" aria-hidden /></button>
                              : <button className="verify-icon-button" type="button" onClick={() => setEditingKey(item.key)} title="Edit this row before verifying" aria-label={`Edit bill ${item.row.billNo}`}><Pencil className="icon" aria-hidden /></button>}
                            {item.edited && !item.verified && <button className="verify-icon-button" type="button" onClick={() => { setEdits((current) => { const next = { ...current }; delete next[item.key]; return next; }); if (editingKey === item.key) setEditingKey(null); }} title="Undo my changes" aria-label="Undo changes"><RotateCcw className="icon" aria-hidden /></button>}
                          </td>
                        </tr>
                      );
                    }))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <div className="verify-savebar">
            <span>{selectedKeys.length > 0 ? `${selectedKeys.length} bill${selectedKeys.length === 1 ? "" : "s"} ticked and ready to save` : "Tick the catching rows that are correct."}</span>
            <button className="primary-button" type="button" disabled={selectedKeys.length === 0 || isSaving} onClick={save}>{isSaving ? "Saving…" : "Save verified data"}</button>
          </div>
          </div>
          <CopyrightFooter />
        </div>
      </main>
    </div>
  );
}
