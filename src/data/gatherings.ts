/**
 * Gatherings — the society's evenings: suppers, salons and meetups.
 *
 * These are recurring FORMATS, not individual dated events. To announce a
 * specific evening, add it to `next` (ISO date + city). While `next` is
 * empty the page says "announced to members first" rather than inventing a
 * date. RSVPs are sent to the inquiry inbox (/api/inquiries, kind LEAD,
 * payload.source = "gathering_rsvp") and appear in the admin dashboard.
 */
import type { OriginCity } from "./types";

export interface Gathering {
  slug: string;
  number: string;
  title: string;
  kicker: string;
  line: string;
  detail: string;
  cadence: string;
  size: string;
  who: string;
  cities: OriginCity[];
  image: string;
  /** Optional: a specific announced evening. */
  next?: { date: string; city: OriginCity; venue?: string };
}

export const GATHERINGS: Gathering[] = [
  {
    slug: "the-long-table",
    number: "G·01",
    title: "The Long Table",
    kicker: "Supper · Members & one guest",
    line: "One table, twenty-four seats, a menu built around a place in the collection.",
    detail:
      "A seasonal supper where the food, the playlist and the conversation come from somewhere we travel to. Spiti in winter, Kutch after the monsoon. Seating is mixed on purpose: you will not sit next to the person you came with.",
    cadence: "Monthly",
    size: "24 seats",
    who: "Members, plus one guest each",
    cities: ["delhi", "mumbai", "bengaluru"],
    image: "/media/home/the-table",
  },
  {
    slug: "the-salon",
    number: "G·02",
    title: "The Salon",
    kicker: "Conversation · Open to applicants",
    line: "Founders, photographers, writers and the occasional mountaineer, in a small room.",
    detail:
      "An evening of two short talks and a long conversation. The people who travel with us run studios, companies and kitchens; the Salon is where they meet properly. No pitches, no lanyards, no stage.",
    cadence: "Quarterly",
    size: "40 seats",
    who: "Members and invited applicants",
    cities: ["delhi", "mumbai", "bengaluru", "hyderabad"],
    image: "/media/home/candlelit-gathering",
  },
  {
    slug: "before-you-go",
    number: "G·03",
    title: "Before You Go",
    kicker: "Pre-departure · Your cohort",
    line: "Meet your Host and the people you are travelling with, a week before you leave.",
    detail:
      "Every Expedition has an evening in its departure city before it leaves. Your Host walks through the route, answers the packing questions, and by the end of it the group is no longer a list of strangers.",
    cadence: "Before every Expedition",
    size: "Your cohort, 10–20",
    who: "Travellers on an upcoming departure",
    cities: ["delhi", "mumbai", "bengaluru", "hyderabad", "kolkata"],
    image: "/media/home/the-toast",
  },
  {
    slug: "fireside",
    number: "G·04",
    title: "Fireside",
    kicker: "On the road · Expeditions only",
    line: "One night on every Expedition is kept free of plans and given to a fire.",
    detail:
      "In Spiti it is a courtyard at Kaza, in the Rann it is the edge of the salt. Locals are invited, stories are swapped, and it is usually the evening people name when they get home.",
    cadence: "Once per Expedition",
    size: "The group",
    who: "Travellers on that Expedition",
    cities: [],
    image: "/media/home/campfire-circle",
  },
  {
    slug: "the-return",
    number: "G·05",
    title: "The Return",
    kicker: "Season's end · Card holders",
    line: "A homecoming for everyone who travelled that season, and where the brass tags are handed out.",
    detail:
      "At the end of each season, everyone who completed a journey is invited back. Cohorts meet each other, the next season's routes are shown first, and new members receive their tags in person.",
    cadence: "Twice a year",
    size: "By invitation",
    who: "Everyone who travelled that season",
    cities: ["delhi", "mumbai"],
    image: "/media/home/the-pour",
  },
];

export function getGathering(slug: string): Gathering | undefined {
  return GATHERINGS.find((g) => g.slug === slug);
}
