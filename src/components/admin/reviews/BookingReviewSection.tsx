"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { toastError } from "@/lib/admin/error-toast";
import { crmKeys } from "@/lib/admin/ui/query-keys";
import { errorMessage } from "@/lib/admin/ui/errors";
import { formatDate, pluralize } from "@/lib/admin/ui/format";
import { useIntentKey } from "@/lib/use-intent-key";
import { DrawerSection } from "@/components/admin/ui/DetailList";
import { Button, ButtonLink } from "@/components/admin/ui/Button";
import { CopyButton } from "@/components/admin/ui/CopyButton";
import { reviewApi, type BookingReview } from "./api";

function summary(d: BookingReview): string {
  if (d.review) {
    const state = { PENDING: "waiting for you to read it", APPROVED: "on the site", REJECTED: "not published" }[d.review.status];
    return `They gave ${pluralize(d.review.rating, "star")}. It's ${state}.`;
  }
  if (d.blocked === "NOT_ENDED") return "We ask by email two days after the trip ends.";
  if (d.blocked) return "Only a confirmed or completed booking can be reviewed.";
  if (d.optedOut) return "We won't ask this guest for a review.";
  if (d.lastFailed) return "The last review email didn't go out.";
  if (d.lastSentAt) return `Asked on ${formatDate(d.lastSentAt)}. No review yet.`;
  return d.emailReady ? "They haven't been asked yet." : "Site email isn't set up, so copy the link and send it yourself.";
}

/** Where this booking's review stands, with the ways to ask for it or not. */
export function BookingReviewSection({ bookingNumber }: { bookingNumber: string }) {
  const qc = useQueryClient();
  const key = crmKeys.bookingReview(bookingNumber);
  const query = useQuery({ queryKey: key, queryFn: () => reviewApi.booking(bookingNumber) });
  const [busy, setBusy] = useState<string | null>(null);
  const intent = useIntentKey();
  const d = query.data;

  const run = async (action: "send" | "optout" | "optin", done: string) => {
    if (busy) return;
    setBusy(action);
    try {
      await reviewApi.bookingAction(bookingNumber, action, action === "send" ? intent.keyFor({ bookingNumber, action }) : undefined);
      intent.reset();
      toast.success(done);
    } catch (e) {
      toastError(
        action === "send" ? "The review email didn't go out" : action === "optout" ? "Couldn't stop review emails for them" : "Couldn't turn review emails back on",
        e
      );
    } finally {
      await qc.invalidateQueries({ queryKey: key });
      setBusy(null);
    }
  };

  return (
    <DrawerSection title="Review">
      <div className="grid min-h-16 content-start gap-3">
        {query.isLoading ? (
          <p className="text-[13px] text-stone-500">Checking…</p>
        ) : !d ? (
          <div className="flex items-center justify-between gap-3">
            <p className="text-[13px] text-stone-700">{errorMessage(query.error, "Couldn't load the review.")}</p>
            <Button size="sm" variant="secondary" loading={query.isFetching} onClick={() => void query.refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <>
            <p className="text-[13px] text-stone-700">
              {summary(d)}
              {d.demo && (d.canReview || d.review) && " This is a demo booking, so its review can't go on the site."}
            </p>
            <div className="flex flex-wrap gap-2">
              {d.review ? (
                <ButtonLink size="sm" variant="secondary" href={`/admin/reviews?status=${d.review.status}&q=${encodeURIComponent(bookingNumber)}`}>
                  Read it
                </ButtonLink>
              ) : d.optedOut ? (
                <Button size="sm" variant="secondary" loading={busy === "optin"} disabled={busy !== null} onClick={() => run("optin", "We can ask them again")}>
                  Ask them after all
                </Button>
              ) : (
                <>
                  {d.canReview && d.emailReady && (
                    <Button size="sm" variant="secondary" icon="mail" loading={busy === "send"} disabled={busy !== null} onClick={() => run("send", `Review email sent for ${bookingNumber}`)}>
                      {d.lastSentAt ? "Send it again" : "Send review email"}
                    </Button>
                  )}
                  {d.url && <CopyButton value={d.url} label="Copy their link" what="Review link" />}
                  {d.blocked !== "NOT_TRAVELLED" && (
                    <Button size="sm" variant="ghost" loading={busy === "optout"} disabled={busy !== null} onClick={() => run("optout", "We won't ask them")}>
                      Don&rsquo;t ask
                    </Button>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </div>
    </DrawerSection>
  );
}
