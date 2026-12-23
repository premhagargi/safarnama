/**
 * The two machine-readable lines at the foot of a passport photo page (ICAO 9303,
 * format TD3), built from what the guest typed. Used only to draw the preview,
 * so they can check their entry against the real page at a glance.
 */
const CODES: Record<string, string> = {
  indian: "IND", india: "IND", ind: "IND",
  nepali: "NPL", bhutanese: "BTN", "sri lankan": "LKA", bangladeshi: "BGD", british: "GBR",
  american: "USA", canadian: "CAN", australian: "AUS", emirati: "ARE", singaporean: "SGP", malaysian: "MYS",
};

export const countryCode = (nationality: string) => CODES[nationality.trim().toLowerCase()] ?? "<<<";

const fill = (s: string, n: number) => (s + "<".repeat(n)).slice(0, n);
const mrzText = (s: string) => s.toUpperCase().replace(/[^A-Z0-9 ]/g, "").trim().replace(/\s+/g, "<");
const yymmdd = (day: string) => (/^\d{4}-\d{2}-\d{2}$/.test(day) ? day.slice(2, 4) + day.slice(5, 7) + day.slice(8, 10) : "<<<<<<");

function check(s: string): string {
  const weights = [7, 3, 1];
  let sum = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const v = ch === "<" ? 0 : /\d/.test(ch) ? Number(ch) : ch.charCodeAt(0) - 55;
    sum += v * weights[i % 3];
  }
  return String(sum % 10);
}

export function mrzLines(p: { surname: string; givenNames: string; number: string; nationality: string; sex: string; dob: string; expiresOn: string }): [string, string] {
  const code = countryCode(p.nationality);
  const names = fill(`${mrzText(p.surname)}<<${mrzText(p.givenNames)}`, 39);
  const line1 = `P<${code}${names}`;
  const number = fill(mrzText(p.number).replace(/</g, ""), 9);
  const dob = yymmdd(p.dob);
  const exp = yymmdd(p.expiresOn);
  const sex = p.sex === "F" || p.sex === "M" ? p.sex : "<";
  const personal = "<".repeat(14);
  const parts = [number + check(number), dob + check(dob), exp + check(exp), personal + check(personal)];
  const composite = check(parts[0] + parts[1] + parts[2] + parts[3]);
  const line2 = `${parts[0]}${code}${parts[1]}${sex}${parts[2]}${parts[3]}${composite}`;
  return [line1, line2];
}
