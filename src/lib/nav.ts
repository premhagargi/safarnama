/** Single source for every navigation surface (header, mobile menu, footer). */
export type NavItem = { label: string; href: string; note?: string };

/** Top-level links — plain words, in the order travellers expect them. */
export const PRIMARY_NAV: NavItem[] = [
  { label: "Tours", href: "/tours/", note: "Hosted group trips, fixed dates" },
  { label: "Vacations", href: "/vacations/", note: "Stay in one place, your own pace" },
  { label: "Destinations", href: "/destinations/", note: "Every place we go" },
  { label: "Events", href: "/events/", note: "Dinners and meetups in your city" },
  { label: "The Club", href: "/club/", note: "Member perks, from your first trip" },
  { label: "Shop", href: "/merch/", note: "Travel clothing and gear" },
];

export const MEMBERS_NAV: NavItem = { label: "My Account", href: "/account/", note: "Bookings & Profile" };

/** Smaller links — footer and the mobile menu's secondary row. */
export const SECONDARY_NAV: NavItem[] = [
  { label: "About us", href: "/about/" },
  { label: "Stories", href: "/stories/" },
  { label: "Help & FAQ", href: "/help/" },
  { label: "Support", href: "/support/" },
  { label: "Become a Scout", href: "/scouts/" },
  { label: "Partner with us", href: "/partners/" },
];

export const LEGAL_NAV: NavItem[] = [
  { label: "Cancellation policy", href: "/policies/cancellation/" },
  { label: "Privacy", href: "/privacy/" },
  { label: "Terms", href: "/terms/" },
];
