/** Single source for every navigation surface (header, mobile menu, footer). */
export type NavItem = { label: string; href: string; note?: string };

export const PRIMARY_NAV: NavItem[] = [
  { label: "Destinations", href: "/destinations/", note: "Six places, numbered" },
  { label: "Tours", href: "/tours/", note: "Guided group journeys" },
  { label: "Vacations", href: "/vacations/", note: "Stay-led, at your pace" },
  { label: "Stories", href: "/stories/", note: "Read before you go" },
  { label: "The Club", href: "/club/", note: "Private member privileges" },
  { label: "About", href: "/about/", note: "How ONEX works" },
];

export const SECONDARY_NAV: NavItem[] = [
  { label: "Concierge & Support", href: "/support/" },
  { label: "The Destination Card", href: "/about/#the-card" },
  { label: "Help & FAQ", href: "/help/" },
  { label: "Become a Scout", href: "/scouts/" },
  { label: "Partner with us", href: "/partners/" },
];

export const LEGAL_NAV: NavItem[] = [
  { label: "Cancellation policy", href: "/policies/cancellation/" },
  { label: "Privacy", href: "/privacy/" },
  { label: "Terms", href: "/terms/" },
];
