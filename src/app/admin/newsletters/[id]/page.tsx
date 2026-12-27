"use client";

import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { isNotFound } from "@/lib/admin/ui/errors";
import { Card } from "@/components/admin/ui/Card";
import { ButtonLink } from "@/components/admin/ui/Button";
import { EmptyState, ErrorState } from "@/components/admin/ui/EmptyState";
import { newsletterApi } from "@/components/admin/newsletters/api";
import { NewsletterEditor } from "@/components/admin/newsletters/editor/NewsletterEditor";
import { NewsletterReport } from "@/components/admin/newsletters/NewsletterReport";
import type { NewsletterDetail } from "@/components/admin/newsletters/types";
import { LoadingArea } from "@/components/admin/ui/Spinner";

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
      <LoadingArea label="Loading newsletter" className="min-h-[24rem]" />
    );
  }

  // A failed background refresh keeps what is on screen (and anything being typed); only a first load that failed shows the error.
  if (!query.data) {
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
          <ErrorState title="Couldn't load this newsletter" error={query.error} onRetry={() => query.refetch()} />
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
