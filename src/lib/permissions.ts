// Users who may only open Reports and KPI (no Data Entry, Batch Finalizing or Verify pages, no saving data).
// Set APP_REPORT_ONLY_USERS in .env.local to a comma-separated list to change it; the default is Sanjeewa.
function reportOnlyUsers(): string[] {
  return (process.env.APP_REPORT_ONLY_USERS ?? "Sanjeewa")
    .split(",")
    .map((name) => name.trim().toLocaleLowerCase("en-US"))
    .filter(Boolean);
}

export function canEnterData(username: string | null | undefined): boolean {
  if (!username) return false;
  return !reportOnlyUsers().includes(username.trim().toLocaleLowerCase("en-US"));
}
