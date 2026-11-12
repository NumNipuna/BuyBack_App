import { getCurrentUser } from "@/lib/auth";
import { listSheetBatches, listSheetVerifiedCatching } from "@/lib/google-sheets";
import type { BatchRecord } from "@/app/batch-store";

// Input vs Catching Breakdown report data: batches from BuyBackBatches, catching rows from the
// VerifiedCatching tab (rows that were checked on the Verify Catching Data page).
function batchKey(value: string | number | null | undefined) {
  return String(value ?? "").trim().toLocaleUpperCase("en-US").replace(/\s+/g, "");
}

type ReportRow = { date: string; type: string; farmerName: string; customerName: string; billNo: string; totalNob: number; totalWeight: number; totalPrice: number; totalAmount: number; batchNumber: string };

export async function GET() {
  if (!await getCurrentUser()) return Response.json({ error: "Please sign in to continue." }, { status: 401 });

  try {
    const [batches, verified] = await Promise.all([listSheetBatches(), listSheetVerifiedCatching()]);
    const reportByBatch = new Map<string, { batch: BatchRecord; breakdownRows: ReportRow[] }>(
      batches.map((batch) => [batchKey(batch.batchNumber), { batch, breakdownRows: [] }]),
    );
    for (const row of verified) {
      const report = reportByBatch.get(batchKey(row.batchNumber));
      if (!report) continue;
      report.breakdownRows.push({
        date: row.date,
        type: "",
        farmerName: row.farmerName,
        customerName: row.customerName,
        billNo: row.billNo,
        totalNob: row.totalNob,
        totalWeight: row.totalWeight,
        totalPrice: row.totalPrice,
        totalAmount: row.totalAmount,
        batchNumber: row.batchNumber,
      });
    }
    for (const report of reportByBatch.values()) report.breakdownRows.sort((a, b) => a.date.localeCompare(b.date));

    return Response.json({ reports: [...reportByBatch.values()].sort((a, b) =>
      b.batch.inputDate.localeCompare(a.batch.inputDate)
      || String(a.batch.batchNumber ?? "").localeCompare(String(b.batch.batchNumber ?? ""), "en-US", { numeric: true }),
    ) });
  } catch (error) {
    console.error("Failed to build Input vs Catching Breakdown report", error);
    const message = error instanceof Error ? error.message : "";
    if (message.startsWith("Database")) return Response.json({ error: message }, { status: 502 });
    return Response.json({ error: "Could not load data for the Input vs Catching Breakdown report." }, { status: 500 });
  }
}
