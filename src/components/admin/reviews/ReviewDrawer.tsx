"use client";

import { useState } from "react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/admin/ui/errors";
import { reportIfSessionExpired } from "@/lib/admin/session-expiry";
import { formatDate, formatDateTime } from "@/lib/admin/ui/format";
import { REJECT_REASONS, REPLY_MAX } from "@/lib/reviews/rules";
import { Stars } from "@/components/ui/Stars";
import { Drawer } from "@/components/admin/ui/Drawer";
import { Button, ButtonLink } from "@/components/admin/ui/Button";
import { Badge } from "@/components/admin/ui/Badge";
import { Callout } from "@/components/admin/ui/Callout";
import { DetailList, DrawerSection } from "@/components/admin/ui/DetailList";
import { Field, Select, Textarea } from "@/components/admin/ui/Field";
import { reviewApi, type Decision, type ReviewRow } from "./api";

export function ReviewBadge({ review: r }: { review: ReviewRow }) {
  if (r.status === "APPROVED") return <Badge tone="green">On the site</Badge>;
  if (r.status === "REJECTED") return <Badge>Not published</Badge>;
  return r.publishConsent ? <Badge tone="amber">To read</Badge> : <Badge tone="blue">Private</Badge>;
}

/** Remount with a new `key` per review, so a half-written reply never moves to another guest. */
export function ReviewDrawer({ review: r, onClose, onChanged }: { review: ReviewRow | null; onClose: () => void; onChanged: () => Promise<unknown> }) {
  const [busy, setBusy] = useState<Decision["action"] | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [reply, setReply] = useState(r?.reply ?? "");
  const [failure, setFailure] = useState<string | null>(null);

  const decide = async (decision: Decision, done: string) => {
    if (!r || busy) return;
    setBusy(decision.action);
    setFailure(null);
    try {
      await reviewApi.decide(r, decision);
      toast.success(done);
      await onChanged();
      if (decision.action !== "reply") onClose();
    } catch (e) {
      reportIfSessionExpired(e);
      setFailure(errorMessage(e, "That didn't go through. Try again."));
      await onChanged();
    } finally {
      setBusy(null);
    }
  };

  const canPublish = r && r.publishConsent && !r.demo && r.status !== "APPROVED";
  return (
    <Drawer
      open={r !== null}
      onClose={() => !busy && onClose()}
      title={r?.guest ?? ""}
      subtitle={r ? `${r.tripName}${r.departureStart ? `, ${formatDate(r.departureStart)}` : ""}` : undefined}
      badge={r && <ReviewBadge review={r} />}
      footer={
        r &&
        (rejecting ? (
          <>
            <Button variant="ghost" onClick={() => setRejecting(false)} disabled={busy !== null}>
              Back
            </Button>
            <Button variant="danger" loading={busy === "reject"} disabled={!reason} onClick={() => decide({ action: "reject", reason }, r.status === "APPROVED" ? "Taken off the site" : "Not published")}>
              {r.status === "APPROVED" ? "Take it off the site" : "Don't publish"}
            </Button>
          </>
        ) : (
          <>
            {r.status !== "REJECTED" && (
              <Button variant="danger-soft" onClick={() => setRejecting(true)} disabled={busy !== null}>
                {r.status === "APPROVED" ? "Take off the site" : "Don't publish"}
              </Button>
            )}
            {canPublish && (
              <Button variant="primary" loading={busy === "approve"} disabled={busy !== null} onClick={() => decide({ action: "approve" }, "It's on the trip page")}>
                Publish
              </Button>
            )}
          </>
        ))
      }
    >
      {r && (
        <div className="space-y-3">
          <div aria-live="assertive">{failure && <Callout tone="danger">{failure}</Callout>}</div>
          {r.demo ? (
            <Callout tone="warning" title="This can't go on the site">
              It belongs to a demo booking. Only guests who really travelled count toward a trip&rsquo;s rating.
            </Callout>
          ) : (
            !r.publishConsent && (
              <Callout tone="info" title="Private feedback">
                This guest wrote to you, but didn&rsquo;t agree to it being published.
              </Callout>
            )
          )}
          {rejecting && (
            <DrawerSection title="Why not?">
              <Field label="Reason" hint="A low rating isn't a reason. Publish it and reply instead.">
                {(c) => (
                  <Select {...c} data-autofocus value={reason} onChange={(e) => setReason(e.target.value)}>
                    <option value="" disabled>
                      Choose a reason
                    </option>
                    {REJECT_REASONS.map((x) => (
                      <option key={x.value} value={x.value}>
                        {x.label}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </DrawerSection>
          )}
          <DrawerSection title="What they said">
            <Stars rating={r.rating} size={18} className="text-brand-crimson" />
            <p className="mt-3 whitespace-pre-wrap break-words text-[14px] leading-relaxed text-stone-900">{r.body}</p>
          </DrawerSection>
          {r.publishConsent && !r.demo && (
            <DrawerSection title="Your reply">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void decide({ action: "reply", reply: reply.trim() }, reply.trim() ? "Reply saved" : "Reply removed");
                }}
                className="grid gap-2"
              >
                <Field label="Reply" hint="Shown under the review on the trip page.">
                  {(c) => <Textarea {...c} rows={3} maxLength={REPLY_MAX} value={reply} onChange={(e) => setReply(e.target.value)} />}
                </Field>
                <Button type="submit" size="sm" variant="secondary" className="justify-self-start" loading={busy === "reply"} disabled={busy !== null || reply.trim() === (r.reply ?? "")}>
                  Save reply
                </Button>
              </form>
            </DrawerSection>
          )}
          <DrawerSection title="Details">
            <DetailList
              items={[
                { label: "Shown as", value: r.displayName },
                { label: "Written", value: formatDateTime(r.createdAt) },
                { label: "Booking", value: <ButtonLink size="sm" variant="ghost" href={`/admin/bookings?q=${encodeURIComponent(r.bookingNumber)}`}>{r.bookingNumber}</ButtonLink> },
                ...(r.rejectReason ? [{ label: "Not published because", value: REJECT_REASONS.find((x) => x.value === r.rejectReason)?.label ?? r.rejectReason }] : []),
              ]}
            />
          </DrawerSection>
        </div>
      )}
    </Drawer>
  );
}
