/**
 * Merchandise preview: display only, nothing can be bought yet.
 * Names and prices are placeholders. Photos are free Unsplash stock (unsplash.com/license).
 */
export type MerchCategory = "Apparel" | "Bags" | "Accessories";

export interface MerchItem {
  slug: string;
  name: string;
  category: MerchCategory;
  price: number;
  colour: string;
  blurb: string;
  details: string[];
  sizes: string[];
  images: string[];
}

const APPAREL = ["XS", "S", "M", "L", "XL"];
const ONE = ["One size"];
const img = (name: string) => `/media/merch/${name}.jpg`;

export const MERCH_CATEGORIES: MerchCategory[] = ["Apparel", "Bags", "Accessories"];

export const MERCH: MerchItem[] = [
  { slug: "departure-tee", name: "The Departure Tee", category: "Apparel", price: 1490, colour: "Chalk white", sizes: APPAREL, images: [img("tee")],
    blurb: "A clean, heavyweight tee for the first morning and every one after.", details: ["240 gsm combed cotton", "Relaxed fit", "Pre-shrunk"] },
  { slug: "basecamp-sweatshirt", name: "Basecamp Sweatshirt", category: "Apparel", price: 2990, colour: "Cloud", sizes: APPAREL, images: [img("sweatshirt")],
    blurb: "Soft, roomy and made for cold platforms and early flights.", details: ["Brushed-back cotton fleece", "Ribbed cuffs and hem", "Unisex fit"] },
  { slug: "high-road-hoodie", name: "High Road Hoodie", category: "Apparel", price: 3490, colour: "Heather grey", sizes: APPAREL, images: [img("hoodie")],
    blurb: "The layer you reach for when the pass gets windy.", details: ["350 gsm fleece", "Lined hood", "Kangaroo pocket"] },
  { slug: "dune-bomber", name: "Dune Bomber Jacket", category: "Apparel", price: 4990, colour: "Terracotta", sizes: APPAREL, images: [img("bomber")],
    blurb: "A light shell in the colour of the desert at five o'clock.", details: ["Water-resistant shell", "Two-way zip", "Inner passport pocket"] },
  { slug: "expedition-daypack", name: "Expedition Daypack", category: "Bags", price: 3990, colour: "Midnight navy", sizes: ONE, images: [img("daypack")],
    blurb: "Everything for a day out, and nothing you have to dig for.", details: ["22 litres", "Padded laptop sleeve", "Water-resistant base"] },
  { slug: "heritage-backpack", name: "Heritage Backpack", category: "Bags", price: 5490, colour: "Rosewood", sizes: ONE, images: [img("leather-pack")],
    blurb: "A leather-finish pack that looks better with every journey.", details: ["18 litres", "Vegan leather", "Trolley strap"] },
  { slug: "market-tote", name: "Market Tote", category: "Bags", price: 890, colour: "Kraft", sizes: ONE, images: [img("tote")],
    blurb: "For bazaar finds, books and the things you did not plan to buy.", details: ["Jute blend", "Flat base", "Long handles"] },
  { slug: "trail-cap", name: "Trail Cap", category: "Accessories", price: 990, colour: "Chalk white", sizes: ONE, images: [img("cap"), img("cap-2")],
    blurb: "Shade for long walks, with a mesh back that lets the breeze in.", details: ["Cotton front, mesh back", "Adjustable strap"] },
  { slug: "summit-beanie", name: "Summit Beanie", category: "Accessories", price: 790, colour: "Assorted", sizes: ONE, images: [img("beanie")],
    blurb: "A ribbed knit for nights under a very clear sky.", details: ["Soft acrylic knit", "Fold-over cuff"] },
  { slug: "sunline-sunglasses", name: "Sunline Sunglasses", category: "Accessories", price: 2490, colour: "Gold and green", sizes: ONE, images: [img("sunglasses")],
    blurb: "Round frames for bright salt flats and lake mornings.", details: ["UV400 lenses", "Metal frame", "Comes with a pouch"] },
  { slug: "still-bottle", name: "Still Bottle", category: "Accessories", price: 1290, colour: "Forest", sizes: ["600 ml"], images: [img("bottle")],
    blurb: "Keeps chai hot and water cold through a full day on the road.", details: ["Double-walled steel", "Leak-proof cap"] },
  { slug: "field-notes", name: "Field Notes Set", category: "Accessories", price: 590, colour: "Black and white", sizes: ONE, images: [img("notebook")],
    blurb: "For names of places, people and the dish you must find again.", details: ["Set of three", "A5 ruled pages"] },
];

export const merchPath = (item: MerchItem) => `/merch/${item.slug}/`;
