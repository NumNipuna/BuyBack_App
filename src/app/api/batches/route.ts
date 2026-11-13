import { db } from "@/lib/db";
import { toBatchRecord, type BatchRow } from "@/lib/batches";
import { getCurrentUser } from "@/lib/auth";
import { createSheetBatch, listSheetBatches } from "@/lib/google-sheets";

const returningColumns = `
  id::text AS id,
  input_date::text AS input_date,
  farm,
  farmer_name,
  batch_number,
  brand,
  input_chicks,
  catching_date::text AS catching_date,
  catching_birds,
  mortality_birds,
  fcr,
  net_weight,
  average_weight,
  feed_bags_per_1000,
  total_feed_bag_quantity
`;

export async function GET() {
  if (!await getCurrentUser()) return Response.json({ error: "Please sign in to continue." }, { status: 401 });
  try {
    if (process.env.DATA_STORE === "google_sheets") {
      return Response.json({ batches: await listSheetBatches() });
    }
    const result = await db.query<BatchRow>(`
      SELECT ${returningColumns}
      FROM public.buyback_batches
      ORDER BY input_date DESC, id DESC
    `);
    return Response.json({ batches: result.rows.map(toBatchRecord) });
  } catch (error) {
    console.error(`Failed to read batches from ${process.env.DATA_STORE === "google_sheets" ? "Google Sheets" : "PostgreSQL"}`, error);
    if (process.env.DATA_STORE === "google_sheets" && error instanceof Error && error.message.startsWith("Database")) {
      return Response.json({ error: error.message }, { status: 502 });
    }
    return Response.json({ error: "Could not load batches from the database." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!await getCurrentUser()) return Response.json({ error: "Please sign in to continue." }, { status: 401 });
  try {
    const body = await request.json();
    const inputDate = String(body.inputDate ?? "");
    const farmValue = String(body.farmNumber ?? "").trim();
    const farmMatch = farmValue.match(/^(?:Farm\s*)?(\d+)$/i);
    const farmNumber = farmMatch ? Number(farmMatch[1]) : Number.NaN;
    const farm = `Farm ${farmNumber}`;
    const farmerName = String(body.farmerName ?? "").trim().toLocaleUpperCase("en-US");
    const batchNumber = String(body.batchNumber ?? "").trim().toLocaleUpperCase("en-US");
    const brand = String(body.brand ?? "").trim().toLocaleUpperCase("en-US");
    const inputChicks = Number(body.inputChicks);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(inputDate) || !Number.isSafeInteger(farmNumber) || farmNumber < 1 || !farmerName || !batchNumber || !brand || !Number.isInteger(inputChicks) || inputChicks < 1) {
      return Response.json({ error: "Please provide valid batch details." }, { status: 400 });
    }

    if (process.env.DATA_STORE === "google_sheets") {
      const batch = await createSheetBatch({
        inputDate,
        farm,
        farmerName,
        batchNumber,
        brand,
        inputChicks,
        catchingDate: undefined,
        catchingBirds: undefined,
        mortalityBird: undefined,
        fcr: null,
        netWeight: null,
        averageWeight: null,
        feedBagsPer1000: null,
        totalFeedBagQuantity: null,
      });
      return Response.json({ batch }, { status: 201 });
    }

    const result = await db.query<BatchRow>(`
      INSERT INTO public.buyback_batches (input_date, farm, farmer_name, batch_number, brand, input_chicks)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING ${returningColumns}
    `, [inputDate, farm, farmerName, batchNumber, brand, inputChicks]);

    return Response.json({ batch: toBatchRecord(result.rows[0]) }, { status: 201 });
  } catch (error) {
    if (process.env.DATA_STORE === "google_sheets" && error instanceof Error && error.message.startsWith("Database")) {
      return Response.json({ error: error.message }, { status: 502 });
    }
    if (process.env.DATA_STORE === "google_sheets" && error instanceof Error && error.message.includes("already exists")) {
      return Response.json({ error: "A batch with these details already exists." }, { status: 409 });
    }
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      return Response.json({ error: "A batch with these details already exists." }, { status: 409 });
    }
    console.error(`Failed to save batch to ${process.env.DATA_STORE === "google_sheets" ? "Google Sheets" : "PostgreSQL"}`, error);
    return Response.json({ error: "Could not save the batch to the database." }, { status: 500 });
  }
}

