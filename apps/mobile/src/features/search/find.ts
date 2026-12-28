/** Search over the trips already on the phone, so it answers on every letter and works with no signal. */
import { distance } from "~/lib/words";
import { isAbroad, splitName, type CatalogueTrip, type Offer } from "~/lib/trips";

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
/** What people type for a place, beside its name. Only words that are true of it. */
const ALSO: Record<string, string> = {
  spiti: "himachal himalaya mountains snow shimla monastery high altitude road trip",
  jaisalmer: "rajasthan desert thar dunes camel fort sand",
  udaipur: "rajasthan lake palace city of lakes",
  varanasi: "banaras benares kashi ganga ganges ghat aarti uttar pradesh up",
  kutch: "rann gujarat bhuj white desert salt kachchh",
  meghalaya: "shillong cherrapunji sohra root bridge waterfall northeast north east",
  thailand: "phuket krabi beach island bangkok",
  dubai: "uae emirates burj khalifa desert safari shopping",
  malaysia: "kuala lumpur kl langkawi",
  singapore: "sentosa city",
  vietnam: "hanoi ha long halong bay cruise",
};
const FILLER = new Set(["trip", "trips", "tour", "tours", "package", "packages", "to", "in", "for", "the", "a", "of", "and", "from", "holiday", "travel", "near", "me"]);

const plain = (raw: string) => raw.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").trim();
export const wordsOf = (raw: string) => plain(raw).split(/\s+/).filter(Boolean);

interface Entry {
  name: string[];
  also: string[];
  body: string;
}
const cache = new WeakMap<CatalogueTrip, Entry>();
function entryOf(t: CatalogueTrip): Entry {
  const kept = cache.get(t);
  if (kept) return kept;
  const { place, tagline } = splitName(t.name);
  const entry = {
    name: wordsOf(`${place} ${t.destination}`),
    also: wordsOf(`${tagline} ${ALSO[t.destination] ?? ""} ${isAbroad(t) ? "abroad international visa" : "india"}`),
    body: ` ${plain([t.subline, ...t.experiences.flatMap((e) => [e.name, e.line]), ...t.itinerary.map((d) => d.title)].join(" "))}`,
  };
  cache.set(t, entry);
  return entry;
}

/** How well one typed word fits a trip; 0 when it doesn't. A slip of one letter still counts from five letters up. */
function fit(word: string, e: Entry): number {
  if (e.name.some((n) => n.startsWith(word))) return 10;
  if (e.also.some((n) => n.startsWith(word))) return 6;
  if (word.length >= 5 && e.name.some((n) => distance(word, n) <= 1 || distance(word, n.slice(0, word.length)) <= 1)) return 5;
  if (word.length >= 5 && e.also.some((n) => n.length >= 5 && distance(word, n) <= 1)) return 3;
  if (word.length >= 4 && e.body.includes(` ${word}`)) return 2;
  return 0;
}

export function monthOf(word: string): number | null {
  if (word.length < 3) return null;
  const i = MONTHS.findIndex((m) => m.startsWith(word));
  return i < 0 ? null : i + 1;
}

/** Trips for what was typed, best first. Every word has to fit; a month asks for a date in it. */
export function find<O extends Offer>(offers: O[], raw: string, datesOf: (t: CatalogueTrip) => string[]): O[] {
  const words = wordsOf(raw).filter((w, _, all) => !FILLER.has(w) || all.length === 1);
  if (words.length === 0) return [];
  return offers
    .map((offer) => {
      const e = entryOf(offer.trip);
      let score = 0;
      for (const w of words) {
        const month = monthOf(w);
        const s = Math.max(fit(w, e), month && datesOf(offer.trip).some((d) => Number(d.slice(5, 7)) === month) ? 4 : 0);
        if (s === 0) return { offer, score: 0 };
        score += s;
      }
      return { offer, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.offer);
}

/** Does a trip fit what was typed? Nothing typed fits everything. */
export function matches(trip: CatalogueTrip, raw: string): boolean {
  const words = wordsOf(raw).filter((w, _, all) => !FILLER.has(w) || all.length === 1);
  const e = entryOf(trip);
  return words.every((w) => fit(w, e) > 0);
}
