"use client";

import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { isNotFound } from "@/lib/admin/ui/errors";
import { Card } from "@/components/admin/ui/Card";
import { ButtonLink } from "@/components/admin/ui/Button";
import { EmptyState, ErrorState } from "@/components/admin/ui/EmptyState";
import { itineraryApi } from "@/components/admin/itineraries/api";
import { ItineraryEditor } from "@/components/admin/itineraries/ItineraryEditor";
import { LoadingArea } from "@/components/admin/ui/Spinner";

export default function ItineraryPage() {
  const { id } = useParams<{ id: string }>();
  const query = useQuery({
    queryKey: crmKeys.itinerary(id),
    queryFn: () => itineraryApi.get(id),
    enabled: Boolean(id),
    // The editor owns the document once open; coming back starts from what's stored.
    refetchOnWindowFocus: false,
    gcTime: 0,
  });

  if (query.isLoading) {
    return (
      <LoadingArea label="Loading itinerary" className="min-h-[24rem]" />
    );
  }

  // A failed background refresh keeps what is on screen (and anything being typed); only a first load that failed shows the error.
  if (!query.data) {
    return (
      <Card>
        {isNotFound(query.error) ? (
          <EmptyState icon="route" title="This itinerary isn't here" description="It may have been deleted." action={<ButtonLink href="/admin/itineraries">All itineraries</ButtonLink>} />
        ) : (
          <ErrorState title="Couldn't load this itinerary" error={query.error} onRetry={() => query.refetch()} />
        )}
      </Card>
    );
  }

  return <ItineraryEditor key={query.data.itinerary.id} initial={query.data.itinerary} emailConfigured={query.data.emailConfigured} />;
}
