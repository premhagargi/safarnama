import { useLocalSearchParams } from "expo-router";
import { DaySheet } from "~/features/trip/DaySheet";
import { useCatalogue } from "~/lib/catalogue";
import { cityOf } from "~/lib/prefs";
import { Sheet } from "~/ui/Sheet";
import { Notice } from "~/ui/States";

export default function DayScreen() {
  const { slug, at, from } = useLocalSearchParams<{ slug: string; at?: string; from?: string }>();
  const trip = useCatalogue().data?.trips.find((t) => t.slug === slug);
  if (!trip?.itinerary.length)
    return (
      <Sheet title="Day by day">
        <Notice title="We couldn’t open this day." text="Go back to the trip and try again." />
      </Sheet>
    );
  const first = Math.min(trip.itinerary.length - 1, Math.max(0, Number(at) || 0));
  return <DaySheet trip={trip} first={first} from={cityOf(from)} />;
}
