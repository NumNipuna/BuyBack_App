import { getCurrentUser } from "@/lib/auth";
import { getSheetKpiDashboard } from "@/lib/google-sheets";

export async function GET(request: Request) {
  if (!await getCurrentUser()) return Response.json({ error: "Please sign in to continue." }, { status: 401 });
  const month = new URL(request.url).searchParams.get("month") ?? "";
  if (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return Response.json({ error: "Choose a valid KPI month." }, { status: 400 });
  }
  try {
    return Response.json(await getSheetKpiDashboard(month));
  } catch (error) {
    console.error("Failed to load KPI dashboard from Google Sheets", error);
    const message = error instanceof Error ? error.message : "";
    if (message.startsWith("Google Apps Script")) return Response.json({ error: message }, { status: 502 });
    if (error instanceof TypeError && error.message === "fetch failed") {
      return Response.json({ error: "Google Sheets is taking too long to respond. Please try again in a moment." }, { status: 504 });
    }
    return Response.json({ error: "Could not load KPI dashboard data." }, { status: 500 });
  }
}
