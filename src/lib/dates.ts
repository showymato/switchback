/**
 * Calendar maths on plain "YYYY-MM-DD" keys, done in UTC so the visitor's own
 * browser time zone can never shift a day. "Today" is always today in India (IST),
 * because every rental starts and ends in Himachal.
 */

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export type DayKey = string; // YYYY-MM-DD

export function todayIst(now = new Date()): DayKey {
  return new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/** Current IST wall-clock time as minutes past midnight. */
export function nowIstMinutes(now = new Date()): number {
  const d = new Date(now.getTime() + IST_OFFSET_MS);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

export function keyToUtc(key: DayKey): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function utcToKey(date: Date): DayKey {
  return date.toISOString().slice(0, 10);
}

export function addDays(key: DayKey, n: number): DayKey {
  const d = keyToUtc(key);
  d.setUTCDate(d.getUTCDate() + n);
  return utcToKey(d);
}

export function addMonths(monthKey: DayKey, n: number): DayKey {
  const d = keyToUtc(monthKey);
  return utcToKey(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1)));
}

export function startOfMonth(key: DayKey): DayKey {
  return `${key.slice(0, 7)}-01`;
}

export function daysInMonth(monthKey: DayKey): number {
  const d = keyToUtc(monthKey);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
}

/** Monday-first weekday index, 0–6. */
export function weekdayMon(key: DayKey): number {
  return (keyToUtc(key).getUTCDay() + 6) % 7;
}

export function diffDays(a: DayKey, b: DayKey): number {
  return Math.round((keyToUtc(b).getTime() - keyToUtc(a).getTime()) / 86_400_000);
}

export function formatDay(key: DayKey, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }): string {
  return new Intl.DateTimeFormat("en-IN", { ...opts, timeZone: "UTC" }).format(keyToUtc(key));
}

export function formatMonth(monthKey: DayKey): string {
  return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(keyToUtc(monthKey));
}

/** "HH:mm" → "10:30 am". */
export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

/** Half-hour slots across the hours partners typically hand over vehicles. */
export const TIME_SLOTS: string[] = Array.from({ length: (22 - 6) * 2 + 1 }, (_, i) => {
  const mins = 6 * 60 + i * 30;
  return `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
});

export function splitDateTime(value?: string): { day?: DayKey; time?: string } {
  if (!value) return {};
  const [day, time] = value.split("T");
  return { day, time };
}
