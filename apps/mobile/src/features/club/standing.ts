/** Where a guest stands in the Club, worked out from trips they have finished. */
import { CLUB_PERKS } from "@/data/club";

export type Standing = "explorer" | "member" | "patron";
export const MEMBER_AT = 1;
export const PATRON_AT = 3;

export const standingFor = (finished: number): Standing => (finished >= PATRON_AT ? "patron" : finished >= MEMBER_AT ? "member" : "explorer");

export const NAMES: Record<Standing, string> = { explorer: "Explorer", member: "Member", patron: "Founding Patron" };

export function headline(finished: number): { title: string; text: string } {
  const s = standingFor(finished);
  if (s === "patron") return { title: "You’re a Founding Patron.", text: `${finished} trips with us. Thank you for coming back.` };
  if (s === "member") {
    const left = PATRON_AT - finished;
    return { title: "You’re a member.", text: `${left === 1 ? "One more trip" : "Two more trips"} and you’re a Founding Patron.` };
  }
  return { title: "One trip, and you’re a member.", text: "There’s no fee. You earn it by travelling with us, or we invite you." };
}

/**
 * What members get, in the site's own words, so a change there changes here.
 * The ₹5,000 towards the next trip stays out until the checkout can take it
 * off: a member would see the promise here and the full price there.
 */
export const PERKS = CLUB_PERKS.filter((p) => p.id !== "travel-ledger").map(({ id, title, summary }) => ({ id, title, summary }));
