"use client";

import Link from "next/link";
import { useTickets } from "../data";
import { Badge, EmptyState, formatDate, LinkRow, LoadError, Loading, PageTitle, RowList, SectionTitle } from "../ui";

const STATUS_LABEL: Record<string, string> = {
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  WAITING_ON_CUSTOMER: "Waiting for you",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
};

export function Support() {
  const { data: tickets, isPending, isError, error, isFetching, refetch } = useTickets();

  return (
    <>
      <PageTitle title="Help and support" />
      <div className="grid max-w-2xl gap-8">
        {isPending ? (
          <Loading />
        ) : isError ? (
          <LoadError what="your requests" error={error} retrying={isFetching} onRetry={() => void refetch()} />
        ) : tickets.length === 0 ? (
          <EmptyState icon="message" art="chat" title="No requests yet" text="Ask us about a booking, dates or anything else.">
            <Link href="/support/" className="btn btn-crimson">Contact support</Link>
          </EmptyState>
        ) : (
          <section>
            <SectionTitle>Your requests</SectionTitle>
            <ul className="grid gap-3">
              {tickets.map((t) => (
                <li key={t.id}>
                  <Link href={`/support/${encodeURIComponent(t.ticketNumber)}/`} className="grid justify-items-start gap-1 rounded-3xl border border-paper-line bg-paper-0 p-5">
                    <Badge tone={t.status === "RESOLVED" || t.status === "CLOSED" ? "ok" : "warn"}>
                      {STATUS_LABEL[t.status] ?? t.status.replace(/_/g, " ").toLowerCase()}
                    </Badge>
                    <span className="font-semibold">{t.subject}</span>
                    {t.lastMessage ? <span className="line-clamp-1 text-sm text-ink-muted">{t.lastMessage.message}</span> : null}
                    <span className="text-xs text-ink-muted">
                      {t.ticketNumber} · {formatDate(t.createdAt)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/support/" className="btn btn-crimson mt-4">New request</Link>
          </section>
        )}
        <RowList>
          <LinkRow href="/help/" icon="help" label="Help centre" />
          <LinkRow href="/policies/cancellation/" icon="document" label="Cancellation policy" />
        </RowList>
      </div>
    </>
  );
}
