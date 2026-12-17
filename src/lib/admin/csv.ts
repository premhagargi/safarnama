/** One CSV cell. A value Excel or Sheets would run as a formula is kept as text. */
export function csvCell(val: unknown): string {
  let str = val === null || val === undefined ? "" : String(val);
  if (typeof val !== "number" && /^[=+\-@\t\r]/.test(str)) str = `'${str}`;
  return `"${str.replace(/"/g, '""')}"`;
}

export const toCsv = (rows: unknown[][]): string => rows.map((r) => r.map(csvCell).join(",")).join("\r\n");
