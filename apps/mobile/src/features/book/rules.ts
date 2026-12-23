/** Sums and checks for the checkout. The site works the total out again and refuses one that doesn't match. */
import type { Draft, Room } from "./draft";

export function total({ price, count, room, extra }: { price: number; count: number; room: Room; extra: number }) {
  const seats = price * count;
  const rooms = room === "single" ? extra * count : 0;
  return { seats, rooms, total: seats + rooms };
}

const digits = (raw: string) => raw.replace(/\D/g, "");

/** A number we can call: ten digits for India, or any country's with its + code. */
export function isPhone(raw: string): boolean {
  const d = digits(raw);
  if (raw.trim().startsWith("+") && !d.startsWith("91")) return d.length >= 8 && d.length <= 15;
  return /^(91|0)?[6-9]\d{9}$/.test(d);
}
export const samePhone = (a: string, b: string) => digits(a).slice(-10) === digits(b).slice(-10);

const isAge = (raw: string) => raw === "" || (/^\d{1,3}$/.test(raw) && Number(raw) >= 1 && Number(raw) <= 120);

export type FieldId = "you.name" | "phone" | "you.age" | "emergency.name" | "emergency.phone" | "terms" | `other.${number}.name` | `other.${number}.age`;

/** The first thing to put right, from the top of the page down. */
export function firstProblem(d: Draft): { field: FieldId; text: string } | null {
  if (d.you.name.trim().length < 2) return { field: "you.name", text: "Add your name as it is on your ID." };
  if (!d.phone.trim()) return { field: "phone", text: "Add a number we can reach you on." };
  if (!isPhone(d.phone)) return { field: "phone", text: "That number looks short or long. Check it once." };
  if (!isAge(d.you.age)) return { field: "you.age", text: "Check the age." };
  for (let i = 0; i < d.count - 1; i++) {
    const p = d.others[i];
    if (!p || p.name.trim().length < 2) return { field: `other.${i}.name`, text: "Add their name as it is on their ID." };
    if (!isAge(p.age)) return { field: `other.${i}.age`, text: "Check the age." };
  }
  if (d.emergency.name.trim().length < 2) return { field: "emergency.name", text: "Add someone we can call in an emergency." };
  if (!d.emergency.phone.trim()) return { field: "emergency.phone", text: "Add their number." };
  if (!isPhone(d.emergency.phone)) return { field: "emergency.phone", text: "That number looks short or long. Check it once." };
  if (samePhone(d.emergency.phone, d.phone)) return { field: "emergency.phone", text: "That’s your own number. Add someone who isn’t on this trip." };
  if (!d.terms) return { field: "terms", text: "Please agree to these before you pay." };
  return null;
}

/** What the site keeps for the host: who is travelling, the lead first. */
export function manifest(d: Draft) {
  const one = (p: { name: string; age: string; gender: string }, isLead: boolean) => ({
    fullName: p.name.trim().replace(/\s+/g, " "),
    ...(p.age ? { age: Number(p.age) } : {}),
    ...(p.gender ? { gender: p.gender } : {}),
    isLead,
  });
  return [one(d.you, true), ...d.others.slice(0, d.count - 1).map((p) => one(p, false))];
}
