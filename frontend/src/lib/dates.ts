// Day keys (YYYY-MM-DD) in Asia/Jakarta, the time zone the server uses for days.

/** Today in Asia/Jakarta as YYYY-MM-DD. `en-CA` formats dates as year-month-day. */
export function todayKey(now: Date = new Date()): string {
  return now.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

/** Adds (or with a negative n, subtracts) whole days to a day key. */
export function addDays(day: string, n: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}

/** The last `days` days ending today, both ends included. */
export const lastDays = (days: number, now?: Date) => {
  const to = todayKey(now);
  return { from: addDays(to, -(days - 1)), to };
};
