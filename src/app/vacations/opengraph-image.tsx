import { OG_CONTENT_TYPE, OG_SIZE, renderCard } from "@/lib/og/card";
import { siteCard } from "@/lib/og/cards";
import { mediaFor, stillFor } from "@/data/media";

export const alt = "Private holidays in Udaipur, Meghalaya and Rajasthan with One X Destiny";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image() {
  return renderCard({ ...siteCard("Private holidays for 2 to 6", "Udaipur on Lake Pichola, the Khasi hills of Meghalaya, and Jaisalmer with Udaipur."), kicker: "Vacations", photo: stillFor("udaipur", "landscape"), tone: mediaFor("udaipur").tone });
}
