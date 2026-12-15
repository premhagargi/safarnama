import { Suspense } from "react";
import { SearchResultsView } from "@/components/search/SearchResultsView";
import { SearchPageSkeleton } from "@/components/ui/PageSkeletons";
import { allTrips } from "@/data/queries";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Search trips — Tours & Vacations",
  description:
    "Search One X Destiny hosted small-group tours and stay-led vacations by destination, travel dates, party size, and trip type.",
  path: "/search/",
});

export default function SearchPage() {
  return (
    <Suspense fallback={<SearchPageSkeleton />}>
      <SearchResultsView trips={allTrips()} />
    </Suspense>
  );
}
