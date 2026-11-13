import type { BatchRecord } from "@/app/batch-store";

export type BatchRow = {
  id: string | number;
  input_date: string;
  farm: string | null;
  farmer_name: string;
  batch_number: string;
  brand: string;
  input_chicks: number | string;
  catching_date: string | null;
  catching_birds: number | string | null;
  mortality_birds: number | string | null;
  fcr: number | string | null;
  net_weight: number | string | null;
  average_weight: number | string | null;
  feed_bags_per_1000: number | string | null;
  total_feed_bag_quantity: number | string | null;
};

function optionalNumber(value: number | string | null): number | null {
  return value === null ? null : Number(value);
}

export function toBatchRecord(row: BatchRow): BatchRecord {
  return {
    id: String(row.id),
    inputDate: row.input_date,
    farm: row.farm ?? undefined,
    farmerName: row.farmer_name,
    batchNumber: row.batch_number,
    brand: row.brand,
    inputChicks: Number(row.input_chicks),
    catchingDate: row.catching_date ?? undefined,
    catchingBirds: optionalNumber(row.catching_birds) ?? undefined,
    mortalityBird: optionalNumber(row.mortality_birds) ?? undefined,
    fcr: optionalNumber(row.fcr),
    netWeight: optionalNumber(row.net_weight),
    averageWeight: optionalNumber(row.average_weight),
    feedBagsPer1000: optionalNumber(row.feed_bags_per_1000),
    totalFeedBagQuantity: optionalNumber(row.total_feed_bag_quantity),
  };
}

