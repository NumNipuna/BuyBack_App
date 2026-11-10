import { getCurrentUser } from "@/lib/auth";
import { getSheetKpiStandards, saveSheetKpiStandard, type KpiStandardKey } from "@/lib/google-sheets";

const metricKeys: KpiStandardKey[] = ["fcr", "averageWeight", "mortalityRate", "pefPassRate"];

export async function GET() {
  if (!await getCurrentUser()) return Response.json({ error: "Please sign in to continue." }, { status: 401 });
  try {
    return Response.json({ standards: await getSheetKpiStandards() });
  } catch (error) {
    console.error("Failed to load KPI standards from Google Sheets", error);
    const message = error instanceof Error ? error.message : "";
    if (message.startsWith("Google Apps Script")) return Response.json({ error: message }, { status: 502 });
    return Response.json({ error: "Could not load KPI standards." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  if (!await getCurrentUser()) return Response.json({ error: "Please sign in to continue." }, { status: 401 });
  try {
    const body = await request.json();
    const metricKey = String(body.metricKey ?? "") as KpiStandardKey;
    const standard = Number(body.standard);
    const standardRate = Number(body.standardRate);
    if (!metricKeys.includes(metricKey)
      || !Number.isFinite(standard) || standard < 0
      || !Number.isFinite(standardRate) || standardRate < 0) {
      return Response.json({ error: "Enter a valid standard and standard rate." }, { status: 400 });
    }
    return Response.json({ standards: await saveSheetKpiStandard(metricKey, standard, standardRate) });
  } catch (error) {
    console.error("Failed to save KPI standard to Google Sheets", error);
    const message = error instanceof Error ? error.message : "";
    if (message.startsWith("Google Apps Script")) return Response.json({ error: message }, { status: 502 });
    return Response.json({ error: "Could not save KPI standard." }, { status: 500 });
  }
}
