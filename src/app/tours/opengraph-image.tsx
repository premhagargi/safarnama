import { OG_CONTENT_TYPE, OG_SIZE, renderCard } from "@/lib/og/card";
import { siteCard } from "@/lib/og/cards";

export const alt = "Small-group tours in India and abroad with One X Destiny";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image() {
  return renderCard({ ...siteCard("Small-group tours in India and abroad", "Fixed dates for Spiti, Jaisalmer, Varanasi, Kutch, Thailand, Dubai, Malaysia, Singapore and Vietnam."), kicker: "Tours" });
}
