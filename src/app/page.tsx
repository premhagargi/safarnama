import { HomePage } from "@/components/home/HomePage";
import { pageMetadata } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata = pageMetadata({
  title: `${SITE.name} — A members' travel club`,
  description:
    "One X Destiny is a members' travel club: hosted small-group tours and stay-led vacations across India and beyond, and member perks that start with your first trip. Fixed dates, small groups, a host on the ground.",
  path: "/",
  absoluteTitle: true,
});

export default function Page() {
  return <HomePage />;
}
