import { router } from "expo-router";
import type { OriginCity } from "@/data/types";
import { lift } from "~/morph/source";

let last = 0;

/** Opens a trip out of the card it was tapped on, on the date and from the city that card showed. A second quick tap does nothing. */
export function openTrip(slug: string, source: string, departure?: string, from?: OriginCity) {
  const now = Date.now();
  if (now - last < 500) return;
  last = now;
  lift(source);
  router.push({ pathname: "/trip/[slug]", params: { slug, ...(departure ? { dep: departure } : {}), ...(from ? { from } : {}) } });
}
