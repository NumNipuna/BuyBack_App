import { getCurrentUser } from "@/lib/auth";
import { listSheetCatchingVerify, saveSheetCatchingVerified, type CatchingVerifyEdit } from "@/lib/google-sheets";

function failure(error: unknown, fallback: string) {
  console.error(fallback, error);
  const message = error instanceof Error ? error.message : "";
  if (message.startsWith("Database")) return Response.json({ error: message }, { status: 502 });
  return Response.json({ error: fallback }, { status: 500 });
}

export async function GET() {
  if (!await getCurrentUser()) return Response.json({ error: "Please sign in to continue." }, { status: 401 });
  try {
    return Response.json(await listSheetCatchingVerify());
  } catch (error) {
    return failure(error, "Could not load catching data.");
  }
}

export async function POST(request: Request) {
  if (!await getCurrentUser()) return Response.json({ error: "Please sign in to continue." }, { status: 401 });
  try {
    const body = await request.json();
    const keys = Array.isArray(body.keys) ? body.keys.map(String).filter(Boolean) : [];
    if (keys.length === 0 || keys.length > 2000) return Response.json({ error: "Tick at least one batch to verify." }, { status: 400 });
    const rawEdits = body.edits && typeof body.edits === "object" ? body.edits as Record<string, Record<string, unknown>> : {};
    const edits: Record<string, CatchingVerifyEdit> = {};
    for (const key of keys) {
      const raw = rawEdits[key];
      if (!raw || typeof raw !== "object") continue;
      const edit: CatchingVerifyEdit = {};
      if (typeof raw.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.date)) edit.date = raw.date;
      if (typeof raw.billNo === "string") edit.billNo = raw.billNo.trim().slice(0, 60);
      if (typeof raw.customerName === "string") edit.customerName = raw.customerName.trim().slice(0, 120);
      for (const field of ["totalNob", "totalWeight", "totalPrice", "totalAmount"] as const) {
        if (raw[field] === undefined || raw[field] === null || raw[field] === "") continue;
        const value = Number(raw[field]);
        if (!Number.isFinite(value) || value < 0) return Response.json({ error: "Edited values must be valid numbers." }, { status: 400 });
        edit[field] = value;
      }
      edits[key] = edit;
    }
    return Response.json(await saveSheetCatchingVerified(keys, edits));
  } catch (error) {
    return failure(error, "Could not save the verified catching data.");
  }
}
