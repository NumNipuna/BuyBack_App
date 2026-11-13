export type BatchRecord = {
  id: string;
  inputDate: string;
  farm?: string;
  farmerName: string;
  batchNumber: string;
  brand: string;
  inputChicks: number | null;
  catchingDate?: string;
  catchingBirds?: number;
  mortalityBird?: number;
  mortalityRate?: number;
  fcr?: number | null;
  netWeight?: number | null;
  averageWeight?: number | null;
  feedBagsPer1000?: number | null;
  totalFeedBagQuantity?: number | null;
};

const STORAGE_KEY = "buyback-batches-v1";

export function readBatches(): BatchRecord[] {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];
    const value: unknown = JSON.parse(saved);
    return Array.isArray(value) ? value as BatchRecord[] : [];
  } catch {
    return [];
  }
}

export function writeBatches(batches: BatchRecord[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(batches));
}
