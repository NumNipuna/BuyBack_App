import { getCurrentUser } from "@/lib/auth";
import { listSheetBatches, listSheetCatchingBreakdown, type CatchingBreakdownRow } from "@/lib/google-sheets";
import type { BatchRecord } from "@/app/batch-store";

function batchKey(value: string | number | null | undefined) {
  return String(value ?? "").trim().toLocaleUpperCase("en-US").replace(/\s+/g, "");
}

function emptyTotals(batch: BatchRecord) {
  return {
    batch,
    breakdownRows: [] as CatchingBreakdownRow[],
  };
}

export async function GET() {
  if (!await getCurrentUser()) return Response.json({ error: "Please sign in to continue." }, { status: 401 });

  try {
    const [batches, breakdownRows] = await Promise.all([listSheetBatches(), listSheetCatchingBreakdown()]);
    const reportByBatch = new Map(batches.map((batch) => [batchKey(batch.batchNumber), emptyTotals(batch)]));
    const breakdownByBatch = new Map<string, CatchingBreakdownRow[]>();

    for (const row of breakdownRows) {
      const key = batchKey(row.batchNumber);
      if (!key) continue;
      const rows = breakdownByBatch.get(key) ?? [];
      rows.push(row);
      breakdownByBatch.set(key, rows);
    }

    for (const [key, rows] of breakdownByBatch) {
      const report = reportByBatch.get(key);
      if (!report) continue;
      report.breakdownRows = rows.sort((a, b) => a.date.localeCompare(b.date));
    }

    return Response.json({ reports: [...reportByBatch.values()].sort((a, b) =>
      b.batch.inputDate.localeCompare(a.batch.inputDate)
      || String(a.batch.batchNumber ?? "").localeCompare(String(b.batch.batchNumber ?? ""), "en-US", { numeric: true }),
    ) });
  } catch (error) {
    console.error("Failed to build Input vs Catching Breakdown report", error);
    const message = error instanceof Error ? error.message : "";
    if (message.startsWith("Google Apps Script")) return Response.json({ error: message }, { status: 502 });
    return Response.json({ error: "Could not load data for the Input vs Catching Breakdown report." }, { status: 500 });
  }
}
