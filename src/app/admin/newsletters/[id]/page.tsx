"use client";

import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { isNotFound } from "@/lib/admin/ui/errors";
import { Card } from "@/components/admin/ui/Card";
import { ButtonLink } from "@/components/admin/ui/Button";
import { EmptyState, ErrorState } from "@/components/admin/ui/EmptyState";
import { Skeleton, LoadingStatus } from "@/components/admin/ui/Skeleton";
import { newsletterApi } from "@/components/admin/newsletters/api";
import { NewsletterEditor } from "@/components/admin/newsletters/editor/NewsletterEditor";
import { NewsletterReport } from "@/components/admin/newsletters/NewsletterReport";
import type { NewsletterDetail } from "@/components/admin/newsletters/types";

const sentOut = (n: NewsletterDetail) => n.status === "SENT" || n.status === "SENDING" || n.archivedFrom === "SENT" || n.archivedFrom === "SENDING";

export default function NewsletterPage() {
  const { id } = useParams<{ id: string }>();
  const query = useQuery({
    queryKey: crmKeys.newsletter(id),
    queryFn: () => newsletterApi.get(id),
    enabled: Boolean(id),
    // The editor owns the document once it's open: no refetch on focus, and no
    // cached copy kept after leaving, so coming back always starts from the
    // stored version rather than an old one that would then conflict.
    refetchOnWindowFocus: false,
    gcTime: 0,
  });

  if (query.isLoading) {
    return (
      <div className="grid gap-5">
        <LoadingStatus label="Loading newsletter" />
        <div className="flex items-center gap-3">
          <Skeleton className="h-8 w-8 rounded-md" />
          <Skeleton className="h-7 w-64 rounded-md" />
        </div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] xl:grid-cols-[minmax(0,1fr)_minmax(0,32rem)]">
          <div className="grid gap-4">
            <Skeleton className="h-40 rounded-xl" />
            <Skeleton className="h-[28rem] rounded-xl" />
          </div>
          <Skeleton className="hidden h-[36rem] rounded-xl lg:block" />
        </div>
      </div>
    );
  }

  if (query.error || !query.data) {
    return (
      <Card>
        {isNotFound(query.error) ? (
          <EmptyState
            icon="mail"
            title="This newsletter isn't here"
            description="It may have been deleted."
            action={<ButtonLink href="/admin/newsletters">All newsletters</ButtonLink>}
          />
        ) : (
          <ErrorState title="Couldn't load this newsletter" error={query.error} onRetry={() => void query.refetch()} />
        )}
      </Card>
    );
  }

  const { newsletter, mode } = query.data;
  return sentOut(newsletter) ? (
    <NewsletterReport key={`r-${newsletter.id}`} detail={newsletter} />
  ) : (
    <NewsletterEditor key={`e-${newsletter.id}`} initial={newsletter} mode={mode} />
  );
}
