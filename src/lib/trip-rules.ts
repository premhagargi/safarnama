/**
 * Rules every booking follows, decided by Prem on 30 Dec 2026:
 *  - Travellers are 12 or older; anyone under 18 travels with a parent or guardian
 *    on the same booking.
 *  - Trips abroad need travel insurance with medical and evacuation cover.
 *  - The guest pays any visa fee. If a visa is refused before the trip, we refund
 *    what was paid less the visa fee.
 */
export const MIN_AGE = 12;
export const ADULT_AGE = 18;

const ABROAD = new Set(["thailand", "dubai", "malaysia", "singapore", "vietnam"]);
export const isAbroadDestination = (destination: string) => ABROAD.has(destination);
export const insuranceRequired = isAbroadDestination;

/** Who arranges the visa and who pays for it, per destination; null where none is needed. */
const VISA: Record<string, { line: string } | undefined> = {
  dubai: { line: "Indian passport holders need a UAE tourist visa. We apply for it; you pay the visa fee." },
  singapore: { line: "Indian passport holders need a Singapore visa. We apply for it through an authorised agent; you pay the visa fee." },
  vietnam: { line: "Indian passport holders need a Vietnam e-visa. You apply on the official site and pay its fee." },
  malaysia: { line: "From 1 January 2027 Indian passport holders need a Malaysia eVISA. You apply online and pay its fee." },
};
export const visaFor = (destination: string) => VISA[destination] ?? null;

export const VISA_REFUSAL = "If a visa is refused before the trip, we refund what you paid less the visa fee.";
export const INSURANCE_LINE = "Travel insurance with medical and evacuation cover is required for everyone on this trip.";
export const AGE_LINE = `Travellers are ${MIN_AGE} or older. Anyone under ${ADULT_AGE} travels with a parent or guardian on the same booking.`;

/** The age rule on one booking's travellers; ages not given are left out. Null when it's fine. */
export function ageProblem(ages: (number | null | undefined)[]): string | null {
  const known = ages.filter((a): a is number => typeof a === "number" && Number.isFinite(a));
  if (known.some((a) => a < MIN_AGE)) return `Travellers need to be ${MIN_AGE} or older on our trips.`;
  if (known.some((a) => a < ADULT_AGE) && !known.some((a) => a >= ADULT_AGE)) {
    return `Anyone under ${ADULT_AGE} needs a parent or guardian on the same booking.`;
  }
  return null;
}
