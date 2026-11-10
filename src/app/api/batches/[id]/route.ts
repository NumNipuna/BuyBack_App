import { db } from "@/lib/db";
import { toBatchRecord, type BatchRow } from "@/lib/batches";
import { getCurrentUser } from "@/lib/auth";
import { updateSheetBatch } from "@/lib/google-sheets";

const returningColumns = `
  id::text AS id,
  input_date::text AS input_date,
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

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!await getCurrentUser()) return Response.json({ error: "Please sign in to continue." }, { status: 401 });
  const { id } = await params;
  if (process.env.DATA_STORE === "google_sheets" ? !/^[\w-]+$/.test(id) : !/^\d+$/.test(id)) {
    return Response.json({ error: "Invalid batch ID." }, { status: 400 });
  }

  try {
    const body = await request.json();
    const catchingDate = String(body.catchingDate ?? "");
    const catchingBirds = Number(body.catchingBirds);
    const mortalityBird = Number(body.mortalityBird);
    const fcr = Number(body.fcr);
    const netWeight = Number(body.netWeight);
    // The page pre-fills this from net weight / catching birds, but the user
    // may adjust it before saving, so persist the submitted value.
    const averageWeight = body.averageWeight === null || body.averageWeight === undefined || body.averageWeight === ""
      ? Number.NaN
      : Number(body.averageWeight);
    const feedBagsPer1000 = Number(body.feedBagsPer1000);
    const totalFeedBagQuantity = Number(body.totalFeedBagQuantity);
    const totalInputBirds = catchingBirds + mortalityBird;
    // The sheet column is percent-formatted, so store a fraction (0.017 shows as 1.70%).
    const mortalityRate = totalInputBirds > 0 ? mortalityBird / totalInputBirds : 0;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(catchingDate)
      || !Number.isInteger(catchingBirds) || catchingBirds < 0
      || !Number.isInteger(mortalityBird) || mortalityBird < 0
      || !Number.isFinite(fcr) || fcr < 0
      || !Number.isFinite(netWeight) || netWeight < 0
      || !Number.isFinite(averageWeight) || averageWeight < 0
      || !Number.isFinite(feedBagsPer1000) || feedBagsPer1000 < 0
      || !Number.isFinite(totalFeedBagQuantity) || totalFeedBagQuantity < 0) {
      return Response.json({ error: "Please provide valid catching details." }, { status: 400 });
    }

    if (process.env.DATA_STORE === "google_sheets") {
      const batch = await updateSheetBatch({
        id,
        catchingDate,
        catchingBirds,
        mortalityBird,
        mortalityRate,
        fcr,
        netWeight,
        averageWeight,
        feedBagsPer1000,
        totalFeedBagQuantity,
      });
      if (!batch) return Response.json({ error: "Batch not found." }, { status: 404 });
      return Response.json({ batch });
    }

    const result = await db.query<BatchRow>(`
      UPDATE public.buyback_batches
      SET catching_date = $1,
          catching_birds = $2,
          mortality_birds = $3,
          fcr = $4,
          net_weight = $5,
          average_weight = $6,
          feed_bags_per_1000 = $7,
          total_feed_bag_quantity = $8,
          updated_at = now()
      WHERE id = $9 AND $2 <= input_chicks
      RETURNING ${returningColumns}
    `, [catchingDate, catchingBirds, mortalityBird, fcr, netWeight, averageWeight, feedBagsPer1000, totalFeedBagQuantity, id]);

    if (!result.rowCount) {
      const exists = await db.query("SELECT 1 FROM public.buyback_batches WHERE id = $1", [id]);
      const status = exists.rowCount ? 400 : 404;
      const error = exists.rowCount ? "Catching birds cannot exceed input chicks." : "Batch not found.";
      return Response.json({ error }, { status });
    }

    return Response.json({ batch: toBatchRecord(result.rows[0]) });
  } catch (error) {
    console.error(`Failed to save catching data to ${process.env.DATA_STORE === "google_sheets" ? "Google Sheets" : "PostgreSQL"}`, error);
    if (process.env.DATA_STORE === "google_sheets" && error instanceof Error && error.message.startsWith("Google Apps Script")) {
      return Response.json({ error: error.message }, { status: 502 });
    }
    return Response.json({ error: "Could not save catching data to the database." }, { status: 500 });
  }
}

