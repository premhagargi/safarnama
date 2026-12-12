"use client";

import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { isNotFound } from "@/lib/admin/ui/errors";
import { Card } from "@/components/admin/ui/Card";
import { ButtonLink } from "@/components/admin/ui/Button";
import { EmptyState, ErrorState } from "@/components/admin/ui/EmptyState";
import { Skeleton, LoadingStatus } from "@/components/admin/ui/Skeleton";
import { itineraryApi } from "@/components/admin/itineraries/api";
import { ItineraryEditor } from "@/components/admin/itineraries/ItineraryEditor";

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
      <div className="grid gap-5">
        <LoadingStatus label="Loading itinerary" />
        <div className="flex items-center gap-3">
          <Skeleton className="h-8 w-8 rounded-md" />
          <div className="grid gap-1.5">
            <Skeleton className="h-7 w-72 rounded-md" />
            <Skeleton className="h-4 w-40 rounded-md" />
          </div>
        </div>
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="grid gap-4">
            <Skeleton className="h-32 rounded-xl" />
            <Skeleton className="h-56 rounded-xl" />
            <Skeleton className="h-56 rounded-xl" />
          </div>
          <div className="grid gap-4 max-lg:-order-1">
            <Skeleton className="h-80 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (query.error || !query.data) {
    return (
      <Card>
        {isNotFound(query.error) ? (
          <EmptyState icon="route" title="This itinerary isn't here" description="It may have been deleted." action={<ButtonLink href="/admin/itineraries">All itineraries</ButtonLink>} />
        ) : (
          <ErrorState title="Couldn't load this itinerary" error={query.error} onRetry={() => void query.refetch()} />
        )}
      </Card>
    );
  }

  return <ItineraryEditor key={query.data.itinerary.id} initial={query.data.itinerary} emailConfigured={query.data.emailConfigured} />;
}
