const JKT_OFFSET_MS = 7 * 60 * 60 * 1000; // Asia/Jakarta, UTC+7, no DST

export function jakartaDateKey(d: Date = new Date()): string {
  return new Date(d.getTime() + JKT_OFFSET_MS).toISOString().slice(0, 10);
}
export function dateKeyToDate(key: string): Date {
  return new Date(`${key}T00:00:00.000Z`); // value for @db.Date columns
}
export function addDays(key: string, n: number): string {
  const d = dateKeyToDate(key);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function jakartaDayStartUtc(key: string): Date {
  return new Date(dateKeyToDate(key).getTime() - JKT_OFFSET_MS);
}
export function daysBetweenInclusive(from: string, to: string): string[] {
  const out: string[] = [];
  for (let k = from; k <= to; k = addDays(k, 1)) out.push(k);
  return out;
}
export function toDateKey(d: Date): string {
  return d.toISOString().slice(0, 10); // for values read from @db.Date columns
}
