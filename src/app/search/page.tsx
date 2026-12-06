import { SearchResultsView, type InitialSearchParams } from "@/components/search/SearchResultsView";
import { allTrips } from "@/data/queries";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Search trips — Tours & Vacations",
  description:
    "Search ONEX hosted small-group tours and stay-led vacations by destination, travel dates, party size, and trip type.",
  path: "/search/",
});

function pickFirst(val: string | string[] | undefined): string | undefined {
  if (Array.isArray(val)) return val[0];
  return val;
}

function parsePositiveInt(val: string | undefined): number | undefined {
  if (!val) return undefined;
  const n = Number.parseInt(val, 10);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const initial: InitialSearchParams = {
    q: pickFirst(sp.q),
    destination: pickFirst(sp.destination),
    month: pickFirst(sp.month),
    from: pickFirst(sp.from),
    to: pickFirst(sp.to),
    guests: parsePositiveInt(pickFirst(sp.guests)),
    adults: parsePositiveInt(pickFirst(sp.adults)),
    children: parsePositiveInt(pickFirst(sp.children)),
    type: pickFirst(sp.type),
    searched: pickFirst(sp.searched) === "1",
  };

  return <SearchResultsView trips={allTrips()} initial={initial} />;
}
