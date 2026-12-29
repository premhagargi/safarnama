/** Every way through the app, in the site's own order and words. */
import { router, type Href } from "expo-router";
import { openPage } from "~/lib/openPage";
import type { IconName } from "~/ui/Icon";

export interface Way {
  label: string;
  note?: string;
  /** The main ways carry an icon from the house set. */
  icon?: IconName;
  /** A screen here. */
  to?: Href;
  /** A page on the site, opened over the app. */
  page?: string;
  /** One of the bar's own screens: go to it rather than put it on top. */
  tab?: boolean;
}

export const TRAVEL: readonly Way[] = [
  { label: "Tours", to: "/tours", note: "Hosted group trips, fixed dates", icon: "route" },
  { label: "Vacations", to: "/vacations", note: "Stay in one place, your own pace", icon: "bed" },
  { label: "Destinations", to: "/places", note: "Every place we go", icon: "plane" },
  { label: "The Club", to: "/club", note: "Member perks, from your first trip", icon: "members" },
  { label: "Shop", to: "/shop", note: "Travel clothing and gear", icon: "bag" },
];

/** Policies sit apart, small, at the foot of the menu. */
export const LEGAL: readonly Way[] = [
  { label: "Cancellation policy", page: "policies/cancellation" },
  { label: "Privacy", page: "privacy" },
  { label: "Terms", page: "terms" },
];

export const YOURS: readonly Way[] = [
  { label: "Your trips", to: "/trips", tab: true },
  { label: "Saved", to: "/saved", tab: true },
  { label: "Wallet", to: "/wallet" },
  { label: "Trips by days of leave", to: "/from" },
];

export const COMPANY: readonly Way[] = [
  { label: "About us", to: "/about" },
  { label: "Stories", to: "/stories" },
  { label: "Our journey", to: "/journey" },
  { label: "Become a Scout", to: "/scouts" },
  { label: "Partner with us", to: "/partners" },
];

export const HELP: readonly Way[] = [
  { label: "Help and FAQ", to: "/help" },
  { label: "Ask about a trip", to: "/enquire" },
  { label: "Check a booking", to: "/status" },
];

export function open(way: Way) {
  if (way.page) return void openPage(way.page);
  if (!way.to) return;
  if (way.tab) router.navigate(way.to);
  else router.push(way.to);
}
