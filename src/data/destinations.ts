/**
 * PLACEHOLDER DESTINATIONS — provisional until the stakeholder confirms the list.
 * Coordinates are real. Numbers, copy and accents are proposals.
 */
import type { Destination } from "./types";

export const DESTINATIONS: Destination[] = [
  {
    slug: "hyderabad",
    number: "007",
    city: "Hyderabad",
    region: "Telangana",
    coordinates: "17.3616° N 78.4747° E",
    accent: "#16233F",
    ground: "#0E1626",
    headline: "Hyderabad, after the tourists leave.",
    overview: [
      "Four centuries of the Qutb Shahi and Asaf Jahi city sit inside a few square kilometres of the Old City. Most visitors see it at noon. We see it after dark, at breakfast, and in the lanes between.",
      "The city rewards people who arrive overnight and walk early. It also rewards appetite.",
    ],
    motif: "charminar",
    provisional: true,
  },
  {
    slug: "hampi",
    number: "003",
    city: "Hampi",
    region: "Karnataka",
    coordinates: "15.3350° N 76.4600° E",
    accent: "#B4583A",
    ground: "#2A150E",
    headline: "A kingdom of boulders, read slowly.",
    overview: [
      "The ruins of Vijayanagara spread over twenty-five square kilometres of granite and river. A bus tour sees six of them. A good guide and an early start see the rest.",
      "Sunrise on Matanga Hill and the Tungabhadra at dusk are the two hours that make the trip.",
    ],
    motif: "hampi",
    provisional: true,
  },
  {
    slug: "gokarna",
    number: "004",
    city: "Gokarna",
    region: "Karnataka",
    coordinates: "14.5479° N 74.3188° E",
    accent: "#3D4A4F",
    ground: "#151B1D",
    headline: "Temple town, quiet coast, black rock.",
    overview: [
      "A pilgrim town on one side, a line of headland beaches on the other, and the karst towers of Yana an hour inland.",
      "We walk the coast between beaches instead of taking the boat, and we stay on the quiet end.",
    ],
    motif: "gokarna",
    provisional: true,
  },
  {
    slug: "pondicherry",
    number: "005",
    city: "Puducherry",
    region: "Puducherry",
    coordinates: "11.9416° N 79.8083° E",
    accent: "#5A1E22",
    ground: "#210B0D",
    headline: "Shutters, bougainvillea, a slow sea.",
    overview: [
      "The French Quarter and the Tamil Quarter sit on either side of an old canal. The interesting city is where they meet.",
      "Early mornings on the promenade, long lunches, and a cycle to the edge of town.",
    ],
    motif: "pondicherry",
    provisional: true,
  },
  {
    slug: "coorg",
    number: "001",
    city: "Coorg",
    region: "Karnataka",
    coordinates: "12.4244° N 75.7382° E",
    accent: "#1F3A2E",
    ground: "#0D1A14",
    headline: "Mist, coffee, and nowhere to be.",
    overview: [
      "Kodagu is estate country. The best of it is private: a bungalow on a working plantation, a verandah, and a week of weather.",
      "We plan Vacations here around the stay, with a few guided mornings and long empty afternoons.",
    ],
    motif: "coorg",
    provisional: true,
  },
  {
    slug: "kabini",
    number: "002",
    city: "Kabini",
    region: "Karnataka",
    coordinates: "11.9310° N 76.2760° E",
    accent: "#4A3F2C",
    ground: "#1B160E",
    headline: "The river at the edge of the forest.",
    overview: [
      "The backwaters of the Kabini reservoir meet the Nagarahole forest. Early drives, river light, and evenings that end early.",
      "A stay-led Vacation with the forest as the schedule.",
    ],
    motif: "kabini",
    provisional: true,
  },
  {
    slug: "alleppey",
    number: "006",
    city: "Alappuzha",
    region: "Kerala",
    coordinates: "9.4981° N 76.3388° E",
    accent: "#18302A",
    ground: "#0A1512",
    headline: "Backwaters at walking pace.",
    overview: [
      "Canals, paddy and coconut, best seen from a slow boat and a quiet house on the water rather than a crowded houseboat lane.",
      "A longer stay, mostly still, with one day on the water.",
    ],
    motif: "alleppey",
    provisional: true,
  },
];

export function getDestination(slug: string): Destination {
  const d = DESTINATIONS.find((x) => x.slug === slug);
  if (!d) throw new Error(`Unknown destination ${slug}`);
  return d;
}
