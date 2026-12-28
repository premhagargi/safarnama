import { OG_CONTENT_TYPE, OG_SIZE, renderCard } from "@/lib/og/card";
import { siteCard } from "@/lib/og/cards";

export const alt = "One X Destiny: small-group trips in India and abroad";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image() {
  return renderCard(siteCard());
}
