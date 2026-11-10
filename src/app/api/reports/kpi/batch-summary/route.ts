import { getCurrentUser } from "@/lib/auth";
import { listSheetKpiBatchPassSummaries } from "@/lib/google-sheets";

export async function GET(request: Request) {
  if (!await getCurrentUser()) return Response.json({ error: "Please sign in to continue." }, { status: 401 });
  const month = new URL(request.url).searchParams.get("month") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return Response.json({ error: "Choose a valid KPI month." }, { status: 400 });
  }
  try {
    return Response.json({ summaries: await listSheetKpiBatchPassSummaries(month) });
  } catch (error) {
    console.error("Failed to load KPI batch pass summaries from Google Sheets", error);
    const message = error instanceof Error ? error.message : "";
    if (message.startsWith("Google Apps Script")) return Response.json({ error: message }, { status: 502 });
    return Response.json({ error: "Could not load KPI batch pass summaries." }, { status: 500 });
  }
}
