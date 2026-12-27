import { Platform, Share } from "react-native";
import { report } from "~/lib/report";
import { sitePage } from "~/lib/site";
import { splitName, type CatalogueTrip } from "~/lib/trips";
import { toast } from "~/ui/toast";

/** The trip's page on the site, so it opens for people without the app too. */
export async function shareTrip(trip: CatalogueTrip) {
  const url = sitePage(`${trip.type === "tour" ? "tours" : "vacations"}/${trip.slug}`);
  const { place, tagline } = splitName(trip.name);
  const title = tagline ? `${place}: ${tagline}` : place;
  try {
    await Share.share(Platform.OS === "ios" ? { url, message: title } : { title, message: `${title}\n${url}` });
  } catch (e) {
    // Closing the share sheet isn't an error; anything else is worth knowing about.
    if (e instanceof Error && e.name === "AbortError") return;
    report(e, { where: "share" });
    toast("We couldn’t open sharing on this phone. Try again in a moment.");
  }
}
