import type { IconName } from "@/components/ui/Icon";

/** Every account page, in the order shown in the sidebar and menus. */
export const ACCOUNT_SECTIONS: { href: string; label: string; icon: IconName; note: string }[] = [
  { href: "/account/trips/", label: "Trips", icon: "calendar", note: "Bookings, receipts and traveller lists" },
  { href: "/account/saved/", label: "Saved", icon: "heart", note: "Trips you have hearted" },
  { href: "/account/profile/", label: "Personal information", icon: "user", note: "Name, home city and billing details" },
  { href: "/account/travellers/", label: "Travellers", icon: "users", note: "People you book for" },
  { href: "/account/wallet/", label: "Wallet", icon: "wallet", note: "Credit and vouchers" },
  { href: "/account/support/", label: "Help and support", icon: "chat", note: "Your requests and answers" },
];
