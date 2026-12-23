/**
 * Saved passport: what we ask for and how we check it. Safe to import in the browser,
 * so the form and the server apply exactly the same rules.
 *
 * Why these fields: they are what airlines (advance passenger information), hotels
 * abroad and e-visa forms for our destinations ask for. Nothing else is collected:
 * no scan here (a booking asks for one only when its trip needs it), no file number,
 * no address, no parents' or spouse's names.
 */

export type PassportDetails = {
  surname: string;
  givenNames: string;
  number: string;
  nationality: string;
  sex: "F" | "M" | "X";
  dob: string;
  placeOfBirth: string;
  placeOfIssue: string;
  issuedOn: string;
  expiresOn: string;
};

export type PassportField = keyof PassportDetails | "consent";
export type PassportProblem = { field: PassportField; message: string };

/** What the browser may hold: everything except the number. */
export type PassportView = Omit<PassportDetails, "number"> & {
  last4: string;
  status: PassportStatus;
  lastUsedAt: string | null;
  updatedAt: string;
};

export type PassportStatus = "VALID" | "RENEW_SOON" | "EXPIRED";

export const SEXES = [
  { value: "F", label: "Female" },
  { value: "M", label: "Male" },
  { value: "X", label: "Transgender or X" },
] as const;

export const NATIONALITIES = ["Indian", "Nepali", "Bhutanese", "Sri Lankan", "Bangladeshi", "British", "American", "Canadian", "Australian", "Emirati", "Singaporean", "Malaysian"];

/** Most countries we go to want 6 months left on the passport when you arrive. */
export const RENEW_WITHIN_MONTHS = 6;
/** A saved passport not used for this long is deleted. */
export const KEEP_UNUSED_DAYS = 365;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const realDay = (s: string) => DAY.test(s) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;

export function addMonths(day: string, months: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

export const isIndian = (nationality: string) => /^(indian|india|ind)$/i.test(nationality.trim());

/**
 * Indian passports: one letter (not Q or X), then 7 digits, the first not 0.
 * Newer chip passports are reported to start with two letters. No government page
 * gives that form, so it is read loosely: any two letters, then 6 or 7 digits.
 */
const INDIAN_NUMBER = /^(?:[A-PR-WYZ][1-9]\d{6}|[A-Z]{2}\d{6,7})$/;
const OTHER_NUMBER = /^[A-Z0-9]{6,9}$/;

export const cleanNumber = (raw: string) => raw.replace(/[\s-]+/g, "").toUpperCase();
const cleanName = (raw: string) => raw.replace(/\s+/g, " ").trim().toUpperCase();
const NAME = /^[A-Z][A-Z .'-]{0,59}$/;

export function passportStatus(expiresOn: string, today: string): PassportStatus {
  if (expiresOn < today) return "EXPIRED";
  if (expiresOn < addMonths(today, RENEW_WITHIN_MONTHS)) return "RENEW_SOON";
  return "VALID";
}

/**
 * Checks a saved passport. `number` may be empty only when one is already saved
 * (`keepNumber`), so editing other details never needs the number typed again.
 */
export function checkPassport(
  input: Record<string, unknown>,
  opts: { today: string; keepNumber: boolean }
): { ok: true; details: PassportDetails } | ({ ok: false } & PassportProblem) {
  const text = (k: string) => String(input[k] ?? "").trim();
  const d: PassportDetails = {
    surname: cleanName(text("surname")),
    givenNames: cleanName(text("givenNames")),
    number: cleanNumber(text("number")),
    nationality: text("nationality").replace(/\s+/g, " "),
    sex: text("sex").toUpperCase() as PassportDetails["sex"],
    dob: text("dob"),
    placeOfBirth: cleanName(text("placeOfBirth")),
    placeOfIssue: cleanName(text("placeOfIssue")),
    issuedOn: text("issuedOn"),
    expiresOn: text("expiresOn"),
  };
  const no = (field: PassportField, message: string) => ({ ok: false as const, field, message });

  if (d.surname && !NAME.test(d.surname)) return no("surname", "Use the letters printed on the passport.");
  if (!NAME.test(d.givenNames)) return no("givenNames", "Enter the given names exactly as printed.");
  if (!d.number && !opts.keepNumber) return no("number", "Enter the passport number.");
  if (d.number) {
    if (/^\d{12}$/.test(d.number)) return no("number", "That looks like an Aadhaar number. We need the passport number.");
    const indian = isIndian(d.nationality);
    if (indian && !INDIAN_NUMBER.test(d.number)) return no("number", "An Indian passport number starts with 1 or 2 letters, then digits, like K1234567.");
    if (!indian && !OTHER_NUMBER.test(d.number)) return no("number", "Enter the number from the top right of the photo page.");
  }
  if (d.nationality.length < 2 || d.nationality.length > 40 || !/^[A-Za-z .'-]+$/.test(d.nationality)) return no("nationality", "Enter the nationality on the passport.");
  if (!SEXES.some((s) => s.value === d.sex)) return no("sex", "Choose what's printed under Sex.");
  if (!realDay(d.dob) || d.dob >= opts.today || d.dob < "1900-01-01") return no("dob", "Enter the date of birth.");
  if (d.placeOfBirth.length > 60) return no("placeOfBirth", "That's longer than the passport allows.");
  if (d.placeOfIssue.length > 60) return no("placeOfIssue", "That's longer than the passport allows.");
  if (!realDay(d.issuedOn) || d.issuedOn > opts.today) return no("issuedOn", "Enter the date of issue.");
  if (d.issuedOn < d.dob) return no("issuedOn", "The date of issue is before the date of birth.");
  if (!realDay(d.expiresOn) || d.expiresOn <= d.issuedOn) return no("expiresOn", "Enter the date of expiry.");
  // Some older British passports carried up to 9 unused months over from the one before.
  if (d.expiresOn > addMonths(d.issuedOn, 12 * 10 + (isIndian(d.nationality) ? 1 : 10))) return no("expiresOn", "Passports last 10 years or a little longer. Check the dates.");
  if (d.expiresOn < opts.today) return no("expiresOn", "This passport has expired. Save the new one once you have it.");
  if (input.consent !== true && input.consent !== "yes") return no("consent", "Tick the box so we can keep it.");
  return { ok: true, details: d };
}

export const fullNameOf = (p: Pick<PassportDetails, "surname" | "givenNames">) => [p.givenNames, p.surname].filter(Boolean).join(" ");
