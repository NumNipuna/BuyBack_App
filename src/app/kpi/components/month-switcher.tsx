"use client";

import { useRouter, usePathname } from "next/navigation";
import { CalendarDays } from "lucide-react";

type BatchWithDate = { catchingDate?: string | null };

function label(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(year, monthNumber - 1, 1)));
}

/** Months that have batches (by Catching Date), newest first; the current month is always included. */
export function monthsFromBatches(batches: BatchWithDate[], current: string) {
  const set = new Set<string>();
  for (const batch of batches) {
    const value = String(batch.catchingDate ?? "").slice(0, 7);
    if (/^\d{4}-\d{2}$/.test(value)) set.add(value);
  }
  if (/^\d{4}-\d{2}$/.test(current)) set.add(current);
  return [...set].sort((a, b) => b.localeCompare(a));
}

export default function MonthSwitcher({ month, months }: { month: string; months: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <label className="kpi-month-picker breakdown-month-picker" htmlFor="breakdown-month">
      <span><CalendarDays className="icon" aria-hidden /> Month</span>
      <select id="breakdown-month" value={month} onChange={(event) => router.replace(`${pathname}?month=${encodeURIComponent(event.target.value)}`, { scroll: false })}>
        {months.map((value) => <option key={value} value={value}>{label(value)}</option>)}
      </select>
    </label>
  );
}
