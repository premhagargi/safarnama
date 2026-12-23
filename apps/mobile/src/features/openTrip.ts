import { router } from "expo-router";
import { lift } from "~/morph/source";

let last = 0;

/** Opens a trip out of the card it was tapped on. A second quick tap does nothing. */
export function openTrip(slug: string, source: string, departure?: string) {
  const now = Date.now();
  if (now - last < 500) return;
  last = now;
  lift(source);
  router.push({ pathname: "/trip/[slug]", params: departure ? { slug, dep: departure } : { slug } });
}
