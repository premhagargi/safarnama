/**
 * Does the name on a passport match the name the guest booked under?
 *
 * Airlines issue tickets in the passport name, so a mismatch has to be caught
 * before flights are booked. People write names differently (initials, a
 * missing middle name, surname first), so this only warns a person on the
 * team. It never blocks the guest.
 */
import type { PrismaClient } from "@prisma/client";

export type NameMatch = "SAME" | "ORDER" | "PARTIAL" | "DIFFERENT";

const TITLES = new Set(["MR", "MRS", "MS", "MISS", "MX", "DR", "PROF", "SHRI", "SRI", "SMT", "KUMARI", "KUM", "MASTER"]);

export function nameTokens(name: string): string[] {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t && !TITLES.has(t));
}

/** A booked word is covered by a passport word if it's the same word, or its initial. */
const covers = (passport: string, booked: string) => passport === booked || (booked.length === 1 && passport.startsWith(booked));

export function compareNames(booked: string, passport: string): NameMatch | null {
  const b = nameTokens(booked);
  const p = nameTokens(passport);
  if (!b.length || !p.length) return null;
  if (b.join(" ") === p.join(" ")) return "SAME";
  if ([...b].sort().join(" ") === [...p].sort().join(" ")) return "ORDER";
  // Every booked word appears on the passport (or as an initial): a middle name
  // or an initial was left out. Each passport word is used once.
  const left = [...p];
  const allFound = b.every((w) => {
    const i = left.findIndex((x) => covers(x, w));
    if (i < 0) return false;
    left.splice(i, 1);
    return true;
  });
  return allFound ? "PARTIAL" : "DIFFERENT";
}

/** What the team should read. Null when nothing needs saying. */
export function nameMatchText(m: NameMatch | null): string | null {
  if (m === "ORDER") return "Same names in a different order. Book flights in the passport's order.";
  if (m === "PARTIAL") return "The passport has more to the name. Book flights with the full passport name.";
  if (m === "DIFFERENT") return "Doesn't match the booking. Check with the guest before booking flights.";
  return null;
}

type Manifest = { fullName?: unknown; isLead?: unknown }[];
export type BookingExtras = { names: string[]; emergency: { name: string; phone: string; relation: string } | null };

/**
 * The names typed at checkout, by traveller (0 is the lead), and the emergency
 * contact, from the booking's manifest. Falls back to the lead's name.
 */
export async function bookingExtras(prisma: PrismaClient, b: { bookingNumber: string; leadName: string; travellers: number }): Promise<BookingExtras> {
  const row = await prisma.inquiry
    .findFirst({ where: { kind: "TRIP", subject: b.bookingNumber }, select: { payload: true }, orderBy: { createdAt: "asc" } })
    .catch(() => null);
  const payload = (row?.payload ?? {}) as { manifest?: Manifest; emergencyContact?: unknown };
  const manifest = Array.isArray(payload.manifest) ? payload.manifest : [];
  const names = Array.from({ length: b.travellers }, (_, i) => {
    const n = manifest[i]?.fullName;
    return typeof n === "string" && n.trim() ? n.trim() : i === 0 ? b.leadName : "";
  });
  const e = payload.emergencyContact as { name?: unknown; phone?: unknown; relation?: unknown } | null | undefined;
  const emergency =
    e && typeof e.name === "string" && typeof e.phone === "string" && e.name.trim() && e.phone.trim()
      ? { name: e.name.trim(), phone: e.phone.trim(), relation: typeof e.relation === "string" ? e.relation.trim() : "" }
      : null;
  return { names, emergency };
}
