/**
 * REVEAL DESTINATIONS — Curated collection of famous Indian destinations
 * for the Founding Explorer Destination Reveal Card experience.
 *
 * Each destination is verified within India and curated from reliable travel
 * sources (Incredible India - Ministry of Tourism, UNESCO World Heritage,
 * and reputable travel publications).
 *
 * Selection is strictly random and completely independent of user form answers.
 */

export interface RevealDestination {
  id: string;
  name: string;
  region: string;
  tagline: string;
  description: string;
  coordinates: string;
  editionCode: string;
  accentColor: string;
  groundColor: string;
  imageUrl: string;
  source: string;
}

export const REVEAL_DESTINATIONS: RevealDestination[] = [
  {
    id: "udaipur",
    name: "Udaipur",
    region: "Rajasthan",
    tagline: "The City of Lakes & Floating Palaces",
    description:
      "White marble palaces rising from shimmering Lake Pichola, secluded courtyards framed by Aravali ridges, and timeless royal heritage.",
    coordinates: "24.5854° N · 73.7125° E",
    editionCode: "OXD-RJ-001",
    accentColor: "#C7A86B",
    groundColor: "#0D1826",
    imageUrl: "https://images.unsplash.com/photo-1615836245337-f5b9b2303f10?auto=format&fit=crop&w=1200&q=80",
    source: "Incredible India / Rajasthan Tourism Official",
  },
  {
    id: "jaipur",
    name: "Jaipur",
    region: "Rajasthan",
    tagline: "The Pink City & Terracotta Forts",
    description:
      "Sunlit sandstone battlements of Amber Fort, geometric marvels of Jantar Mantar, and centuries of royal architectural mastery.",
    coordinates: "26.9124° N · 75.7873° E",
    editionCode: "OXD-RJ-002",
    accentColor: "#B4583A",
    groundColor: "#1A0E0A",
    imageUrl: "https://images.unsplash.com/photo-1603262110263-fb010d6e59d4?auto=format&fit=crop&w=1200&q=80",
    source: "UNESCO World Heritage Centre / Ministry of Tourism",
  },
  {
    id: "munnar",
    name: "Munnar",
    region: "Kerala",
    tagline: "Emerald Tea Valleys & Western Ghats Mist",
    description:
      "A rolling emerald carpet of high-altitude tea plantations, cool mountain breeze, and mist-veiled crags where wild flora blooms.",
    coordinates: "10.0889° N · 77.0595° E",
    editionCode: "OXD-KL-003",
    accentColor: "#2B583E",
    groundColor: "#0B1A12",
    imageUrl: "https://images.unsplash.com/photo-1593693397690-362cb9666fc2?auto=format&fit=crop&w=1200&q=80",
    source: "Kerala Tourism Official / Western Ghats Heritage",
  },
  {
    id: "hampi",
    name: "Hampi",
    region: "Karnataka",
    tagline: "A Kingdom of Boulders & Ancient Pavilions",
    description:
      "Twenty-five square kilometres of monolithic granite boulders, ruined river pavilions of Vijayanagara, and golden sunsets over the Tungabhadra.",
    coordinates: "15.3350° N · 76.4600° E",
    editionCode: "OXD-KA-004",
    accentColor: "#C27830",
    groundColor: "#1E1208",
    imageUrl: "https://images.unsplash.com/photo-1600100397608-f010f4439c79?auto=format&fit=crop&w=1200&q=80",
    source: "UNESCO World Heritage Centre / Karnataka Tourism",
  },
  {
    id: "coorg",
    name: "Coorg",
    region: "Karnataka",
    tagline: "Coffee Estates & Cloud-Veiled Forests",
    description:
      "Verdant rainforest canopies, aroma of wild arabica blossoms, and private heritage bungalows nestled in perpetual hill mists.",
    coordinates: "12.4244° N · 75.7382° E",
    editionCode: "OXD-KA-005",
    accentColor: "#234433",
    groundColor: "#0D1A14",
    imageUrl: "https://images.unsplash.com/photo-1596176530529-78163a4f7af2?auto=format&fit=crop&w=1200&q=80",
    source: "Karnataka Tourism / Kodagu Heritage Archives",
  },
  {
    id: "varanasi",
    name: "Varanasi",
    region: "Uttar Pradesh",
    tagline: "Eternal Ghats & Sacred Ganga Light",
    description:
      "One of civilization's oldest living cities, where morning rowboats glide past ancient stone steps and evening aarti fires illuminate the sacred waters.",
    coordinates: "25.3176° N · 82.9739° E",
    editionCode: "OXD-UP-006",
    accentColor: "#D48B38",
    groundColor: "#201206",
    imageUrl: "https://images.unsplash.com/photo-1561359313-0639aad49ca6?auto=format&fit=crop&w=1200&q=80",
    source: "Incredible India / Uttar Pradesh Tourism",
  },
  {
    id: "ladakh",
    name: "Ladakh",
    region: "Ladakh",
    tagline: "High-Altitude Starlight & Azure Lakes",
    description:
      "A crystalline endorheic lake shifting between turquoise and deep sapphire, flanked by rugged snow-dusted Karakoram peaks under infinity skies.",
    coordinates: "34.1526° N · 77.5771° E",
    editionCode: "OXD-LA-007",
    accentColor: "#29739E",
    groundColor: "#0E1C27",
    imageUrl: "https://images.unsplash.com/photo-1581793745862-99fde7fa73d2?auto=format&fit=crop&w=1200&q=80",
    source: "Ladakh Autonomous Hill Development Council / Ministry of Tourism",
  },
  {
    id: "agra",
    name: "Agra",
    region: "Uttar Pradesh",
    tagline: "The Monument to Eternal Elegance",
    description:
      "Flawless ivory marble catching first dawn light over the Yamuna, intricate pietra dura inlay, and majestic Mughal symmetry.",
    coordinates: "27.1751° N · 78.0421° E",
    editionCode: "OXD-UP-008",
    accentColor: "#C7A86B",
    groundColor: "#1B1710",
    imageUrl: "https://images.unsplash.com/photo-1564507592333-c60657eea523?auto=format&fit=crop&w=1200&q=80",
    source: "UNESCO World Heritage / Archaeological Survey of India",
  },
  {
    id: "rishikesh",
    name: "Rishikesh",
    region: "Uttarakhand",
    tagline: "Himalayan Foothills & River Sanctuary",
    description:
      "Emerald waters carving through forested Himalayan gorges, suspension bridges echoing temple bells, and timeless spiritual stillness.",
    coordinates: "30.0869° N · 78.2676° E",
    editionCode: "OXD-UK-009",
    accentColor: "#2D686B",
    groundColor: "#0E1E20",
    imageUrl: "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1200&q=80",
    source: "Uttarakhand Tourism Development Board",
  },
  {
    id: "manali",
    name: "Manali",
    region: "Himachal Pradesh",
    tagline: "Alpine Pines & Himalayan Frontiers",
    description:
      "Dramatic snowline passes, deodar-shaded river banks, and raw alpine grandeur at the gateway to the trans-Himalayan wilderness.",
    coordinates: "32.2432° N · 77.1892° E",
    editionCode: "OXD-HP-010",
    accentColor: "#3B5A75",
    groundColor: "#111B24",
    imageUrl: "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1200&q=80",
    source: "Himachal Tourism Official",
  },
  {
    id: "srinagar",
    name: "Srinagar",
    region: "Jammu and Kashmir",
    tagline: "Dal Lake Shikaras & Mughal Terraces",
    description:
      "Hand-carved wooden houseboats gliding along still mirror waters, snow-capped Zabarwan peaks, and terraced Mughal pleasure gardens.",
    coordinates: "34.0837° N · 74.7973° E",
    editionCode: "OXD-JK-011",
    accentColor: "#823242",
    groundColor: "#220C12",
    imageUrl: "https://images.unsplash.com/photo-1595815771614-ade9d652a65d?auto=format&fit=crop&w=1200&q=80",
    source: "Jammu & Kashmir Tourism Official",
  },
  {
    id: "darjeeling",
    name: "Darjeeling",
    region: "West Bengal",
    tagline: "Queen of the Hills & Kanchenjunga Vistas",
    description:
      "Historic narrow-gauge mountain railway winding through cedar groves, world-renowned muscatel tea gardens, and dawn over Mount Kanchenjunga.",
    coordinates: "27.0410° N · 88.2663° E",
    editionCode: "OXD-WB-012",
    accentColor: "#3C573A",
    groundColor: "#121A11",
    imageUrl: "https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=1200&q=80",
    source: "West Bengal Tourism / UNESCO Mountain Railways",
  },
  {
    id: "meghalaya",
    name: "Shillong & Cherrapunji",
    region: "Meghalaya",
    tagline: "Abode of Clouds & Living Root Bridges",
    description:
      "Pristine bio-architecture woven from living fig-tree roots, thundering waterfalls plummeting into crystal limestone pools amidst high plateau mist.",
    coordinates: "25.5788° N · 91.8933° E",
    editionCode: "OXD-ML-013",
    accentColor: "#1B5248",
    groundColor: "#0A1B18",
    imageUrl: "https://images.unsplash.com/photo-1627916607164-7b20241db935?auto=format&fit=crop&w=1200&q=80",
    source: "Meghalaya Tourism Official / UNESCO Tentative List",
  },
  {
    id: "andaman",
    name: "Andaman Islands",
    region: "Andaman & Nicobar",
    tagline: "Pristine Coral Lagoons & Radhanagar Sands",
    description:
      "Powder-soft white beaches, luminous turquoise waters, vibrant coral reefs, and ancient tropical canopies fringed by the Bay of Bengal.",
    coordinates: "11.9761° N · 92.9876° E",
    editionCode: "OXD-AN-014",
    accentColor: "#126B84",
    groundColor: "#081E25",
    imageUrl: "https://images.unsplash.com/photo-1589182373726-e4f658ab50f0?auto=format&fit=crop&w=1200&q=80",
    source: "Andaman Tourism / Ministry of Tourism",
  },
  {
    id: "jaisalmer",
    name: "Jaisalmer",
    region: "Rajasthan",
    tagline: "The Golden Fort & Thar Desert Starlight",
    description:
      "A living golden sandstone citadel emerging from desert dunes, ornate haveli stone filigree, and profound campfire silence under starry night skies.",
    coordinates: "26.9157° N · 70.9083° E",
    editionCode: "OXD-RJ-015",
    accentColor: "#B58832",
    groundColor: "#221706",
    imageUrl: "https://images.unsplash.com/photo-1577083552431-6e5fd01aa342?auto=format&fit=crop&w=1200&q=80",
    source: "UNESCO World Heritage / Rajasthan Tourism",
  },
  {
    id: "goa",
    name: "Goa Secret Coast",
    region: "Goa",
    tagline: "Secluded Coves & Indo-Portuguese Heritage",
    description:
      "Quiet palm-fringed estuaries, centuries-old Portuguese-colonial manor houses, secluded southern headlands, and slow Atlantic-facing ocean sunsets.",
    coordinates: "15.0135° N · 73.9785° E",
    editionCode: "OXD-GA-016",
    accentColor: "#1B5D70",
    groundColor: "#081D23",
    imageUrl: "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1200&q=80",
    source: "Goa Tourism Development Corporation",
  },
];

/**
 * Deterministically or randomly select a destination.
 * Completely independent of form answers or user details.
 */
export function getRandomDestination(): RevealDestination {
  const index = Math.floor(Math.random() * REVEAL_DESTINATIONS.length);
  return REVEAL_DESTINATIONS[index];
}
