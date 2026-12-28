import { OG_CONTENT_TYPE, OG_SIZE, renderCard } from "@/lib/og/card";
import { siteCard } from "@/lib/og/cards";

export const alt = "The One X Destiny Club";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default async function Image() {
  return renderCard({ ...siteCard("Perks from your first trip", "Early dates, journey credit and a members' card for people who travel with us."), kicker: "The One X Destiny Club", photo: "/media/home/first-light-friends.webp" });
}
