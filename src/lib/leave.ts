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

/** Leave at or after this hour and a working day is still a working day. */
const EVENING = 18;

/**
 * When a trip's own transport sets off, from a leg like "Day 0 · 14:15".
 * Day 1 is the trip's first date, so Day 0 is the day before.
 */
export function setOffAt(start: string, depart: string | undefined): { date: string; time: string } | null {
  const m = /^Day\s+(\d+)\s*·\s*(\d{2}:\d{2})$/.exec(depart ?? "");
  if (!m) return null;
  const date = new Date(Date.parse(`${start}T00:00:00Z`) + (Number(m[1]) - 1) * DAY_MS).toISOString().slice(0, 10);
  return { date, time: m[2] };
}

/** The first day someone is away from work: the day before the trip when they set off during office hours. */
export function firstDayAway(start: string, depart: string | undefined): string {
  const off = setOffAt(start, depart);
  return off && off.date < start && Number(off.time.slice(0, 2)) < EVENING ? off.date : start;
}

/**
 * The day they leave home, when that is before the trip's first date: "Thu 11 Feb",
 * or "Thu 14 Jan evening" when it's after work. Null when they leave on the first date.
 */
export function leavesOn(start: string, depart: string | undefined): string | null {
  const off = setOffAt(start, depart);
  if (!off || off.date >= start) return null;
  const d = new Date(`${off.date}T00:00:00Z`);
  const evening = Number(off.time.slice(0, 2)) >= EVENING ? " evening" : "";
  return `${WEEKDAY[d.getUTCDay()]} ${d.getUTCDate()} ${MONTH[d.getUTCMonth()]}${evening}`;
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
