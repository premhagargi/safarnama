/**
 * DESTINATIONS — the curated One X Destiny collection across the Himalaya, the Thar,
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
  {
    slug: "thailand",
    number: "031",
    city: "Thailand",
    region: "Bangkok & Andaman Coast",
    coordinates: "13.7563° N 100.5018° E",
    accent: "#0E7072",
    ground: "#08181A",
    headline: "Limestone karsts rising from emerald Andaman waters.",
    overview: [
      "From midnight street food stalls in Bangkok to the hidden sea lagoons of Phang Nga and the limestone bluffs of Krabi, Thailand is Southeast Asia's quintessential journey.",
      "We avoid standard packaged bus crowds in favor of dawn longtail journeys, private island coves, and heritage night culinary walks guided by lifelong local cooks.",
    ],
    provisional: false,
  },
  {
    slug: "dubai",
    number: "035",
    city: "Dubai",
    region: "United Arab Emirates",
    coordinates: "25.2048° N 55.2708° E",
    accent: "#C79D4C",
    ground: "#1B1408",
    headline: "Hyper-modern architecture meeting silent Arabian dunes.",
    overview: [
      "Dubai balances cutting-edge engineering and soaring skylines with the quiet heritage of the Al Fahidi historic district and the dramatic expanse of the Arabian desert.",
      "We skip generic shopping mall tours to focus on private desert camps under the stars, old souk spice trails, and sunset boat crossings across Dubai Creek.",
    ],
    provisional: false,
  },
  {
    slug: "malaysia",
    number: "038",
    city: "Malaysia",
    region: "Kuala Lumpur & Langkawi",
    coordinates: "3.1390° N 101.6869° E",
    accent: "#2A6A4E",
    ground: "#091811",
    headline: "Ancient rainforest canopy meeting soaring towers.",
    overview: [
      "A rich tapestry of cultures, flavors, and tropical geography: the illuminated silhouettes of the Petronas Towers, UNESCO street heritage in Penang, and the billion-year-old rainforests of Langkawi.",
      "Our route journeys through lively night hawker lanes, colonial architecture, and quiet coastal retreats far from standard tour circuits.",
    ],
    provisional: false,
  },
  {
    slug: "singapore",
    number: "042",
    city: "Singapore",
    region: "The Garden City",
    coordinates: "1.3521° N 103.8198° E",
    accent: "#3D6B5A",
    ground: "#0A1713",
    headline: "Where futuristic garden architecture blooms in equatorial rainforest.",
    overview: [
      "A visionary island metropolis where vertical greenery climbs glass skyscrapers, Michelin-starred street stalls cook side-by-side, and botanical gardens trace centuries of trade.",
      "We experience dawn walks through the Southern Ridges canopy, sunset cocktails overlooking Marina Bay, and Chinatown heritage tea ceremonies.",
    ],
    provisional: false,
  },
  {
    slug: "vietnam",
    number: "045",
    city: "Vietnam",
    region: "Hanoi, Ha Long & Hoi An",
    coordinates: "21.0285° N 105.8542° E",
    accent: "#356859",
    ground: "#081712",
    headline: "Emerald karsts, lantern-lit riverfronts, and coffee traditions.",
    overview: [
      "Vietnam unfolds along a dramatic 3,000-kilometre coastline: the mist-shrouded limestone towers of Ha Long Bay, the French-colonial leafy boulevards of Hanoi, and the golden glow of silk lanterns along Hoi An's riverbanks.",
      "We travel by wooden junk boat at sunrise, explore hidden street food alleys on foot, and stay in boutique heritage villas nestled among quiet terraces.",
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
