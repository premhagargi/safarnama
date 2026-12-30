import type { AdminIconName } from "@/components/admin/ui/Icon";

export type NavItem = {
  href: string;
  label: string;
  icon: AdminIconName;
  /** Extra words the command palette matches on. */
  keywords?: string;
  /** Match only this exact path (for parents of other nav items). */
  exact?: boolean;
};

export type NavGroup = { label: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Customer care",
    items: [
      { href: "/admin/dashboard", label: "Dashboard", icon: "dashboard", keywords: "home overview health" },
      { href: "/admin/customers", label: "Customers", icon: "customers", keywords: "guests travellers people" },
      { href: "/admin/tickets", label: "Support desk", icon: "support", keywords: "tickets help sla reply" },
      { href: "/admin/documents", label: "Travel documents", icon: "lock", keywords: "passport id visa upload" },
      { href: "/admin/reviews", label: "Reviews", icon: "star", keywords: "ratings stars feedback approve testimonials" },
      { href: "/admin/refunds", label: "Refunds", icon: "refunds", keywords: "reversals arn money back" },
      { href: "/admin/finance", label: "Finance", icon: "activity", keywords: "revenue money month accountant gst register payments export" },
    ],
  },
  {
    label: "Sales",
    items: [
      { href: "/admin/bookings", label: "Bookings", icon: "bookings", keywords: "orders reservations trips seats" },
      { href: "/admin/departures", label: "Departures", icon: "calendar", keywords: "dates manifest rooming list group minimum seats sold host margin costs" },
      { href: "/admin/suppliers", label: "Suppliers", icon: "customers", keywords: "hotels transport guides vendors partners drivers" },
      { href: "/admin/inquiries", label: "Inquiries", icon: "inbox", keywords: "leads requests partner scout" },
      { href: "/admin/itineraries", label: "Itineraries", icon: "route", keywords: "plan proposal custom trip quote day by day" },
      { href: "/admin/leads", label: "Explorer profiles", icon: "pin", keywords: "submissions wishlist" },
    ],
  },
  {
    label: "Network",
    items: [
      { href: "/admin/scouts", label: "Scouts & partners", icon: "scouts", keywords: "referrals ambassadors points" },
      { href: "/admin/members", label: "Club invitations", icon: "members", keywords: "club pass", exact: true },
      { href: "/admin/members/lookup", label: "Member lookup", icon: "search", keywords: "phone verify member" },
    ],
  },
  {
    label: "Marketing",
    items: [
      { href: "/admin/campaigns", label: "Campaign results", icon: "activity", keywords: "utm traffic attribution visits source revenue roi" },
      { href: "/admin/links", label: "Campaign links", icon: "link", keywords: "utm short link qr code create tracking" },
      { href: "/admin/newsletters", label: "Newsletters", icon: "mail", keywords: "email campaign letters promotion send" },
      { href: "/admin/newsletters/subscribers", label: "Subscribers", icon: "customers", keywords: "readers list audience unsubscribe" },
    ],
  },
  {
    label: "System",
    items: [
      { href: "/admin/whatsapp", label: "WhatsApp", icon: "message", keywords: "messages sms notifications templates meta reminders" },
      { href: "/admin/settings", label: "Settings", icon: "settings", keywords: "health database gateway" },
    ],
  },
];

/** Short names that fit in the phone bar and the admin app. */
export const SHORT_LABEL: Record<string, string> = {
  "/admin/dashboard": "Home",
  "/admin/tickets": "Support",
  "/admin/documents": "Documents",
  "/admin/leads": "Explorers",
  "/admin/scouts": "Scouts",
  "/admin/members": "Club",
  "/admin/members/lookup": "Lookup",
  "/admin/campaigns": "Results",
  "/admin/links": "Links",
  "/admin/newsletters/subscribers": "Subscribers",
};

export const NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

const strip = (path: string) => path.replace(/\/+$/, "") || "/";

export function isNavActive(item: NavItem, pathname: string): boolean {
  const path = strip(pathname);
  const href = strip(item.href);
  if (path === href) return true;
  if (href === "/admin/dashboard" && path === "/admin") return true;
  return !item.exact && path.startsWith(`${href}/`);
}

/** The nav item for the current page, most specific first. */
export function activeNavItem(pathname: string): NavItem | undefined {
  return [...NAV_ITEMS].sort((a, b) => b.href.length - a.href.length).find((item) => isNavActive(item, pathname));
}
