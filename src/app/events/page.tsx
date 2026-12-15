import { pageMetadata } from "@/lib/seo";
import { EventsClientView } from "@/components/events/EventsClientView";

export const metadata = pageMetadata({
  title: "Events — dinners and meetups in your city",
  description:
    "One X Destiny events: members' dinners, talks with founders and photographers, pre-trip meetups with your group, and a season's-end get-together. Small rooms in Delhi, Mumbai, Bengaluru and Hyderabad.",
  path: "/events/",
});

export default function EventsPage() {
  return <EventsClientView />;
}
