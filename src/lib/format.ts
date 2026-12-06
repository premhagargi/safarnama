const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MONTHS_TITLE = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** Voice rule: dates as "18 OCT". */
export function shortDate(iso: string): string {
  const [, m, d] = iso.split("-");
  return `${d} ${MONTHS[Number(m) - 1]}`;
}

/** "13–16 NOV" or "28 NOV–01 DEC" */
export function dateRange(start: string, end: string): string {
  const [, sm, sd] = start.split("-");
  const [, em, ed] = end.split("-");
  if (sm === em) return `${sd}–${ed} ${MONTHS[Number(sm) - 1]}`;
  return `${shortDate(start)}–${shortDate(end)}`;
}

/** Title-cased date range for editorial cards: "13–16 Nov" or "28 Nov–01 Dec" */
export function dateRangeTitle(start: string, end: string): string {
  const [, sm, sd] = start.split("-");
  const [, em, ed] = end.split("-");
  if (sm === em) return `${sd}–${ed} ${MONTHS_TITLE[Number(sm) - 1]}`;
  return `${sd} ${MONTHS_TITLE[Number(sm) - 1]}–${ed} ${MONTHS_TITLE[Number(em) - 1]}`;
}

export function year(iso: string): string {
  return iso.slice(0, 4);
}

export function monthLabel(ym: string): string {
  const [y, m] = ym.split("-");
  return `${MONTHS_LONG[Number(m) - 1]} ${y}`;
}

export function monthShort(ym: string): string {
  const [y, m] = ym.split("-");
  return `${MONTHS[Number(m) - 1]} ${y.slice(2)}`;
}

/** Voice rule: two-digit labels — "03 DAYS". */
export function two(n: number): string {
  return String(n).padStart(2, "0");
}

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
export function rupees(n: number): string {
  return `₹${inr.format(n)}`;
}
