/**
 * DESTINATIONS — the curated ONEX collection across the Himalaya, the Thar,
 * the Ganga plain, the Rann and the Northeast.
 *
 * Six places, deliberately far apart in climate and character, so the
 * collection reads as a range rather than a region. Each carries its own
 * environmental accent used for page tint and the photographic fallback.
 */
import type { Destination } from "./types";

export const DESTINATIONS: Destination[] = [
  {
    slug: "spiti",
    number: "011",
    city: "Spiti Valley",
    region: "Himachal Pradesh",
    coordinates: "32.2274° N 78.0718° E",
    accent: "#3E5A6E",
    ground: "#0D1620",
    headline: "A cold desert, three kilometres up.",
    overview: [
      "Spiti sits above 3,600 metres in the rain shadow of the Himalaya: no forest, no monsoon, almost no noise. Villages of ten houses hold onto the sides of the valley, and the monasteries keep the only libraries for a hundred kilometres.",
      "The valley rewards people who acclimatise properly and then stop moving. We build in the altitude days most itineraries skip.",
    ],
    provisional: false,
  },
  {
    slug: "jaisalmer",
    number: "014",
    city: "Jaisalmer",
    region: "Rajasthan",
    coordinates: "26.9157° N 70.9083° E",
    accent: "#C08A3E",
    ground: "#241408",
    headline: "The fort that is still a town.",
    overview: [
      "Jaisalmer's fort is one of the few in the world where people still live inside the walls — a working quarter of houses, temples and lanes cut from the same yellow sandstone as the ramparts.",
      "Beyond it the Thar begins. The desert is best in the four hours around sunset and the hour before dawn, and worst at noon, which is when most tours visit it.",
    ],
    provisional: false,
  },
  {
    slug: "udaipur",
    number: "016",
    city: "Udaipur",
    region: "Rajasthan",
    coordinates: "24.5854° N 73.7125° E",
    accent: "#4E6E72",
    ground: "#0C1618",
    headline: "A city built to be seen from the water.",
    overview: [
      "Udaipur was laid out around a chain of artificial lakes, and every important façade in it was designed to be read from a boat. Seen from the road it is a pretty city; seen from the water it makes sense.",
      "The hours that matter are early morning on Pichola, and the last light on the Aravalli ridge behind the city.",
    ],
    provisional: false,
  },
  {
    slug: "varanasi",
    number: "021",
    city: "Varanasi",
    region: "Uttar Pradesh",
    coordinates: "25.3176° N 82.9739° E",
    accent: "#B4583A",
    ground: "#1D0F0A",
    headline: "Eighty-four ghats, read from the river.",
    overview: [
      "Varanasi is a four-kilometre crescent of stone steps facing east across the Ganga, and the whole city is organised around what happens on them between first light and nine in the morning.",
      "This is a demanding place to visit badly and an extraordinary one to visit well. The difference is almost entirely a matter of who is walking with you, and at what hour.",
    ],
    provisional: false,
  },
  {
    slug: "kutch",
    number: "024",
    city: "Rann of Kutch",
    region: "Gujarat",
    coordinates: "23.8520° N 69.6850° E",
    accent: "#CFC3AE",
    ground: "#15161A",
    headline: "Salt to the horizon, and nothing else.",
    overview: [
      "For eight months a year the Great Rann is a flat white crust of salt the size of a small country, with no vegetation, no landmark and no sound. On a full-moon night it stops looking like a landscape at all.",
      "The craft villages on its southern edge — block printing, bandhani, rogan, mirror embroidery, bell-metal — are the other half of the trip, and the reason to come with introductions.",
    ],
    provisional: false,
  },
  {
    slug: "meghalaya",
    number: "029",
    city: "Meghalaya",
    region: "Sohra & Mawlynnong",
    coordinates: "25.2700° N 91.7300° E",
    accent: "#1F3A2E",
    ground: "#0A1410",
    headline: "Bridges grown, not built.",
    overview: [
      "The southern slopes of the Khasi hills take more rain than almost anywhere on earth, which is why the Khasi grew their bridges instead of building them: living ficus roots trained across the gorges over decades, and still carrying traffic.",
      "Clouds sit below the villages here, not above them. We travel in the shoulder months, when the gorges are full and the paths are still walkable.",
    ],
    provisional: false,
  },
];

export function getDestination(slug: string): Destination {
  const d = DESTINATIONS.find((x) => x.slug === slug);
  if (!d) throw new Error(`Unknown destination ${slug}`);
  return d;
}

export function destinationName(slug: string): string {
  return getDestination(slug).city;
}
