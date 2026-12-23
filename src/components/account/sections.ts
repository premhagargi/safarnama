import type { HouseIconName } from "@/components/ui/house-icons/HouseIcon";

/** Every account page, in the order shown in the sidebar and menus. */
export const ACCOUNT_SECTIONS: { href: string; label: string; icon: HouseIconName; note: string }[] = [
  { href: "/account/trips/", label: "Trips", icon: "ticket", note: "Bookings, receipts and traveller lists" },
  { href: "/account/saved/", label: "Saved", icon: "saved", note: "Trips you kept for later" },
  { href: "/account/profile/", label: "Personal information", icon: "members", note: "Name, home city and billing details" },
  { href: "/account/travellers/", label: "Travellers", icon: "customers", note: "People you book for" },
  { href: "/account/passports/", label: "Passports", icon: "passport", note: "Saved once, filled in for trips abroad" },
  { href: "/account/wallet/", label: "Wallet", icon: "wallet", note: "Credit and vouchers" },
  { href: "/account/support/", label: "Help and support", icon: "support", note: "Your requests and answers" },
];
