/** Single source for every navigation surface (header, mobile menu, footer). */
export type NavItem = { label: string; href: string; note?: string };

export const PRIMARY_NAV: NavItem[] = [
  { label: "Tours", href: "/tours/", note: "Guided group trips" },
  { label: "Vacations", href: "/vacations/", note: "Longer, stay-led holidays" },
  { label: "Destinations", href: "/destinations/", note: "Where we go" },
  { label: "Stories", href: "/stories/", note: "Reported, not sponsored" },
  { label: "About", href: "/about/", note: "How ONEX works" },
];

export const SECONDARY_NAV: NavItem[] = [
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
