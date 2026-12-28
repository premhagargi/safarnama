import type { IconName } from "~/ui/Icon";

export interface Place {
  /** The tab's own route, in app/(tabs). */
  route: string;
  title: string;
  icon: IconName;
  about: string;
}

/** What a guest can put on the bottom bar, between Explore and Account. */
export const PLACES: readonly Place[] = [
  { route: "saved", title: "Saved", icon: "saved", about: "Trips you kept" },
  { route: "trips", title: "Trips", icon: "ticket", about: "What you’ve booked" },
  { route: "at-search", title: "Search", icon: "search", about: "By place, month or kind of trip" },
  { route: "at-tours", title: "Tours", icon: "route", about: "Hosted, on fixed dates" },
  { route: "at-vacations", title: "Vacations", icon: "bed", about: "One place, your own pace" },
  { route: "at-places", title: "Places", icon: "pin", about: "Every destination we go to" },
  { route: "at-leave", title: "By leave", icon: "calendar", about: "Trips by days of leave from your city" },
  { route: "at-club", title: "Club", icon: "members", about: "Where you stand and what you get" },
  { route: "at-stories", title: "Stories", icon: "book", about: "Reads from the places we go" },
  { route: "at-shop", title: "Shop", icon: "bag", about: "The first collection" },
  { route: "at-wallet", title: "Wallet", icon: "wallet", about: "Travel credit and vouchers" },
  { route: "at-help", title: "Help", icon: "support", about: "Ask us, call, or see answers" },
];

export const EXPLORE: Place = { route: "index", title: "Explore", icon: "compass", about: "Always first" };
export const ACCOUNT: Place = { route: "account", title: "Account", icon: "user", about: "Always last" };

export const placeFor = (route: string) => [EXPLORE, ACCOUNT, ...PLACES].find((p) => p.route === route);
