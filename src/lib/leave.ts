/**
 * How many days of leave a trip costs someone who works Monday to Friday.
 * Trip dates are plain India dates (YYYY-MM-DD, both ends included), so the
 * arithmetic stays in UTC and never shifts with the reader's time zone.
 */

/** The three holidays that are off everywhere in India. State and bank holidays differ, so they are not counted. */
const NATIONAL_HOLIDAYS: Record<string, string> = {
  "01-26": "Republic Day",
  "08-15": "Independence Day",
  "10-02": "Gandhi Jayanti",
};

const DAY_MS = 86_400_000;

function eachDay(start: string, end: string): Date[] {
  const from = Date.parse(`${start}T00:00:00Z`);
  const to = Date.parse(`${end}T00:00:00Z`);
  if (!Number.isFinite(from) || !Number.isFinite(to) || to < from) return [];
  return Array.from({ length: Math.round((to - from) / DAY_MS) + 1 }, (_, i) => new Date(from + i * DAY_MS));
}

const isWeekday = (d: Date) => d.getUTCDay() !== 0 && d.getUTCDay() !== 6;
const holidayOn = (d: Date): string | undefined => NATIONAL_HOLIDAYS[d.toISOString().slice(5, 10)];

/** Working days between two dates, weekends and national holidays left out. */
export function leaveDays(start: string, end: string): number {
  return eachDay(start, end).filter((d) => isWeekday(d) && !holidayOn(d)).length;
}

/** The national holiday that saves a day of leave on these dates, if one does. */
export function holidayWithin(start: string, end: string): string | null {
  const day = eachDay(start, end).find((d) => isWeekday(d) && holidayOn(d));
  return day ? (holidayOn(day) ?? null) : null;
}

const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

/** "Two", "Five"; larger counts stay as figures. */
export function countWord(n: number): string {
  return WORDS[n] ?? String(n);
}

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "Fri 8 to Wed 13 Jan", or "Sat 27 Feb to Sun 7 Mar". With weekdays off: "8 to 13 Jan". */
export function dateSpan(start: string, end: string, weekdays = true): string {
  const [a, b] = [new Date(`${start}T00:00:00Z`), new Date(`${end}T00:00:00Z`)];
  const day = (d: Date) => `${weekdays ? `${WEEKDAY[d.getUTCDay()]} ` : ""}${d.getUTCDate()}`;
  const month = (d: Date) => MONTH[d.getUTCMonth()];
  const from = month(a) === month(b) ? day(a) : `${day(a)} ${month(a)}`;
  return `${from} to ${day(b)} ${month(b)}`;
}
