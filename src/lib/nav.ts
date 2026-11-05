/**
 * Single source for every navigation surface (header, mobile menu, footer).
 *
 * Language is deliberate: ONEX reads as a society first and a travel
 * company second. The products keep their URLs (/tours, /vacations,
 * /destinations) but are named for the experience, not the category:
 *
 *   Tours        → Expeditions   (hosted group journeys, fixed dates)
 *   Vacations    → Escapes       (stay-led, your own party)
 *   Destinations → The Atlas     (every place in the collection, numbered)
 *   Events       → Gatherings    (suppers, salons, meetups)
 *   Stories      → Journal
 */
export type NavItem = { label: string; href: string; note?: string; image?: string };

/** The products, grouped under "The Collection". */
export const COLLECTION_NAV: NavItem[] = [
  {
    label: "Expeditions",
    href: "/tours/",
    note: "Hosted journeys on fixed dates, 10–20 travellers, one Host throughout.",
    image: "/media/home/peaks-above-cloud-sm.webp",
  },
  {
    label: "Escapes",
    href: "/vacations/",
    note: "Stay-led retreats for your own party. One base, your pace.",
    image: "/media/home/terrace-daybeds-sm.webp",
  },
  {
    label: "The Atlas",
    href: "/destinations/",
    note: "Every place in the collection, each with its own number.",
    image: "/media/home/amer-fort-sm.webp",
  },
];

/** Top-level items after The Collection. */
export const PRIMARY_NAV: NavItem[] = [
  { label: "Gatherings", href: "/gatherings/", note: "Suppers, salons and city evenings" },
  { label: "The Club", href: "/club/", note: "Membership, earned on the road" },
  { label: "Journal", href: "/stories/", note: "Read before you go" },
];

export const MEMBERS_NAV: NavItem = { label: "Members", href: "/members/", note: "Sign in to the Members' Room" };

export const SECONDARY_NAV: NavItem[] = [
  { label: "Our story", href: "/about/" },
  { label: "The Destination Card", href: "/about/#the-card" },
  { label: "Concierge & Support", href: "/support/" },
  { label: "Help & FAQ", href: "/help/" },
  { label: "Become a Scout", href: "/scouts/" },
  { label: "Partner with us", href: "/partners/" },
];

export const LEGAL_NAV: NavItem[] = [
  { label: "Cancellation policy", href: "/policies/cancellation/" },
  { label: "Privacy", href: "/privacy/" },
  { label: "Terms", href: "/terms/" },
];
